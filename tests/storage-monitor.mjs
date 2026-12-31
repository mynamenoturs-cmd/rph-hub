import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=p=>fs.readFileSync(p,'utf8');
const api=await import('data:text/javascript;base64,'+Buffer.from(read('functions/api/source-files/[[path]].js')).toString('base64'));
const oldFetch=global.fetch;
let requests=0;
const env={RPH_SOURCE_FILES:{list:async({cursor})=>{requests++;return {truncated:!cursor,cursor:'next',objects:[{size:3}]}}}};
const post=authorization=>api.onRequestPost({env,request:new Request('https://hub.test/api/source-files?action=storage-monitor',{method:'POST',headers:{authorization}})});
try{
  global.fetch=async()=>new Response('denied',{status:403});
  assert.equal((await post('')).status,401);
  assert.equal((await post('Bearer nope')).status,403);
  assert.equal(requests,0);
  global.fetch=async()=>Response.json({books:[],storageBytes:345});
  const reply=await post('Bearer sample');
  assert.equal((await reply.json()).r2Bytes,6);
  assert.match(reply.headers.get('cache-control'),/no-store/);
  env.RPH_SOURCE_FILES.list=async()=>{throw Error()};
  assert.equal((await (await post('Bearer sample')).json()).r2Bytes,null);
}finally{global.fetch=oldFetch}
const node=()=>({children:[],append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},addEventListener(name,fn){this[name]=fn},setAttribute(){}});
const nodes={},owner='teacher',original='teacher/original.pdf';
let live,bytes,removed=0,corrupt=false,fail=false,stale=false;
const storage={download:async()=>({data:new Blob(['abc'])}),remove:async paths=>{
  assert.deepEqual([...paths],[original]);removed++;return {data:[{}]};
}};
const table=()=>{const filters={};let patch;return {
  update(change){patch=change;return this},eq(k,v){filters[k]=v;return this},select(){return this},
  async single(){
    if(stale||Object.keys(filters).some(k=>live[k]!==filters[k]))return {error:true};
    Object.assign(live,patch);return {data:structuredClone(live)};
  }
}};
const state={user:{id:owner},connected:true,access:{status:'allowed'},sources:[],client:{storage:{from:()=>storage},
  auth:{getSession:async()=>({data:{session:{access_token:'sample',user:{id:owner}}}})},
  from:()=>({...table(),select(){return this},in(){return this}})}};
const row=()=>({id:'id',bytes:3,version:live.updated_at});
const cx={crypto,File,AbortSignal,window:{},document:{getElementById:id=>nodes[id]??=node(),createElement:node},
  state,isAdmin:()=>true,clearSourceReadCache(){},r2AuthHeaders:async()=>({}),
  fetchAllRows:async()=>({data:[structuredClone(live)]}),
  fetch:async url=>url.includes('storage-monitor')?Response.json({books:[row()],storageBytes:3,dbBytes:1,r2Bytes:4,missingPaths:3}):new Response(corrupt?'xyz':bytes),
  uploadBinary:async(file,path)=>{if(fail)throw Error('offline');bytes=await file.arrayBuffer();return {path,bucket:'r2'}}
};
vm.runInNewContext(read('storage-monitor.js').replace('window.rphStorage={','window.test={processBook,eligible,refresh};window.rphStorage={'),cx);
const {processBook,eligible,refresh}=cx.window.test;
const run=mode=>processBook(structuredClone(live),row(),mode,owner,0);
live={storage_bucket:'source-files',storage_path:original,teacher_id:owner,source_type:'textbook',file_size:3,id:'id',updated_at:'1',metadata:{ocr:true}};
await refresh();
assert.match(nodes.storageNotice.textContent,/1 buku/);
assert.equal(nodes.storageMeters.children.length,3);
const input=nodes.storageBooks.children[0].children[0];
assert.ok(nodes.copyBooks.disabled);
input.checked=true;input.change();
assert.equal(nodes.copyBooks.disabled,false);assert.ok(nodes.releaseBooks.disabled&&nodes.restoreBooks.disabled);
cx.confirm=()=>false;
await nodes.copyBooks.onclick();assert.equal(bytes,undefined);
assert.equal(eligible({...live,storage_path:null},row(),owner),false);
assert.equal(eligible(live,row(),'another'),false);
fail=true;await assert.rejects(run('copy'),/offline/);fail=false;
corrupt=true;await assert.rejects(run('copy'),/Kandungan/);corrupt=false;
stale=true;await assert.rejects(run('copy'),/Pautan/);stale=false;
assert.equal(live.storage_path,original);
await run('copy');assert.equal(live.storage_bucket,'r2');assert.ok(live.metadata.ocr);
await refresh();
const backup=nodes.storageBooks.children[0].children[0];
backup.checked=true;backup.change();
assert.ok(nodes.copyBooks.disabled&&!nodes.releaseBooks.disabled&&!nodes.restoreBooks.disabled);
await run('restore');assert.equal(live.storage_path,original);
await run('copy');corrupt=true;await assert.rejects(run('release'),/Kandungan/);corrupt=false;
stale=true;await assert.rejects(run('release'),/berubah/);stale=false;
assert.equal(removed,0);
await run('release');assert.equal(removed,1);
await assert.rejects(run('restore'),/Pembuangan/);
state.access.status='blocked';
await assert.rejects(run('release'),/Sesi/);
console.log('PASS admin, pagination, inventory, corruption, offline, stale links, restore, release');
