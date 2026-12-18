// Server-side credential configuration. Never import this module in the static preview.
import {createCustomAIModel,normalizeCustomEndpoint,customProviderProfile,validCustomProviderCredentials} from "./ai-custom-provider.mjs";
import {createWorkersAIModel} from "./ai-workers-model.mjs";

export function createConfiguredCustomProvider({env={},fetcher=(...args)=>globalThis.fetch(...args)}={}){
  const supplied=[env.RPH_CUSTOM_AI_ENDPOINT,env.RPH_CUSTOM_AI_MODEL,env.RPH_CUSTOM_AI_API_KEY];
  if(supplied.every(v=>v===undefined||v===""))throw Error("CUSTOM_PROVIDER_NOT_CONFIGURED");
  if(supplied.some(v=>typeof v!=="string"||!v.trim()))throw Error("CUSTOM_PROVIDER_INCOMPLETE");
  const endpoint=normalizeCustomEndpoint(supplied[0]);
  const model=supplied[1].trim(),apiKey=supplied[2].trim();
  if(!validCustomProviderCredentials(model,apiKey))throw Error("AI_PROVIDER_CONFIG_INVALID");
  const profile=customProviderProfile(endpoint);
  const label={deepseek:"DeepSeek",gemini:"Google Gemini",openrouter:"OpenRouter",generic:"Custom API"}[profile];
  // The endpoint is approved by trusted deployment configuration, not the browser.
  return {provider:createCustomAIModel({enabled:true,endpoint,model,apiKey,approvedEndpoints:[endpoint],fetcher}),label,profile};
}

export function createProviderRegistry({env={},fetcher=(...args)=>globalThis.fetch(...args)}={}){
  const providers=Object.create(null);
  const catalog=[{id:"workers-ai",label:"Cloudflare Workers AI",configured:typeof env.AI?.run==="function"}];
  // Existing fallback can still receive AI_BINDING_MISSING when no Workers binding exists.
  providers["workers-ai"]=createWorkersAIModel({ai:env.AI,enabled:true});
  let customStatus="CUSTOM_PROVIDER_NOT_CONFIGURED";
  try{
    const custom=createConfiguredCustomProvider({env,fetcher});
    providers.custom=custom.provider;
    catalog.push({id:"custom",label:custom.label,configured:true});
    customStatus="READY";
  }catch(e){
    // Safe allowlist of configuration error codes. Never expose keys, raw endpoint, or model.
    customStatus=["CUSTOM_PROVIDER_NOT_CONFIGURED","CUSTOM_PROVIDER_INCOMPLETE","AI_PROVIDER_CONFIG_INVALID","AI_ENDPOINT_NOT_APPROVED"].includes(e?.message)?e.message:"AI_PROVIDER_CONFIG_INVALID";
    catalog.push({id:"custom",label:"Custom API",configured:false});
  }
  return {providers,catalog,customStatus};
}

