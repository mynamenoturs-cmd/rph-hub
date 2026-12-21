import test from "node:test";
import assert from "node:assert/strict";
import {createProviderVault,DEFAULT_ENDPOINTS} from "../experimental/ai-provider-vault.mjs";
import {createProviderManagerHandler,createVaultAuthenticator} from "../experimental/ai-provider-manager-http.mjs";
import {createProviderManagerAPI} from "../experimental/ai-provider-manager-client.mjs";
const admin={id:"admin-1",authorized:true,role:"admin"};
const teacher={id:"teacher-1",authorized:true,role:"teacher"};
const secret="secret-test-key-NEVER-PUBLIC";
const origin="https://pilot.example.org";
const input={label:"Provider",endpoint:DEFAULT_ENDPOINTS[0],model:"demo-model",apiKey:secret};
function fixture(runTest=async()=>({status:"PASS_BOTH_GATES"}),approvedEndpoints=DEFAULT_ENDPOINTS,options={}){
  let data=new Map(),tail=Promise.resolve(),now=Date.parse("2027-01-01T15:00:00Z"),calls=0;
  const transaction=fn=>{
    const op=tail.then(async()=>{
      const temp=new Map(structuredClone([...data]));
      const r=await fn({get:async k=>structuredClone(temp.get(k)),put:async(k,v)=>temp.set(k,structuredClone(v))});
      data=temp;return r;
    });tail=op.catch(()=>{});return op;
  };
  const vault=createProviderVault({transaction,masterKey:"ab".repeat(32),clock:()=>now,approvedEndpoints,runTest:async p=>{calls++;return runTest(p)},...options});
  return {vault,get data(){return JSON.stringify([...data])},get calls(){return calls},advance(ms=60000){now+=ms},seed(k,v){data.set(k,structuredClone(v))}};
}
async function add(v,revision=0,overrides={}){return v.save(admin,{...input,...overrides,revision})}
test("admin only on every method",async()=>{
 const {vault:v}=fixture();
 for(const name of ["list","save","test","setEnabled","remove","select","setQuota","setTestQuota"])await assert.rejects(v[name](teacher,{}),/ADMIN_REQUIRED/);
});
test("encrypted at rest, response has no key, default disabled",async()=>{
 const f=fixture();const s=await add(f.vault);
 assert.equal(s.providers[0].enabled,false);
 assert.equal(s.providers[0].hasKey,true);
 assert.ok(!JSON.stringify(s).includes(secret));assert.ok(!JSON.stringify(s).includes("ciphertext"));assert.ok(!f.data.includes(secret));assert.ok(f.data.includes("ciphertext"));
});
test("requires explicit test and both gates before enable and selection",async()=>{
 const f=fixture(async p=>{assert.equal(p.apiKey,secret);return {status:"PASS_BOTH_GATES"}}),v=f.vault;
 let s=await add(v),id=s.providers[0].id;
 await assert.rejects(v.setEnabled(admin,{id,enabled:true,revision:s.revision}),/TEST_REQUIRED/);
 await assert.rejects(v.test(admin,{id,revision:s.revision}),/TEST_CONFIRM_REQUIRED/);
 assert.equal(f.calls,0);
 s=await v.test(admin,{id,confirm:true,revision:s.revision});
 assert.equal(s.providers[0].test.code,"PASS_BOTH_GATES");assert.equal(f.calls,1);
 s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision});
 s=await v.select(admin,{primary:id,revision:s.revision});assert.equal(s.primary,id);
 s=await v.save(admin,{id,label:"Renamed",model:"new-model",endpoint:input.endpoint,revision:s.revision});
 assert.equal(s.primary,null);assert.equal(s.providers[0].enabled,false);assert.equal(s.providers[0].test,null);
 f.advance();s=await v.test(admin,{id,confirm:true,revision:s.revision});assert.equal(s.providers[0].test.status,"PASS");
});
test("reject unsafe endpoint, change endpoint requires replacement key, stale revisions rejected",async()=>{
 const {vault:v}=fixture();let s=await add(v);const id=s.providers[0].id;
 for(const endpoint of ["http://api.openai.com/v1","https://evil.example/v1","https://127.0.0.1/v1","https://api.openai.com/v1?key=x"])await assert.rejects(add(v,s.revision,{endpoint}),/AI_ENDPOINT_NOT_APPROVED/);
 await assert.rejects(v.save(admin,{id,label:"Changed",model:"m",endpoint:DEFAULT_ENDPOINTS[1],revision:s.revision}),/NEW_KEY_REQUIRED/);
 await assert.rejects(add(v,0),/REVISION_CONFLICT/);
});
test("gate failure cannot enable; arbitrary upstream error is sanitized",async()=>{
 const f=fixture(async()=>{throw Error("upstream leaked "+secret)}),v=f.vault;
 let s=await add(v);const id=s.providers[0].id;s=await v.test(admin,{id,confirm:true,revision:s.revision});
 assert.equal(s.providers[0].test.code,"QUALITY_OR_VALIDATION_FAILED");assert.ok(!JSON.stringify(s).includes(secret));
 await assert.rejects(v.setEnabled(admin,{id,enabled:true,revision:s.revision}),/TEST_REQUIRED/);
});
test("cooldown and daily cap count failed tests",async()=>{
 const f=fixture(async()=>{throw Error("AI_RATE_LIMITED")}),v=f.vault;
 let s=await add(v),id=s.providers[0].id;
 for(let i=0;i<10;i++){
   s=await v.test(admin,{id,confirm:true,revision:s.revision});assert.equal(s.used,i+1);
   if(i===0){assert.equal(s.testWaitMs,5000);await assert.rejects(v.test(admin,{id,confirm:true,revision:s.revision}),/TEST_COOLDOWN/)}
   f.advance();
 }
 await assert.rejects(v.test(admin,{id,confirm:true,revision:s.revision}),/TEST_DAILY_LIMIT/);
 f.advance(3600000);s=await v.test(admin,{id,confirm:true,revision:s.revision});assert.equal(s.used,1);assert.equal(f.calls,11);
});
test("in-flight result cannot approve changed configuration",async()=>{
 let start,finish;const started=new Promise(r=>start=r),waiting=new Promise(r=>finish=r);
 const f=fixture(async()=>{start();await waiting;return {status:"PASS_BOTH_GATES"}}),v=f.vault;
 let s=await add(v),id=s.providers[0].id;
 const testing=v.test(admin,{id,confirm:true,revision:s.revision});await started;
 s=await v.list(admin);s=await v.save(admin,{id,label:"changed",model:"new",endpoint:input.endpoint,apiKey:"replacement",revision:s.revision});
 finish();s=await testing;assert.equal(s.providers[0].test,null);assert.equal(s.providers[0].enabled,false);
});
test("primary and fallback distinct; removal clears selection",async()=>{
 const f=fixture(),v=f.vault;let s=await add(v),a=s.providers[0].id;s=await add(v,s.revision,{label:"B"});const b=s.providers[1].id;
 for(const id of [a,b]){s=await v.test(admin,{id,confirm:true,revision:s.revision});f.advance();s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision})}
 await assert.rejects(v.select(admin,{primary:a,fallback:a,revision:s.revision}),/TEST_REQUIRED/);
 s=await v.select(admin,{primary:a,fallback:b,revision:s.revision});assert.equal(s.fallback,b);
 s=await v.remove(admin,{id:a,revision:s.revision});assert.equal(s.primary,null);assert.equal(s.fallback,null);
});
test("HTTP denies cross-origin / teacher / oversize and returns secrets only to encrypted store",async()=>{
 const {vault:v}=fixture();
 const handler=createProviderManagerHandler({authenticate:async req=>req.headers.get("authorization")==="Bearer trusted"?admin:teacher,vault:v,origin});
 function req(method,body,overrides={}){return new Request(origin+"/api/ai/admin/providers",{method,headers:{origin,authorization:"Bearer trusted","content-type":"application/json",...overrides},...(body===undefined?{}:{body:JSON.stringify(body)})})}
 assert.equal((await handler(req("GET",undefined,{origin:"https://evil.example"}))).status,403);
 assert.equal((await handler(req("GET",undefined,{authorization:"Bearer teacher"}))).status,403);
 assert.equal((await handler(req("POST",{action:"save",label:"x".repeat(13000)}))).status,413);
 assert.equal((await handler(req("POST",{action:"save",...input,revision:0,role:"admin"}))).status,400);
 const r=await handler(req("POST",{action:"save",...input,revision:0}));assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");assert.ok(!(await r.text()).includes(secret));
});
test("authenticated client never sends key in URL and does not persist it",async()=>{
 const api=createProviderManagerAPI({apiURL:origin+"/api/ai/admin/providers",getAccessToken:async()=>"verified-token",fetcher:async(url,opts)=>{
 assert.ok(!url.includes(secret));assert.equal(opts.headers.authorization,"Bearer verified-token");assert.equal(opts.cache,"no-store");assert.equal(opts.redirect,"error");assert.equal(JSON.parse(opts.body).apiKey,secret);return Response.json({revision:1});
 }});assert.equal((await api("save",input)).revision,1);
});
test("Supabase verifier uses trusted rows and session, not metadata",async()=>{
 const id="a1234567-abcd-1234-abcd-123456789abc",session="b1234567-abcd-1234-abcd-123456789abc",email="g-admin@moe-dl.edu.my",claims={iat:1800000000,session_id:session};
 const token="header."+Buffer.from(JSON.stringify(claims)).toString("base64url")+".signature";
 let role="admin",status="allowed",sessionStatus="active",kick=null;
 const auth=createVaultAuthenticator({env:{SUPABASE_URL:"https://abc.supabase.co",SUPABASE_ANON_KEY:"anon",RPH_VAULT_ADMIN_EMAILS:email},fetcher:async(url,opts)=>{
  assert.equal(opts.redirect,"manual");assert.equal(opts.headers.authorization,"Bearer "+token);
  const body=url.endsWith("/auth/v1/user")?{email,id,email_confirmed_at:"yes",user_metadata:{role:"admin"}}:url.includes("/authorized_users")?[{email,user_id:id,status,role}]:url.includes("/profiles")?[{user_id:id,role,access_status:"allowed",force_logout_at:kick}]:[{session_id:session,user_id:id,status:sessionStatus,login_at:new Date(1799999999000).toISOString()}];
  return Response.json(body);
 }});
 const req=new Request(origin,{headers:{authorization:"Bearer "+token}});
 assert.deepEqual(await auth(req),{id,role:"admin",authorized:true});
 role="teacher";assert.equal(await auth(req),null);role="admin";status="blocked";assert.equal(await auth(req),null);status="allowed";sessionStatus="kicked";assert.equal(await auth(req),null);sessionStatus="active";kick=new Date(1799999999500).toISOString();assert.equal(await auth(req),null);
});

