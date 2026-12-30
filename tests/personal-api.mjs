import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {bridge} from '../functions/api/fusion/[[path]].js';
const read=p=>fs.readFileSync(p,'utf8');
const worker=(await import('data:text/javascript;base64,'+Buffer.from(read('rph-openai-worker.txt')).toString('base64'))).default;
const origin='https://rph-hub.pages.dev',endpoint='https://own.test.workers.dev',pair='rph_'+'a'.repeat(64);
const env={RPH_PAIR_TOKEN:pair,OPENAI_API_KEY:'server-only-secret'};
let key='AQ.'+'test-123_'.repeat(40);let fault;let generation=false;let user='teacher',allowed=true,quota=false,bad=false,calls=0;
const json=x=>Response.json(x);
const output=()=>JSON.stringify({blocks:generation?Array.from({length:12},(_,i)=>'Murid membaca '+(i+1)+' ayat contoh.'):bad?['Extra 3.1']:['Baca halaman 10']});
globalThis.fetch=async(url,init)=>{
 if(url.includes('supabase.co')){
   assert.ok(!JSON.stringify(init.headers).includes(key));
   if(url.endsWith('/auth/v1/user'))return json({id:user,email:'teacher@example.invalid'});
   return json([{status:allowed?'allowed':'blocked'}]);
 }
 calls++;
 assert.equal(init.redirect,'manual');
 assert.ok(!JSON.stringify(init).includes('delima-fake'));
 if(url.startsWith('https://generativelanguage.googleapis.com/v1beta/models')){
  assert.equal(init.headers['x-goog-api-key'],key);
  if(fault==='REDIRECT')return Response.redirect('https://example.invalid',307);
  if(fault==='BAD_JSON')return new Response('<html>');
  if(fault==='TIMEOUT')throw new DOMException('test','TimeoutError');
  if(fault==='NETWORK')throw TypeError('private '+key);
  if(url.includes('pageSize'))return json({models:['gemini-helium','gemini-test','gemini-flash-latest','gemini-nano-banana-3'].map(id=>({name:'models/'+id,supportedGenerationMethods:['generateContent']}))});
  assert.match(url,/gemini-(helium|test):generateContent$/);
  if(quota)return new Response(key,{status:429});
  return json({candidates:[{finishReason:'STOP',content:{parts:[{text:output()}]}}]});
 }
 assert.equal(init.headers.authorization,'Bearer '+env.OPENAI_API_KEY);
 if(url==='https://api.openai.com/v1/models')return json({data:[{id:'gpt-test'},{id:'image'}]});
 assert.equal(url,'https://api.openai.com/v1/responses');
 assert.equal(JSON.parse(init.body).store,false);
 return json({status:'completed',output:[{content:[{type:'output_text',text:output()}]}]});
};
const nodes={},el=id=>nodes[id]??={selectedOptions:[],checked:false,value:'',dataset:{},querySelector:()=>({}),addEventListener(){},replaceChildren(...o){this.options=o;this.value=o[0]?.value||''}};
const store=new Map(),state={user:{id:user},access:{status:'allowed'},students:[{name:'Pupil Test'}]};
const window={addEventListener(){},rphConnection:{session:async()=>'delima-fake'}};
const browser={state,window,document:{getElementById:el,addEventListener(){}},Option:class{constructor(_,v){this.value=v}},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},AbortController,AbortSignal,URL,Response,
 fetch:async(url,init)=>{
   const r=new Request(new URL(url,origin),init);r.headers.set('origin',origin);
   if(url==='/api/fusion/personal')return bridge(r,{});
   assert.equal(url,endpoint+'/rph');
   assert.ok(!JSON.stringify(init).includes('delima-fake'));
   return worker.fetch(r,env);
 }};
