// Isolated weekly generation pilot. Calendar and source context must come from authorized adapters.
// No production network, save, Drive upload or Classroom submission operations.
export function createWeeklyGenerator({grounded,resolveScope,model}){
  // Adapters must return the authenticated teacher's timetable and verified source context.
  // This pilot never reads or writes production data itself.
  const clone=v=>JSON.parse(JSON.stringify(v));
  const fail=(ok,code)=>{if(!ok)throw Error(code)};
  const id=v=>typeof v==="string"&&v.trim().length>0;
  const positive=v=>Number.isInteger(v)&&v>0;
  const minute=v=>{
    const match=typeof v==="string"&&v.match(/^([01]\d|2[0-3]):([0-5]\d)(?::00)?$/);
    return match?Number(match[1])*60+Number(match[2]):-1;
  };
  const dateDay=v=>{
    if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return 0;
    const d=new Date(v+"T00:00:00Z");
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v?(d.getUTCDay()||7):0;
  };
  const allowedErrors=new Set(["SCOPE_INVALID","SESSION_NOT_VERIFIED","ACCURACY_GATE_FAILED","CURRICULUM_INVALID","SOURCE_SCOPE_INVALID","REQUIRED_SOURCE_MISSING","CURRICULUM_EVIDENCE_MISMATCH","CORE_TASK_NOT_IN_SOURCE","AI_SCHEMA_INVALID","PHASE_INVALID","DURATION_MISMATCH","CORE_TASK_COVERAGE_FAILED","SUGGESTION_INVALID","DUPLICATE_SUGGESTION_KIND","DIFFERENTIATION_INVALID","PBD_CRITERION_MISMATCH","TEACHING_PREFERENCES_INVALID","DRAFT_TOO_VERBOSE","PEDAGOGY_PHASE_SEQUENCE","PEDAGOGY_CORE_PRACTICE_REQUIRED","PEDAGOGY_GENERIC_MAIN_ACTIVITY","PEDAGOGY_GENERIC_OPEN_CLOSE","PEDAGOGY_SOURCE_ANCHOR_REQUIRED","PEDAGOGY_PAK21_NOT_EMBEDDED","PEDAGOGY_DIFFERENTIATION_TOO_GENERIC","PEDAGOGY_PBD_EVIDENCE_TOO_GENERIC","PEDAGOGY_UNSUPPORTED_CALCULATOR"]);
  fail(typeof grounded?.generate==="function"&&typeof resolveScope==="function"&&typeof model==="function","ADAPTER_REQUIRED");
  let busy=false;
  function build(input){
    const s=clone(input);
    fail(id(s?.teacherId)&&positive(s.academicYear)&&positive(s.week)&&s.week<=60&&Array.isArray(s.calendar)&&s.calendar.length===7&&Array.isArray(s.timetable)&&s.timetable.length<=1500,"WEEK_INPUT_INVALID");
    const days=new Map();
    const ordered=[...s.calendar].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    for(const [i,d] of ordered.entries()){
      fail(dateDay(d.date)===i+1&&d.academicYear===s.academicYear&&d.week===s.week&&typeof d.teaching==="boolean"&&id(d.revision),"CALENDAR_NOT_VERIFIED");
      if(i)fail(new Date(d.date+"T00:00:00Z")-new Date(ordered[i-1].date+"T00:00:00Z")===86400000,"CALENDAR_NOT_CONTIGUOUS");
      days.set(i+1,d);
    }
    const owned=s.timetable.filter(t=>t.teacher_id===s.teacherId&&Number(t.academic_year)===s.academicYear);
    fail(owned.every(t=>id(t.id)&&id(t.class_id)&&id(t.subject_id)&&positive(Number(t.day_of_week))&&Number(t.day_of_week)<=7),"TIMETABLE_INVALID");
    fail(new Set(owned.map(t=>t.id)).size===owned.length,"DUPLICATE_TIMETABLE_ID");
    const rows=owned.sort((a,b)=>Number(a.day_of_week)-Number(b.day_of_week)||minute(a.start_time)-minute(b.start_time)||a.id.localeCompare(b.id));
    const ordinal=new Map();
    const jobs=rows.map(t=>{
      const group=JSON.stringify([t.class_id,t.subject_id]);
      const session=(ordinal.get(group)||0)+1;ordinal.set(group,session);
      const day=days.get(Number(t.day_of_week));
      const start=minute(t.start_time),end=minute(t.end_time);
      const status=!day.teaching?"NON_TEACHING":start<0||end<=start||end-start>180?"BLOCKED":"PENDING";
      return {id:t.id,classId:t.class_id,subjectId:t.subject_id,date:day.date,start:t.start_time,end:t.end_time,duration:end-start,session,week:s.week,academicYear:s.academicYear,calendarRevision:day.revision,status,reason:status==="NON_TEACHING"?"NON_TEACHING_DAY":status==="BLOCKED"?"INVALID_TIME":null};
    });
    // Overlapping periods and ambiguous group ordering must not be silently generated.
    for(const j of jobs){
      if(j.status!=="PENDING")continue;
      if(jobs.some(k=>k.id!==j.id&&k.date===j.date&&minute(k.start)>=0&&minute(k.end)>minute(k.start)&&minute(j.start)<minute(k.end)&&minute(k.start)<minute(j.end))){
        j.status="BLOCKED";j.reason="TIMETABLE_OVERLAP";
      }
    }
    // An invalid time on a teaching day makes later ordinals for that same class/subject ambiguous.
    for(const j of jobs){
      if(j.status==="PENDING"&&jobs.some(k=>k.classId===j.classId&&k.subjectId===j.subjectId&&k.reason==="INVALID_TIME")){
        j.status="BLOCKED";j.reason="AMBIGUOUS_SESSION_ORDER";
      }
    }
    return {teacherId:s.teacherId,jobs,teachingPreferences:s.teachingPreferences};
  }
  function summary(jobs){
    const counts={total:jobs.length,pending:0,review:0,blocked:0,skipped:0,failed:0};
    for(const j of jobs){
      const key={PENDING:"pending",DRAFT_REVIEW_REQUIRED:"review",BLOCKED:"blocked",NON_TEACHING:"skipped",FAILED:"failed"}[j.status];
      if(key)counts[key]++;
    }
    return counts;
  }
  function snapshot(jobs){return {sessions:clone(jobs),counts:summary(jobs),canSubmit:false}}
  return {
    plan(input){return snapshot(build(input).jobs)},
    async generate(input,{onProgress}={}){
      fail(!busy,"WEEK_BUSY");busy=true;
      try{
        const {teacherId,jobs,teachingPreferences}=build(input);
        const notify=()=>{if(typeof onProgress==="function")try{onProgress(snapshot(jobs))}catch{}};
        notify();
        // Serial calls avoid bursts and race conditions in the source resolver.
        for(const j of jobs){
          if(j.status!=="PENDING")continue;
          let scope;
          try{
            scope=await resolveScope({...clone(j),teacherId});
          }catch{
            j.status="FAILED";j.reason="SOURCE_RESOLVER_FAILED";notify();continue;
          }
          const match=scope&&scope.teacherId===teacherId&&scope.classId===j.classId&&scope.subjectId===j.subjectId&&scope.date===j.date&&scope.academicYear===j.academicYear&&scope.week===j.week&&scope.session===j.session&&scope.duration===j.duration&&scope.calendarRevision===j.calendarRevision;
          if(!match){j.status="BLOCKED";j.reason="SOURCE_SESSION_MISMATCH";notify();continue;}
          let modelCalled=false,modelFailed=false;
          try{
            const draft=await grounded.generate({...scope,teachingPreferences},async request=>{
              modelCalled=true;
              try{return await model(request)}catch{modelFailed=true;throw Error("MODEL_FAILED")}
            });
            fail(draft?.status==="DRAFT_REVIEW_REQUIRED","UNEXPECTED_DRAFT_STATUS");
            j.status="DRAFT_REVIEW_REQUIRED";j.draft=draft;j.reason=null;
          }catch(e){
            j.status=modelCalled?"FAILED":"BLOCKED";
            j.reason=modelFailed?"MODEL_FAILED":allowedErrors.has(e?.message)?e.message:"DRAFT_GENERATION_FAILED";
          }
          notify();
        }
        return snapshot(jobs);
      }finally{busy=false}
    }
  };
}
