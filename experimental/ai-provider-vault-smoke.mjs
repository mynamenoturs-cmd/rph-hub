// A single, explicitly requested synthetic RPH; no real school content or billing retries.
import {createCustomAIModel} from "./ai-custom-provider.mjs";
import {createGroundedEngine} from "./ai-source-grounded.mjs";
import {createEducationAgent} from "./rph-education-agent.mjs";
import {syntheticProviderScope} from "../scripts/ai-provider-smoke-fixture.mjs";
export function createVaultSmoke({loadCatalog,approvedEndpoints,fetcher=(...args)=>globalThis.fetch(...args)}){
  return async ({endpoint,model,apiKey})=>{
    let calls=0;
    const provider=createCustomAIModel({enabled:true,endpoint,model,apiKey,approvedEndpoints,fetcher:(...args)=>{
      if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");
      return fetcher(...args);
    }});
    const agent=createEducationAgent({loadCatalog,providers:{custom:provider},primary:"custom"});
    await createGroundedEngine().generate(syntheticProviderScope(),agent);
    if(calls!==1)throw Error("SMOKE_CALL_LIMIT");
    return {status:"PASS_BOTH_GATES"};
  };
}
