// Separate pilot Worker. No production route; disabled until explicitly configured.
import {DurableObject} from "cloudflare:workers";
import {createProviderVault,DEFAULT_ENDPOINTS} from "./ai-provider-vault.mjs";
import {normalizeCustomEndpoint} from "./ai-custom-provider.mjs";
import {createVaultAuthenticator,createProviderManagerHandler} from "./ai-provider-manager-http.mjs";
import {createVaultSmoke,createPilotGeneration,createCurriculumSuggestion} from "./ai-provider-vault-smoke.mjs";
import {loadEducationCatalog} from "./cloudflare-education-catalog.mjs";
import {createPilotPortalHandler} from "./ai-provider-pilot-portal-http.mjs";
const available=env=>env.RPH_PROVIDER_VAULT_ENABLED==="1";
const endpoints=env=>[...new Set([...DEFAULT_ENDPOINTS,...String(env.RPH_PROVIDER_APPROVED_ENDPOINTS??"").split(",").map(x=>x.trim()).filter(Boolean).map(normalizeCustomEndpoint)])];
export class RphProviderVault extends DurableObject {
  #vault;
  constructor(ctx,env){
    super(ctx,env);
    if(!available(env))throw Error("VAULT_DISABLED");
    const approvedEndpoints=endpoints(env);
    this.#vault=createProviderVault({
      transaction:fn=>ctx.storage.transaction(tx=>fn(tx)),
      masterKey:env.RPH_PROVIDER_VAULT_MASTER_KEY,
      approvedEndpoints,
      runTest:createVaultSmoke({loadCatalog:loadEducationCatalog,approvedEndpoints}),
      runGeneration:createPilotGeneration({loadCatalog:loadEducationCatalog,approvedEndpoints}),
      runCurriculumSuggestion:createCurriculumSuggestion({approvedEndpoints})
    });
  }
  // RPC is reachable only via the binding, not via a public HTTP path.
  generate(actor,input){return this.#vault.generate(actor,input)}
  suggestCurriculum(actor,input){return this.#vault.suggestCurriculum(actor,input)}
  approveCurriculum(actor,input){return this.#vault.approveCurriculum(actor,input)}
  getCurriculumApproval(actor,input){return this.#vault.getCurriculumApproval(actor,input)}
  list(actor){return this.#vault.list(actor)}
  setTestQuota(actor,input){return this.#vault.setTestQuota(actor,input)}
  setQuota(actor,input){return this.#vault.setQuota(actor,input)}
  save(actor,input){return this.#vault.save(actor,input)}
  test(actor,input){return this.#vault.test(actor,input)}
  setEnabled(actor,input){return this.#vault.setEnabled(actor,input)}
  remove(actor,input){return this.#vault.remove(actor,input)}
  select(actor,input){return this.#vault.select(actor,input)}
  fetch(){return new Response("Not found",{status:404})}
}
export default {async fetch(request,env){
  const unavailable=()=>new Response(JSON.stringify({error:"VAULT_UNAVAILABLE"}),{status:503,headers:{"content-type":"application/json","cache-control":"no-store"}});
  if(!available(env))return unavailable();
  try{
    const vault=env.RPH_PROVIDER_VAULT.get(env.RPH_PROVIDER_VAULT.idFromName("isolated-pilot"));
    if(env.ASSETS){
      return await createPilotPortalHandler({env,vault})(request);
    }
    const handler=createProviderManagerHandler({
      authenticate:createVaultAuthenticator({env}),
      vault,
      origin:env.RPH_PROVIDER_PORTAL_ORIGIN
    });
    return await handler(request);
  }catch{return unavailable()}
}};
