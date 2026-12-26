// In-memory review controller for isolated preview; trusted adapters mandatory.
export function createGenerationCenter({teacherId,grounded,weekly,loadWeek,resolveScope}){
  // In-memory preview controller, not an authentication or persistence layer.
  // Server must bind teacherId and loadWeek/resolveScope to canonical authorized data.
  const fail=(ok,code)=>{if(!ok)throw Error(code)};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  fail(typeof teacherId==="string"&&teacherId&&grounded?.validateTeacherEdits&&weekly?.plan&&weekly?.generate&&typeof loadWeek==="function"&&typeof resolveScope==="function","CENTER_ADAPTER_REQUIRED");
  let weekInput=null,rows=[],busy=false,runRevision=0;
  const asEditable=d=>({phases:d.phases.map(({name,minutes,coreTaskIds,teacher,pupils,assessment})=>({name,minutes,coreTaskIds,teacher,pupils,assessment})),suggestions:d.suggestions.map(({kind,title,minutes,coreTaskId,steps,materials,assessment})=>({kind,title,minutes,coreTaskId,steps,materials,assessment})),differentiation:clone(d.differentiation),pbd:clone(d.pbd)});
  function state(){
    const count={total:rows.length,pending:0,review:0,approved:0,blocked:0,failed:0,skipped:0};
    for(const r of rows){const k={PENDING:"pending",DRAFT_REVIEW_REQUIRED:"review",REVIEW_APPROVED:"approved",BLOCKED:"blocked",FAILED:"failed",NON_TEACHING:"skipped"}[r.status];if(k)count[k]++}
    return clone({runRevision,busy,week:weekInput?.week??null,academicYear:weekInput?.academicYear??null,sessions:rows,counts:count,canPrepare:!busy&&count.approved>0&&count.approved+count.skipped===count.total,canSubmit:false});
  }
  async function atomic(fn){fail(!busy,"CENTER_BUSY");busy=true;try{return await fn()}finally{busy=false}}
  const find=(id,revision,run)=>{fail(run===runRevision,"STALE_BATCH");const row=rows.find(x=>x.id===id);fail(row&&["DRAFT_REVIEW_REQUIRED","REVIEW_APPROVED"].includes(row.status)&&row.draft,"DRAFT_NOT_AVAILABLE");fail(row.revision===revision,"STALE_DRAFT");return row};
  async function checkDraft(row,output){
    const s=await resolveScope({...clone(row),teacherId});
    fail(s&&s.teacherId===teacherId&&["classId","subjectId","date","academicYear","week","session","duration","calendarRevision"].every(k=>s[k]===row[k]),"SOURCE_SESSION_MISMATCH");
    const current=grounded.validateTeacherEdits({...s,teachingPreferences:row.draft.teachingPreferences},output);
    const locked=d=>({scope:d.scope,curriculum:d.curriculum,sourceEvidence:d.sourceEvidence,coreTasks:d.phases.flatMap(p=>p.coreTasks).sort((a,b)=>a.id.localeCompare(b.id)),referencePolicy:d.referencePolicy,teachingPreferences:d.teachingPreferences});
    fail(stable(locked(current))===stable(locked(row.draft)),"SOURCE_CHANGED");
    return current;
  }
  function unapprove(row){row.status="DRAFT_REVIEW_REQUIRED";delete row.approval;row.revision++}
  async function checked(row,output){try{return await checkDraft(row,output)}catch(e){if(row.status==="REVIEW_APPROVED")unapprove(row);throw e}}
  async function selectWeek({academicYear,week,preferences}){
    const loaded=await loadWeek({teacherId,academicYear,week});
    fail(loaded?.teacherId===teacherId&&loaded.academicYear===academicYear&&loaded.week===week,"WEEK_NOT_AUTHORIZED");
    const input=clone({...loaded,teachingPreferences:preferences??loaded.teachingPreferences??null});
    if(input.teachingPreferences===null)delete input.teachingPreferences;
    const planned=weekly.plan(input);weekInput=input;rows=planned.sessions.map(r=>({...r,revision:0}));runRevision++;
  }
  return {
    state,
    editable(id){fail(!busy,"CENTER_BUSY");const r=rows.find(x=>x.id===id);fail(r?.draft,"DRAFT_NOT_AVAILABLE");return clone(asEditable(r.draft))},
    async plan(selection){await atomic(()=>selectWeek(selection));return state()},
    async generate({onProgress}={}){
      await atomic(async()=>{
        fail(weekInput&&rows.every(r=>!r.draft),"REPLAN_REQUIRED");
        const result=await weekly.generate(clone(weekInput),{onProgress:p=>{rows=p.sessions.map(r=>({...r,revision:0}));if(typeof onProgress==="function")onProgress(state())}});
        rows=result.sessions.map(r=>({...r,revision:r.draft?1:0}));
      });return state()
    },
    async edit(id,revision,run,output){
      await atomic(async()=>{const r=find(id,revision,run);const d=await checked(r,output);r.draft=d;unapprove(r)});return state()
    },
    async approve(id,revision,run,confirmation){
      await atomic(async()=>{
        const r=find(id,revision,run);
        fail(confirmation?.curriculum===true&&confirmation?.pedagogy===true&&confirmation?.timing===true,"TEACHER_CONFIRMATION_REQUIRED");
        r.draft=await checked(r,asEditable(r.draft));r.revision++;r.status="REVIEW_APPROVED";r.approval={teacherId,revision:r.revision,confirmed:true};
      });return state()
    },
    async prepareWeekly(){
      return atomic(async()=>{
        fail(rows.some(r=>r.status==="REVIEW_APPROVED")&&rows.every(r=>["REVIEW_APPROVED","NON_TEACHING"].includes(r.status)),"WEEK_REVIEW_INCOMPLETE");
        const lessons=[];
        for(const r of rows.filter(x=>x.status==="REVIEW_APPROVED")){
          fail(r.approval?.teacherId===teacherId&&r.approval.revision===r.revision,"STALE_APPROVAL");
          const draft=await checked(r,asEditable(r.draft));
          lessons.push({lessonId:r.id,revision:r.revision,draft,approval:clone(r.approval)});
        }
        return clone({schema:"rph-weekly-approved-preview-v1",teacherId,week:weekInput.week,academicYear:weekInput.academicYear,lessons,skipped:rows.filter(x=>x.status==="NON_TEACHING").map(({id,date,reason})=>({id,date,reason})),status:"READY_FOR_EXPORT_ADAPTER",canSubmit:false});
      })
    }
  };
}
