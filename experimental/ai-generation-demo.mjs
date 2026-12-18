// Entirely synthetic data and deterministic mock model; not official curriculum.
export function createGenerationDemo(){
 const teacherId="demo-teacher",academicYear=2027,week=3;
 const calendar=Array.from({length:7},(_,i)=>({date:"2027-01-"+(18+i),academicYear,week,teaching:i<5&&i!==1,revision:"synthetic-v1"}));
 const timetable=[1,2,3,4,5].map(i=>({id:"demo-"+i,teacher_id:teacherId,academic_year:academicYear,day_of_week:i,start_time:"08:00",end_time:"08:30",class_id:"demo-year-2",subject_id:"demo-math"}));
 let missing=false,changed=false,modelCalls=0;
 const scope=j=>{
   const task="Solve five addition questions: 23+14, 31+12, 42+16, 25+13 and 51+17.";
   return {teacherId,calendarRevision:j.calendarRevision,subjectId:j.subjectId,classId:j.classId,date:j.date,language:"en",year:2,academicYear:j.academicYear,week:j.week,session:j.session,duration:j.duration,teaching:true,scheduleMatched:true,mapVerified:true,exactSession:true,gate:{score:100,checks:[{ok:true}]},curriculum:{title:"Synthetic addition",sk:"DEMO-SK",sp:"DEMO-SP",objective:"Solve four of five addition questions.",criteria:"At least four correct.",rptRef:"r",dskpRef:"d",textbookRefs:["b"]},sources:[{id:"r",kind:"rpt",excerpt:"Synthetic addition"},{id:"d",kind:"dskp",excerpt:"DEMO-SK DEMO-SP"},{id:"b",kind:"textbook",page:12,excerpt:task}].filter(s=>!(missing&&j.id==="demo-3"&&s.kind==="dskp")).map(s=>({...s,revision:changed&&j.id==="demo-1"?"v2":"v1",verified:true,subjectId:j.subjectId,year:2,academicYear:j.academicYear,week:j.week,session:j.session})),coreTasks:[{id:"t1",sourceId:"b",text:task}]};
 };
 const model=async r=>{
   modelCalls++;
   return {phases:[{name:"Set induction – place value",minutes:5,coreTaskIds:[],teacher:"Show 23 and 14 on a tens and ones chart.",pupils:"Identify tens and ones, then predict the sum.",assessment:"Listen for correct place values."},{name:"Practice – solve and compare",minutes:20,coreTaskIds:["t1"],teacher:"Model 23 + 14 using place value, then guide pupils through the next sum.",pupils:"Solve all five textbook sums, swap answers with a partner and explain one correction.",assessment:"Check at least four of five written answers."},{name:"Closure – exit check",minutes:5,coreTaskIds:[],teacher:"Review one addition error from practice.",pupils:"Explain the corrected sum independently.",assessment:"Check the exit answer."}],suggestions:[],differentiation:{support:"Use tens and ones counters to model the five sums with guidance.",core:"Solve all five addition questions independently using the chart.",challenge:"Explain a second addition strategy and create a similar sum."},pbd:{method:"Written work and observation",evidence:"Five written addition answers and one explanation",criterion:r.context.curriculum.criteria}};
 };
 return {teacherId,academicYear,week,loadWeek:async()=>({teacherId,academicYear,week,calendar,timetable}),resolveScope:async j=>scope(j),model,setMissing:v=>missing=v,setChanged:v=>changed=v,modelCalls:()=>modelCalls};
}