import {createVaultSmoke} from "../experimental/ai-provider-vault-smoke.mjs";
test("vault smoke runs skill agent, real source engine and both gates, never retries",async()=>{
 const good={phases:[{name:"Set induction – place value",minutes:5,coreTaskIds:[],teacher:"Show two-digit numbers on a place value chart.",pupils:"Identify the tens and ones.",assessment:"Listen for correct values."},{name:"Practice – addition",minutes:20,coreTaskIds:["t1"],teacher:"Model addition of 23 and 14 using tens and ones.",pupils:"Solve all five addition questions and compare explanations in pairs.",assessment:"Check five written addition answers."},{name:"Closure – exit check",minutes:5,coreTaskIds:[],teacher:"Review one addition error.",pupils:"Explain a corrected sum independently.",assessment:"Check the exit answer."}],suggestions:[],differentiation:{support:"Use tens and ones counters for five guided sums.",core:"Solve all five addition questions independently using the chart.",challenge:"Explain a second strategy and write a similar sum."},pbd:{method:"Written work and observation",evidence:"Five written addition answers",criterion:"At least four correct."}};
 let calls=0,output=good,compatible=false;
 const run=createVaultSmoke({approvedEndpoints:DEFAULT_ENDPOINTS,loadCatalog:async()=>({activate:()=>({ok:true,value:"Trusted skill instructions."}),diagnostics:[]}),fetcher:async(url,req)=>{
  calls++;assert.equal(req.headers.authorization,"Bearer "+secret);assert.equal(Object.hasOwn(JSON.parse(req.body),"response_format"),!compatible);assert.ok(!req.body.includes(secret));assert.ok(!req.body.includes("synthetic-class"));return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(output)}}]}),{status:200});
 }});
 assert.deepEqual(await run({...input}),{status:"PASS_BOTH_GATES"});assert.equal(calls,1);
 compatible=true;assert.deepEqual(await run({...input,format:"compatible"}),{status:"PASS_BOTH_GATES"});
 output={...good,phases:[{...good.phases[1],minutes:30}]};
 await assert.rejects(run({...input,format:"compatible"}),/PEDAGOGY_PHASE_SEQUENCE/);assert.equal(calls,3);
});


