// Separate read/preview/generate path. Browser never supplies source evidence or a provider URL/key.
import {createPilotSourceResolver,generationErrors} from "./ai-pilot-source-resolver.mjs";
import {createGroundedEngine} from "./ai-source-grounded.mjs";
import {readBody} from "./ai-provider-manager-http.mjs";
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
const safeCodes=new Set([...generationErrors,"REVISION_CONFLICT","PRIMARY_PROVIDER_REQUIRED","GENERATION_DAILY_LIMIT","GENERATION_COOLDOWN","GENERATION_CONFIRM_REQUIRED","INVALID_BODY","BODY_TOO_LARGE","SOURCE_CHANGED","AI_PROVIDER_UNAVAILABLE","AI_RATE_LIMITED","AI_PROVIDER_AUTH_FAILED","AI_PROVIDER_REDIRECT_BLOCKED","AI_PROVIDER_REJECTED","AI_RESPONSE_INVALID_JSON","AI_RESPONSE_INCOMPLETE","AI_SCHEMA_INVALID","QUALITY_OR_VALIDATION_FAILED","ACCURACY_GATE_FAILED","CURRICULUM_EVIDENCE_MISMATCH","CORE_TASK_NOT_IN_SOURCE","REQUIRED_SOURCE_MISSING","SOURCE_SCOPE_INVALID","CURRICULUM_INVALID","SESSION_NOT_VERIFIED","SCOPE_INVALID","PHASE_INVALID","DURATION_MISMATCH","CORE_TASK_COVERAGE_FAILED","SUGGESTION_INVALID","DIFFERENTIATION_INVALID","PBD_CRITERION_MISMATCH","DRAFT_TOO_VERBOSE","PEDAGOGY_PHASE_SEQUENCE","PEDAGOGY_CORE_PRACTICE_REQUIRED","PEDAGOGY_GENERIC_MAIN_ACTIVITY","PEDAGOGY_GENERIC_OPEN_CLOSE","PEDAGOGY_SOURCE_ANCHOR_REQUIRED","PEDAGOGY_PAK21_NOT_EMBEDDED","PEDAGOGY_DIFFERENTIATION_TOO_GENERIC","PEDAGOGY_PBD_EVIDENCE_TOO_GENERIC","PEDAGOGY_UNSUPPORTED_CALCULATOR"]);
export function createPilotGenerationHandler({env,vault,authenticate,origin,fetcher}){
  return async req=>{
    if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
    if(req.headers.get("origin")!==origin)return json({error:"ORIGIN_DENIED"},403);
    const actor=await authenticate(req).catch(()=>null);
    if(!actor?.authorized||actor.role!=="admin")return json({error:"ADMIN_REQUIRED"},403);
    try{
      const body=await readBody(req),{action,...input}=body;
      const fields={slots:["date"],match:["date","slotId"],review:["date","slotId","week","language","teachingPreferences","fingerprint","edits"],prepare:["date","slotId","week","language","teachingPreferences"],generate:["date","slotId","week","language","teachingPreferences","confirm","fingerprint","revision"]};
      if(!Object.hasOwn(fields,action)||Object.keys(input).some(k=>!fields[action].includes(k)))throw Error("INVALID_BODY");
      const resolver=createPilotSourceResolver({env,request:req,actor,fetcher});
      if(action==="slots")return json({slots:await resolver.slots(input.date)});
      if(action==="match")return json({match:await resolver.matchWeek(input)});
      if(action==="review"){
        // No provider invocation, quota reservation, or production persistence. Rebuild
        // the source packet on the server; browser supplies editable pedagogical fields only.
        if(typeof input.fingerprint!=="string"||!(/^[a-f0-9]{64}$/).test(input.fingerprint)||!input.edits||typeof input.edits!=="object")throw Error("INVALID_BODY");
        const {scope,fingerprint}=await resolver.prepare(input);
        if(input.fingerprint!==fingerprint)throw Error("SOURCE_CHANGED");
        const draft=createGroundedEngine().reviewPilotEdits(scope,input.edits);
        return json({draft,reviewStatus:"PASS_BOTH_GATES"});
      }
      if(action==="generate"&&(input.confirm!==true||typeof input.fingerprint!=="string"||!Number.isInteger(input.revision)))throw Error("GENERATION_CONFIRM_REQUIRED");
      const view=await vault.list(actor),provider=view.providers.find(p=>p.id===view.primary&&p.enabled&&p.test?.status==="PASS"&&p.test.configRevision===p.revision&&view.approvedEndpoints.includes(p.endpoint));
      if(!provider)throw Error("PRIMARY_PROVIDER_REQUIRED");
      const {scope,fingerprint,preview}=await resolver.prepare(input);
      if(action==="prepare")return json({preview,fingerprint,revision:view.revision,provider:{label:provider.label,model:provider.model,endpoint:provider.endpoint}});
      if(input.fingerprint!==fingerprint||input.revision!==view.revision)throw Error("SOURCE_CHANGED");
      return json(await vault.generate(actor,{scope,revision:view.revision,confirm:true}));
    }catch(e){
      const code=safeCodes.has(e?.message)?e.message:"GENERATION_FAILED";
      return json({error:code,...(code==="MAP_REVIEW_REQUIRED"&&e.readiness?{readiness:e.readiness}:{})},/LIMIT|COOLDOWN/.test(code)?429:code==="SOURCE_CHANGED"||code==="REVISION_CONFLICT"?409:code==="GENERATION_FAILED"?500:422);
    }
  };
}
