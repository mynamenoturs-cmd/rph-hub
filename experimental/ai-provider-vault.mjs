// Pilot-only credential vault. No HTTP exposure and no browser imports.
// The storage transaction must be atomic, including concurrent requests.
import {normalizeCustomEndpoint,validCustomProviderCredentials} from "./ai-custom-provider.mjs";
export const DEFAULT_ENDPOINTS=Object.freeze([
  "https://api.openai.com/v1/chat/completions",
  "https://api.deepseek.com/chat/completions",
  "https://api.deepseek.com/v1/chat/completions",
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  "https://openrouter.ai/api/v1/chat/completions"
]);
const fail=(ok,code)=>{if(!ok)throw Error(code)};
const validId=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const enc=new TextEncoder(),dec=new TextDecoder();
const bytesToHex=v=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,"0")).join("");
const hexToBytes=v=>Uint8Array.from(v.match(/../g),x=>parseInt(x,16));
const stateKey="provider-vault-v1";
const blank=()=>({revision:0,providers:[],primary:null,fallback:null,day:"",used:0,lastAttempt:0});
export const TEST_LIMIT=5;
const publicProvider=p=>({id:p.id,label:p.label,endpoint:p.endpoint,model:p.model,revision:p.revision,hasKey:true,enabled:p.enabled,test:p.test});
const cleanTestError=e=>["AI_PROVIDER_UNAVAILABLE","AI_PROVIDER_REDIRECT_BLOCKED","AI_RATE_LIMITED","AI_PROVIDER_AUTH_FAILED","AI_PROVIDER_REJECTED","AI_RESPONSE_TOO_LARGE","AI_RESPONSE_INVALID_JSON","AI_RESPONSE_INCOMPLETE"].includes(e?.message)?e.message:"QUALITY_OR_VALIDATION_FAILED";
export function createProviderVault({transaction,masterKey,approvedEndpoints=DEFAULT_ENDPOINTS,runTest,clock=Date.now,cryptoImpl=globalThis.crypto,namespace="rph-hub-pilot"}={}){
  fail(typeof transaction==="function"&&typeof runTest==="function"&&cryptoImpl?.subtle&&typeof masterKey==="string"&&/^[a-fA-F0-9]{64}$/.test(masterKey)&&validId(namespace),"VAULT_CONFIG_INVALID");
  fail(Array.isArray(approvedEndpoints)&&approvedEndpoints.length>0&&approvedEndpoints.every(e=>normalizeCustomEndpoint(e)===e),"VAULT_CONFIG_INVALID");
  const key=cryptoImpl.subtle.importKey("raw",hexToBytes(masterKey),"AES-GCM",false,["encrypt","decrypt"]);
  const get=async tx=>(await tx.get(stateKey))??blank();
  const save=async(tx,s)=>{s.revision++;await tx.put(stateKey,s)};
  const date=now=>new Date(now+8*3600000).toISOString().slice(0,10);
  const view=s=>({revision:s.revision,providers:s.providers.map(publicProvider),primary:s.primary,fallback:s.fallback,approvedEndpoints:[...approvedEndpoints],limit:TEST_LIMIT,used:s.day===date(clock())?s.used:0});
  const admin=a=>fail(a?.authorized===true&&a.role==="admin"&&validId(a.id),"ADMIN_REQUIRED");
  const revision=(s,n)=>fail(Number.isInteger(n)&&s.revision===n,"REVISION_CONFLICT");
  const find=(s,id)=>{fail(validId(id),"INVALID_PROVIDER");const p=s.providers.find(p=>p.id===id);fail(p,"PROVIDER_NOT_FOUND");return p};
  const unselect=(s,id)=>{if(s.primary===id){s.primary=null;s.fallback=null}if(s.fallback===id)s.fallback=null};
  const eligible=p=>p.enabled===true&&p.test?.status==="PASS"&&p.test.configRevision===p.revision&&approvedEndpoints.includes(p.endpoint);
  const aad=p=>enc.encode(JSON.stringify([namespace,p.id,p.revision,p.endpoint,p.model]));
  async function seal(p,secret){
    const iv=cryptoImpl.getRandomValues(new Uint8Array(12));
    const encrypted=await cryptoImpl.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(p),tagLength:128},await key,enc.encode(secret));
    return {iv:bytesToHex(iv),ciphertext:bytesToHex(encrypted)};
  }
  async function open(p){
    try{return dec.decode(await cryptoImpl.subtle.decrypt({name:"AES-GCM",iv:hexToBytes(p.secret.iv),additionalData:aad(p),tagLength:128},await key,hexToBytes(p.secret.ciphertext)))}
    catch{throw Error("VAULT_DECRYPT_FAILED")}
  }
  return {
    async list(actor){admin(actor);return transaction(async tx=>view(await get(tx)))},
    async save(actor,input){
      admin(actor);
      const {id,label,model,endpoint,apiKey,revision:expected}=input??{};
      fail(id==null||validId(id),"INVALID_PROVIDER");
      fail(typeof label==="string"&&label.trim().length>=1&&label.trim().length<=60&&typeof model==="string"&&validCustomProviderCredentials(model,"placeholder"),"INVALID_PROVIDER");
      const normalized=normalizeCustomEndpoint(endpoint);
      fail(approvedEndpoints.includes(normalized),"AI_ENDPOINT_NOT_APPROVED");
      fail(apiKey===undefined||validCustomProviderCredentials(model,apiKey),"INVALID_PROVIDER");
      return transaction(async tx=>{
        const s=await get(tx);revision(s,expected);
        const old=id==null?null:find(s,id);
        fail(old||s.providers.length<8,"PROVIDER_LIMIT");
        fail(apiKey!==undefined||(old&&old.endpoint===normalized),"NEW_KEY_REQUIRED");
        const secret=apiKey??await open(old);
        const p={id:old?.id??cryptoImpl.randomUUID(),label:label.trim(),model,endpoint:normalized,revision:(old?.revision??0)+1,enabled:false,test:null};
        p.secret=await seal(p,secret);
        if(old){s.providers[s.providers.indexOf(old)]=p;unselect(s,p.id)}else s.providers.push(p);
        await save(tx,s);return view(s);
      });
    },
    async setEnabled(actor,{id,enabled,revision:expected}={}){
      admin(actor);fail(typeof enabled==="boolean","INVALID_PROVIDER");
      return transaction(async tx=>{
        const s=await get(tx);revision(s,expected);const p=find(s,id);
        if(enabled)fail(p.test?.status==="PASS"&&p.test.configRevision===p.revision&&approvedEndpoints.includes(p.endpoint),"TEST_REQUIRED");
        p.enabled=enabled;if(!enabled)unselect(s,id);
        await save(tx,s);return view(s);
      });
    },
    async remove(actor,{id,revision:expected}={}){
      admin(actor);return transaction(async tx=>{const s=await get(tx);revision(s,expected);const p=find(s,id);s.providers.splice(s.providers.indexOf(p),1);unselect(s,id);await save(tx,s);return view(s)});
    },
    async select(actor,{primary=null,fallback=null,revision:expected}={}){
      admin(actor);return transaction(async tx=>{
        const s=await get(tx);revision(s,expected);
        fail((primary===null&&fallback===null)||(primary!==null&&eligible(find(s,primary))&&(fallback===null||fallback!==primary&&eligible(find(s,fallback)))),"TEST_REQUIRED");
        s.primary=primary;s.fallback=fallback;await save(tx,s);return view(s);
      });
    },
    async test(actor,{id,confirm,revision:expected}={}){
      admin(actor);fail(confirm===true,"TEST_CONFIRM_REQUIRED");
      // Reserve quota before network I/O; failed and interrupted attempts also count.
      const reserved=await transaction(async tx=>{
        const s=await get(tx);revision(s,expected);const p=find(s,id);const now=clock(),day=date(now);
        fail(approvedEndpoints.includes(p.endpoint),"AI_ENDPOINT_NOT_APPROVED");
        if(s.day!==day){s.day=day;s.used=0}
        fail(s.used<TEST_LIMIT,"TEST_DAILY_LIMIT");
        fail(!s.lastAttempt||now-s.lastAttempt>=60000,"TEST_COOLDOWN");
        const attempt=cryptoImpl.randomUUID();
        s.used++;s.lastAttempt=now;p.enabled=false;unselect(s,id);
        p.test={status:"RUNNING",configRevision:p.revision,attempt,at:new Date(now).toISOString()};
        await save(tx,s);return structuredClone(p);
      });
      let result;
      try{
        const apiKey=await open(reserved);
        const outcome=await runTest({endpoint:reserved.endpoint,model:reserved.model,apiKey});
        fail(outcome?.status==="PASS_BOTH_GATES","QUALITY_OR_VALIDATION_FAILED");
        result={status:"PASS",code:"PASS_BOTH_GATES"};
      }catch(e){result={status:"FAIL",code:cleanTestError(e)}}
      return transaction(async tx=>{
        const s=await get(tx);const p=s.providers.find(p=>p.id===id);
        // Never approve a replaced, removed, or concurrently retested configuration.
        if(p?.revision===reserved.revision&&p.test?.attempt===reserved.test.attempt){
          p.test={...result,configRevision:p.revision,at:new Date(clock()).toISOString()};
          await save(tx,s);
        }
        return view(s);
      });
    }
  };
}
