// Worker-side composition only. Do not expose directly to browser clients.
import {createGroundedEngine} from "./ai-source-grounded.mjs";
import {createWeeklyGenerator} from "./ai-weekly-rph.mjs";
import {createProviderRegistry} from "./ai-provider-registry.mjs";
import {createEducationAgent} from "./rph-education-agent.mjs";
import {loadEducationCatalog} from "./cloudflare-education-catalog.mjs";

export function createServerlessEducationRuntime({env,resolveScope,approvedProviders={},primary="workers-ai",fallback=null,allowFallback=false}){
  if(env?.RPH_EDUCATION_PILOT!=="1")throw Error("EDUCATION_PILOT_DISABLED");
  if(typeof resolveScope!=="function")throw Error("TRUSTED_SOURCE_ADAPTER_REQUIRED");
  // Callers must be authenticated, and resolveScope must independently verify canonical
  // timetable and source revisions. Browser-asserted gate flags are never authoritative.
  const registry=createProviderRegistry({env});
  const providers={...approvedProviders,...registry.providers};
  const grounded=createGroundedEngine();
  const model=createEducationAgent({loadCatalog:loadEducationCatalog,providers,primary,fallback,allowFallback});
  return {
    providerCatalog:registry.catalog,
    generateLesson:async trustedScope=>grounded.generate(trustedScope,model),
    weekly:createWeeklyGenerator({grounded,resolveScope,model})
  };
}
