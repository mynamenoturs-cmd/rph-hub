import { createGroundedEngine, DEFAULT_TEACHING_PREFERENCES } from '../experimental/ai-source-grounded.mjs';

async function testGrounded(createGroundedEngine){
  const clone=x=>JSON.parse(JSON.stringify(x)),engine=createGroundedEngine(),results=[];
  const check=(name,condition)=>{if(!condition)throw Error(name);results.push(name)};
  let calls=0;
  const scope={subjectId:"math-demo",classId:"class-demo",date:"2027-01-18",language:"en",year:2,academicYear:2027,week:3,session:1,duration:60,teaching:true,scheduleMatched:true,mapVerified:true,exactSession:true,gate:{score:100,checks:[{ok:true}]},curriculum:{title:"Synthetic addition",sk:"DEMO-SK",sp:"DEMO-SP",objective:"Solve four of five addition questions.",criteria:"At least four correct.",rptRef:"r",dskpRef:"d",textbookRefs:["b"]},sources:[{id:"r",kind:"rpt",excerpt:"Synthetic addition",revision:"v1"},{id:"d",kind:"dskp",excerpt:"DEMO-SK DEMO-SP",revision:"v1"},{id:"b",kind:"textbook",excerpt:"Add 23 and 14. Solve five addition questions.",page:12,revision:"v1"}].map(x=>({...x,verified:true,subjectId:"math-demo",year:2,academicYear:2027,week:3,session:1})),coreTasks:[{id:"t1",text:"Add 23 and 14.",sourceId:"b"},{id:"t2",text:"Solve five addition questions.",sourceId:"b"}]};
  const legacyPreferences={mode:"balanced",length:"standard",activities:["game","pak21","hands","diff"]};
  scope.teachingPreferences=legacyPreferences;
  const good={phases:[{name:"Introduction",minutes:10,coreTaskIds:[],teacher:"Show counters.",pupils:"Observe.",assessment:"Oral answer."},{name:"Practice",minutes:45,coreTaskIds:["t1","t2"],teacher:"Guide addition.",pupils:"Complete source tasks.",assessment:"Check work."},{name:"Closure",minutes:5,coreTaskIds:[],teacher:"Review.",pupils:"Explain strategy.",assessment:"Exit ticket."}],suggestions:[{kind:"game",title:"Addition Bingo",minutes:10,coreTaskId:"t2",steps:"Match sums to answers.",materials:"Paper cards",assessment:"Explain matches."}],differentiation:{support:"Use counters.",core:"Complete source tasks.",challenge:"Explain two strategies."},pbd:{method:"Observation and written work",evidence:"Five answers",criterion:scope.curriculum.criteria}};
  const model=async request=>{
    calls++;
    check("Model receives no class identity",!Object.hasOwn(request.context,"classId"));
    check("Default teaching preference is Balanced",request.context.teachingPreferences.mode==="balanced");
    check("Exactly selected methods sent to model",JSON.stringify(request.context.teachingPreferences.activities)===JSON.stringify(["game","pak21","hands","diff"]));
    check("Preference is explicit in model instruction",request.instruction.includes("Teaching style: balanced")&&request.instruction.includes("one per selected method"));
    request.context.teachingPreferences.activities.push("digital");
    return clone(good)
  };
  const reject=async(name,mutate,code,outputMutation=false)=>{const input=clone(scope),output=clone(good);mutate(outputMutation?output:input);let error;try{await engine.generate(input,async()=>{calls++;return output})}catch(e){error=e}check(name,error?.message===code)};
  await reject("Missing RPT",s=>s.sources=s.sources.filter(x=>x.kind!=="rpt"),"REQUIRED_SOURCE_MISSING");
  await reject("Missing DSKP",s=>s.sources=s.sources.filter(x=>x.kind!=="dskp"),"REQUIRED_SOURCE_MISSING");
  await reject("Missing textbook",s=>s.sources=s.sources.filter(x=>x.kind!=="textbook"),"REQUIRED_SOURCE_MISSING");
  await reject("Wrong academic year",s=>s.sources[0].academicYear=2026,"SOURCE_SCOPE_INVALID");
  await reject("Wrong subject",s=>s.sources[1].subjectId="other","SOURCE_SCOPE_INVALID");
  await reject("Wrong session",s=>s.sources[2].session=2,"SOURCE_SCOPE_INVALID");
  await reject("Gate failure",s=>s.gate.checks[0].ok=false,"ACCURACY_GATE_FAILED");
  await reject("No teaching",s=>s.teaching=false,"SESSION_NOT_VERIFIED");
  await reject("Fabricated source task",s=>s.coreTasks[0].text="Multiply numbers.","CORE_TASK_NOT_IN_SOURCE");
  await reject("Unmatched standard",s=>s.curriculum.sp="DEMO-FAKE","CURRICULUM_EVIDENCE_MISMATCH");
  check("Preflight failures never call model",calls===0);
  const plan=await engine.generate(scope,model);
  check("Verified curriculum retained",JSON.stringify(plan.curriculum)===JSON.stringify(scope.curriculum));
  check("Textbook task text retained",plan.phases[1].coreTasks[0].text===scope.coreTasks[0].text);
  check("Games separately marked optional AI",plan.suggestions[0].origin==="AI_SUGGESTION"&&plan.suggestions[0].optional&&plan.suggestions[0].timing==="WITHIN_LINKED_PHASE_NOT_ADDITIVE");
  check("Reflection not invented",plan.reflection===null);
  check("Review is mandatory",plan.status==="DRAFT_REVIEW_REQUIRED");
  await reject("AI cannot replace SK",o=>o.sk="other","AI_SCHEMA_INVALID",true);
  await reject("Missing core task",o=>o.phases[1].coreTaskIds=["t1"],"CORE_TASK_COVERAGE_FAILED",true);
  await reject("Repeated core task",o=>o.phases[0].coreTaskIds=["t1"],"CORE_TASK_COVERAGE_FAILED",true);
  await reject("Wrong total minutes",o=>o.phases[0].minutes=15,"DURATION_MISMATCH",true);
  await reject("Game not linked to verified task",o=>o.suggestions[0].coreTaskId="invented","SUGGESTION_INVALID",true);
  await reject("Game exceeds allotted phase",o=>o.suggestions[0].minutes=46,"SUGGESTION_INVALID",true);
  await reject("Fake textbook citation on game",o=>o.suggestions[0].page=99,"SUGGESTION_INVALID",true);
  await reject("Missing differentiated tier",o=>delete o.differentiation.support,"DIFFERENTIATION_INVALID",true);
  await reject("Changed assessment criterion",o=>o.pbd.criterion="All correct.","PBD_CRITERION_MISMATCH",true);
  const edited=clone(good);edited.suggestions=[];const reviewed=engine.validateTeacherEdits(scope,edited);
  check("Teacher can remove all optional suggestions",reviewed.suggestions.length===0&&reviewed.phases[1].coreTasks.length===2);
  check("Model cannot mutate default preferences",JSON.stringify(DEFAULT_TEACHING_PREFERENCES.activities)===JSON.stringify(["pak21","diff"])&&scope.teachingPreferences.activities.length===4);
  check("Draft carries selected preferences",JSON.stringify(plan.teachingPreferences)===JSON.stringify(legacyPreferences));
  const balanced=clone(good);
  balanced.suggestions.push(
    {...good.suggestions[0],kind:"pak21",title:"Think-Pair-Share",steps:"Compare solutions in pairs."},
    {...good.suggestions[0],kind:"hands_on",title:"Number blocks",steps:"Model the addition using counters."}
  );
  const all=await engine.generate(scope,async()=>balanced);
  check("All three selected creative methods accepted",all.suggestions.length===3&&all.suggestions.map(a=>a.kind).join(",")==="game,pak21,hands_on");
  check("All three differentiated tiers retained",Object.keys(all.differentiation).sort().join(",")==="challenge,core,support");
  check("Total timetable duration unchanged",all.phases.reduce((sum,p)=>sum+p.minutes,0)===scope.duration);
  check("Optional activity time not added to timetable",all.suggestions.every(a=>a.optional&&a.timing==="WITHIN_LINKED_PHASE_NOT_ADDITIVE"));
  await reject("Unselected digital suggestion rejected",o=>o.suggestions[0].kind="digital","SUGGESTION_INVALID",true);
  await reject("Unselected inquiry suggestion rejected",o=>o.suggestions[0].kind="inquiry","SUGGESTION_INVALID",true);
  await reject("Duplicate activity method rejected",o=>o.suggestions.push({...o.suggestions[0]}),"DUPLICATE_SUGGESTION_KIND",true);
  await reject("More than three optional suggestions rejected",o=>o.suggestions.push(...[1,2,3].map(i=>({...o.suggestions[0],title:"Extra "+i}))),"SUGGESTION_INVALID",true);
  const noGame=clone(good);noGame.suggestions=[];
  const suitable=await engine.generate(scope,async()=>noGame);
  check("No forced games when unsuitable",suitable.suggestions.length===0&&suitable.status==="DRAFT_REVIEW_REQUIRED");
  check("Selected methods never bypass teacher review",all.status==="DRAFT_REVIEW_REQUIRED"&&all.reflection===null);
  const compactScope=clone(scope);delete compactScope.teachingPreferences;
  const compact=clone(good);compact.suggestions=[{...good.suggestions[0],kind:"pak21",title:"Think-Pair-Share",steps:"Compare addition answers in pairs."}];compact.phases[1].pupils="Complete source tasks, then compare answers in pairs.";
  const compactDraft=await engine.generate(compactScope,async r=>{
    check("Compact PAK21 and differentiation default",JSON.stringify(r.context.teachingPreferences)===JSON.stringify(DEFAULT_TEACHING_PREFERENCES));
    check("Model instructed to embed concrete PAK21 and avoid filler",r.instruction.includes("embed one concrete")&&r.instruction.includes("avoid generic filler"));
    return compact;
  });
  check("Compact draft retains exact source and differentiation",compactDraft.phases[1].coreTasks.length===2&&Object.keys(compactDraft.differentiation).length===3);
  let error;
  try{await engine.generate(compactScope,async()=>good)}catch(e){error=e}check("Game not forced in compact default",error?.message==="SUGGESTION_INVALID");
  error=null;try{await engine.generate(compactScope,async()=>({...compact,phases:compact.phases.map(p=>({...p,teacher:"word ".repeat(46)}))}))}catch(e){error=e}check("Overlong compact field rejected",error?.message==="DRAFT_TOO_VERBOSE");
  error=null;try{await engine.generate({...compactScope,teachingPreferences:{mode:"creative",length:"compact",activities:["pak21"]}},async()=>compact)}catch(e){error=e}check("Differentiation retained in every profile",error?.message==="TEACHING_PREFERENCES_INVALID");
  const creativeScope={...compactScope,teachingPreferences:{mode:"creative",length:"compact",activities:["game","pak21","hands","diff"]}};
  const creative=await engine.generate(creativeScope,async()=>good);
  check("Teacher can choose creative compact game",creative.teachingPreferences.mode==="creative"&&creative.suggestions[0].kind==="game");
  error=null;try{await engine.generate(creativeScope,async()=>balanced)}catch(e){error=e}check("Compact length limits optional suggestions",error?.message==="SUGGESTION_INVALID");
  const strictScope={...compactScope,teachingPreferences:{mode:"strict",length:"compact",activities:["diff"]}};
  const strict=await engine.generate(strictScope,async()=>({...good,suggestions:[]}));
  check("Teacher can choose source-only method",strict.suggestions.length===0&&strict.curriculum.sp===scope.curriculum.sp);
  await reject("Preference cannot bypass failed gate",s=>{s.teachingPreferences={mode:"creative",length:"standard",activities:["game","pak21","hands","diff"]};s.gate.score=99},"ACCURACY_GATE_FAILED");
  const libraryScope={...clone(compactScope),libraryExamples:[{id:"old-rph",approved:true,qualityScore:100,content:"LIBRARY_ONLY_SENTINEL generic content"}],approvedLibrary:{content:"LIBRARY_ONLY_SENTINEL"}};
  const fresh=await engine.generate(libraryScope,async request=>{
    check("Source-only policy is explicit",request.context.referencePolicy==="SOURCE_ONLY"&&request.instruction.includes("Library approval is not evidence"));
    check("Historical examples never sent to model",!JSON.stringify(request).includes("LIBRARY_ONLY_SENTINEL"));
    check("Library field cannot add new curriculum evidence",request.context.sources.every(x=>["rpt","dskp","textbook"].includes(x.kind)));
    return compact;
  });
  check("Draft records source-only provenance",fresh.referencePolicy==="SOURCE_ONLY"&&fresh.sourceEvidence.length===3);
  const noLibrary=await engine.generate(compactScope,async()=>compact);
  check("Draft works without any library",JSON.stringify(fresh)===JSON.stringify(noLibrary));
  let libraryError;
  try{await engine.generate({...libraryScope,sources:libraryScope.sources.filter(x=>x.kind!=="textbook")},async()=>{throw Error("MODEL_SHOULD_NOT_RUN")})}catch(e){libraryError=e}
  check("Approved library cannot replace textbook",libraryError?.message==="REQUIRED_SOURCE_MISSING");
  libraryError=null;
  try{await engine.generate({...libraryScope,gate:{score:90,checks:[{ok:false}]}},async()=>{throw Error("MODEL_SHOULD_NOT_RUN")})}catch(e){libraryError=e}
  check("Library never bypasses gate",libraryError?.message==="ACCURACY_GATE_FAILED");
  return results;
}
const results=await testGrounded(createGroundedEngine);
for (const name of results) console.log('PASS '+name);
console.log(results.length+' source-grounded synthetic checks passed');
