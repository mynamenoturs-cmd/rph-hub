import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {onRequest} from '../functions/api/rph-ai/[[path]].js';
let refresh=0,submits=0,mode='',reads=[];
const state={user:{id:'a'},client:{auth:{
 getSession:async()=>({data:{session:{access_token:'initial',user:{id:'a'}}}}),
 refreshSession:async()=>{refresh++;return {data:{session:{access_token:'fresh',user:{id:'a'}}}}}
}}};
const env={setTimeout,window:{addEventListener(){}},state,withTimeout:p=>p,navigator:{onLine:true},AbortSignal,fetch:async(url,init)=>{
 if(init.method==='POST'){
   submits++;
   if(mode==='disconnect')throw new TypeError('Failed to fetch');
   if(mode==='expire')return Response.json({},{status:401});
   if(mode==='change')state.user.id='b';
   return Response.json({ok:true});
 }
 reads.push(url);
 if(mode==='partial'&&url.endsWith('/ping')){
   assert.equal(init.credentials,'omit');assert.equal(init.headers,undefined);
   return Response.json({ok:true,bridge:'rph-hub'});
 }
 if(mode==='partial')throw TypeError('Failed to fetch');
 if(mode==='network'||url.startsWith('/api/rph-ai/'))throw TypeError('Failed to fetch');
 if(mode==='refresh'&&init.headers.authorization==='Bearer initial')return Response.json({},{status:401});
 return Response.json({ok:true,sources:[]});
}};
vm.runInNewContext(fs.readFileSync('rph-connection.js','utf8'),env);
const conn=env.window.rphConnection;
const post=()=>conn.submit(null,{method:'POST',signal:AbortSignal.timeout(5000)});
mode='network';
await assert.rejects(post(),/API RPH Hub/);assert.equal(submits,0);
mode='partial';
await assert.rejects(post(),/Portal bersambung.*FETCH.*belum dihantar/);assert.equal(submits,0);
await assert.rejects(conn.models(),/senarai model.*FETCH/);
assert.equal((await (await onRequest({request:new Request('https://portal.invalid/api/fusion/ping'),env:{}})).json()).bridge,'rph-hub');
mode='refresh';await conn.models();assert.equal(refresh,1);
assert.equal(reads.at(-1),'/api/fusion/models');
mode='disconnect';await assert.rejects(post(),/tidak diketahui/);assert.equal(submits,1);
mode='expire';await assert.rejects(post(),/ditolak/);assert.equal(submits,2);assert.equal(refresh,1);
env.navigator.onLine=false;await assert.rejects(post(),/luar talian/);assert.equal(submits,2);
env.navigator.onLine=true;mode='change';await assert.rejects(post(),/berubah/);
const service={FUSION_API_URL:'https://fusion.invalid',FUSION_SERVICE_TOKEN:'fake'};
const request=new Request('https://portal.invalid/api/rph-ai/models',{headers:{authorization:'Bearer test'}});
globalThis.fetch=async()=>{throw Error('disconnected')};
assert.equal((await onRequest({request,env:service})).status,503);
globalThis.fetch=async()=>Response.json({},{status:401});
assert.equal((await onRequest({request,env:service})).status,401);
globalThis.fetch=async url=>url.endsWith('/user')?Response.json({id:'user',email:'test@example.invalid'}):Response.json([]);
assert.equal((await onRequest({request,env:service})).status,403);
console.log('PASS route recovery, auth refresh, disconnect, account switch, offline, no POST replay and access checks');
