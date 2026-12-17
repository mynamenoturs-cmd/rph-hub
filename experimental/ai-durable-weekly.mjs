// Durable workflow core; trusted job storage and source adapters required.
export function createDurableWeeklyRunner({loadJob,planWeek,claimLesson,resolveScope,generateLesson,saveOutcome,finishJob}){
  const fail=(ok,c)=>{if(!ok)throw Error(c)};
  const copy=v=>JSON.parse(JSON.stringify(v));
  const safeId=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
  fail([loadJob,planWeek,claimLesson,resolveScope,generateLesson,saveOutcome,finishJob].every(x=>typeof x==="function"),"JOB_ADAPTER_REQUIRED");
  return async ({jobId,step})=>{
    fail(safeId(jobId)&&typeof step?.do==="function","JOB_INVALID");
    const config={retries:{limit:0,delay:"1 second"},timeout:"3 minutes"};
    const job=await step.do("load authorized job",config,async()=>{
      const j=await loadJob(jobId);
      fail(j?.id===jobId&&j.authorized===true&&safeId(j.teacherId)&&j.input?.teacherId===j.teacherId,"JOB_NOT_AUTHORIZED");
      const plan=planWeek(j.input);
      fail(Array.isArray(plan?.sessions)&&plan.sessions.length<=60&&new Set(plan.sessions.map(x=>x.id)).size===plan.sessions.length,"JOB_SIZE_INVALID");
      return {id:j.id,teacherId:j.teacherId,preferences:j.input.teachingPreferences??null,sessions:plan.sessions};
    });
    const counts={review:0,blocked:0,skipped:0,failed:0,uncertain:0};
    for(const [index,lesson] of job.sessions.entries()){
      const key={jobId,teacherId:job.teacherId,lessonId:lesson.id};
      const outcome=await step.do("lesson "+index+" generate",config,async()=>{
        if(lesson.status!=="PENDING")return {status:lesson.status==="NON_TEACHING"?"NON_TEACHING":"BLOCKED",reason:lesson.reason};
        // Store MUST atomically claim once and return previous terminal result on replay.
        // An interrupted paid request is never automatically repeated.
        const claim=await claimLesson(key);
        if(claim?.state==="COMPLETED"&&claim.outcome)return copy(claim.outcome);
        if(claim?.state==="IN_PROGRESS")return {status:"UNCERTAIN",reason:"PREVIOUS_ATTEMPT_NEEDS_REVIEW"};
        fail(claim?.state==="CLAIMED","JOB_CLAIM_FAILED");
        try{
          const s=await resolveScope({...key,lesson:copy(lesson)});
          const same=s&&s.teacherId===job.teacherId&&["classId","subjectId","date","academicYear","week","session","duration","calendarRevision"].every(k=>s[k]===lesson[k]);
          if(!same)return {status:"BLOCKED",reason:"SOURCE_SESSION_MISMATCH"};
          const draft=await generateLesson({...s,teachingPreferences:job.preferences??undefined});
          fail(draft?.status==="DRAFT_REVIEW_REQUIRED","UNEXPECTED_DRAFT_STATUS");
          return {status:"DRAFT_REVIEW_REQUIRED",draft};
        }catch(e){
          const safe=["REQUIRED_SOURCE_MISSING","ACCURACY_GATE_FAILED","SESSION_NOT_VERIFIED","CURRICULUM_EVIDENCE_MISMATCH","SOURCE_SCOPE_INVALID","CORE_TASK_NOT_IN_SOURCE"];
          return {status:safe.includes(e?.message)?"BLOCKED":"FAILED",reason:safe.includes(e?.message)?e.message:"GENERATION_FAILED"};
        }
      });
      await step.do("lesson "+index+" persist",{retries:{limit:2,delay:"2 seconds",backoff:"constant"},timeout:"30 seconds"},async()=>{
        // Idempotent upsert by job+lesson, authorization and status checks in trusted storage.
        await saveOutcome(key,copy(outcome));return true;
      });
      const k={DRAFT_REVIEW_REQUIRED:"review",BLOCKED:"blocked",NON_TEACHING:"skipped",FAILED:"failed",UNCERTAIN:"uncertain"}[outcome.status];
      fail(k,"UNKNOWN_OUTCOME");counts[k]++;
    }
    return step.do("finish job",{retries:{limit:2,delay:"2 seconds"},timeout:"30 seconds"},async()=>{
      const result={jobId,counts,canSubmit:false};
      await finishJob({jobId,teacherId:job.teacherId},result);return result;
    });
  };
}
