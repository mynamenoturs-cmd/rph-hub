// Synthetic workflow contract only; no real AI, database, DOCX, Drive, or Classroom calls.
// Do not import into production. Run: node tests/ai-erph-workflow-pilot.test.mjs
function createPilot({generate,save,docx,upload,open}){
  const clone=x=>JSON.parse(JSON.stringify(x));
  const require=(condition,message)=>{if(!condition)throw Error(message)};
  let stage="EMPTY", scope=null, draft=null, reviewed=null, record=null, file=null, busy=false;
  const state=()=>clone({stage,scope,draft,reviewed,record,file});
  function checkScope(s){
    require(s&&s.teacherId&&s.account&&s.classId&&s.subjectId&&Number.isInteger(s.year)&&Number.isInteger(s.academicYear)&&Number.isInteger(s.week)&&Number.isInteger(s.session)&&Number.isInteger(s.duration)&&s.duration>0&&s.date,"SESSION_INVALID");
    require(s.teaching===true&&s.scheduleMatched===true&&s.mapVerified===true&&s.exactSession===true,"SESSION_NOT_VERIFIED");
    require(Array.isArray(s.gate?.checks)&&s.gate.checks.length>0&&s.gate.checks.every(c=>c.ok===true)&&s.gate.score===100,"ACCURACY_GATE_FAILED");
    require(Array.isArray(s.sources)&&["rpt","dskp","textbook"].every(kind=>s.sources.some(x=>x.kind===kind&&x.verified===true&&x.id&&x.revision&&x.excerpt&&x.subjectId===s.subjectId&&x.year===s.year&&x.academicYear===s.academicYear&&x.week===s.week&&x.session===s.session&&(kind!=="textbook"||Number.isInteger(x.page)&&x.page>0))),"SOURCE_MISSING_OR_MISMATCH");
  }
  function checkDraft(d){
    const keys=["objective","criteria","activities","pbd","differentiation","evidenceIds"];
    require(d&&Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k)),"AI_SCHEMA_INVALID");
    require(["objective","criteria","pbd","differentiation"].every(k=>typeof d[k]==="string"&&d[k].trim()),"AI_FIELD_MISSING");
    require(Array.isArray(d.activities)&&d.activities.length>0&&d.activities.every(a=>a&&Object.keys(a).length===2&&typeof a.text==="string"&&a.text.trim()&&Number.isInteger(a.minutes)&&a.minutes>0)&&d.activities.reduce((n,a)=>n+a.minutes,0)===scope.duration,"DURATION_MISMATCH");
    require(Array.isArray(d.evidenceIds)&&d.evidenceIds.length>0&&d.evidenceIds.every(id=>scope.sources.some(s=>s.id===id))&&["rpt","dskp","textbook"].every(kind=>scope.sources.some(s=>s.kind===kind&&d.evidenceIds.includes(s.id))),"EVIDENCE_MISMATCH");
  }
  async function atomic(fn){require(!busy,"BUSY");busy=true;try{return await fn()}finally{busy=false}}
  return {
    state,
    async generate(input){return atomic(async()=>{stage="EMPTY";scope=draft=reviewed=record=file=null;checkScope(input);scope=clone(input);const result=await generate(clone(scope));checkDraft(result);draft=clone(result);stage="DRAFT";return state()})},
    edit(next){require(!busy&&["DRAFT","REVIEWED"].includes(stage),"EDIT_NOT_ALLOWED");checkDraft(next);draft=clone(next);reviewed=record=file=null;stage="DRAFT";return state()},
    approve(teacherId){require(!busy&&stage==="DRAFT"&&teacherId===scope.teacherId,"TEACHER_REVIEW_REQUIRED");checkScope(scope);checkDraft(draft);reviewed=clone({scope,draft});stage="REVIEWED";return state()},
    async save(teacherId){return atomic(async()=>{require(stage==="REVIEWED"&&teacherId===scope.teacherId,"TEACHER_REVIEW_REQUIRED");const saved=await save(clone(reviewed));require(saved?.id,"SAVE_FAILED");record=clone(saved);stage="SAVED";return state()})},
    async prepare(account){return atomic(async()=>{require(stage==="SAVED"&&account===scope.account,"APPROVED_RECORD_OR_ACCOUNT_REQUIRED");const blob=await docx(clone(reviewed),clone(record));const result=await upload({blob,account,recordId:record.id});require(result?.id&&result.account===account&&result.recordId===record.id,"UPLOAD_FAILED");file=clone(result);stage="DRIVE_READY";return state()})},
    async openAssignment(target,confirmation){return atomic(async()=>{require(stage==="DRIVE_READY","DRIVE_REQUIRED");require(target?.id&&target.courseId&&target.workType==="ASSIGNMENT"&&target.state==="PUBLISHED"&&target.account===scope.account&&target.role==="PARTICIPANT"&&confirmation?.courseId===target.courseId&&confirmation?.assignmentId===target.id&&confirmation?.week===scope.week&&confirmation?.academicYear===scope.academicYear&&confirmation?.confirmed===true,"ASSIGNMENT_NOT_CONFIRMED");require(typeof target.alternateLink==="string"&&/^https:\/\/classroom\.google\.com\/(?:u\/[0-9]+\/)?c\/[A-Za-z0-9_-]+\/a\/[A-Za-z0-9_-]+\/details$/.test(target.alternateLink),"INVALID_CLASSROOM_LINK");await open(target.alternateLink);stage="MANUAL_SUBMISSION_REQUIRED";return state()})}
  };
}