import {normalizeCustomEndpoint,describeProviderEndpoint} from "../experimental/ai-provider-endpoint.mjs";
test("custom Base URL and full chat endpoint normalize identically",()=>{
 const base="https://router.example.com/v1",full=base+"/chat/completions";
 assert.equal(normalizeCustomEndpoint(base),full);
 assert.equal(normalizeCustomEndpoint(base+"/"),full);
 assert.equal(normalizeCustomEndpoint(full),full);
 assert.equal(normalizeCustomEndpoint(full+"/"),full);
 assert.equal(normalizeCustomEndpoint("https://router.example.com"),"https://router.example.com/chat/completions");
});
test("demo custom URL is syntactically accepted but is not approved or contacted",()=>{
 const raw="https://router.example.com/v1";
 assert.deepEqual(describeProviderEndpoint(raw,{approvedEndpoints:DEFAULT_ENDPOINTS,demo:true}),{endpoint:raw+"/chat/completions",approved:false,canSave:true,status:"DEMO_FORMAT_VALID"});
 assert.deepEqual(describeProviderEndpoint(raw,{approvedEndpoints:DEFAULT_ENDPOINTS}),{endpoint:raw+"/chat/completions",approved:false,canSave:false,status:"APPROVAL_REQUIRED"});
});
test("URL format blocks HTTP, credentials, tracking tokens, local hosts, operation paths and ambiguous paths",()=>{
 for(const raw of ["", "http://router.example.com/v1","https://user:pass@router.example.com/v1","https://router.example.com/v1?key=secret","https://router.example.com/v1#fragment","https://127.0.0.1/v1","https://[::1]/v1","https://localhost/v1","https://router.internal/v1","https://router.example.com:8443/v1","https://router.example.com/v1/images/generations","https://router.example.com/v1/embeddings","https://router.example.com/v1/chat/completions/extra","https://router.example.com/v1/../v2","https://router.example.com/v1/./chat/completions","https://router.example.com//v1","https://router.example.com/v1%2fchat","https://router.example.com/v1/responses"]){
  assert.throws(()=>normalizeCustomEndpoint(raw),/AI_ENDPOINT_NOT_APPROVED/,raw);
  assert.equal(describeProviderEndpoint(raw,{demo:true}).canSave,false,raw);
 }
});
test("custom endpoint is only stored and contacted if server-approved; normalized URL receives one explicit test",async()=>{
 const endpoint="https://router.example.com/v1/chat/completions",base="https://router.example.com/v1";
 const blocked=fixture();
 await assert.rejects(add(blocked.vault,0,{endpoint:base}),/AI_ENDPOINT_NOT_APPROVED/);
 assert.equal(blocked.calls,0);assert.ok(!blocked.data.includes(secret));
 const allowed=[...DEFAULT_ENDPOINTS,endpoint];
 assert.equal(describeProviderEndpoint(base,{approvedEndpoints:allowed}).status,"APPROVED");
 const f=fixture(async p=>{assert.equal(p.endpoint,endpoint);assert.equal(p.apiKey,secret);return {status:"PASS_BOTH_GATES"}},allowed);
 let s=await add(f.vault,0,{endpoint:base});const id=s.providers[0].id;
 assert.equal(s.providers[0].endpoint,endpoint);assert.equal(s.providers[0].enabled,false);assert.equal(f.calls,0);
 s=await f.vault.test(admin,{id,confirm:true,revision:s.revision});assert.equal(s.providers[0].test.status,"PASS");assert.equal(f.calls,1);
});


