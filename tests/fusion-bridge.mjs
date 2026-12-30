import assert from 'node:assert/strict';
import {bridge} from '../functions/api/fusion/[[path]].js';
const env={FUSION_API_URL:'https://fusion.invalid',FUSION_SERVICE_TOKEN:'dummy'};
const blocks=Array.from({length:12},(_,i)=>({kind:'p',text:'label '+i}));
let reply;
globalThis.fetch=async (url,opts)=>{
 if(url.endsWith('/auth/v1/user'))return Response.json({id:'test',email:'test@example.invalid'});
 if(url.includes('authorized_users?'))return Response.json([{status:'allowed'}]);
 if(url.endsWith('/v1/skills/rph/edit'))return reply(url,opts);
 throw Error('Unexpected URL');
};
function call(instruction='Generate'){
 return bridge(new Request('https://hub.invalid/api/fusion/edit',{method:'POST',headers:{authorization:'Bearer fake'},body:JSON.stringify({blocks,instruction})}),env);
}
for(const [status,error,provider] of [[502,'MODEL_EMPTY_RESPONSE'],[502,'MODEL_BAD_ENVELOPE'],[504,'MODEL_TIMEOUT'],[502,'MODEL_CONNECTION_FAILED'],[502,'MODEL_STREAM_FAILED'],[502,'MODEL_OUTPUT_LIMIT'],[502,'MODEL_REQUEST_FAILED',429],[502,'MODEL_REQUEST_FAILED',401],[502,'INVALID_MODEL_RESPONSE'],[502,'INVALID_MODEL_BLOCKS'],[400,'INVALID_INSTRUCTION'],[401,'UNAUTHORIZED'],[503,'FUSION_MODEL_GATEWAY_NOT_CONFIGURED']]){
 reply=()=>Response.json({error,status:provider,detail:'private'},{status});
 const res=await call();
 const data=await res.json();
 assert.equal(data.error,error);
 assert.equal(data.providerStatus,provider??null);
 assert.equal(data.fusionStatus,status);
 assert.notEqual(res.status,401);
 assert.ok(!JSON.stringify(data).includes('private'));
}
for(const reason of ['JE_MODEL','JE_AUTH','JE_LIMIT','JE_REQUEST','private']){
 reply=()=>Response.json({error:'MODEL_REQUEST_FAILED',status:400,reason,detail:'private'},{status:502});
 const result=await (await call()).json();
 assert.equal(result.providerStatus,400);
 if(reason!=='private')assert.ok(result.detail.includes(reason));
 assert.ok(!JSON.stringify(result).includes('private'));
}
reply=()=>new Response('private',{status:503});
assert.equal((await (await call()).json()).error,'FUSION_RESPONSE');
reply=()=>{throw new DOMException('private','TimeoutError')};
assert.equal((await (await call()).json()).error,'FUSION_TIMEOUT');
reply=()=>Response.json({ok:true,blocks});
assert.equal((await (await call()).json()).blocks.length,12);
console.log('PASS bridge status, privacy, timeout, success');
let bound;
reply=(_,opts)=>{
  const body=JSON.parse(opts.body);
  if(body.catalog){
    bound=opts.headers['x-rph-link'];
    return Response.json({ok:true,sources:[{id:'worker',name:'Xyrus',models:['x'],automatic:['x'],catalog:'live',rates:{x:{multiplier:2,special:true,private:'hidden'}},key:'do-not-send'}]});
  }
  assert.equal(opts.headers['x-rph-link'],bound);
  return Response.json({ok:true,provider:'Xyrus',mode:body.route.mode,format:body.route.format});
};
const models=await bridge(new Request('https://hub.invalid/api/fusion/models',{headers:{authorization:'Bearer fake'}}),env);
const catalog=await models.json();
assert.match(catalog.code,/^RPH-[0-9a-f]{32}$/);
assert.equal(catalog.sources[0].key,undefined);
assert.deepEqual(catalog.sources[0].rates.x,{multiplier:2,special:true,estimated:false});
const routed=await bridge(new Request('https://hub.invalid/api/fusion/edit',{method:'POST',headers:{authorization:'Bearer fake','x-rph-link':'spoof'},body:JSON.stringify({blocks,instruction:'Plan',route:{mode:'manual',format:'standard'}})}),env);
assert.equal(routed.ok,true);
console.log('PASS authenticated catalog and teacher-bound route');
for(const error of ['MODEL_REDIRECT','MODEL_CONFIGURATION','MODEL_CONNECTION_FAILED']){
  reply=()=>Response.json({error,ms:3,detail:'private'},{status:502});
  const result=await (await call()).json();
  assert.equal(result.error,error);
  assert.match(result.detail,/3 ms/);
  assert.doesNotMatch(result.detail,/private/);
}
console.log('PASS transport diagnostics and millisecond precision');

for(const [reason,pattern] of [['JE_HEADER_TIMEOUT',/belum memberi/],['JE_BODY_TIMEOUT',/tidak lengkap/],['private',/Penyedia/]]){
 reply=()=>Response.json({error:'MODEL_TIMEOUT',reason,ms:90020},{status:504});
 const result=await (await call()).json();
 assert.match(result.detail,pattern);
 assert.ok(!result.detail.includes('private'));
 assert.equal(result.fusionStatus,504);
}