async function runSynthetic(){
  const calls=[], results=[];
  const assert=(condition,message)=>{if(!condition)throw Error(message)};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const input={teacherId:"synthetic-teacher",account:"teacher@example.invalid",classId:"test-class",subjectId:"test-math",year:2,academicYear:2027,week:3,session:1,duration:60,date:"2027-01-18",teaching:true,scheduleMatched:true,mapVerified:true,exactSession:true,gate:{score:100,checks:[{ok:true},{ok:true}]},sources:["rpt","dskp","textbook"].map(kind=>({kind,id:kind+"-test",revision:"v1",verified:true,subjectId:"test-math",year:2,academicYear:2027,week:3,session:1,page:12,excerpt:"SYNTHETIC ONLY: add two numbers within 100"}))};
  const good={objective:"Solve 4 of 5 addition questions.",criteria:"At least 4 correct.",activities:[{text:"Demonstrate addition",minutes:15},{text:"Guided and independent practice",minutes:45}],pbd:"Check five answers.",differentiation:"Use counters or extension questions.",evidenceIds:["rpt-test","dskp-test","textbook-test"]};
  let ai=clone(good), failUpload=false;
  const make=()=>createPilot({generate:async()=>{calls.push("ai");return clone(ai)},save:async()=>{calls.push("save");return{id:"mock-record"}},docx:async()=>{calls.push("docx");return "MOCK_DOCX_NOT_A_FILE"},upload:async v=>{calls.push("upload");if(failUpload)throw Error("MOCK_UPLOAD_FAILED");return{id:"mock-drive",account:v.account,recordId:v.recordId}},open:async()=>{calls.push("open")}});
  const target={id:"mock-assignment",courseId:"mock-course",workType:"ASSIGNMENT",state:"PUBLISHED",account:input.account,role:"PARTICIPANT",alternateLink:"https://classroom.google.com/c/mock/a/mock/details"};
  const confirm={courseId:target.courseId,assignmentId:target.id,week:3,academicYear:2027,confirmed:true};
  const reject=async(name,fn,code)=>{let caught;try{await fn()}catch(e){caught=e}assert(caught?.message===code,name+": "+caught?.message);results.push({name,pass:true})};
  const pass=(name,condition)=>{assert(condition,name);results.push({name,pass:true})};
  let p=make();
  await reject("Missing DSKP blocks AI",()=>p.generate({...input,sources:input.sources.filter(s=>s.kind!=="dskp")}),"SOURCE_MISSING_OR_MISMATCH");
  await reject("Failed accuracy gate blocks AI",()=>p.generate({...input,gate:{score:90,checks:[{ok:false}]}}),"ACCURACY_GATE_FAILED");
  await reject("Wrong timetable session blocks AI",()=>p.generate({...input,exactSession:false}),"SESSION_NOT_VERIFIED");
  await reject("Non-teaching week blocks AI",()=>p.generate({...input,teaching:false}),"SESSION_NOT_VERIFIED");
  pass("No AI or external adapter called on failed preflight",calls.length===0);
  ai={...good,sk:"invented"};await reject("AI cannot overwrite locked standard",()=>p.generate(input),"AI_SCHEMA_INVALID");
  ai={...good,evidenceIds:["invented"]};await reject("Unknown source rejected",()=>p.generate(input),"EVIDENCE_MISMATCH");
  ai={...good,activities:[{text:"Practice",minutes:20}]};await reject("Wrong duration rejected",()=>p.generate(input),"DURATION_MISMATCH");
  ai=clone(good);await p.generate(input);
  await reject("Save before teacher review blocked",()=>p.save(input.teacherId),"TEACHER_REVIEW_REQUIRED");
  await reject("Drive before save blocked",()=>p.prepare(input.account),"APPROVED_RECORD_OR_ACCOUNT_REQUIRED");
  await reject("Wrong teacher cannot approve",()=>p.approve("other"),"TEACHER_REVIEW_REQUIRED");
  p.approve(input.teacherId);p.edit({...good,objective:"Solve five addition questions."});
  await reject("Edit invalidates teacher approval",()=>p.save(input.teacherId),"TEACHER_REVIEW_REQUIRED");
  p.approve(input.teacherId);await p.save(input.teacherId);
  await reject("Wrong DELIMa account blocked",()=>p.prepare("other@example.invalid"),"APPROVED_RECORD_OR_ACCOUNT_REQUIRED");
  failUpload=true;await reject("Mock upload failure does not open assignment",()=>p.prepare(input.account),"MOCK_UPLOAD_FAILED");
  await reject("Assignment before successful upload blocked",()=>p.openAssignment(target,confirm),"DRIVE_REQUIRED");
  failUpload=false;await p.prepare(input.account);
  await reject("Wrong week blocked",()=>p.openAssignment(target,{...confirm,week:4}),"ASSIGNMENT_NOT_CONFIRMED");
  await reject("Wrong assignment blocked",()=>p.openAssignment({...target,id:"other"},confirm),"ASSIGNMENT_NOT_CONFIRMED");
  await reject("Material cannot replace assignment",()=>p.openAssignment({...target,workType:"MATERIAL"},confirm),"ASSIGNMENT_NOT_CONFIRMED");
  await reject("Non-Classroom URL blocked",()=>p.openAssignment({...target,alternateLink:"https://example.invalid/"},confirm),"INVALID_CLASSROOM_LINK");
  await p.openAssignment(target,confirm);
  pass("Ends at manual submission, not submitted",p.state().stage==="MANUAL_SUBMISSION_REQUIRED");
  pass("Save once, successful upload once after failed attempt, open once",calls.filter(x=>x==="save").length===1&&calls.filter(x=>x==="upload").length===2&&calls.filter(x=>x==="open").length===1);
  return {results,calls,finalStage:p.state().stage};
}

const result=await runSynthetic();
for(const test of result.results) console.log('PASS '+test.name);
console.log(result.results.length+' synthetic checks passed; '+result.finalStage);