import {createPilotPortalHandler,isPublicSupabaseKey} from "../experimental/ai-provider-pilot-portal-http.mjs";
test("pilot public config refuses a service-role key and only exposes anon config",async()=>{
 const jwt=(role)=>"header."+Buffer.from(JSON.stringify({role})).toString("base64url")+".signature";
 assert.equal(isPublicSupabaseKey(jwt("anon")),true);assert.equal(isPublicSupabaseKey(jwt("service_role")),false);
 assert.equal(isPublicSupabaseKey("sb_secret_secretsecretsecret"),false);assert.equal(isPublicSupabaseKey("sb_publishable_12345678901234567890"),true);
 const pilotOrigin="https://rph-hub-ai-provider-vault-pilot.example.workers.dev";
 const env={RPH_PROVIDER_VAULT_ENABLED:"1",RPH_PROVIDER_PORTAL_ORIGIN:pilotOrigin,SUPABASE_URL:"https://abc.supabase.co",SUPABASE_ANON_KEY:jwt("anon"),RPH_VAULT_ADMIN_EMAILS:"g-admin@moe-dl.edu.my",RPH_PROVIDER_VAULT_MASTER_KEY:secret,ASSETS:{fetch:async()=>new Response("pilot html")}};
 const {vault}=fixture();
 assert.throws(()=>createPilotPortalHandler({env:{...env,SUPABASE_ANON_KEY:jwt("service_role")},vault}),/PORTAL_CONFIG_INVALID/);
 const handle=createPilotPortalHandler({env,vault,fetcher:async()=>{throw Error("auth should not be fetched without bearer")}});
 const config=await handle(new Request(pilotOrigin+"/api/pilot/config"));assert.equal(config.status,200);
 const value=await config.json();assert.deepEqual(Object.keys(value).sort(),["redirectTo","supabaseAnonKey","supabaseUrl"]);assert.equal(value.redirectTo,pilotOrigin+"/");assert.ok(!JSON.stringify(value).includes(secret));assert.equal(config.headers.get("cache-control"),"no-store");
 assert.equal((await handle(new Request(pilotOrigin+"/api/ai/admin/providers"))).status,403);
 assert.equal((await handle(new Request(pilotOrigin+"/api/pilot/session",{method:"POST",headers:{origin:"https://evil.example"}}))).status,403);
 assert.equal((await handle(new Request("https://wrong.example/api/pilot/config"))).status,403);
 assert.equal((await handle(new Request(pilotOrigin+"/"))).headers.get("x-frame-options"),"DENY");
 assert.equal((await createPilotPortalHandler({env:{...env,RPH_PROVIDER_VAULT_ENABLED:"0"},vault})(new Request(pilotOrigin+"/"))).status,503);
});
test("fresh allowlisted admin may register a session exactly once, without resurrecting kicked sessions",async()=>{
 const id="a1234567-abcd-1234-abcd-123456789abc",sid="b1234567-abcd-1234-abcd-123456789abc",email="g-admin@moe-dl.edu.my",now=Date.parse("2027-01-01T15:00:00Z"),iat=Math.floor(now/1000);
 const token="header."+Buffer.from(JSON.stringify({iat,session_id:sid})).toString("base64url")+".signature";
 let sessions=[],created=0,role="admin",kick=null,signed=now;
 const fetcher=async(url,opts)=>{
  assert.equal(opts.redirect,"manual");
  if(url.endsWith("/auth/v1/user"))return Response.json({id,email,email_confirmed_at:"yes",last_sign_in_at:new Date(signed).toISOString()});
  if(url.includes("/authorized_users"))return Response.json([{email,user_id:id,status:"allowed",role}]);
  if(url.includes("/profiles"))return Response.json([{user_id:id,role,access_status:"allowed",force_logout_at:kick}]);
  if(opts.method==="POST"){created++;const record=JSON.parse(opts.body);assert.equal(record.session_id,sid);assert.equal(record.user_id,id);assert.equal(record.status,"active");assert.equal(record.login_at,new Date(iat*1000).toISOString());sessions=[record];return Response.json(sessions)}
  return Response.json(sessions);
 };
 const env={SUPABASE_URL:"https://abc.supabase.co",SUPABASE_ANON_KEY:"anon",RPH_VAULT_ADMIN_EMAILS:email},req=new Request(origin,{headers:{authorization:"Bearer "+token}});
 const register=createVaultAuthenticator({env,fetcher,registerFreshSession:true,clock:()=>now});
 const regular=createVaultAuthenticator({env,fetcher,clock:()=>now});
 assert.equal(await regular(req),null);assert.equal(created,0);
 assert.deepEqual(await register(req),{id,role:"admin",authorized:true});assert.equal(created,1);
 assert.deepEqual(await register(req),{id,role:"admin",authorized:true});assert.equal(created,1);
 sessions[0].status="kicked";assert.equal(await register(req),null);assert.equal(created,1);
 sessions=[];signed=now-3600000;assert.equal(await register(req),null);assert.equal(created,1);
 signed=now;kick=new Date(now).toISOString();assert.equal(await register(req),null);assert.equal(created,1);
 kick=null;role="teacher";assert.equal(await register(req),null);assert.equal(created,1);
});
test("same-origin authenticated read without Origin works but cross-origin or missing-Origin write denied",async()=>{
 const {vault}=fixture(),handle=createProviderManagerHandler({authenticate:async()=>admin,vault,origin});
 assert.equal((await handle(new Request(origin+"/api/ai/admin/providers"))).status,200);
 assert.equal((await handle(new Request("https://evil.example/api/ai/admin/providers"))).status,403);
 assert.equal((await handle(new Request(origin+"/api/ai/admin/providers",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"remove",revision:0,id:"x"})}))).status,403);
});

