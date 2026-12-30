const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app-v03334-original.js','utf8');
const dom={},$=id=>dom[id]??={addEventListener(k,f){this[k]=f},removeAttribute(k){delete this[k]}};
let fail=true,reads=0,opened=0,retried=0,loaded=0,status='';
function query(table){
 return new Proxy({},{get(_,k){
   if(k==='then')return resolve=>resolve({data:[]});
   if(k==='range')return async()=>{
     if(table==='classes'){reads++;if(fail)throw Error('timeout')}
     return {data:[]};
   };
   return ()=>query(table);
 }});
}
const state={connected:true,user:{id:'teacher'},access:{status:'allowed'},client:{from:query,auth:{getSession:async()=>({data:{session:{id:'existing'}}})}}};
const ctx={state,$,window:$('window'),setTimeout:f=>f(),clearTimeout(){},console:{warn(){}},
 withTimeout:p=>p,requireAuth:()=>true,clearSourceReadCache(){},loadMySchoolTimetable:async()=>{},referenceLibrariesLoaded:false,
 loadRphActivityLibrary:async()=>{throw Error('offline')},hydrate:()=>loaded++,unlockApp:()=>opened++,lockApp(){},
 setGateStatus:s=>status=s,handleSession:async(session,event)=>{assert.equal(session.id,'existing');assert.equal(event,'RETRY');retried++;await ctx.openTeacherPortal()}};
vm.runInNewContext(src.slice(src.indexOf('async function fetchAllRows'),src.indexOf('async function loadRphActivityLibrary'))+
src.slice(src.indexOf('async function openTeacherPortal'),src.indexOf('function subscribeRealtime'))+
src.slice(src.indexOf('let googleTimer'),src.indexOf('async function loadAdminData')),ctx);
(async()=>{
 await ctx.openTeacherPortal();
 assert.equal(reads,2);assert.equal(opened,0);assert.match(status,/kelas/);
 assert.equal($('#gateDirect').hidden,true);
 fail=false;await $('#gateGoogleLogin').click();
 assert.equal(retried,1);assert.equal(opened,1);assert.equal(loaded,1);
 state.access.status='blocked';await ctx.openTeacherPortal();assert.equal(opened,1);
 state.access.status='allowed';ctx.loadMySchoolTimetable=async()=>state.user=null;
 await ctx.openTeacherPortal();assert.equal(opened,1);assert.equal(loaded,1);
 console.log('PASS data retry without OAuth, optional library failure, blocked and signed-out sessions');
})().catch(e=>{console.error(e);process.exitCode=1});
