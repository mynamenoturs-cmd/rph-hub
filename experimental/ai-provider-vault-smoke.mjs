// A single, explicitly requested synthetic RPH; no real school content or billing retries.
import {createCustomAIModel,checkCustomAIConnection} from "./ai-custom-provider.mjs";
import {validateCurriculumGoals} from "./ai-pilot-curriculum-review.mjs";
import {createGroundedEngine} from "./ai-source-grounded.mjs";
import {createEducationAgent} from "./rph-education-agent.mjs";
import {syntheticProviderScope} from "../scripts/ai-provider-smoke-fixture.mjs";
export function createVaultSmoke({loadCatalog,approvedEndpoints,fetcher=(...args)=>globalThis.fetch(...args)}){
  return async ({endpoint,model,apiKey,format="standard",kind="quality"})=>{
    let calls=0,requestStage="NOT_ATTEMPTED";
    const transport=async(...args)=>{
      if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");
      requestStage="REQUEST_STARTED";
      const response=await fetcher(...args);requestStage="RESPONSE_RECEIVED";return response;
    };
    const provider=createCustomAIModel({enabled:true,endpoint,model,apiKey,approvedEndpoints,format,fetcher:transport});
    const agent=createEducationAgent({loadCatalog,providers:{custom:provider},primary:"custom"});
    try{
      if(kind==="connection")return await checkCustomAIConnection({endpoint,model,apiKey,approvedEndpoints,fetcher:transport});
      await createGroundedEngine().generate(syntheticProviderScope(),agent);
      if(calls!==1)throw Error("SMOKE_CALL_LIMIT");
      return {status:"PASS_BOTH_GATES"};
    }catch(e){
      // Only stable uppercase internal codes are candidates; the vault applies an exact allowlist.
      // Unexpected exceptions are categorized without upstream bodies or messages.
      const code=/^[A-Z_]{1,60}$/.test(e?.message??"")?e.message:requestStage==="NOT_ATTEMPTED"?"PILOT_PRE_REQUEST_FAILED":"PILOT_PROVIDER_RUNTIME_FAILED";
      const failure=Error(code);failure.requestStage=requestStage;failure.httpStatus=e?.httpStatus;failure.transport=e?.transport;throw failure;
    }
  };
}

// Actual source-grounded generation. The only caller is the authenticated pilot resolver.
export function createPilotGeneration({loadCatalog,approvedEndpoints,fetcher=(...args)=>globalThis.fetch(...args)}){
  return async ({scope,endpoint,model,apiKey,format="standard"})=>{
    let calls=0;
    const provider=createCustomAIModel({compactPilot:true,enabled:true,endpoint,model,apiKey,approvedEndpoints,format,fetcher:async(...args)=>{
      if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");
      return fetcher(...args);
    }});
    const agent=createEducationAgent({loadCatalog,providers:{custom:provider},primary:"custom"});
    const draft=await createGroundedEngine().generate(scope,agent);
    if(calls!==1)throw Error("SMOKE_CALL_LIMIT");
    return draft;
  };
}

// An optional AI suggestion for two educational fields only, not source approval.
export function createCurriculumSuggestion({approvedEndpoints,fetcher=(...args)=>globalThis.fetch(...args)}){
  return async ({scope,endpoint,model,apiKey,format="standard"})=>{
    if(!scope?.reviewInfo||scope.mapVerified!==false||scope.gate?.score!==0||!scope.sources?.every(s=>s.verified))throw Error("ACCURACY_GATE_FAILED");
    let calls=0;
    const provider=createCustomAIModel({enabled:true,endpoint,model,apiKey,approvedEndpoints,format,purpose:"curriculum",fetcher:async(...args)=>{
      if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");return fetcher(...args);
    }});
    const output=await provider({instruction:"Propose a concise, observable learning objective and an aligned measurable success criterion for this exact primary curriculum session. Use the requested language, the RPT, DSKP focus and literal textbook task. Make them suitable for the allotted teaching minutes. Only objective and criteria strings, one concise sentence each, with a concrete performance or quantity. Avoid generic wording, invented standards/pages, student data, and claims of achievement. The teacher will verify and may edit. No RPH or activities beyond the source task.",context:{...scope,referencePolicy:"SOURCE_ONLY",teachingPreferences:scope.teachingPreferences??{mode:"balanced",length:"compact",activities:["pak21","diff"]}}});
    if(calls!==1)throw Error("SMOKE_CALL_LIMIT");
    return {status:"CURRICULUM_SUGGESTION_REVIEW_REQUIRED",...validateCurriculumGoals(scope,output)};
  };
}