test("pilot login checks exact origin and emits safe diagnostic codes without leaking underlying error",async()=>{
 const o="https://rph-hub-ai-provider-vault-pilot.example.workers.dev",email="g-admin@moe-dl.edu.my",id="a1234567-abcd-1234-abcd-123456789abc",sid="b1234567-abcd-1234-abcd-123456789abc",now=Date.parse("2027-01-01T15:00:00Z"),iat=Math.floor(now/1000);
 const token="header."+Buffer.from(JSON.stringify({iat,session_id:sid})).toString("base64url")+".signature";
 const anon="header."+Buffer.from(JSON.stringify({role:"anon"})).toString("base64url")+".signature";
 const env={RPH_PROVIDER_VAULT_ENABLED:"1",RPH_PROVIDER_PORTAL_ORIGIN:o,SUPABASE_URL:"https://abc.supabase.co",SUPABASE_ANON_KEY:anon,RPH_VAULT_ADMIN_EMAILS:email,ASSETS:{fetch:async()=>new Response("pilot html")}};
 let calls=0,registered=0,stage="auth_error",session=null;
 const fetcher=async (url,options)=>{
  calls++;
  if(url.endsWith("/auth/v1/user")){
   if(stage==="auth_error")throw Error("private upstream detail");
   if(stage==="auth_rejected")return new Response("private authentication error",{status:401});
   if(stage==="auth_redirect")return new Response(null,{status:302,headers:{location:"https://evil.example"}});
   return Response.json({id,email,email_confirmed_at:"yes",last_sign_in_at:new Date(now).toISOString()});
  }
  if(url.includes("/authorized_users"))return Response.json([{email,user_id:id,status:"allowed",role:"admin"}]);
  if(url.includes("/profiles"))return Response.json([{user_id:id,role:"admin",access_status:"allowed",force_logout_at:null}]);
  if(options.method==="POST"){if(stage==="db_error")return new Response("private DB error",{status:403});registered++;session=JSON.parse(options.body);return Response.json([session])}
  return Response.json(session?[session]:[]);
 };
 const handle=createPilotPortalHandler({env,vault:fixture().vault,fetcher,clock:()=>now});
 assert.equal((await handle(new Request(o+"/"))).headers.get("referrer-policy"),"strict-origin");
 const post=async(origin,authorization)=>await handle(new Request(o+"/api/pilot/session",{method:"POST",headers:{origin,...(authorization?{authorization}:{})}}));
 const blocked=await post("null","Bearer "+token);assert.equal(blocked.status,403);assert.deepEqual(await blocked.json(),{error:"ORIGIN_DENIED"});assert.equal(calls,0);
 const noToken=await post(o);assert.equal(noToken.status,403);assert.deepEqual(await noToken.json(),{error:"ADMIN_REQUIRED",diagnostic:"PILOT_TOKEN_REQUIRED"});assert.equal(calls,0);
 const unavailable=await post(o,"Bearer "+token);assert.equal(unavailable.status,403);assert.deepEqual(await unavailable.json(),{error:"ADMIN_REQUIRED",diagnostic:"PILOT_AUTH_UNAVAILABLE"});
 stage="auth_rejected";const rejected=await post(o,"Bearer "+token);assert.deepEqual(await rejected.json(),{error:"ADMIN_REQUIRED",diagnostic:"PILOT_AUTH_REJECTED"});
 stage="auth_redirect";const redirected=await post(o,"Bearer "+token);assert.deepEqual(await redirected.json(),{error:"ADMIN_REQUIRED",diagnostic:"PILOT_AUTH_REDIRECT"});
 stage="db_error";const denied=await post(o,"Bearer "+token);assert.deepEqual(await denied.json(),{error:"ADMIN_REQUIRED",diagnostic:"PILOT_SESSION_REGISTER"});assert.equal(registered,0);
 stage="success";const accepted=await post(o,"Bearer "+token);assert.equal(accepted.status,200);assert.deepEqual(await accepted.json(),{authorized:true});assert.equal(registered,1);
 assert.equal((await post(o,"Bearer "+token)).status,200);assert.equal(registered,1);
 session.status="kicked";const kicked=await post(o,"Bearer "+token);assert.equal(kicked.status,403);assert.deepEqual(await kicked.json(),{error:"ADMIN_REQUIRED",diagnostic:"PILOT_SESSION_REVOKED"});assert.equal(registered,1);
});

test("default server fetch is called with the native global receiver and manual redirect mode",async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async function(url,opts){
   assert.equal(this,globalThis);assert.equal(opts.redirect,"manual");assert.equal(url,"https://abc.supabase.co/auth/v1/user");assert.ok(opts.signal instanceof AbortSignal);calls++;
   return new Response(null,{status:401});
  };
  const auth=createVaultAuthenticator({env:{SUPABASE_URL:"https://abc.supabase.co",SUPABASE_ANON_KEY:"anon",RPH_VAULT_ADMIN_EMAILS:"g-admin@moe-dl.edu.my"}});
  let reason;assert.equal(await auth(new Request(origin,{headers:{authorization:"Bearer synthetic.invalid.not-a-real-signature"}}),{onFailure:code=>reason=code}),null);
  assert.equal(reason,"PILOT_AUTH_REJECTED");assert.equal(calls,1);
 }finally{globalThis.fetch=original}
});

test("gate diagnostics preserve fixed codes and stages, but never arbitrary provider text",async()=>{
 let error=Error("PEDAGOGY_PAK21_NOT_EMBEDDED");error.requestStage="RESPONSE_RECEIVED";
 const f=fixture(async()=>{throw error});let s=await add(f.vault),id=s.providers[0].id;
 s=await f.vault.test(admin,{id,confirm:true,revision:s.revision});
 assert.equal(s.providers[0].test.code,"PEDAGOGY_PAK21_NOT_EMBEDDED");
 assert.equal(s.providers[0].test.requestStage,"RESPONSE_RECEIVED");
 assert.equal(s.providers[0].enabled,false);
 await assert.rejects(f.vault.setEnabled(admin,{id,enabled:true,revision:s.revision}),/TEST_REQUIRED/);
 f.advance();error=Error("SECRET_LEAK");error.requestStage=secret;
 s=await f.vault.test(admin,{id,confirm:true,revision:s.revision});
 assert.equal(s.providers[0].test.code,"QUALITY_OR_VALIDATION_FAILED");
 assert.equal(s.providers[0].test.requestStage,undefined);assert.ok(!JSON.stringify(s).includes(secret));
});

test("missing skills are reported before any provider request",async()=>{
 let network=0;
 const run=createVaultSmoke({loadCatalog:async()=>({activate:()=>({ok:false}),diagnostics:[]}),approvedEndpoints:DEFAULT_ENDPOINTS,fetcher:async()=>{network++;throw Error("must not call")}});
 await assert.rejects(run(input),e=>e.message==="REQUIRED_SKILL_MISSING"&&e.requestStage==="NOT_ATTEMPTED");
 assert.equal(network,0);
});

