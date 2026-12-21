import {createWeeklyGenerator} from '../experimental/ai-weekly-rph.mjs';
import {createGroundedEngine} from '../experimental/ai-source-grounded.mjs';

async function testWeekly(createWeeklyGenerator,createGroundedEngine){
  const results=[],check=(n,v)=>{if(!v)throw Error(n);results.push(n)},copy=v=>JSON.parse(JSON.stringify(v));
  const reject=async(n,fn,code)=>{let error;try{await fn()}catch(e){error=e}check(n,error?.message===code)};
  const calendar=Array.from({length:7},(_,i)=>({date:"2027-01-"+(18+i),academicYear:2027,week:3,teaching:i<5&&i!==1,revision:"synthetic-calendar-v1"}));
  const row=(id,day,start,end,extra={})=>({id,day_of_week:day,start_time:start,end_time:end,teacher_id:"teacher-test",academic_year:2027,class_id:"class-a",subject_id:"math",...extra});
  const input={teacherId:"teacher-test",academicYear:2027,week:3,calendar,timetable:[
    row("d1b",1,"09:00","09:30"),row("d1a",1,"08:00","08:30"),row("holiday",2,"08:00","08:30"),
    row("no-source",3,"08:00","08:30"),row("bad-model",4,"08:00","08:30"),row("good-later",5,"08:00","08:30"),
    row("other-teacher",1,"08:00","08:30",{teacher_id:"other"}),row("last-year",1,"08:00","08:30",{academic_year:2026})]};
  const resolved=[],modelRequests=[];
  function scope(j){
    return {teacherId:j.teacherId,calendarRevision:j.calendarRevision,subjectId:j.subjectId,classId:j.classId,date:j.date,language:"en",year:2,academicYear:j.academicYear,week:j.week,session:j.session,duration:j.duration,teaching:true,scheduleMatched:true,mapVerified:true,exactSession:true,gate:{score:100,checks:[{ok:true}]},curriculum:{title:"Synthetic addition",sk:"DEMO-SK",sp:"DEMO-SP",objective:"Solve four of five addition questions.",criteria:"At least four correct.",rptRef:"r",dskpRef:"d",textbookRefs:["b"]},sources:[{id:"r",kind:"rpt",excerpt:"Synthetic addition",revision:"v1"},{id:"d",kind:"dskp",excerpt:"DEMO-SK DEMO-SP",revision:"v1"},{id:"b",kind:"textbook",excerpt:"Solve five addition questions.",page:12,revision:"v1"}].map(x=>({...x,verified:true,subjectId:j.subjectId,year:2,academicYear:j.academicYear,week:j.week,session:j.session})),coreTasks:[{id:"t1",text:"Solve five addition questions.",sourceId:"b"}]};
  }
  const resolver=async j=>{resolved.push(j.id);const s=scope(j);if(j.id==="no-source")s.sources=s.sources.filter(x=>x.kind!=="dskp");return s};
  const model=async r=>{
    modelRequests.push(r);
    if(r.context.session===5)throw Error("synthetic provider failure");
    return {phases:[{name:"Set induction – place value",minutes:5,coreTaskIds:[],teacher:"Show two two-digit numbers using a place-value chart.",pupils:"Identify the tens and ones.",assessment:"Listen for correct place values."},{name:"Practice – addition",minutes:r.context.duration-10,coreTaskIds:["t1"],teacher:"Model addition by combining tens and ones on a chart.",pupils:"Solve five addition questions, then compare answers in pairs and explain one solution.",assessment:"Check each pupil's written sums."},{name:"Closure – exit check",minutes:5,coreTaskIds:[],teacher:"Review one incorrect addition strategy.",pupils:"Explain a corrected sum independently.",assessment:"Check the exit answer."}],suggestions:[{kind:"pak21",title:"Think-Pair-Share",minutes:5,coreTaskId:"t1",steps:"Compare sums in pairs.",materials:"Cards",assessment:"Explain matches."}],differentiation:{support:"Use tens and ones counters to model the five sums with guidance.",core:"Solve all five addition questions independently using the chart.",challenge:"Explain a second addition strategy and create a similar sum."},pbd:{method:"Written work",evidence:"Five written addition answers and one explanation",criterion:r.context.curriculum.criteria}};
  };
  const weekly=createWeeklyGenerator({grounded:createGroundedEngine(),resolveScope:resolver,model});
  const plan=weekly.plan(input);
  check("Only authenticated teacher and academic year included",plan.counts.total===6);
  check("Same day sessions sorted and distinct",plan.sessions[0].id==="d1a"&&plan.sessions[1].id==="d1b"&&plan.sessions[1].session===2);
  check("Holiday skipped while later RPT ordinal is retained",plan.sessions[2].status==="NON_TEACHING"&&plan.sessions[3].session===4);
  check("Planning does not call sources or model",resolved.length===0&&modelRequests.length===0);
  const progress=[];
  const result=await weekly.generate(input,{onProgress:s=>progress.push(s.counts)});
  check("Three drafts, one source block, one AI failure, one holiday",result.counts.review===3&&result.counts.blocked===1&&result.counts.failed===1&&result.counts.skipped===1);
  check("No source fetch for holiday",!resolved.includes("holiday"));
  check("Missing DSKP prevents model call",!modelRequests.some(x=>x.context.session===4));
  check("AI error does not prevent later lesson",result.sessions.at(-1).status==="DRAFT_REVIEW_REQUIRED");
  check("No automatic approval or submission",result.canSubmit===false&&result.sessions.filter(x=>x.draft).every(x=>x.draft.status==="DRAFT_REVIEW_REQUIRED"&&x.draft.reflection===null));
  check("Balanced methods passed to real grounded contract",modelRequests.every(x=>x.context.teachingPreferences.mode==="balanced"&&x.context.teachingPreferences.length==="compact"&&x.context.teachingPreferences.activities.join(",")==="pak21,diff"));
  check("Class and teacher identity excluded from model",modelRequests.every(x=>!("classId" in x.context)&&!("teacherId" in x.context)));
  check("Progress starts pending and finishes settled",progress[0].pending===5&&progress.at(-1).pending===0);
  const overlapping=copy(input);overlapping.timetable.push(row("conflict",1,"08:15","08:45",{subject_id:"bm"}));
  const clash=weekly.plan(overlapping);check("Both conflicting periods blocked",clash.sessions.filter(x=>["d1a","conflict"].includes(x.id)).every(x=>x.reason==="TIMETABLE_OVERLAP"));
  const invalid=copy(input);invalid.timetable[0].start_time="bad";
  const invalidPlan=weekly.plan(invalid);check("Invalid time blocks ambiguous same-subject ordinals",invalidPlan.sessions.find(x=>x.id==="d1b").reason==="INVALID_TIME"&&invalidPlan.sessions.find(x=>x.id==="good-later").reason==="AMBIGUOUS_SESSION_ORDER");
  const duplicate=copy(input);duplicate.timetable.push(copy(duplicate.timetable[0]));
  await reject("Duplicate timetable id rejected",()=>weekly.generate(duplicate),"DUPLICATE_TIMETABLE_ID");
  const badCalendar=copy(input);badCalendar.calendar[1].week=4;
  await reject("Incorrect school calendar week rejected",()=>weekly.generate(badCalendar),"CALENDAR_NOT_VERIFIED");
  const empty=copy(input);empty.timetable=[];check("Empty timetable safely handled",(await weekly.generate(empty)).counts.total===0);
  const single=copy(input);single.timetable=[row("only",1,"08:00","08:30")];
  const mismatch=createWeeklyGenerator({grounded:createGroundedEngine(),resolveScope:async j=>({...scope(j),session:2}),model:async()=>{throw Error("Must not call")}});
  check("Wrong resolved session blocks model",(await mismatch.generate(single)).sessions[0].reason==="SOURCE_SESSION_MISMATCH");
  const wrongTeacher=createWeeklyGenerator({grounded:createGroundedEngine(),resolveScope:async j=>({...scope(j),teacherId:"other"}),model:async()=>{throw Error("Must not call")}});
  check("Wrong teacher context rejected",(await wrongTeacher.generate(single)).sessions[0].reason==="SOURCE_SESSION_MISMATCH");
  const wrongCalendar=createWeeklyGenerator({grounded:createGroundedEngine(),resolveScope:async j=>({...scope(j),calendarRevision:"old"}),model:async()=>{throw Error("Must not call")}});
  check("Stale calendar context rejected",(await wrongCalendar.generate(single)).sessions[0].reason==="SOURCE_SESSION_MISMATCH");
  const broken=createWeeklyGenerator({grounded:createGroundedEngine(),resolveScope:async()=>{throw Error("private detail")},model:async()=>{throw Error("Must not call")}});
  check("Resolver failure is sanitized",(await broken.generate(single)).sessions[0].reason==="SOURCE_RESOLVER_FAILED");
  let release;const wait=new Promise(r=>release=r);
  const concurrent=createWeeklyGenerator({grounded:createGroundedEngine(),resolveScope:async j=>{await wait;return scope(j)},model});
  const running=concurrent.generate(single);
  await reject("Concurrent weekly generation blocked",()=>concurrent.generate(single),"WEEK_BUSY");release();await running;
  check("Can generate again after previous batch settles",(await concurrent.generate(single)).counts.review===1);
  const profile={mode:"creative",length:"standard",activities:["game","pak21","hands","diff"]};
  const custom=await weekly.generate({...single,teachingPreferences:profile});
  check("Teacher weekly preference applied",custom.sessions[0].draft.teachingPreferences.mode==="creative"&&custom.sessions[0].draft.teachingPreferences.length==="standard");
  const quality=createWeeklyGenerator({grounded:createGroundedEngine(),resolveScope:resolver,model:async r=>{const d=await model(r);if(r.context.session===1)d.phases=[{...d.phases[1],minutes:r.context.duration}];return d}});
  const q=await quality.generate(input);
  check("Pedagogy failure reason preserved; later sessions can still generate",q.sessions[0].reason==="PEDAGOGY_PHASE_SEQUENCE"&&q.sessions[0].status==="FAILED"&&q.sessions.at(-1).status==="DRAFT_REVIEW_REQUIRED");
  return results;
}
const results=await testWeekly(createWeeklyGenerator,createGroundedEngine);
for(const name of results)console.log('PASS '+name);
console.log(results.length+' weekly synthetic checks passed');
