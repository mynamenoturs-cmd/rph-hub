import assert from "node:assert/strict";
import {createProviderRegistry,createConfiguredCustomProvider} from "../experimental/ai-provider-registry.mjs";
import {normalizeCustomEndpoint} from "../experimental/ai-custom-provider.mjs";
import {createGroundedEngine} from "../experimental/ai-source-grounded.mjs";
import {syntheticProviderScope} from "../scripts/ai-provider-smoke-fixture.mjs";
let checks=0;const check=(label,test)=>{assert.ok(test,label);checks++;console.log("PASS "+label)};
const scope=syntheticProviderScope(),secret="not-a-real-secret",engine=createGroundedEngine();
const good={phases:[{name:"Set induction – place value",minutes:5,coreTaskIds:[],teacher:"Show two-digit numbers on a place value chart.",pupils:"Identify the tens and ones.",assessment:"Listen for correct values."},{name:"Practice – addition",minutes:20,coreTaskIds:["t1"],teacher:"Model addition of 23 and 14 using tens and ones.",pupils:"Solve all five addition questions and compare explanations in pairs.",assessment:"Check five written addition answers."},{name:"Closure – exit check",minutes:5,coreTaskIds:[],teacher:"Review one addition error.",pupils:"Explain a corrected sum independently.",assessment:"Check the exit answer."}],suggestions:[],differentiation:{support:"Use tens and ones counters for five guided sums.",core:"Solve all five addition questions independently using the chart.",challenge:"Explain a second strategy and write a similar sum."},pbd:{method:"Written work and observation",evidence:"Five written addition answers",criterion:scope.curriculum.criteria}};
let calls=0,last,output=good;
const fetcher=async(url,req)=>{calls++;last={url,req,body:JSON.parse(req.body)};return {ok:true,status:200,text:async()=>JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(output)}}]})}};
const env=(endpoint,model="demo-model")=>({RPH_CUSTOM_AI_ENDPOINT:endpoint,RPH_CUSTOM_AI_MODEL:model,RPH_CUSTOM_AI_API_KEY:secret});
const blank=createProviderRegistry({env:{},fetcher});
check("Unconfigured custom provider omitted",!Object.hasOwn(blank.providers,"custom")&&!blank.catalog[1].configured&&blank.customStatus==="CUSTOM_PROVIDER_NOT_CONFIGURED");
check("Incomplete provider stays disabled",createProviderRegistry({env:{RPH_CUSTOM_AI_ENDPOINT:"https://api.example.com/v1"},fetcher}).customStatus==="CUSTOM_PROVIDER_INCOMPLETE");
check("Base URL and trailing slash normalized",normalizeCustomEndpoint("https://api.example.com/v1/")==="https://api.example.com/v1/chat/completions");
check("Full endpoint unchanged",normalizeCustomEndpoint("https://api.example.com/v1/chat/completions")==="https://api.example.com/v1/chat/completions");
for(const x of ["http://api.example.com/v1","https://user:pass@api.example.com/v1","https://127.0.0.1/v1","https://api.example.com/v1?x=secret","https://api.example.com/v1/../v2","https://api.example.com//v1"]){
  check("Invalid endpoint blocked",createProviderRegistry({env:env(x),fetcher}).customStatus==="AI_ENDPOINT_NOT_APPROVED");
}
check("Malformed model rejected",createProviderRegistry({env:env("https://api.example.com/v1","bad model"),fetcher}).customStatus==="AI_PROVIDER_CONFIG_INVALID");
check("No fetches on invalid configuration",calls===0);
for(const [url,id,profile,label] of [["https://api.deepseek.com","deepseek-flash","deepseek","DeepSeek"],["https://generativelanguage.googleapis.com/v1beta/openai","gemini-4-hydrogen","gemini","Google Gemini"],["https://openrouter.ai/api/v1","test/model","openrouter","OpenRouter"],["https://api.example.com/v1","other-model","generic","Custom API"]]){
  const config=createConfiguredCustomProvider({env:env(url,id),fetcher});
  const r=createProviderRegistry({env:env(url,id),fetcher});
  check(label+" config recognized",config.profile===profile&&r.customStatus==="READY"&&r.catalog[1].label===label&&r.catalog[1].configured);
  check("No secrets or endpoint in public catalog",!JSON.stringify(r.catalog).includes(secret)&&!JSON.stringify(r.catalog).includes(url));
  const draft=await engine.generate(scope,r.providers.custom);
  check(label+" same source and pedagogy gates",draft.status==="DRAFT_REVIEW_REQUIRED"&&draft.pbd.criterion===scope.curriculum.criteria);
  check("Correct endpoint, model and secret header",last.url===normalizeCustomEndpoint(url)&&last.body.model===id&&last.req.headers.authorization==="Bearer "+secret&&last.req.redirect==="manual");
  check("No secret in prompt",!last.req.body.includes(secret));
  if(profile==="deepseek")check("DeepSeek bounded non-thinking mode",last.body.thinking.type==="disabled"&&last.body.max_tokens===2048);
  if(profile==="gemini")check("Gemini low reasoning configuration",last.body.reasoning_effort==="low"&&last.body.max_tokens===4096);
}
const p=createConfiguredCustomProvider({env:env("https://api.example.com/v1"),fetcher});
const before=calls;
await assert.rejects(()=>engine.generate({...scope,sources:scope.sources.slice(0,2)},p.provider),/REQUIRED_SOURCE_MISSING/);check("Accuracy Gate before custom API",calls===before);
output={...good,phases:[{...good.phases[1],minutes:30}]};
await assert.rejects(()=>engine.generate(scope,p.provider),/PEDAGOGY_PHASE_SEQUENCE/);check("Custom AI cannot bypass pedagogy gate",calls===before+1);
let redirectCalls=0;
const redirectProvider=createConfiguredCustomProvider({env:env("https://api.example.com/v1"),fetcher:async (url,options)=>{redirectCalls++;assert.equal(options.redirect,"manual");return new Response(null,{status:307,headers:{location:"https://evil.example"}})}});
await assert.rejects(()=>engine.generate(scope,redirectProvider.provider),/AI_PROVIDER_REDIRECT_BLOCKED/);
check("Redirect blocked without retry or forwarding credentials",redirectCalls===1);
const fencedProvider=(text)=>createConfiguredCustomProvider({env:env("https://api.example.com/v1"),fetcher:async()=>Response.json({choices:[{finish_reason:"stop",message:{content:text}}]})}).provider;
const fence=String.fromCharCode(96).repeat(3),nl=String.fromCharCode(10);
const fenced=await engine.generate(scope,fencedProvider(fence+"json"+nl+JSON.stringify(good)+nl+fence));
check("A single exact JSON fence is normalized and both gates still run",fenced.status==="DRAFT_REVIEW_REQUIRED");
await assert.rejects(engine.generate(scope,fencedProvider("Extra commentary "+fence+nl+JSON.stringify(good)+nl+fence)),/AI_RESPONSE_INVALID_JSON/);
check("No arbitrary JSON extraction or semantic repair",true);

