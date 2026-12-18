// Only the public Supabase client settings are fetched. No provider secret or school record is read.
import {mountGeneration} from "./generation.mjs";
import {createClient} from "@supabase/supabase-js";
import {createProviderManagerAPI,mountProviderManager} from "../../ai-provider-manager-client.mjs";
const $=id=>document.getElementById(id);
const login=$("login"),logout=$("logout"),manager=$("manager"),root=$("provider-root"),status=$("auth-status");
const say=msg=>{status.textContent=msg};
let sb=null,session=null,epoch=0;
const generation=$("generation"),generationRoot=$("generation-root");
const hide=()=>{manager.hidden=true;root.replaceChildren();generation.hidden=true;generationRoot.replaceChildren()};
async function connect(current){
  const n=++epoch;session=current;hide();login.hidden=!!current;logout.hidden=!current;
  if(!current){say("Log masuk menggunakan akaun DELIMa pentadbir.");return}
  say("Menyemak hak pentadbir dan sesi DELIMa…");
  try{
    const checked=await fetch("/api/pilot/session",{method:"POST",headers:{authorization:"Bearer "+current.access_token},credentials:"omit",cache:"no-store",redirect:"error",mode:"cors",referrerPolicy:"strict-origin"});
    if(n!==epoch)return;
    if(!checked.ok){const response=await checked.json().catch(()=>({}));const code=response.diagnostic??response.error;throw Error(typeof code==="string"&&/^(?:ORIGIN_DENIED|ADMIN_REQUIRED|VAULT_UNAVAILABLE|PILOT_[A-Z_]{1,40})$/.test(code)?code:"PILOT_CONNECTION");}
    const api=createProviderManagerAPI({apiURL:location.origin+"/api/ai/admin/providers",getAccessToken:async()=>{const {data,error}=await sb.auth.getSession();return error?null:data.session?.access_token??null}});
    manager.hidden=false;say("Akaun disahkan. API key tidak akan dipaparkan semula.");
    const refreshUsage=await mountProviderManager(root,{api});
    if(n!==epoch)return;
    generation.hidden=false;
    mountGeneration(generationRoot,{getAccessToken:async()=>{const {data,error}=await sb.auth.getSession();return error?null:data.session?.access_token??null},isCurrent:()=>n===epoch,refreshUsage});
  }catch(error){if(n===epoch){hide();const code=/^(?:ORIGIN_DENIED|ADMIN_REQUIRED|VAULT_UNAVAILABLE|PILOT_[A-Z_]{1,40})$/.test(error?.message??"")?error.message:"PILOT_CONNECTION";say("Akses ditolak atau sesi DELIMa tidak aktif. Log keluar dan log masuk menggunakan akaun pentadbir yang diluluskan. Kod semakan: "+code+".");}}
}
try{
  const response=await fetch("/api/pilot/config",{cache:"no-store",credentials:"omit",redirect:"error"});
  if(!response.ok)throw Error("PILOT_UNAVAILABLE");
  const config=await response.json();
  if(config.redirectTo!==location.origin+"/"||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.supabaseUrl))throw Error("PILOT_URL_INVALID");
  sb=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{flowType:"pkce",detectSessionInUrl:true,persistSession:true,autoRefreshToken:true,storageKey:"rph-hub-ai-vault-pilot-auth"}});
  login.disabled=false;
  login.onclick=async()=>{login.disabled=true;say("Membuka log masuk Google DELIMa…");const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:config.redirectTo,queryParams:{prompt:"select_account"}}});if(error){login.disabled=false;say("Gagal membuka log masuk DELIMa. Sila cuba semula.")}};
  logout.onclick=async()=>{hide();++epoch;session=null;await sb.auth.signOut({scope:"local"});login.hidden=false;login.disabled=false;logout.hidden=true;say("Telah log keluar.");};
  // Run outside the SDK listener to avoid awaiting Supabase operations in its lock.
  sb.auth.onAuthStateChange((event,current)=>{
    if(event==="SIGNED_OUT")setTimeout(()=>connect(null),0);
    else if((event==="INITIAL_SESSION"||event==="SIGNED_IN")&&current)setTimeout(()=>{if(current.user.id!==session?.user?.id)connect(current)},0);
  });
  const {data,error}=await sb.auth.getSession();if(error)throw Error("SESSION_FAILED");
  if(!session)await connect(data.session);
}catch{hide();say("Backend pilot belum tersedia atau konfigurasi belum lengkap. Jangan masukkan API key di mana-mana halaman simulasi.");}
