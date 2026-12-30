const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app-v03334-original.js','utf8');
const dom={},$=id=>dom[id]??={addEventListener(k,f){this[k]=f},removeAttribute(k){delete this[k]}};
const window=$('window'),btn=$('#gateGoogleLogin'),direct=$('#gateDirect');
let timer,status,assigned;
const auth={},origin='https://example.supabase.co';
const context={$,URL,window,localCfg:()=>({url:origin}),state:{connected:true,client:{auth}},
  location:{origin:'https://rph-hub.pages.dev',pathname:'/',assign:url=>assigned=url},
  setTimeout:f=>timer=f,clearTimeout:()=>timer=null,DELIMA_DOMAIN:'moe-dl.edu.my',setGateStatus:t=>status=t};
vm.runInNewContext(src.slice(src.indexOf('let googleTimer'),src.indexOf('async function loadAdminData')),context);
(async()=>{
  const url=origin+'/auth/v1/authorize?provider=google';
  auth.signInWithOAuth=async({options})=>{
    assert.equal(options.queryParams.hd,'moe-dl.edu.my');
    assert.equal(options.redirectTo,'https://rph-hub.pages.dev/');
    return {data:{url:url+'&skip_http_redirect=true'}};
  };
  await btn.click();assert.equal(assigned,url);assert.ok(btn.disabled);
  timer();assert.equal(direct.href,url);assert.ok(!btn.disabled);
  assigned=null;
  let resolve;
  auth.signInWithOAuth=()=>new Promise(r=>resolve=r);
  const first=btn.click();timer();assert.ok(!btn.disabled&&direct.hidden);
  auth.signInWithOAuth=async()=>({data:{url:'https://wrong.example/auth/v1/authorize?provider=google'}});
  await btn.click();assert.ok(!btn.disabled&&direct.hidden);
  resolve({data:{url}});await first;assert.equal(assigned,null);
  auth.signInWithOAuth=async()=>({data:{url}});
  await btn.click();window.pageshow({persisted:true});assert.ok(!btn.disabled&&!timer);
  console.log('PASS DELIMa redirect, timeout, stale attempts, origin check and back navigation');
})().catch(e=>{console.error(e);process.exitCode=1});
