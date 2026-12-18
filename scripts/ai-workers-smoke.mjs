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
const {syntheticProviderScope}=await import("./ai-provider-smoke-fixture.mjs");
const scope=syntheticProviderScope();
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
