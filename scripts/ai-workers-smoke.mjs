// Explicit opt-in remote inference smoke test; SYNTHETIC curriculum only.
import {createGroundedEngine} from '../experimental/ai-source-grounded.mjs';
import {createWorkersAIModel} from '../experimental/ai-workers-model.mjs';
if(process.env.RPH_AI_SMOKE!=="1"){
  console.log("SKIP: set RPH_AI_SMOKE=1 to explicitly allow one billable/quota-consuming AI call.");
  process.exit(0);
}
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
const token=process.env.CLOUDFLARE_AI_TOKEN;
if(!/^[a-f0-9]{32}$/i.test(account||"")||!token){
  console.error("Missing valid CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_AI_TOKEN.");process.exit(1);
}
const scope={classId:"synthetic-class",subjectId:"synthetic-math",date:"2027-01-18",language:"en",year:2,academicYear:2027,week:3,session:1,duration:30,teaching:true,scheduleMatched:true,mapVerified:true,exactSession:true,gate:{score:100,checks:[{ok:true}]},curriculum:{title:"Synthetic addition",sk:"DEMO-SK",sp:"DEMO-SP",objective:"Solve four of five addition questions.",criteria:"At least four correct.",rptRef:"r",dskpRef:"d",textbookRefs:["b"]},sources:[{id:"r",kind:"rpt",revision:"demo-v1",excerpt:"Synthetic addition"},{id:"d",kind:"dskp",revision:"demo-v1",excerpt:"DEMO-SK DEMO-SP"},{id:"b",kind:"textbook",revision:"demo-v1",page:12,excerpt:"Solve five addition questions: 23+14, 31+12, 42+16, 25+13 and 51+17."}].map(x=>({...x,verified:true,subjectId:"synthetic-math",year:2,academicYear:2027,week:3,session:1})),coreTasks:[{id:"t1",text:"Solve five addition questions: 23+14, 31+12, 42+16, 25+13 and 51+17.",sourceId:"b"}]};
const {createEducationAgent}=await import("../experimental/rph-education-agent.mjs");
const {loadEducationCatalog}=await import("../experimental/cloudflare-education-catalog.mjs");
let calls=0,syntheticOutput;
const ai={run:async(model,body)=>{
  if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");
  const res=await fetch("https://api.cloudflare.com/client/v4/accounts/"+account+"/ai/run/"+model,{
    method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(90000),redirect:"error"
  });
  if(!res.ok)throw Error("AI_HTTP_ERROR");
  const payload=await res.json();
  if(payload.success!==true)throw Error("AI_API_ERROR");
  syntheticOutput=payload.result?.response;
  return payload.result;
}};
try{
  const provider=createWorkersAIModel({ai,enabled:true});
  const model=createEducationAgent({loadCatalog:loadEducationCatalog,providers:{workers:provider},primary:"workers"});
  const draft=await createGroundedEngine().generate(scope,model);
  console.log(JSON.stringify({label:"SYNTHETIC ONLY — NOT AN ACTUAL DSKP/RPT/TEXTBOOK LESSON",provider:"Cloudflare Workers AI",calls,draft},null,2));
}catch(e){
  console.error("Smoke failed:",e.message);
  // Only this synthetic fixture is sent in this test. No raw output is logged in the real runtime.
  if(String(e.message).startsWith("PEDAGOGY_")&&syntheticOutput!==undefined)console.log("Rejected synthetic output:",JSON.stringify(syntheticOutput).slice(0,8000));
  process.exitCode=1;
}
