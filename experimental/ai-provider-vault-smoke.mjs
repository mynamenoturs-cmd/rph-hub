// A single, explicitly requested synthetic RPH; no real school content or billing retries.
import {createCustomAIModel} from "./ai-custom-provider.mjs";
import {createGroundedEngine} from "./ai-source-grounded.mjs";
import {createEducationAgent} from "./rph-education-agent.mjs";
import {syntheticProviderScope} from "../scripts/ai-provider-smoke-fixture.mjs";
export function createVaultSmoke({loadCatalog,approvedEndpoints,fetcher=(...args)=>globalThis.fetch(...args)}){
  return async ({endpoint,model,apiKey})=>{
    let calls=0,requestStage="NOT_ATTEMPTED";
    const provider=createCustomAIModel({enabled:true,endpoint,model,apiKey,approvedEndpoints,fetcher:async(...args)=>{
      if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");
      requestStage="REQUEST_STARTED";
      const response=await fetcher(...args);requestStage="RESPONSE_RECEIVED";return response;
    }});
    const agent=createEducationAgent({loadCatalog,providers:{custom:provider},primary:"custom"});
    try{
      await createGroundedEngine().generate(syntheticProviderScope(),agent);
      if(calls!==1)throw Error("SMOKE_CALL_LIMIT");
      return {status:"PASS_BOTH_GATES"};
    }catch(e){
      // Only stable uppercase internal codes are candidates; the vault applies an exact allowlist.
      // Unexpected exceptions are categorized without upstream bodies or messages.
      const code=/^[A-Z_]{1,60}$/.test(e?.message??"")?e.message:requestStage==="NOT_ATTEMPTED"?"PILOT_PRE_REQUEST_FAILED":"PILOT_PROVIDER_RUNTIME_FAILED";
      const failure=Error(code);failure.requestStage=requestStage;throw failure;
    }
  };
}

// Actual source-grounded generation. The only caller is the authenticated pilot resolver.
export function createPilotGeneration({loadCatalog,approvedEndpoints,fetcher=(...args)=>globalThis.fetch(...args)}){
  return async ({scope,endpoint,model,apiKey})=>{
    let calls=0;
    const provider=createCustomAIModel({enabled:true,endpoint,model,apiKey,approvedEndpoints,fetcher:async(...args)=>{
      if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");
      return fetcher(...args);
    }});
    const agent=createEducationAgent({loadCatalog,providers:{custom:provider},primary:"custom"});
    const draft=await createGroundedEngine().generate(scope,agent);
    if(calls!==1)throw Error("SMOKE_CALL_LIMIT");
    return draft;
  };
}