test("quota migration preserves attempts, independent pools and Malaysia midnight reset",async()=>{
 const f=fixture(undefined,DEFAULT_ENDPOINTS,{runGeneration:async()=>({status:"DRAFT_REVIEW_REQUIRED"}),runCurriculumSuggestion:async()=>({status:"CURRICULUM_SUGGESTION_REVIEW_REQUIRED",objective:"objective",criteria:"criteria"})}),v=f.vault;
 f.seed("pilot-generation-quota-v1",{day:"2027-01-01",used:3,lastAttempt:Date.parse("2027-01-01T14:58:00Z")});
 let s=await add(v),id=s.providers[0].id;
 assert.equal(s.quota.global.draft.remaining,17);assert.equal(s.quota.global.curriculum.remaining,5);assert.equal(s.quota.legacyDrafts,3);
 assert.equal(s.quota.resetAt,"2027-01-01T16:00:00.000Z");
 s=await v.test(admin,{id,confirm:true,revision:s.revision});s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision});s=await v.select(admin,{primary:id,revision:s.revision});
 const args={scope:{},revision:s.revision,confirm:true};
 let r=await v.suggestCurriculum(admin,args);assert.equal(r.used,1);assert.equal(r.limit,5);assert.equal(r.quota.global.draft.used,3);
 r=await v.generate(admin,args);assert.equal(r.used,4);assert.equal(r.limit,20);assert.equal(r.quota.providers[0].usage.draft.used,1);
 f.advance(60*60000);s=await v.list(admin);assert.equal(s.quota.global.draft.used,0);assert.equal(s.quota.global.curriculum.used,0);assert.equal(s.quota.legacyDrafts,0);assert.equal(s.quota.resetAt,"2027-01-02T16:00:00.000Z");
 r=await v.generate(admin,args);assert.equal(r.used,1);
});
test("quota policies bounded, provider-specific, atomic and not reset by changing provider",async()=>{
 let hits=0;const f=fixture(undefined,DEFAULT_ENDPOINTS,{runGeneration:async()=>{hits++;throw Error("AI_RATE_LIMITED")},runCurriculumSuggestion:async()=>({status:"CURRICULUM_SUGGESTION_REVIEW_REQUIRED",objective:"objective",criteria:"criteria"})}),v=f.vault;
 let s=await add(v),a=s.providers[0].id;s=await add(v,s.revision,{label:"B"});const b=s.providers[1].id;
 for(const id of [a,b]){s=await v.test(admin,{id,confirm:true,revision:s.revision});f.advance();s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision})}
 s=await v.select(admin,{primary:a,revision:s.revision});
 for(const limits of [{draftLimit:-1,suggestionLimit:1},{draftLimit:51,suggestionLimit:1},{draftLimit:1,suggestionLimit:21},{draftLimit:1.5,suggestionLimit:2},{draftLimit:"2",suggestionLimit:2},{inherit:true}])await assert.rejects(v.setQuota(admin,{...limits,revision:s.revision}),/INVALID_QUOTA/);
 const old=s.revision;s=await v.setQuota(admin,{draftLimit:2,suggestionLimit:1,revision:s.revision});
 await assert.rejects(v.setQuota(admin,{draftLimit:3,suggestionLimit:1,revision:old}),/REVISION_CONFLICT/);
 s=await v.setQuota(admin,{id:a,draftLimit:1,suggestionLimit:0,revision:s.revision});
 const infer=()=>({scope:{},confirm:true,revision:s.revision});
 await assert.rejects(v.suggestCurriculum(admin,infer()),/CURRICULUM_PROVIDER_LIMIT/);
 const outcomes=await Promise.allSettled([v.generate(admin,infer()),v.generate(admin,infer())]);assert.equal(hits,1);assert.deepEqual(outcomes.map(x=>x.reason.message).sort(),["AI_RATE_LIMITED","GENERATION_PROVIDER_LIMIT"]);
 f.advance();s=await v.select(admin,{primary:b,revision:s.revision});
 await assert.rejects(v.generate(admin,infer()),/AI_RATE_LIMITED/);assert.equal(hits,2);
 f.advance();await assert.rejects(v.generate(admin,infer()),/GENERATION_DAILY_LIMIT/);
 let r=await v.suggestCurriculum(admin,infer());assert.equal(r.used,1);assert.equal(r.quota.global.draft.remaining,0);
 f.advance();await assert.rejects(v.suggestCurriculum(admin,infer()),/CURRICULUM_DAILY_LIMIT/);
 s=await v.setQuota(admin,{id:a,inherit:true,revision:s.revision});assert.equal(s.quota.providers[0].configured,null);
 assert.equal(s.quota.global.draft.used,2);assert.equal(s.quota.providers[0].usage.draft.used,1);assert.equal(s.quota.providers[1].usage.draft.used,1);
 s=await v.remove(admin,{id:b,revision:s.revision});assert.equal(s.quota.global.draft.used,2);
});
test("quota write API validates admin, origin and exact inputs",async()=>{
 const {vault:v}=fixture();const h=createProviderManagerHandler({authenticate:async r=>r.headers.get("authorization")==="Bearer admin"?admin:teacher,vault:v,origin});
 const post=(body,overrides={})=>h(new Request(origin+"/api/ai/admin/providers",{method:"POST",headers:{origin,authorization:"Bearer admin","content-type":"application/json",...overrides},body:JSON.stringify({action:"quota",...body})}));
 const input={draftLimit:20,suggestionLimit:5,revision:0};
 assert.equal((await post(input,{authorization:"Bearer teacher"})).status,403);assert.equal((await post(input,{origin:"https://other.example"})).status,403);
 assert.equal((await post({...input,reset:true})).status,400);
 assert.equal((await post({...input,draftLimit:null})).status,400);
 const r=await post(input);assert.equal(r.status,200);assert.equal((await r.json()).quota.global.draft.limit,20);
});

