const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const script=fs.readFileSync('rph-fusion-edit.js','utf8').replace('  async function boot(){','  window.test={run,apply}; async function boot(){');
const nodes=['objective','inductionText','source.0.text','source.1.text','source.2.text','support.0.text','core.0.text','challenge.0.text','pbdEvidence','closure'].map(key=>({getAttribute:()=>key,textContent:key+' murid membaca dengan bimbingan'}));
const el={rphPreview:{classList:{contains:()=>false},isConnected:true,contains:n=>nodes.includes(n),hasAttribute:()=>false,querySelectorAll:()=>nodes},fusionInstruction:{value:'ringkaskan langkah pdp'},fusionRun:{},fusionApply:{},fusionResult:{},fusionStatus:{}};
let mode='ok',calls=0;
const ctx={window:{toast(){}},document:{readyState:'loading',addEventListener(){},getElementById:k=>el[k],createElement:()=>({}),head:{appendChild(){}}},state:{currentGeneratedRph:{},client:{auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}}},AbortSignal,fetch:async(_,opts)=>{
 calls++;
 const {blocks}=JSON.parse(opts.body);
 assert.equal(blocks.length,6);
 assert.ok(blocks.every(b=>/^(source|support|core|challenge)/.test(b.text)));
 if(mode==='fail')return Response.json({error:'INVALID_MODEL_RESPONSE'},{status:502});
 return Response.json({ok:true,blocks:blocks.map((b,i)=>({text:i===1?'x'.repeat(100):'Baca '+i}))});
}};
vm.runInNewContext(script,ctx);
(async()=>{
 const {run,apply}=ctx.window.test,values=()=>nodes.map(n=>n.textContent),initial=values();
 await run();
 assert.equal(calls,1);assert.deepEqual(values(),initial);assert.equal(el.fusionApply.disabled,false);
 nodes[2].textContent='source Guru menukar langkah';
 apply();assert.equal(nodes[2].textContent,'source Guru menukar langkah');assert.equal(el.fusionApply.disabled,true);
 await run();apply();
 assert.equal(nodes[2].textContent,'Baca 0');
 for(const i of [0,1,3,8,9])assert.equal(nodes[i].textContent,initial[i]);
 const saved=values();mode='fail';await run();apply();assert.deepEqual(values(),saved);assert.equal(el.fusionApply.disabled,true);
 console.log('PASS six PdP steps, single request, preview, stale edit, length and failure protection');
})().catch(e=>{console.error(e);process.exitCode=1});
