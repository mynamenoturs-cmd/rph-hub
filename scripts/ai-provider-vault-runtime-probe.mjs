// Local Worker-runtime regression. No credentials, bindings, network calls, or deployment.
import {createVaultSmoke} from "../experimental/ai-provider-vault-smoke.mjs";
import {loadEducationCatalog} from "../experimental/cloudflare-education-catalog.mjs";
const endpoint="https://api.example.com/v1/chat/completions";
const good={phases:[
 {name:"Set induction – place value",minutes:5,coreTaskIds:[],teacher:"Show two-digit numbers on a place value chart.",pupils:"Identify the tens and ones.",assessment:"Listen for correct values."},
 {name:"Practice – addition",minutes:20,coreTaskIds:["t1"],teacher:"Model addition of 23 and 14 using tens and ones.",pupils:"Solve all five addition questions and compare explanations in pairs.",assessment:"Check five written addition answers."},
 {name:"Closure – exit check",minutes:5,coreTaskIds:[],teacher:"Review one addition error.",pupils:"Explain a corrected sum independently.",assessment:"Check the exit answer."}
],suggestions:[],differentiation:{support:"Use tens and ones counters for five guided sums.",core:"Solve all five addition questions independently using the chart.",challenge:"Explain a second strategy and write a similar sum."},pbd:{method:"Written work and observation",evidence:"Five written addition answers",criterion:"At least four correct."}};
export default {async fetch(){
 let calls=0;
 try{
  const run=createVaultSmoke({loadCatalog:loadEducationCatalog,approvedEndpoints:[endpoint],fetcher:async(url,options)=>{
   calls++;
   if(url!==endpoint||options.redirect!=="manual"||options.headers.authorization!=="Bearer synthetic-only-key")throw Error("PROBE_TRANSPORT_INVALID");
   const body=JSON.parse(options.body);
   if(!body.messages?.[0]?.content.includes("Trusted education skill instructions:")||!body.messages?.[0]?.content.includes("differentiated-learning")||body.messages[0].content.length>16000)throw Error("PROBE_SKILLS_INVALID");
   return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify(good)}}]});
  }});
  const result=await run({endpoint,model:"synthetic-test",apiKey:"synthetic-only-key"});
  if(result.status!=="PASS_BOTH_GATES"||calls!==1)throw Error("PROBE_RESULT_INVALID");
  return Response.json({ok:true,calls,gate:result.status});
 }catch(e){
  const code=/^[A-Z_]{1,60}$/.test(e?.message??"")?e.message:"PROBE_RUNTIME_FAILED";
  return Response.json({ok:false,calls,code},{status:500});
 }
}};