test("smart request manager blocks concurrent inference, releases on completion/failure and applies 3 second start spacing",async()=>{
 let begin,end;const started=new Promise(r=>begin=r),wait=new Promise(r=>end=r);let hits=0;
 const f=fixture(undefined,DEFAULT_ENDPOINTS,{runGeneration:async()=>{hits++;if(hits===1){begin();await wait}if(hits===2)throw Error("AI_RATE_LIMITED");return {status:"DRAFT_REVIEW_REQUIRED"}},runCurriculumSuggestion:async()=>({status:"CURRICULUM_SUGGESTION_REVIEW_REQUIRED",objective:"objective",criteria:"criteria"})}),v=f.vault;
 let s=await add(v),id=s.providers[0].id;s=await v.test(admin,{id,confirm:true,revision:s.revision});s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision});s=await v.select(admin,{primary:id,revision:s.revision});
 const args={scope:{},revision:s.revision,confirm:true};
 const first=v.generate(admin,args);await started;f.advance(3000);
 assert.equal((await v.list(admin)).quota.requestBusy,true);
 assert.equal((await v.list(admin)).lastRequest.status,"RUNNING");
 assert.equal((await v.list({...admin,id:"admin-other"})).lastRequest,null);
 await assert.rejects(v.suggestCurriculum(admin,args),/GENERATION_BUSY/);assert.equal((await v.list(admin)).quota.global.curriculum.used,0);
 end();await first;assert.equal((await v.list(admin)).quota.requestBusy,false);assert.equal((await v.list(admin)).lastRequest.status,"SUCCEEDED");
 await assert.rejects(v.generate(admin,args),/AI_RATE_LIMITED/);assert.equal((await v.list(admin)).quota.requestBusy,false);assert.equal((await v.list(admin)).lastRequest.code,"AI_RATE_LIMITED");
 await assert.rejects(v.generate(admin,args),/GENERATION_COOLDOWN/);f.advance(2999);await assert.rejects(v.generate(admin,args),/GENERATION_COOLDOWN/);f.advance(1);
 await v.suggestCurriculum(admin,args);const immediate=await v.generate(admin,args);assert.equal(immediate.used,3);assert.equal(immediate.quota.global.curriculum.used,1);assert.equal(hits,3);
});
test("explicit tested fallback is per request, quota is charged to actual provider, no automatic failover",async()=>{
 const endpoints=[];const f=fixture(undefined,DEFAULT_ENDPOINTS,{runGeneration:async({endpoint})=>{endpoints.push(endpoint);if(endpoint===DEFAULT_ENDPOINTS[0])throw Error("AI_RATE_LIMITED");return {status:"DRAFT_REVIEW_REQUIRED"}}}),v=f.vault;
 let s=await add(v),a=s.providers[0].id;s=await add(v,s.revision,{endpoint:DEFAULT_ENDPOINTS[1],label:"Sandaran"});const b=s.providers[1].id;
 for(const id of [a,b]){s=await v.test(admin,{id,confirm:true,revision:s.revision});f.advance();s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision})}
 s=await v.select(admin,{primary:a,fallback:b,revision:s.revision});const args={scope:{},confirm:true,revision:s.revision};
 await assert.rejects(v.generate(admin,{...args,providerId:"not-selected"}),/GENERATION_PROVIDER_NOT_SELECTED/);assert.equal(endpoints.length,0);
 await assert.rejects(v.generate(admin,args),/AI_RATE_LIMITED/);assert.deepEqual(endpoints,[DEFAULT_ENDPOINTS[0]]);
 f.advance(3000);const r=await v.generate(admin,{...args,providerId:b});
 assert.equal(r.provider.id,b);assert.equal(r.quota.global.draft.used,2);assert.equal(r.quota.providers[0].usage.draft.used,1);assert.equal(r.quota.providers[1].usage.draft.used,1);assert.equal((await v.list(admin)).primary,a);
});
test("lease survives Malaysia midnight; stale completion cannot clear a successor lease",async()=>{
 let unblockStart,unblockEnd,secondStart,secondEnd;
 const started=new Promise(r=>unblockStart=r),wait=new Promise(r=>unblockEnd=r),start2=new Promise(r=>secondStart=r),wait2=new Promise(r=>secondEnd=r);let hits=0;
 const f=fixture(undefined,DEFAULT_ENDPOINTS,{runGeneration:async()=>{if(++hits===1){unblockStart();await wait}else{secondStart();await wait2}return {status:"DRAFT_REVIEW_REQUIRED"}}}),v=f.vault;
 let s=await add(v),id=s.providers[0].id;s=await v.test(admin,{id,confirm:true,revision:s.revision});s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision});s=await v.select(admin,{primary:id,revision:s.revision});
 f.advance(59*60000+59000);const args={scope:{},revision:s.revision,confirm:true};
 const first=v.generate(admin,args);const failed=assert.rejects(first,/GENERATION_LEASE_EXPIRED/);await started;
 f.advance(2000);assert.equal((await v.list(admin)).quota.requestBusy,true);assert.equal((await v.list(admin)).quota.global.draft.used,0);
 await assert.rejects(v.generate(admin,args),/GENERATION_BUSY/);
 f.advance(180000);const second=v.generate(admin,args);await start2;unblockEnd();await failed;assert.equal((await v.list(admin)).quota.requestBusy,true);
 secondEnd();await second;assert.equal((await v.list(admin)).quota.requestBusy,false);
});

