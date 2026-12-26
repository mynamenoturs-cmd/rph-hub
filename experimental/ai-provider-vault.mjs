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
export const TEST_LIMIT=10;
const TEST_SPACING_MS=5000,MAX_TEST_LIMIT=50;
const testKinds=["connection","quality"];
export const INFERENCE_COOLDOWN_MS=3000;
// Provider transport aborts at 90s; allow extra recovery time for Worker interruption.
const INFERENCE_LEASE_MS=180000;
export const DEFAULT_DAILY_LIMITS=Object.freeze({draft:20,curriculum:5});
export const MAX_DAILY_LIMITS=Object.freeze({draft:50,curriculum:20});
const quotaKey="pilot-generation-quota-v2",legacyQuotaKey="pilot-generation-quota-v1";
const emptyCounts=()=>({draft:0,curriculum:0});
const validLimit=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const publicProvider=p=>({id:p.id,label:p.label,endpoint:p.endpoint,model:p.model,revision:p.revision,hasKey:true,enabled:p.enabled,test:p.test,format:p.format??"standard",connectionTest:p.connectionTest??null});
// Only locally generated fixed codes may cross the vault boundary; never raw provider output.
const safeTestCodes=new Set([
  "VAULT_DECRYPT_FAILED","SMOKE_CALL_LIMIT","PILOT_PRE_REQUEST_FAILED","PILOT_PROVIDER_RUNTIME_FAILED",
  "AI_PROVIDER_UNAVAILABLE","AI_PROVIDER_REDIRECT_BLOCKED","AI_RATE_LIMITED","AI_PROVIDER_AUTH_FAILED","AI_PROVIDER_REJECTED",
  "AI_RESPONSE_TOO_LARGE","AI_COMPACT_UNEXPECTED_FORMAT","AI_COMPACT_FIELDS_INVALID","AI_GATEWAY_INVALID_JSON","AI_RESPONSE_INVALID_JSON","AI_RESPONSE_INCOMPLETE","AI_SCHEMA_INVALID","AI_REQUEST_INVALID","AI_CONTEXT_TOO_LARGE","AI_PROVIDER_CONFIG_INVALID","AI_ENDPOINT_NOT_APPROVED",
  "SKILLS_CATALOG_INVALID","REQUIRED_SKILL_MISSING","SKILL_BUDGET_EXCEEDED","AGENT_SCOPE_INVALID",
  "CURRICULUM_GOALS_INVALID","ACCURACY_GATE_FAILED","CURRICULUM_EVIDENCE_MISMATCH","REQUIRED_SOURCE_MISSING","CORE_TASK_NOT_IN_SOURCE","SOURCE_SCOPE_INVALID","CURRICULUM_INVALID","SESSION_NOT_VERIFIED","SCOPE_INVALID","TEACHING_PREFERENCES_INVALID",
  "PHASE_INVALID","DURATION_MISMATCH","CORE_TASK_COVERAGE_FAILED","SUGGESTION_INVALID","DUPLICATE_SUGGESTION_KIND","DIFFERENTIATION_INVALID","PBD_CRITERION_MISMATCH","DRAFT_TOO_VERBOSE",
  "PEDAGOGY_PHASE_SEQUENCE","PEDAGOGY_CORE_PRACTICE_REQUIRED","PEDAGOGY_GENERIC_MAIN_ACTIVITY","PEDAGOGY_GENERIC_OPEN_CLOSE","PEDAGOGY_SOURCE_ANCHOR_REQUIRED","PEDAGOGY_PAK21_NOT_EMBEDDED","PEDAGOGY_DIFFERENTIATION_TOO_GENERIC","PEDAGOGY_PBD_EVIDENCE_TOO_GENERIC","PEDAGOGY_UNSUPPORTED_CALCULATOR"
]);
const cleanTestError=e=>safeTestCodes.has(e?.message)?e.message:"QUALITY_OR_VALIDATION_FAILED";
const safeTransport=e=>({...(Number.isInteger(e?.httpStatus)&&e.httpStatus>=100&&e.httpStatus<=599?{httpStatus:e.httpStatus}:{}),...(["TIMEOUT","NETWORK_ERROR"].includes(e?.transport)?{transport:e.transport}:{})});
const cleanStage=e=>["NOT_ATTEMPTED","REQUEST_STARTED","RESPONSE_RECEIVED"].includes(e?.requestStage)?e.requestStage:undefined;
export function createProviderVault({transaction,masterKey,approvedEndpoints=DEFAULT_ENDPOINTS,runTest,runGeneration,runCurriculumSuggestion,clock=Date.now,cryptoImpl=globalThis.crypto,namespace="rph-hub-pilot"}={}){
  fail(typeof transaction==="function"&&typeof runTest==="function"&&cryptoImpl?.subtle&&typeof masterKey==="string"&&/^[a-fA-F0-9]{64}$/.test(masterKey)&&validId(namespace),"VAULT_CONFIG_INVALID");
  fail(Array.isArray(approvedEndpoints)&&approvedEndpoints.length>0&&approvedEndpoints.every(e=>normalizeCustomEndpoint(e)===e),"VAULT_CONFIG_INVALID");
  const key=cryptoImpl.subtle.importKey("raw",hexToBytes(masterKey),"AES-GCM",false,["encrypt","decrypt"]);
  const get=async tx=>(await tx.get(stateKey))??blank();
  const save=async(tx,s)=>{s.revision++;await tx.put(stateKey,s)};
  const date=now=>new Date(now+8*3600000).toISOString().slice(0,10);
  // Read legacy shared usage exactly once, without resetting today's attempts. The
  // old record has no purpose/provider attribution; charge it to the global draft pool.
  async function readQuota(tx,now){
    const day=date(now),old=await tx.get(quotaKey);
    if(old)return old.day===day?old:{day,counts:emptyCounts(),providers:{},legacyDrafts:0,lastAttempt:old.lastAttempt??0,lastPurpose:old.lastPurpose,request:old.request};
    const legacy=await tx.get(legacyQuotaKey),legacyDrafts=legacy?.day===day?legacy.used:0;
    return {day,counts:{draft:legacyDrafts,curriculum:0},providers:{},legacyDrafts,lastAttempt:legacy?.lastAttempt??0};
  }
  function quotaView(s,q,now){
    const limits=s.dailyLimits??DEFAULT_DAILY_LIMITS;
    const stats=(counts,cap)=>Object.fromEntries(["draft","curriculum"].map(k=>[k,{used:counts[k],limit:cap[k],remaining:Math.max(0,cap[k]-counts[k])}]));
    const resetAt=new Date(Date.parse(q.day+"T00:00:00+08:00")+86400000).toISOString();
    return {day:q.day,resetAt,serverTime:new Date(now).toISOString(),cooldownUntil:q.lastAttempt?new Date(q.lastAttempt+INFERENCE_COOLDOWN_MS).toISOString():null,draftCooldownUntil:q.lastPurpose==="curriculum"?null:q.lastAttempt?new Date(q.lastAttempt+INFERENCE_COOLDOWN_MS).toISOString():null,requestBusy:!!(q.request&&q.request.expiresAt>now),busyUntil:q.request&&q.request.expiresAt>now?new Date(q.request.expiresAt).toISOString():null,legacyDrafts:q.legacyDrafts,
      global:stats(q.counts,limits),maxLimits:{...MAX_DAILY_LIMITS},
      providers:s.providers.map(p=>{const configured=p.dailyLimits??null,own=configured??limits,counts=q.providers[p.id]??emptyCounts(),usage=stats(counts,own);return {id:p.id,label:p.label,model:p.model,configured,usage,available:Object.fromEntries(["draft","curriculum"].map(k=>[k,Math.min(usage[k].remaining,Math.max(0,limits[k]-q.counts[k]))]))}})};
  }
  // The former shared counter has no kind information. Preserve it separately.
  function testView(s,now){
    const day=date(now),counts=s.testDay===day?s.testCounts:null;
    const pools={max:MAX_TEST_LIMIT,legacyUsed:s.day===day?s.used:0};
    for(const kind of testKinds){
      const used=counts?.[kind]??0,limit=s.testLimits?.[kind]??TEST_LIMIT;
      pools[kind]={used,limit,remaining:Math.max(0,limit-used)};
    }
    return pools;
  }
  async function view(tx,s){
    const now=clock(),tests=testView(s,now);
    return {revision:s.revision,providers:s.providers.map(publicProvider),primary:s.primary,fallback:s.fallback,approvedEndpoints:[...approvedEndpoints],
      tests,limit:tests.connection.limit+tests.quality.limit,used:tests.connection.used+tests.quality.used,
      testWaitMs:Math.max(0,(s.lastAttempt||0)+TEST_SPACING_MS-now),quota:quotaView(s,await readQuota(tx,now),now)};
  }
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
  // One minimal diagnostic per authorised actor; no curriculum, output, credential or prompt.
  const requestKey=actor=>"pilot-last-request-v1:"+actor.id;
  async function lastRequest(tx,actor,now){
    const r=await tx.get(requestKey(actor));if(!r||now-r.startedAt>86400000)return null;
    const {attempt,...summary}=r;
    if(summary.status==="RUNNING"&&summary.startedAt+INFERENCE_LEASE_MS<=now)return {...summary,status:"FAILED",code:"GENERATION_LEASE_EXPIRED"};
    return summary;
  }
  // Separate daily pools, one durable inference lease, explicit selected primary or fallback.
  // No automatic retry, fallback or extra requests; manual review consumes no quota.
  async function inference(actor,{scope,revision:expected,confirm,providerId}={},purpose){
    admin(actor);
    const runner=purpose==="curriculum"?runCurriculumSuggestion:runGeneration;
    fail(confirm===true&&typeof runner==="function","GENERATION_CONFIRM_REQUIRED");
    const reserved=await transaction(async tx=>{
      const s=await get(tx);revision(s,expected);
      fail(s.primary&&eligible(find(s,s.primary)),"PRIMARY_PROVIDER_REQUIRED");
      fail(providerId===undefined||validId(providerId)&&[s.primary,s.fallback].includes(providerId),"GENERATION_PROVIDER_NOT_SELECTED");
      const p=find(s,providerId??s.primary),now=clock(),quota=await readQuota(tx,now);
      fail(eligible(p),"GENERATION_PROVIDER_NOT_SELECTED");
      const limits=s.dailyLimits??DEFAULT_DAILY_LIMITS,own=p.dailyLimits??limits,counts=quota.providers[p.id]??emptyCounts();
      fail(quota.counts[purpose]<limits[purpose],purpose==="curriculum"?"CURRICULUM_DAILY_LIMIT":"GENERATION_DAILY_LIMIT");
      fail(counts[purpose]<own[purpose],purpose==="curriculum"?"CURRICULUM_PROVIDER_LIMIT":"GENERATION_PROVIDER_LIMIT");
      fail(!quota.request||quota.request.expiresAt<=now,"GENERATION_BUSY");
      fail(!quota.lastAttempt||now-quota.lastAttempt>=INFERENCE_COOLDOWN_MS||(quota.lastPurpose==="curriculum"&&purpose==="draft"),"GENERATION_COOLDOWN");
      const attempt=cryptoImpl.randomUUID();
      quota.counts[purpose]++;counts[purpose]++;quota.providers[p.id]=counts;quota.lastAttempt=now;quota.lastPurpose=purpose;quota.request={attempt,expiresAt:now+INFERENCE_LEASE_MS};await tx.put(quotaKey,quota);
      await tx.put(requestKey(actor),{attempt,purpose,providerId:p.id,startedAt:now,status:"RUNNING"});
      return {attempt,p:structuredClone(p),revision:s.revision,used:quota.counts[purpose],limit:limits[purpose]};
    });
    let result,failureCode=null,diagnostics={};
    try{
      const apiKey=await open(reserved.p);
      result=await runner({scope,endpoint:reserved.p.endpoint,model:reserved.p.model,apiKey,format:reserved.p.format??"standard"});
      fail((purpose==="curriculum"?result?.status==="CURRICULUM_SUGGESTION_REVIEW_REQUIRED":result?.status==="DRAFT_REVIEW_REQUIRED")&&!JSON.stringify(result).includes(apiKey),"QUALITY_OR_VALIDATION_FAILED");
    }catch(e){failureCode=cleanTestError(e);diagnostics=safeTransport(e)}
    const outcome=await transaction(async tx=>{
      const now=clock(),q=await readQuota(tx,now),s=await get(tx);
      const owns=q.request?.attempt===reserved.attempt,valid=owns&&q.request.expiresAt>now;
      if(owns){delete q.request;await tx.put(quotaKey,q)}
      const configured=s.revision===reserved.revision&&[s.primary,s.fallback].includes(reserved.p.id)&&eligible(find(s,reserved.p.id));
      const error=failureCode??(!valid?"GENERATION_LEASE_EXPIRED":!configured?"REVISION_CONFLICT":null);
      const diagnostic=await tx.get(requestKey(actor));
      if(diagnostic?.attempt===reserved.attempt)await tx.put(requestKey(actor),{...diagnostic,finishedAt:now,status:error?"FAILED":"SUCCEEDED",code:error??"PASS_BOTH_GATES",...diagnostics});
      if(error)return {error};
      return {value:{...(purpose==="curriculum"?{suggestion:{objective:result.objective,criteria:result.criteria}}:{draft:result}),used:reserved.used,limit:reserved.limit,quota:quotaView(s,q,now),provider:{id:reserved.p.id,label:reserved.p.label,model:reserved.p.model}}};
    });
    if(outcome.error)throw Error(outcome.error);
    return outcome.value;
  }
  const reviewKey=actor=>"pilot-curriculum-review-v1:"+actor.id;
  const activeReviews=async(tx,actor)=>(await tx.get(reviewKey(actor))??[]).filter(r=>r.expiresAt>clock());
  return {
    generate(actor,input){return inference(actor,input,"draft")},
    suggestCurriculum(actor,input){return inference(actor,input,"curriculum")},
    // Internal binding, never directly exposed to browser. Owner + exact source fingerprint
    // checked again on every use. Only pedagogical goals are stored, never source documents.
    async approveCurriculum(actor,{fingerprint,objective,criteria,confirm}={}){
      admin(actor);
      fail(confirm===true&&/^[a-f0-9]{64}$/.test(fingerprint??"")&&typeof objective==="string"&&objective.length>=20&&objective.length<=450&&typeof criteria==="string"&&criteria.length>=15&&criteria.length<=450,"CURRICULUM_APPROVAL_REQUIRED");
      return transaction(async tx=>{
        const rows=(await activeReviews(tx,actor)).filter(r=>r.fingerprint!==fingerprint);
        const record={id:cryptoImpl.randomUUID(),fingerprint,objective,criteria,expiresAt:clock()+30*86400000};
        rows.unshift(record);await tx.put(reviewKey(actor),rows.slice(0,30));return record;
      });
    },
    async getCurriculumApproval(actor,{id,fingerprint}={}){
      admin(actor);
      fail((id===undefined||validId(id))&&(fingerprint===undefined||/^[a-f0-9]{64}$/.test(fingerprint))&&(id||fingerprint),"CURRICULUM_APPROVAL_REQUIRED");
      return transaction(async tx=>(await activeReviews(tx,actor)).find(r=>(!id||r.id===id)&&(!fingerprint||r.fingerprint===fingerprint))??null);
    },
    async list(actor){admin(actor);return transaction(async tx=>({...await view(tx,await get(tx)),lastRequest:await lastRequest(tx,actor,clock())}))},
    async setTestQuota(actor,{revision:expected,connection,quality,reset,confirm}={}){
      admin(actor);
      if(reset!==undefined)fail(testKinds.includes(reset)&&confirm===true&&connection===undefined&&quality===undefined,"INVALID_QUOTA");
      else fail(confirm===undefined&&validLimit(connection,MAX_TEST_LIMIT)&&validLimit(quality,MAX_TEST_LIMIT),"INVALID_QUOTA");
      return transaction(async tx=>{
        const s=await get(tx);revision(s,expected);
        if(reset!==undefined){
          const day=date(clock());
          if(s.testDay!==day){s.testDay=day;s.testCounts={connection:0,quality:0}}
          s.testCounts[reset]=0;
        }else s.testLimits={connection,quality};
        await save(tx,s);return view(tx,s);
      });
    },
    async setQuota(actor,{id=null,draftLimit,suggestionLimit,inherit=false,revision:expected}={}){
      admin(actor);
      fail(typeof inherit==="boolean"&&(inherit?(id!==null&&draftLimit===undefined&&suggestionLimit===undefined):
        validLimit(draftLimit,MAX_DAILY_LIMITS.draft)&&validLimit(suggestionLimit,MAX_DAILY_LIMITS.curriculum)),"INVALID_QUOTA");
      return transaction(async tx=>{
        const s=await get(tx);revision(s,expected);
        const limits={draft:draftLimit,curriculum:suggestionLimit};
        if(id===null)s.dailyLimits=limits;
        else{const p=find(s,id);if(inherit)delete p.dailyLimits;else p.dailyLimits=limits}
        await save(tx,s);return view(tx,s);
      });
    },
    async save(actor,input){
      admin(actor);
      const {id,label,model,endpoint,apiKey,format,revision:expected}=input??{};
      fail(format===undefined||["standard","compatible"].includes(format),"INVALID_PROVIDER");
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
        const p={id:old?.id??cryptoImpl.randomUUID(),label:label.trim(),model,endpoint:normalized,format:format??old?.format??"standard",revision:(old?.revision??0)+1,enabled:false,test:null};
        if(old?.dailyLimits)p.dailyLimits=old.dailyLimits;
        p.secret=await seal(p,secret);
        if(old){s.providers[s.providers.indexOf(old)]=p;unselect(s,p.id)}else s.providers.push(p);
        await save(tx,s);return view(tx,s);
      });
    },
    async setEnabled(actor,{id,enabled,revision:expected}={}){
      admin(actor);fail(typeof enabled==="boolean","INVALID_PROVIDER");
      return transaction(async tx=>{
        const s=await get(tx);revision(s,expected);const p=find(s,id);
        if(enabled)fail(p.test?.status==="PASS"&&p.test.configRevision===p.revision&&approvedEndpoints.includes(p.endpoint),"TEST_REQUIRED");
        p.enabled=enabled;if(!enabled)unselect(s,id);
        await save(tx,s);return view(tx,s);
      });
    },
    async remove(actor,{id,revision:expected}={}){
      admin(actor);return transaction(async tx=>{const s=await get(tx);revision(s,expected);const p=find(s,id);s.providers.splice(s.providers.indexOf(p),1);unselect(s,id);await save(tx,s);return view(tx,s)});
    },
    async select(actor,{primary=null,fallback=null,revision:expected}={}){
      admin(actor);return transaction(async tx=>{
        const s=await get(tx);revision(s,expected);
        fail((primary===null&&fallback===null)||(primary!==null&&eligible(find(s,primary))&&(fallback===null||fallback!==primary&&eligible(find(s,fallback)))),"TEST_REQUIRED");
        s.primary=primary;s.fallback=fallback;await save(tx,s);return view(tx,s);
      });
    },
    async test(actor,{id,confirm,kind="quality",revision:expected}={}){
      admin(actor);fail(confirm===true&&["quality","connection"].includes(kind),"TEST_CONFIRM_REQUIRED");
      const field=kind==="connection"?"connectionTest":"test";
      // Reserve quota before network I/O; failed and interrupted attempts also count.
      const reserved=await transaction(async tx=>{
        const s=await get(tx);revision(s,expected);const p=find(s,id);const now=clock(),day=date(now);
        fail(approvedEndpoints.includes(p.endpoint),"AI_ENDPOINT_NOT_APPROVED");
        if(s.testDay!==day){s.testDay=day;s.testCounts={connection:0,quality:0}}
        fail(testView(s,now)[kind].remaining>0,"TEST_DAILY_LIMIT");
        fail(!s.lastAttempt||now-s.lastAttempt>=TEST_SPACING_MS,"TEST_COOLDOWN");
        const attempt=cryptoImpl.randomUUID();
        s.testCounts[kind]++;s.lastAttempt=now;if(kind==="quality"){p.enabled=false;unselect(s,id)}
        p[field]={status:"RUNNING",configRevision:p.revision,attempt,at:new Date(now).toISOString()};
        await save(tx,s);return structuredClone(p);
      });
      let result;
      try{
        const apiKey=await open(reserved);
        const outcome=await runTest({endpoint:reserved.endpoint,model:reserved.model,apiKey,format:reserved.format??"standard",kind});
        fail(outcome?.status===(kind==="connection"?"CONNECTION_OK":"PASS_BOTH_GATES"),"QUALITY_OR_VALIDATION_FAILED");
        result={status:"PASS",code:outcome.status,requestStage:"RESPONSE_RECEIVED",...safeTransport(outcome)};
      }catch(e){const code=cleanTestError(e),stage=cleanStage(e)??(code==="VAULT_DECRYPT_FAILED"?"NOT_ATTEMPTED":undefined);result={status:"FAIL",code,...(stage?{requestStage:stage}:{}),...safeTransport(e)}}
      return transaction(async tx=>{
        const s=await get(tx);const p=s.providers.find(p=>p.id===id);
        // Never approve a replaced, removed, or concurrently retested configuration.
        if(p?.revision===reserved.revision&&p[field]?.attempt===reserved[field].attempt){
          p[field]={...result,configRevision:p.revision,at:new Date(clock()).toISOString()};
          await save(tx,s);
        }
        return view(tx,s);
      });
    }
  };
}
