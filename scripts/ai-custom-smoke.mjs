// One explicitly opted-in call; no teacher or pupil data, no automatic retries/fallback.
import {createGroundedEngine} from "../experimental/ai-source-grounded.mjs";
import {createConfiguredCustomProvider} from "../experimental/ai-provider-registry.mjs";
import {syntheticProviderScope} from "./ai-provider-smoke-fixture.mjs";
if(process.env.RPH_CUSTOM_AI_SMOKE!=="1"){
  console.log("SKIP: explicit opt-in required for one quota-consuming custom API call.");
  process.exit(0);
}
let calls=0;
const fetcher=async (...args)=>{
  if(++calls!==1)throw Error("SMOKE_CALL_LIMIT");
  return fetch(...args);
};
try{
  const config=createConfiguredCustomProvider({env:process.env,fetcher});
  const {createEducationAgent}=await import("../experimental/rph-education-agent.mjs");
  const {loadEducationCatalog}=await import("../experimental/cloudflare-education-catalog.mjs");
  const model=createEducationAgent({loadCatalog:loadEducationCatalog,providers:{custom:config.provider},primary:"custom"});
  const started=Date.now();
  const draft=await createGroundedEngine().generate(syntheticProviderScope(),model);
  console.log(JSON.stringify({label:"SYNTHETIC ONLY — NOT ACTUAL RPT/DSKP/TEXTBOOK",provider:config.label,calls,elapsedMs:Date.now()-started,status:"PASS_BOTH_GATES",draft},null,2));
}catch(e){
  // Never print raw errors, provider response headers, secret, or endpoint.
  const code=String(e?.message||"");
  console.error("Custom smoke failed:",/^[A-Z][A-Z0-9_]{1,100}$/.test(code)?code:"AI_PROVIDER_TEST_FAILED","calls:",calls);
  process.exitCode=1;
}
