// Serve a standalone, authenticated admin pilot. Never expose school records or secret bindings.
import {createPilotGenerationHandler} from "./ai-pilot-generation-http.mjs";
import {createVaultAuthenticator,createProviderManagerHandler} from "./ai-provider-manager-http.mjs";
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
export function isPublicSupabaseKey(key){
  if(typeof key!=="string")return false;
  if(/^sb_publishable_[A-Za-z0-9_-]{15,500}$/.test(key))return true;
  try{
    const parts=key.split(".");if(parts.length!==3||!parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p)))return false;
    const claims=JSON.parse(atob(parts[1].replace(/-/g,"+").replace(/_/g,"/")));
    return claims.role==="anon";
  }catch{return false}
}
const verifiedOrigin=value=>typeof value==="string"&&/^https:\/\/rph-hub-ai-provider-vault-pilot\.[a-z0-9-]+\.workers\.dev$/.test(value);
export function createPilotPortalHandler({env,vault,fetcher=(...args)=>globalThis.fetch(...args),clock=Date.now}){
  const origin=env.RPH_PROVIDER_PORTAL_ORIGIN;
  if(!verifiedOrigin(origin)||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.SUPABASE_URL??"")||!isPublicSupabaseKey(env.SUPABASE_ANON_KEY))throw Error("PORTAL_CONFIG_INVALID");
  const authenticate=createVaultAuthenticator({env,fetcher,clock});
  const register=createVaultAuthenticator({env,fetcher,registerFreshSession:true,clock});
  const manager=createProviderManagerHandler({authenticate,vault,origin});
  const generation=createPilotGenerationHandler({env,vault,authenticate,origin,fetcher});
  const secureHeaders=response=>{
    const headers=new Headers(response.headers);
    headers.set("cache-control","no-store");
    headers.set("x-content-type-options","nosniff");
    headers.set("x-frame-options","DENY");
    // Origin-only referrer prevents authentication codes/paths from leaking while
    // avoiding null Origin on browsers that suppress Origin under no-referrer.
    headers.set("referrer-policy","strict-origin");
    headers.set("permissions-policy","camera=(), microphone=(), geolocation=()");
    headers.set("x-robots-tag","noindex, nofollow");
    headers.set("content-security-policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' "+env.SUPABASE_URL+"; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    return new Response(response.body,{status:response.status,headers});
  };
  return async request=>{
    const url=new URL(request.url);
    if(url.origin!==origin)return json({error:"ORIGIN_DENIED"},403);
    if(env.RPH_PROVIDER_VAULT_ENABLED!=="1")return json({error:"VAULT_UNAVAILABLE"},503);
    if(url.pathname==="/api/ai/admin/providers")return manager(request);
    if(url.pathname==="/api/pilot/generation")return generation(request);
    if(url.pathname==="/api/pilot/config"&&request.method==="GET"){
      // These are the public Supabase client settings only, not the vault secrets.
      return secureHeaders(json({supabaseUrl:env.SUPABASE_URL,supabaseAnonKey:env.SUPABASE_ANON_KEY,redirectTo:origin+"/"}));
    }
    if(url.pathname==="/api/pilot/session"&&request.method==="POST"){
      if(request.headers.get("origin")!==origin)return json({error:"ORIGIN_DENIED"},403);
      let diagnostic=null;
      const actor=await register(request,{onFailure:code=>{diagnostic=code}}).catch(()=>null);
      // Fixed, non-sensitive codes only. No user data, tokens, endpoint response or secret values.
      return actor?.authorized?json({authorized:true}):json({error:"ADMIN_REQUIRED",...(diagnostic?{diagnostic}:{})},403);
    }
    if(request.method==="GET"&&["/","/index.html","/pilot.js","/pilot.css"].includes(url.pathname)&&env.ASSETS?.fetch){
      return secureHeaders(await env.ASSETS.fetch(request));
    }
    return json({error:"NOT_FOUND"},404);
  };
}
