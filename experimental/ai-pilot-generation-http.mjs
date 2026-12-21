// Separate read/preview/generate path. Browser never supplies source evidence or a provider URL/key.
import {createPilotSourceResolver,generationErrors} from "./ai-pilot-source-resolver.mjs";
import {validateCurriculumGoals} from "./ai-pilot-curriculum-review.mjs";
import {createGroundedEngine} from "./ai-source-grounded.mjs";
import {readBody} from "./ai-provider-manager-http.mjs";
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
const safeCodes=new Set([...generationErrors,"REVISION_CONFLICT","PRIMARY_PROVIDER_REQUIRED","GENERATION_DAILY_LIMIT","CURRICULUM_DAILY_LIMIT","GENERATION_PROVIDER_LIMIT","CURRICULUM_PROVIDER_LIMIT","GENERATION_COOLDOWN","GENERATION_BUSY","GENERATION_LEASE_EXPIRED","GENERATION_PROVIDER_NOT_SELECTED","GENERATION_CONFIRM_REQUIRED","GENERATION_PRECHECK_TIMEOUT","INVALID_BODY","BODY_TOO_LARGE","SOURCE_CHANGED","AI_PROVIDER_UNAVAILABLE","AI_RATE_LIMITED","AI_PROVIDER_AUTH_FAILED","AI_PROVIDER_REDIRECT_BLOCKED","AI_PROVIDER_REJECTED","AI_COMPACT_UNEXPECTED_FORMAT","AI_COMPACT_FIELDS_INVALID","AI_GATEWAY_INVALID_JSON","AI_RESPONSE_INVALID_JSON","AI_RESPONSE_INCOMPLETE","AI_SCHEMA_INVALID","QUALITY_OR_VALIDATION_FAILED","ACCURACY_GATE_FAILED","CURRICULUM_EVIDENCE_MISMATCH","CORE_TASK_NOT_IN_SOURCE","REQUIRED_SOURCE_MISSING","SOURCE_SCOPE_INVALID","CURRICULUM_INVALID","SESSION_NOT_VERIFIED","SCOPE_INVALID","PHASE_INVALID","DURATION_MISMATCH","CORE_TASK_COVERAGE_FAILED","SUGGESTION_INVALID","DIFFERENTIATION_INVALID","PBD_CRITERION_MISMATCH","DRAFT_TOO_VERBOSE","PEDAGOGY_PHASE_SEQUENCE","PEDAGOGY_CORE_PRACTICE_REQUIRED","PEDAGOGY_GENERIC_MAIN_ACTIVITY","PEDAGOGY_GENERIC_OPEN_CLOSE","PEDAGOGY_SOURCE_ANCHOR_REQUIRED","PEDAGOGY_PAK21_NOT_EMBEDDED","PEDAGOGY_DIFFERENTIATION_TOO_GENERIC","PEDAGOGY_PBD_EVIDENCE_TOO_GENERIC","PEDAGOGY_UNSUPPORTED_CALCULATOR"]);
export function createPilotGenerationHandler({env,vault,authenticate,origin,fetcher}){
  return async req=>{
    const startedAt=Date.now();
    if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
    if(req.headers.get("origin")!==origin)return json({error:"ORIGIN_DENIED"},403);
    const actor=await authenticate(req).catch(()=>null);
    if(!actor?.authorized||actor.role!=="admin")return json({error:"ADMIN_REQUIRED"},403);
    try{
      const body=await readBody(req),{action,...input}=body;
      const base=["date","slotId","week","language","teachingPreferences"];
      const mapped=[...base,"sourceSession","teachingPurpose"];
      const fields={requestStatus:[],mappingOptions:base,inspectMap:mapped,suggestMap:[...mapped,"fingerprint","revision","confirm","providerId"],approveMap:[...mapped,"fingerprint","objective","criteria","confirm","scheduleConfirmed"],slots:["date"],match:["date","slotId"],review:[...mapped,"fingerprint","edits","approvalId"],prepare:[...mapped,"approvalId"],generate:[...mapped,"confirm","fingerprint","revision","approvalId","providerId"]};
      if(!Object.hasOwn(fields,action)||Object.keys(input).some(k=>!fields[action].includes(k)))throw Error("INVALID_BODY");
      const providerView=async()=>{
        const view=await vault.list(actor);
        const providers=[view.primary,view.fallback].filter(Boolean).flatMap(id=>{
          const p=view.providers.find(p=>p.id===id&&p.enabled&&p.test?.status==="PASS"&&p.test.configRevision===p.revision&&view.approvedEndpoints.includes(p.endpoint));
          return p?[{id:p.id,label:p.label,model:p.model,endpoint:p.endpoint,role:id===view.primary?"primary":"fallback"}]:[];
        });
        return {view,providers,provider:providers.find(p=>p.role==="primary")??null};
      };
      if(action==="requestStatus"){const {view,provider,providers}=await providerView();return json({revision:view.revision,provider,providers,quota:view.quota,lastRequest:view.lastRequest??null})}
      const resolver=createPilotSourceResolver({env,request:req,actor,fetcher});
      if(action==="slots")return json({slots:await resolver.slots(input.date)});
      if(action==="match")return json({match:await resolver.matchWeek(input)});
      if(action==="mappingOptions")return json({mapping:await resolver.listMappings(input)});
      if(["inspectMap","suggestMap","approveMap"].includes(action)){
        const candidate=await resolver.inspectReview(input);
        if(action==="inspectMap"){
          const previous=await vault.getCurriculumApproval(actor,{fingerprint:candidate.fingerprint});
          const {view,provider,providers}=await providerView();
          return json({preview:candidate.preview,fingerprint:candidate.fingerprint,revision:view.revision,provider,providers,quota:view.quota,previous:previous?{id:previous.id,objective:previous.objective,criteria:previous.criteria,expiresAt:previous.expiresAt}:null});
        }
        if(typeof input.fingerprint!=="string"||input.fingerprint!==candidate.fingerprint)throw Error("SOURCE_CHANGED");
        if(action==="suggestMap"){
          if(input.confirm!==true||!Number.isInteger(input.revision))throw Error("GENERATION_CONFIRM_REQUIRED");
          const {view,provider,providers}=await providerView();
          if(!provider)throw Error("PRIMARY_PROVIDER_REQUIRED");
          if(input.revision!==view.revision)throw Error("SOURCE_CHANGED");
          if(Date.now()-startedAt>30000)throw Error("GENERATION_PRECHECK_TIMEOUT");
          return json(await vault.suggestCurriculum(actor,{scope:candidate.scope,revision:view.revision,confirm:true,providerId:input.providerId}));
        }
        if(input.confirm!==true||input.scheduleConfirmed!==true)throw Error("CURRICULUM_APPROVAL_REQUIRED");
        const goals=validateCurriculumGoals(candidate.scope,{objective:input.objective,criteria:input.criteria});
        const approved=await vault.approveCurriculum(actor,{fingerprint:candidate.fingerprint,...goals,confirm:true});
        return json({approvalId:approved.id,expiresAt:approved.expiresAt});
      }
      async function resolveApproved(){
        if(input.approvalId===undefined)return resolver.prepare(input);
        if(typeof input.approvalId!=="string"||!(/^[a-f0-9-]{36}$/i).test(input.approvalId))throw Error("CURRICULUM_APPROVAL_REQUIRED");
        const approval=await vault.getCurriculumApproval(actor,{id:input.approvalId});
        if(!approval)throw Error("CURRICULUM_APPROVAL_REQUIRED");
        return resolver.finalizeReview(input,approval);
      }
      if(action==="review"){
        // No provider invocation, quota reservation, or production persistence. Rebuild
        // the source packet on the server; browser supplies editable pedagogical fields only.
        if(typeof input.fingerprint!=="string"||!(/^[a-f0-9]{64}$/).test(input.fingerprint)||!input.edits||typeof input.edits!=="object")throw Error("INVALID_BODY");
        const {scope,fingerprint}=await resolveApproved();
        if(input.fingerprint!==fingerprint)throw Error("SOURCE_CHANGED");
        const draft=createGroundedEngine().reviewPilotEdits(scope,input.edits);
        return json({draft,reviewStatus:"PASS_BOTH_GATES"});
      }
      if(action==="generate"&&(input.confirm!==true||typeof input.fingerprint!=="string"||!Number.isInteger(input.revision)))throw Error("GENERATION_CONFIRM_REQUIRED");
      const {view,provider,providers}=await providerView();
      if(!provider)throw Error("PRIMARY_PROVIDER_REQUIRED");
      const {scope,fingerprint,preview}=await resolveApproved();
      if(action==="prepare")return json({preview,fingerprint,revision:view.revision,provider,providers,quota:view.quota});
      if(input.fingerprint!==fingerprint||input.revision!==view.revision)throw Error("SOURCE_CHANGED");
      if(Date.now()-startedAt>30000)throw Error("GENERATION_PRECHECK_TIMEOUT");
      return json(await vault.generate(actor,{scope,revision:view.revision,confirm:true,providerId:input.providerId}));
    }catch(e){
      const code=safeCodes.has(e?.message)?e.message:"GENERATION_FAILED";
      return json({error:code,...(code==="MAP_REVIEW_REQUIRED"&&e.readiness?{readiness:e.readiness}:{})},/LIMIT|COOLDOWN|GENERATION_BUSY/.test(code)?429:code==="SOURCE_CHANGED"||code==="REVISION_CONFLICT"?409:code==="GENERATION_FAILED"?500:422);
    }
  };
}
