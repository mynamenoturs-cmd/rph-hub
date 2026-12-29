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
reply=()=>new Response('private',{status:503});
assert.equal((await (await call()).json()).error,'FUSION_RESPONSE');
reply=()=>{throw new DOMException('private','TimeoutError')};
assert.equal((await (await call()).json()).error,'FUSION_TIMEOUT');
reply=()=>Response.json({ok:true,blocks});
assert.equal((await (await call()).json()).blocks.length,12);
console.log('PASS bridge status, privacy, timeout, success');