el('rphFreshAi').checked=true;
vm.runInNewContext(read('rph-plan.js'),browser);
vm.runInNewContext(read('rph-personal.js'),browser);
Object.assign(browser,{performance,isLogicalObjectiveText:t=>/\d/.test(t)});
vm.runInNewContext(read('rph-fresh-ai.js'),browser);
const select=v=>{el('ownProvider').value=v;el('ownProvider').onchange()};
const send=(instruction='ringkaskan',route=window.rphPlan.choice(true))=>window.rphPersonal.submit('',{headers:{authorization:'Bearer delima-fake'},signal:AbortSignal.timeout(10000),body:JSON.stringify({route,instruction,blocks:[{text:'Baca petikan halaman 10'}]})});
select('gemini');
for(const invalid of ['AQ.short','sk-'+'x'.repeat(45),'AQ.'+'y'.repeat(30)+' space','a'.repeat(32)+'.bad']){
 el('ownGeminiKey').value=invalid;
 await el('ownTest').onclick();
 assert.match(el('ownStatus').textContent,/Belum dihantar/);
 assert.equal(calls,0);
}
el('ownGeminiKey').value=key;
for(fault of ['REDIRECT','BAD_JSON','TIMEOUT','NETWORK']){
 const before=calls;
 await el('ownTest').onclick();
 assert.equal(calls,before+1);
 assert.ok(el('ownStatus').textContent.includes(fault));
 assert.ok(!el('ownStatus').textContent.includes(key));
}
fault=null;
const authKey=key;
for(key of ['AIza'+'x'.repeat(35),'AQ.'+'b'.repeat(50),authKey]){
 el('ownGeminiKey').value=' '+key+'\u200b ';
 await el('ownTest').onclick();
 assert.match(el('ownStatus').textContent,/berjaya/);
 assert.equal(el('ownTest').disabled,false);
 assert.ok(!el('ownStatus').textContent.includes(key));
}
assert.equal(el('ownCost').value,'free');
assert.deepEqual(Array.from(el('ownModel').options,o=>o.value),['','gemini-helium']);
const before=calls;
for(const [model,costMode,costAck] of [
 ['gemini-test','free','free-project'],['gemini-flash-latest','free','free-project'],
 ['gemini-helium'],['gemini-helium','free'],['gemini-test','all','free-project'],['gemini-test','unknown','accept-charges']
]){
 const res=await bridge(new Request(origin+'/api/fusion/personal',{method:'POST',headers:{authorization:'Bearer delima-fake','x-rph-gemini-key':key},body:JSON.stringify({action:'run',owner:user,prompt:'test',model,costMode,costAck})}),{});
 assert.equal((await res.json()).error,'COST_POLICY');
}
assert.equal(calls,before);
el('ownCost').value='all';el('ownCost').onchange();
assert.equal(el('ownModel').disabled,true);
await el('ownTest').onclick();
assert.deepEqual(Array.from(el('ownModel').options,o=>o.value),['','gemini-helium','gemini-test','gemini-flash-latest']);
el('ownModel').value='gemini-test';el('ownModel').onchange();
el('ownConsent').checked=true;
window.confirm=()=>false;
assert.throws(()=>window.rphPlan.choice(),/Dibatalkan/);
assert.throws(()=>window.rphPlan.choice(true),/Dibatalkan/);
assert.equal(calls,before+1);
window.confirm=()=>true;
const paid=window.rphPlan.choice(true);
await send('ringkas',paid);
assert.equal(calls,before+2);
el('ownCost').value='free';el('ownCost').onchange();
await assert.rejects(send('ringkas',paid),/berubah/);
assert.equal(calls,before+2);
el('ownCost').value='all';el('ownClear').onclick();
assert.equal(el('ownCost').value,'free');
for(const provider of ['gemini','openai']){
 select(provider);
 assert.throws(()=>window.rphPlan.choice(),/Uji/);
 if(provider==='gemini')el('ownGeminiKey').value=key;
 else{el('ownToken').value=pair;el('ownURL').value=endpoint}
 await el('ownTest').onclick();
 assert.match(el('ownStatus').textContent,/berjaya/);
 el('ownModel').value=el('ownModel').options[1].value;el('ownModel').onchange();
 assert.throws(()=>window.rphPlan.choice(),/privasi/);
 el('ownConsent').checked=true;
 if(provider==='gemini'){
   assert.throws(()=>window.rphPlan.choice(),/Free Tier/);
   el('ownFreeProject').checked=true;el('ownFreeProject').onchange();
   el('ownGeminiKey').value='a'.repeat(38);
   assert.throws(()=>window.rphPlan.choice(),/berubah/);
   el('ownGeminiKey').value=key;
 }
 const route=window.rphPlan.choice(true);
 assert.ok(route.personal&&!route.backup);
 generation=true;
 const draft=await window.__RPH_FRESH_AI__.generate({map:{week_no:30,year:1,session_no:1,title:'Pokok',sk:'1.1',sp:'1.1.2'},activities:['Baca ayat'],btRef:'m/s 109',subject:'Bahasa Melayu',signal:AbortSignal.timeout(10000)});
 assert.equal(draft.pedagogy.fusion.personal,true);assert.equal(draft.pedagogy.sourceSteps.length,3);
 assert.equal(draft.map.sp,'1.1.2');assert.equal(draft.map.objective,'Murid membaca 1 ayat contoh.');
 generation=false;
 const result=await (await send()).json();
 assert.equal(result.blocks[0].text,'Baca halaman 10');
 await assert.rejects(send('Pupil Test'),/peribadi/);
 bad=true;await assert.rejects(send(),/SK/);bad=false;
 let n=calls;
 allowed=false;await assert.rejects(send(),/DELIMa/);allowed=true;
 user='another';await assert.rejects(send(),/DELIMa/);user='teacher';
 assert.equal(n,calls);
 if(provider==='gemini'){quota=true;await assert.rejects(send(),/kuota/);quota=false;assert.equal(calls,n+1)}
 const stored=JSON.stringify([...store]);
 for(const secret of [pair,key,env.OPENAI_API_KEY])assert.ok(!stored.includes(secret));
 el('ownClear').onclick();assert.throws(()=>window.rphPlan.choice(),/Uji/);
 await assert.rejects(send('ringkas',route),/berubah/);
}
state.user.id='next';window.rphPlan.account();
assert.equal(el('ownToken').value,'');assert.equal(el('ownProvider').value,'');
state.user.id='teacher';window.rphPlan.account();assert.equal(el('ownProvider').value,'openai');assert.throws(()=>window.rphPlan.choice(),/Uji/);
console.log('PASS personal APIs, account scope, quota, privacy, no fallback, secret separation, stale requests');
