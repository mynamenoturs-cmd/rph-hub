// Authentication is resolved from the Supabase server, not browser-asserted roles.
const emailPattern=/^g-[a-z0-9._-]+@moe-dl\.edu\.my$/;
export function createVaultAuthenticator({env,fetcher=globalThis.fetch}){
  const base=String(env.SUPABASE_URL??"").replace(/\/$/,"");
  const allowed=String(env.RPH_VAULT_ADMIN_EMAILS??"").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean);
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)||!env.SUPABASE_ANON_KEY||!allowed.length||!allowed.every(e=>emailPattern.test(e)))throw Error("AUTH_CONFIG_INVALID");
  return async request=>{
    const auth=request.headers.get("authorization")??"";
    if(!/^Bearer [A-Za-z0-9._-]{20,16000}$/.test(auth))return null;
    const headers={authorization:auth,apikey:env.SUPABASE_ANON_KEY,accept:"application/json"};
    const read=async path=>{
      const r=await fetcher(base+path,{headers,redirect:"error",signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw Error("AUTH_REJECTED");return r.json();
    };
    const user=await read("/auth/v1/user");
    const email=user?.email?.toLowerCase(),id=user?.id;
    if(!emailPattern.test(email??"")||!allowed.includes(email)||!user.email_confirmed_at||!(/^[a-f0-9-]{36}$/i.test(id??"")))return null;
    const segment=auth.slice(7).split(".")[1];
    const claims=JSON.parse(atob(segment.replace(/-/g,"+").replace(/_/g,"/")));
    if(!/^[a-f0-9-]{36}$/i.test(claims.session_id??""))return null;
    const [access,profiles,sessions]=await Promise.all([
      read("/rest/v1/authorized_users?select=email,status,role,user_id&email=eq."+encodeURIComponent(email)),
      read("/rest/v1/profiles?select=user_id,role,access_status,force_logout_at&user_id=eq."+encodeURIComponent(id)),
      read("/rest/v1/login_sessions?select=session_id,user_id,status,login_at&session_id=eq."+encodeURIComponent(claims.session_id))
    ]);
    if(!Array.isArray(access)||access.length!==1||!Array.isArray(profiles)||profiles.length!==1)return null;
    const a=access[0],p=profiles[0];
    if(a.email!==email||a.status!=="allowed"||a.role!=="admin"||a.user_id!==id||p.user_id!==id||p.role!=="admin"||p.access_status==="blocked")return null;
    if(!Array.isArray(sessions)||sessions.length!==1)return null;
    const session=sessions[0];
    if(session.session_id!==claims.session_id||session.user_id!==id||session.status!=="active"||!Number.isFinite(Date.parse(session.login_at)))return null;
    // Both the original session and the verified JWT must postdate a forced logout.
    if(p.force_logout_at){
      if(!Number.isFinite(claims.iat)||!Number.isFinite(Date.parse(p.force_logout_at))||Math.min(claims.iat*1000,Date.parse(session.login_at))<=Date.parse(p.force_logout_at))return null;
    }
    return {id,role:"admin",authorized:true};
  };
}
const errors={ADMIN_REQUIRED:403,REVISION_CONFLICT:409,INVALID_PROVIDER:400,PROVIDER_NOT_FOUND:404,PROVIDER_LIMIT:409,AI_ENDPOINT_NOT_APPROVED:422,NEW_KEY_REQUIRED:422,TEST_REQUIRED:422,TEST_CONFIRM_REQUIRED:400,TEST_DAILY_LIMIT:429,TEST_COOLDOWN:429,VAULT_DECRYPT_FAILED:503,INVALID_BODY:400,BODY_TOO_LARGE:413};
async function readBody(req){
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
    if(req.headers.get("origin")!==origin)return json({error:"ORIGIN_DENIED"},403);
    if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,"access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"authorization, content-type","access-control-max-age":"300"}});
    if(!["GET","POST"].includes(req.method))return json({error:"METHOD_NOT_ALLOWED"},405);
    const actor=await authenticate(req).catch(()=>null);
    if(!actor?.authorized||actor.role!=="admin")return json({error:"ADMIN_REQUIRED"},403);
    try{
      if(req.method==="GET")return json(await vault.list(actor));
      const {action,...body}=await readBody(req);
      const fields={save:["id","label","endpoint","model","apiKey","revision"],test:["id","confirm","revision"],enable:["id","enabled","revision"],remove:["id","revision"],select:["primary","fallback","revision"]};
      if(!Object.hasOwn(fields,action)||!Object.keys(body).every(k=>fields[action].includes(k)))throw Error("INVALID_BODY");
      const method={save:"save",test:"test",enable:"setEnabled",remove:"remove",select:"select"}[action];
      return json(await vault[method](actor,body));
    }catch(e){return Object.hasOwn(errors,e?.message)?json({error:e.message},errors[e.message]):json({error:"VAULT_FAILED"},500)}
  };
}