test("minimal connection check uses one synthetic request and reports safe HTTP code",async()=>{
 let calls=0,status=200;
 const runner=createVaultSmoke({approvedEndpoints:DEFAULT_ENDPOINTS,loadCatalog:async()=>{throw Error("must not load skills")},fetcher:async(url,req)=>{
   calls++;assert.equal(req.redirect,"manual");const b=JSON.parse(req.body);assert.deepEqual(b.messages,[{role:"user",content:"Reply with OK."}]);assert.equal(b.max_tokens,32);assert.equal(b.response_format,undefined);
   return status===200?Response.json({choices:[{finish_reason:"stop",message:{content:"OK"}}]}):new Response(secret,{status});
 }});
 assert.deepEqual(await runner({...input,kind:"connection"}),{status:"CONNECTION_OK",httpStatus:200});
 status=422;await assert.rejects(runner({...input,kind:"connection"}),e=>e.message==="AI_PROVIDER_REJECTED"&&e.httpStatus===422&&e.requestStage==="RESPONSE_RECEIVED"&&!String(e).includes(secret));
 assert.equal(calls,2);
});
test("connection success never enables provider; compatibility mode must pass quality test",async()=>{
 const f=fixture(async p=>{assert.equal(p.format,"compatible");return {status:p.kind==="connection"?"CONNECTION_OK":"PASS_BOTH_GATES",httpStatus:200}}),v=f.vault;
 let s=await add(v,0,{format:"compatible"}),id=s.providers[0].id;
 s=await v.test(admin,{id,confirm:true,kind:"connection",revision:s.revision});
 assert.equal(s.providers[0].connectionTest.code,"CONNECTION_OK");assert.equal(s.providers[0].test,null);assert.equal(s.used,1);
 await assert.rejects(v.setEnabled(admin,{id,enabled:true,revision:s.revision}),/TEST_REQUIRED/);
 f.advance();s=await v.test(admin,{id,confirm:true,revision:s.revision});s=await v.setEnabled(admin,{id,enabled:true,revision:s.revision});s=await v.select(admin,{primary:id,revision:s.revision});
 f.advance();s=await v.test(admin,{id,confirm:true,kind:"connection",revision:s.revision});assert.equal(s.providers[0].enabled,true);assert.equal(s.primary,id);
 s=await v.save(admin,{id,label:"Provider",endpoint:input.endpoint,model:input.model,format:"standard",revision:s.revision});assert.equal(s.providers[0].test,null);assert.equal(s.providers[0].connectionTest,null);assert.equal(s.primary,null);
});

test("Xyrus Router base URL is normalized to one exact allowlisted HTTPS endpoint",async()=>{
 const base="https://ai.xyrusrouter.my.id/v1",endpoint=base+"/chat/completions";
 assert.equal(normalizeCustomEndpoint(base),endpoint);
 assert.equal(describeProviderEndpoint(base).canSave,false);
 const allowed=[...DEFAULT_ENDPOINTS,"https://je.jerouter.web.id/v1/chat/completions",endpoint],f=fixture(undefined,allowed);
 assert.equal(describeProviderEndpoint(base,{approvedEndpoints:allowed}).canSave,true);
 const s=await add(f.vault,0,{endpoint:base});
 assert.equal(s.providers[0].endpoint,endpoint);assert.equal(s.providers[0].enabled,false);
 assert.equal(f.calls,0);assert.ok(!JSON.stringify(s).includes(secret));
 await assert.rejects(add(f.vault,s.revision,{endpoint:"https://ai.xyrusrouter.my.id/v2"}),/AI_ENDPOINT_NOT_APPROVED/);
});

test("split test budgets migrate legacy usage, preserve gates and reset independently",async()=>{
 const f=fixture(async({kind})=>({status:kind==="connection"?"CONNECTION_OK":"PASS_BOTH_GATES"})),v=f.vault;
 f.seed("provider-vault-v1",{revision:0,day:"2027-01-01",used:5,providers:[],primary:null,fallback:null,lastAttempt:0});
 let s=await add(v);const id=s.providers[0].id;
 assert.equal(s.tests.legacyUsed,5);
 for(const k of ["connection","quality"])assert.equal(s.tests[k].remaining,10);
 s=await v.setTestQuota(admin,{connection:1,quality:2,revision:s.revision});
 const run=kind=>v.test(admin,{kind,id,confirm:true,revision:s.revision});
 s=await run("connection");
 await assert.rejects(v.setEnabled(admin,{id,enabled:true,revision:s.revision}),/TEST_REQUIRED/);
 f.advance(4999);await assert.rejects(run("quality"),/TEST_COOLDOWN/);
 f.advance(1);await assert.rejects(run("connection"),/TEST_DAILY_LIMIT/);
 s=await run("quality");assert.equal(s.tests.quality.remaining,1);
 const saved=s;
 await assert.rejects(v.setTestQuota(admin,{reset:"quality",revision:s.revision}),/INVALID_QUOTA/);
 await assert.rejects(v.setTestQuota(admin,{reset:"quality",confirm:true,revision:0}),/REVISION_CONFLICT/);
 s=await v.setTestQuota(admin,{reset:"quality",confirm:true,revision:s.revision});
 assert.equal(s.tests.quality.remaining,2);assert.equal(s.tests.connection.remaining,0);
 assert.deepEqual(s.providers,saved.providers);assert.deepEqual(s.quota,saved.quota);
 await assert.rejects(run("quality"),/TEST_COOLDOWN/);
 f.advance(3600000);s=await v.list(admin);
 assert.equal(s.tests.connection.remaining,1);assert.equal(s.tests.quality.remaining,2);assert.equal(s.tests.legacyUsed,0);
 assert.equal(f.calls,2);
});
test("test quota API enforces admin, origin, bounds and reset scope",async()=>{
 const {vault}=fixture(),h=createProviderManagerHandler({authenticate:async r=>r.headers.get("authorization")==="Bearer admin"?admin:teacher,vault,origin});
 const post=(body,headers={})=>h(new Request(origin+"/api/ai/admin/providers",{method:"POST",headers:{origin,authorization:"Bearer admin","content-type":"application/json",...headers},body:JSON.stringify({action:"testQuota",revision:0,...body})}));
 const limits={connection:0,quality:50};
 assert.equal((await post(limits,{authorization:"Bearer teacher"})).status,403);
 assert.equal((await post(limits,{origin:"https://other.example"})).status,403);
 for(const body of [{reset:"draft",confirm:true},{...limits,quality:51},{...limits,connection:-1},{...limits,quality:0.5},{...limits,draftLimit:5},{...limits,reset:"quality",confirm:true}])assert.equal((await post(body)).status,400);
 assert.equal((await post(limits)).status,200);
});
