// Authentication is resolved from the Supabase server, not browser-asserted roles.
const emailPattern=/^g-[a-z0-9._-]+@moe-dl\.edu\.my$/;
export function createVaultAuthenticator({env,fetcher=(...args)=>globalThis.fetch(...args),registerFreshSession=false,clock=Date.now}){
  const base=String(env.SUPABASE_URL??"").replace(/\/$/,"");
  const allowed=String(env.RPH_VAULT_ADMIN_EMAILS??"").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean);
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)||!env.SUPABASE_ANON_KEY||!allowed.length||!allowed.every(e=>emailPattern.test(e)))throw Error("AUTH_CONFIG_INVALID");
  return async (request,{onFailure=()=>{}}={})=>{
    const deny=code=>{onFailure(code);return null};
    const auth=request.headers.get("authorization")??"";
    if(!/^Bearer [A-Za-z0-9._-]{20,16000}$/.test(auth))return deny("PILOT_TOKEN_REQUIRED");
    const headers={authorization:auth,apikey:env.SUPABASE_ANON_KEY,accept:"application/json"};
    const requestSupabase=async(path,init,consume)=>{
      // Use the standard AbortController instead of relying on runtime-specific timeout helpers.
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
      try{return await consume(await fetcher(base+path,{...init,redirect:"manual",signal:controller.signal}))}
      finally{clearTimeout(timer)}
    };
    const read=async path=>requestSupabase(path,{headers},async r=>{
      // Manual mode never follows a redirect, including on runtimes that do not support redirect:error.
      // The exact trusted Supabase origin is the only possible credential destination.
      if(r.status>=300&&r.status<400)throw Error("PILOT_AUTH_REDIRECT");
      if(r.status===401||r.status===403||r.status===400)throw Error("PILOT_AUTH_REJECTED");
      if(!r.ok)throw Error("PILOT_AUTH_HTTP");
      return r.json();
    });
    let user;try{user=await read("/auth/v1/user")}catch(error){
      if(["PILOT_AUTH_REDIRECT","PILOT_AUTH_REJECTED","PILOT_AUTH_HTTP"].includes(error?.message))return deny(error.message);
      if(error?.name==="AbortError"||error?.name==="TimeoutError")return deny("PILOT_AUTH_TIMEOUT");
      if(/illegal invocation/i.test(error?.message??""))return deny("PILOT_AUTH_RUNTIME_BINDING");
      if(/(?:DNS|hostname|resolve host)/i.test(error?.message??""))return deny("PILOT_AUTH_DNS");
      if(/(?:SSL|TLS|certificate)/i.test(error?.message??""))return deny("PILOT_AUTH_TLS");
      return deny("PILOT_AUTH_UNAVAILABLE");
    }
    const email=user?.email?.toLowerCase(),id=user?.id;
    if(!emailPattern.test(email??"")||!allowed.includes(email)||!user.email_confirmed_at||!(/^[a-f0-9-]{36}$/i.test(id??"")))return deny("PILOT_ADMIN_REQUIRED");
    const segment=auth.slice(7).split(".")[1];
    let claims;try{claims=JSON.parse(atob(segment.replace(/-/g,"+").replace(/_/g,"/")))}catch{return deny("PILOT_TOKEN_INVALID")}
    if(!/^[a-f0-9-]{36}$/i.test(claims.session_id??""))return deny("PILOT_TOKEN_INVALID");
    let access,profiles,sessions;try{[access,profiles,sessions]=await Promise.all([
      read("/rest/v1/authorized_users?select=email,status,role,user_id&email=eq."+encodeURIComponent(email)),
      read("/rest/v1/profiles?select=user_id,role,access_status,force_logout_at,full_name,delima_id&user_id=eq."+encodeURIComponent(id)),
      read("/rest/v1/login_sessions?select=session_id,user_id,status,login_at&session_id=eq."+encodeURIComponent(claims.session_id))
    ])}catch{return deny("PILOT_ACCESS_LOOKUP")}
    if(!Array.isArray(access)||access.length!==1||!Array.isArray(profiles)||profiles.length!==1)return deny("PILOT_ADMIN_REQUIRED");
    const a=access[0],p=profiles[0];
    if(a.email!==email||a.status!=="allowed"||a.role!=="admin"||a.user_id!==id||p.user_id!==id||p.role!=="admin"||p.access_status==="blocked")return deny("PILOT_ADMIN_REQUIRED");
    if(!Array.isArray(sessions)||sessions.length>1)return deny("PILOT_SESSION_INVALID");
    let session=sessions[0];
    if(!session&&registerFreshSession){
      // Only a freshly authenticated, allowlisted admin may register a new pilot session.
      // Never upsert, resurrect or replace a kicked/blocked/ended session.
      const now=clock(),issued=claims.iat*1000,signed=Date.parse(user.last_sign_in_at??"");
      if(!Number.isFinite(issued)||!Number.isFinite(signed)||Math.abs(now-issued)>300000||Math.abs(now-signed)>300000||Math.abs(issued-signed)>300000)return deny("PILOT_FRESH_LOGIN_REQUIRED");
      if(p.force_logout_at&&(!Number.isFinite(Date.parse(p.force_logout_at))||issued<=Date.parse(p.force_logout_at)))return deny("PILOT_SESSION_REVOKED");
      const row={session_id:claims.session_id,user_id:id,email,delima_id:email.split("@")[0],full_name:String(p.full_name??"").slice(0,300),login_at:new Date(issued).toISOString(),last_seen_at:new Date(now).toISOString(),status:"active",user_agent:(request.headers.get("user-agent")??"").slice(0,500),platform:"RPH Hub AI pilot"};
      try{
        const created=await requestSupabase("/rest/v1/login_sessions",{method:"POST",headers:{...headers,"content-type":"application/json",prefer:"return=representation"},body:JSON.stringify(row)},async r=>{if(!r.ok)throw Error("PILOT_SESSION_REGISTER");return r.json()});if(!Array.isArray(created)||created.length!==1)return deny("PILOT_SESSION_REGISTER");session=created[0];
      }catch{return deny("PILOT_SESSION_REGISTER")}
    }
    if(!session)return deny("PILOT_FRESH_LOGIN_REQUIRED");
    if(session.session_id!==claims.session_id||session.user_id!==id||session.status!=="active"||!Number.isFinite(Date.parse(session.login_at)))return deny("PILOT_SESSION_REVOKED");
    // Both the original session and the verified JWT must postdate a forced logout.
    if(p.force_logout_at){
      if(!Number.isFinite(claims.iat)||!Number.isFinite(Date.parse(p.force_logout_at))||Math.min(claims.iat*1000,Date.parse(session.login_at))<=Date.parse(p.force_logout_at))return deny("PILOT_SESSION_REVOKED");
    }
    return {id,role:"admin",authorized:true};
  };
}
const errors={ADMIN_REQUIRED:403,REVISION_CONFLICT:409,INVALID_PROVIDER:400,INVALID_QUOTA:400,PROVIDER_NOT_FOUND:404,PROVIDER_LIMIT:409,AI_ENDPOINT_NOT_APPROVED:422,NEW_KEY_REQUIRED:422,TEST_REQUIRED:422,TEST_CONFIRM_REQUIRED:400,TEST_DAILY_LIMIT:429,TEST_COOLDOWN:429,VAULT_DECRYPT_FAILED:503,INVALID_BODY:400,BODY_TOO_LARGE:413};
export async function readBody(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers.get("content-type")??""))throw Error("INVALID_BODY");
  const reader=req.body?.getReader();if(!reader)throw Error("INVALID_BODY");
  let n=0;const chunks=[];while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>12000){await reader.cancel();throw Error("BODY_TOO_LARGE")}chunks.push(value)}
  const bytes=new Uint8Array(n);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.byteLength}
  try{const b=JSON.parse(new TextDecoder().decode(bytes));if(!b||typeof b!=="object"||Array.isArray(b))throw Error();return b}catch{throw Error("INVALID_BODY")}
}
export function createProviderManagerHandler({authenticate,vault,origin}){
  if(typeof authenticate!=="function"||!vault||!/^https:\/\/[a-z0-9.-]+$/.test(origin??""))throw Error("HTTP_CONFIG_INVALID");
  return async req=>{
    const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","vary":"Origin","x-content-type-options":"nosniff"};
    if(req.headers.get("origin")===origin)headers["access-control-allow-origin"]=origin;
    const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers});
    if(new URL(req.url).pathname!=="/api/ai/admin/providers")return json({error:"NOT_FOUND"},404);
    // Browsers omit Origin on same-origin GET. Keep exact Origin for every write,
    // and allow missing Origin only for GET to the exact trusted origin with bearer auth.
    const supplied=req.headers.get("origin"),sameOriginRead=req.method==="GET"&&!supplied&&new URL(req.url).origin===origin;
    if(supplied!==origin&&!sameOriginRead)return json({error:"ORIGIN_DENIED"},403);
    if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,"access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"authorization, content-type","access-control-max-age":"300"}});
    if(!["GET","POST"].includes(req.method))return json({error:"METHOD_NOT_ALLOWED"},405);
    const actor=await authenticate(req).catch(()=>null);
    if(!actor?.authorized||actor.role!=="admin")return json({error:"ADMIN_REQUIRED"},403);
    try{
      if(req.method==="GET")return json(await vault.list(actor));
      const {action,...body}=await readBody(req);
      const fields={testQuota:["connection","quality","reset","confirm","revision"],quota:["id","draftLimit","suggestionLimit","inherit","revision"],save:["id","label","endpoint","model","apiKey","format","revision"],test:["id","confirm","kind","revision"],enable:["id","enabled","revision"],remove:["id","revision"],select:["primary","fallback","revision"]};
      if(!Object.hasOwn(fields,action)||!Object.keys(body).every(k=>fields[action].includes(k)))throw Error("INVALID_BODY");
      const method={testQuota:"setTestQuota",quota:"setQuota",save:"save",test:"test",enable:"setEnabled",remove:"remove",select:"select"}[action];
      return json(await vault[method](actor,body));
    }catch(e){return Object.hasOwn(errors,e?.message)?json({error:e.message},errors[e.message]):json({error:"VAULT_FAILED"},500)}
  };
}
