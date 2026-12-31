import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('app-v03334-original.js','utf8');
const api=await import('data:text/javascript;base64,'+fs.readFileSync('functions/api/source-files/[[path]].js').toString('base64'));
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const store=new Map(),user={id:'teacher',email:'teacher@example.test'};
const env={SUPABASE_URL:'https://example.test',SUPABASE_ANON_KEY:'public'};
const orig=globalThis.fetch;
globalThis.fetch=async url=>Response.json(url.endsWith('/user')?user:[{status:'allowed'}]);
const send=(url,init)=>api.onRequestPost({request:new Request('https://portal.test'+url,init),params:{},env});
const ctx={AbortSignal,FormData,File,confirm:()=>true,fetch:send,state:{client:{auth:{getSession:async()=>({data:{session:{user,access_token:'test'}}})}},user}};
vm.runInNewContext("let R2_AUTH_TICKET='',R2_AUTH_TICKET_EXP=0,R2_TICKET_REFRESH_SKEW_MS=5000;"+part('async function sourceStorageError','function median(')+part('async function uploadBinary','async function r2Fetch'),ctx);
try{
 const file=new File(['sample'],'DSKP KSSR BM THN 3 SK (SEMAKAN 2017).pdf');
 assert.equal(ctx.sourceCategory('rpt',file.name),'dskp');
 ctx.confirm=()=>false;assert.equal(ctx.sourceCategory('rpt',file.name),null);
 assert.equal(ctx.sourceCategory('dskp',file.name),'dskp');
 await assert.rejects(ctx.r2AuthHeaders(),/RPH_SOURCE_FILES/);
 assert.match(await ctx.sourceStorageError(new Response('unavailable',{status:503})),/sementara/);
 env.RPH_SOURCE_FILES={put:async(k,stream)=>store.set(k,await new Response(stream).text())};
 assert.equal((await ctx.r2AuthHeaders()).authorization,'Bearer test');
 env.R2_UPLOAD_TICKET_SECRET='x'.repeat(40);
 for(const [name,input] of [['dskp/doc.pdf',file],['indexes/doc.json',new File(['{}'],'doc.json')]]){
   const key='teacher/sub/'+name;
   assert.equal((await ctx.uploadBinary(input,key,()=>{})).path,key);
   assert.equal(store.get(key),await input.text());
 }
 await assert.rejects(ctx.uploadBinary(file,'other/sub/dskp/wrong.pdf',()=>{}),/400/);
 assert.equal(store.size,2);
}finally{globalThis.fetch=orig}
// Production may supply only the private bucket. Verify access through the public portal project.
const prod={RPH_SOURCE_FILES:env.RPH_SOURCE_FILES};
const get=()=>api.onRequestPost({request:new Request('https://portal.test/api/source-files?action=ticket',{method:'POST',headers:{authorization:'Bearer test'}}),params:{},env:prod});
let status='blocked';
try{
  globalThis.fetch=async (url,{headers})=>{
    assert.equal(new URL(url).hostname,'syqhegxtwsjnkoutlwno.supabase.co');
    assert.ok(headers.apikey.startsWith('sb_publishable_'));
    assert.equal(headers.authorization,'Bearer test');
    return Response.json(url.endsWith('/user')?user:[{status}]);
  };
  assert.equal((await get()).status,401);
  status='allowed';
  assert.deepEqual(await (await get()).json(),{useBearer:true});
  assert.equal((await api.onRequestGet({request:new Request('https://portal.test/api/source-files'),env:prod})).status,401);
}finally{globalThis.fetch=orig}
