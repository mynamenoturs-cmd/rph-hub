// Trusted server-side policy, teacher preferences, and attempt reservations. No browser or live database access.
export function createAIControlCenter({transaction,approvedProviders,clock=()=>new Date().toISOString()}){
  // Called only by a trusted server after authenticating the actor; not a public endpoint.
  const fail=(ok,c)=>{if(!ok)throw Error(c)};
  const copy=x=>JSON.parse(JSON.stringify(x));
  const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
  const exact=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
  fail(typeof transaction==="function"&&Array.isArray(approvedProviders)&&approvedProviders.length>0,"CONTROL_ADAPTER_REQUIRED");
  const catalog=copy(approvedProviders);
  fail(catalog.every(p=>exact(p,["id","label","configured"])&&id(p.id)&&typeof p.label==="string"&&typeof p.configured==="boolean")&&new Set(catalog.map(p=>p.id)).size===catalog.length,"PROVIDER_CATALOG_INVALID");
  const defaults={mode:"balanced",length:"compact",activities:["pak21","diff"]};
  const policyDefault={enabled:false,primary:catalog[0].id,fallback:null,dailyAttemptLimit:30,maxLessonsPerJob:25};
  function teacher(actor){fail(actor?.authorized===true&&id(actor.id)&&["teacher","admin"].includes(actor.role),"UNAUTHORIZED")}
  function admin(actor){teacher(actor);fail(actor.role==="admin","ADMIN_REQUIRED")}
  function pref(p){fail(exact(p,["mode","length","activities"])&&["balanced","strict","creative"].includes(p.mode)&&["compact","standard"].includes(p.length)&&Array.isArray(p.activities)&&p.activities.includes("diff")&&new Set(p.activities).size===p.activities.length&&p.activities.every(x=>["pak21","diff","game","hands"].includes(x)),"PREFERENCES_INVALID");return {mode:p.mode,length:p.length,activities:["pak21","diff","game","hands"].filter(x=>p.activities.includes(x))}}
  function policy(p){
    fail(exact(p,["enabled","primary","fallback","dailyAttemptLimit","maxLessonsPerJob"])&&typeof p.enabled==="boolean"&&catalog.some(c=>c.id===p.primary)&&(p.fallback===null||p.fallback!==p.primary&&catalog.some(c=>c.id===p.fallback))&&Number.isInteger(p.dailyAttemptLimit)&&p.dailyAttemptLimit>=1&&p.dailyAttemptLimit<=1000&&Number.isInteger(p.maxLessonsPerJob)&&p.maxLessonsPerJob>=1&&p.maxLessonsPerJob<=60,"POLICY_INVALID");
    if(p.enabled)fail(catalog.some(c=>c.id===p.primary&&c.configured)&&(p.fallback===null||catalog.some(c=>c.id===p.fallback&&c.configured)),"PROVIDER_NOT_CONFIGURED");
    return copy(p);
  }
  const getPolicy=async tx=>(await tx.get("policy"))??{revision:0,value:policyDefault};
  const getPref=async(tx,actorId)=>(await tx.get("pref:"+actorId))??{revision:0,value:defaults};
  return {
    async getTeacherPreferences(actor){teacher(actor);return transaction(async tx=>copy(await getPref(tx,actor.id)))},
    async saveTeacherPreferences(actor,p,expectedRevision){teacher(actor);const value=pref(p);return transaction(async tx=>{const old=await getPref(tx,actor.id);fail(expectedRevision===old.revision,"REVISION_CONFLICT");const next={revision:old.revision+1,value};await tx.put("pref:"+actor.id,next);return copy(next)})},
    async getAdminConfig(actor){admin(actor);return transaction(async tx=>({policy:copy(await getPolicy(tx)),providers:copy(catalog),sourcePolicy:"SOURCE_ONLY",accuracyGate:true,teacherReview:true}))},
    async saveAdminConfig(actor,p,expectedRevision){admin(actor);const value=policy(p);return transaction(async tx=>{const old=await getPolicy(tx);fail(expectedRevision===old.revision,"REVISION_CONFLICT");const next={revision:old.revision+1,value,updatedBy:actor.id};await tx.put("policy",next);return copy(next)})},
    async prepareJob(actor,{jobId,lessonCount,preferences}){
      teacher(actor);fail(id(jobId)&&Number.isInteger(lessonCount)&&lessonCount>0,"JOB_INVALID");
      return transaction(async tx=>{
        const current=await getPolicy(tx);fail(current.value.enabled,"GENERATION_DISABLED");fail(lessonCount<=current.value.maxLessonsPerJob,"JOB_LIMIT");
        const value=preferences===undefined?(await getPref(tx,actor.id)).value:pref(preferences);
        const existing=await tx.get("job:"+jobId);fail(!existing,"JOB_ALREADY_EXISTS");
        const snapshot={jobId,teacherId:actor.id,lessonCount,preferences:copy(value),policyRevision:current.revision,providers:[current.value.primary,...(current.value.fallback?[current.value.fallback]:[])],sourcePolicy:"SOURCE_ONLY",accuracyGate:true,teacherReview:true};
        await tx.put("job:"+jobId,snapshot);return copy(snapshot);
      });
    },
    async reserveAttempt(actor,{jobId,lessonId,providerId,ordinal}){
      teacher(actor);fail(id(jobId)&&id(lessonId)&&id(providerId)&&[1,2].includes(ordinal),"ATTEMPT_INVALID");
      // School timezone (UTC+8); clock supplied by server only, never by browser.
      const date=new Date(new Date(clock()).getTime()+8*3600000).toISOString().slice(0,10);
      return transaction(async tx=>{
        const job=await tx.get("job:"+jobId);
        fail(job?.teacherId===actor.id,"JOB_NOT_AUTHORIZED");
        const current=await getPolicy(tx);
        fail(current.value.enabled&&current.revision===job.policyRevision,"POLICY_CHANGED");
        fail(job.providers[ordinal-1]===providerId&&catalog.some(c=>c.id===providerId&&c.configured),"PROVIDER_NOT_APPROVED");
        const key="attempt:"+jobId+":"+lessonId+":"+ordinal;
        fail(!(await tx.get(key)),"ATTEMPT_ALREADY_RESERVED");
        if(ordinal===2)fail((await tx.get("attempt:"+jobId+":"+lessonId+":1"))?.fallbackAllowed===true,"FALLBACK_NOT_AUTHORIZED");
        const lkey="lesson-count:"+jobId,knownKey="lesson:"+jobId+":"+lessonId;
        const known=await tx.get(knownKey);
        const n=(await tx.get(lkey))??0;
        fail(known||n<job.lessonCount,"JOB_LIMIT");
        const qkey="usage:"+date,used=(await tx.get(qkey))??0;
        fail(used<current.value.dailyAttemptLimit,"DAILY_ATTEMPT_LIMIT");
        if(!known){await tx.put(knownKey,true);await tx.put(lkey,n+1)}
        await tx.put(key,{date,providerId,fallbackAllowed:false});await tx.put(qkey,used+1);
        return {reserved:true,date,remaining:current.value.dailyAttemptLimit-used-1};
      });
    },
    async permitFallback(actor,{jobId,lessonId,errorCode}){
      teacher(actor);fail(id(jobId)&&id(lessonId)&&["AI_RATE_LIMITED","AI_PROVIDER_UNAVAILABLE","AI_BINDING_MISSING"].includes(errorCode),"FALLBACK_NOT_AUTHORIZED");
      return transaction(async tx=>{
        const job=await tx.get("job:"+jobId);fail(job?.teacherId===actor.id&&job.providers.length===2,"JOB_NOT_AUTHORIZED");
        const key="attempt:"+jobId+":"+lessonId+":1",record=await tx.get(key);
        fail(record&&!record.fallbackAllowed,"FALLBACK_NOT_AUTHORIZED");await tx.put(key,{...record,fallbackAllowed:true});return true;
      });
    }
  };
}