const valid=JSON.stringify(good);
for(const content of [JSON.stringify(valid),fence+"JSON "+valid+fence,valid.replace('["t1"]','["t1",]').slice(0,-1)+",}",valid.replace("Show two","Show"+nl+"two")]){
 const draft=await engine.generate(scope,fencedProvider(content));
 check("Complete object normalized, then both gates pass",draft.status==="DRAFT_REVIEW_REQUIRED");
}
for(const content of [valid.slice(0,-1),valid+valid,valid+" extra",valid.replace("[]","[,]"),valid.replace("[]","[1,,]"),'{"x":"bad"quote"}']){
 await assert.rejects(engine.generate(scope,fencedProvider(content)),/AI_RESPONSE_INVALID_JSON/);
 check("Ambiguous or broken response rejected",true);
}
await assert.rejects(engine.generate(scope,fencedProvider(JSON.stringify(JSON.stringify({...good,pbd:{...good.pbd,criterion:"altered"}})))),/PBD_CRITERION_MISMATCH/);
check("Wrapped object cannot change the criterion",true);
let gatewayCalls=0;
const malformed=createConfiguredCustomProvider({env:env("https://api.example.com/v1"),fetcher:async()=>{gatewayCalls++;return new Response("<html>private gateway error</html>")}}).provider;
await assert.rejects(engine.generate(scope,malformed),e=>e.message==="AI_GATEWAY_INVALID_JSON"&&e.httpStatus===200);
check("Gateway error is distinct, no retry or provider body exposed",gatewayCalls===1);
import {createPilotGeneration} from "../experimental/ai-provider-vault-smoke.mjs";
const bm=syntheticProviderScope();
bm.language="ms";bm.subjectId="synthetic-bm";
Object.assign(bm.curriculum,{title:"Budaya Sekolah Elis",objective:"Membaca petikan dengan intonasi yang sesuai.",criteria:"Jawab empat daripada lima soalan dengan tepat.",sk:"2.3",sp:"2.3.2"});
for(const s of bm.sources)s.subjectId=bm.subjectId;
bm.sources[0].excerpt=bm.curriculum.title;bm.sources[1].excerpt="2.3 dan 2.3.2";
bm.sources[2].excerpt=bm.coreTasks[0].text="Baca dan fahami teks, kemudian jawab soalan di bawah.";
const lines=`OPEN|Set induksi|Tunjukkan tajuk Budaya Sekolah Elis.|Murid meramal isi petikan.|Dengar ramalan murid.
MAIN|Bacaan berpasangan|Guru mencontohkan intonasi ayat pertama petikan Elis.|Murid membaca bergilir, menjawab lima soalan dan menyemak bukti dengan rakan.|Semak sebutan dan lima jawapan.
CLOSE|Penutup|Minta bukti satu jawapan.|Murid membaca ayat bukti.|Semak ketepatan bukti.
DIFF|Tandakan tempat berhenti dengan bimbingan guru.|Jawab lima soalan berdasarkan petikan secara kendiri.|Jelaskan kaitan setiap jawapan dengan ayat bukti.
PBD|Pemerhatian dan tulisan|Bacaan lisan dan lima jawapan bertulis
END`;
const routers=["https://ai.xyrusrouter.my.id/v1/chat/completions","https://je.jerouter.web.id/v1/chat/completions"];
let reply=lines,requests=0,body;
const generate=createPilotGeneration({approvedEndpoints:routers,loadCatalog:async()=>({activate:()=>({ok:true,value:"Use the verified text."})}),fetcher:async(url,r)=>{
 requests++;body=JSON.parse(r.body);return Response.json({choices:[{finish_reason:"stop",message:{content:reply}}]});
}});
const runBM=(endpoint=routers[0],scope=bm)=>generate({scope,endpoint,model:"demo",apiKey:secret});
for(const url of routers){
 const d=await runBM(url);
 check("Compact single-task Malay lesson with exact approved criterion",d.status==="DRAFT_REVIEW_REQUIRED"&&d.pbd.criterion===bm.curriculum.criteria&&d.phases[1].coreTasks[0].text===bm.coreTasks[0].text);
 assert.deepEqual(d.phases.map(p=>p.minutes),[5,20,5]);
 check("Single plain-text request keeps evidence and skills",!body.response_format&&body.messages[0].content.includes("OPEN|")&&body.messages[0].content.includes("Use the verified text.")&&JSON.parse(body.messages[1].content).sources.length===3);
}
for(const [bad,error] of [[lines.slice(0,-4),/INCOMPLETE/],["Sorry",/UNEXPECTED_FORMAT/],[lines.replace("PBD|","PBD||"),/FIELDS_INVALID/],[lines.replace("menyemak bukti dengan rakan","menulis bukti secara individu"),/PAK21_NOT_EMBEDDED/]]){
 reply=bad;await assert.rejects(runBM(),error);
}
await assert.rejects(runBM(routers[0],{...bm,gate:{score:0}}),/ACCURACY_GATE_FAILED/);
check("Both gates remain mandatory with no extra request",requests===6);
reply=valid;
await runBM(routers[0],{...scope,teachingPreferences:{mode:"balanced",length:"compact",activities:["pak21","game","hands","diff"]}});
check("Optional games and hands-on retain full JSON contract",body.response_format.type==="json_object");
console.log(checks+" custom provider configuration checks passed");
