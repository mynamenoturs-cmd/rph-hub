// Preview-only Workflow entrypoint. No public job creation endpoint.
import {WorkflowEntrypoint} from "cloudflare:workers";
import {createDurableWeeklyRunner} from "./ai-durable-weekly.mjs";
import {createCustomAIModel} from "./ai-custom-provider.mjs";
import {createServerlessEducationRuntime} from "./serverless-education-runtime.mjs";

export class RphWeeklyWorkflow extends WorkflowEntrypoint {
  async run(event,step){
    const env=this.env;
    if(env.RPH_EDUCATION_PILOT!=="1"||!env.RPH_JOB_SERVICE?.fetch)throw Error("PREVIEW_BINDINGS_REQUIRED");
    // The service binding is internal; it must independently check teacher ownership,
    // source revisions and atomic claims. No user bearer token or provider secret in params.
    const call=async (path,data)=>{
      const response=await env.RPH_JOB_SERVICE.fetch("https://rph-job.internal/"+path,{
        method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)
      });
      if(!response.ok)throw Error("JOB_SERVICE_FAILED");
      return response.json();
    };
    const resolveScope=key=>call("resolve-scope",key);
    const primary=env.RPH_AI_PRIMARY||"workers-ai";
    if(!["workers-ai","custom"].includes(primary))throw Error("PROVIDER_NOT_APPROVED");
    const approvedProviders=primary==="custom"?{custom:createCustomAIModel({
      enabled:true,endpoint:env.RPH_CUSTOM_AI_ENDPOINT,
      approvedEndpoints:[env.RPH_CUSTOM_AI_APPROVED_ENDPOINT],
      model:env.RPH_CUSTOM_AI_MODEL,apiKey:env.RPH_CUSTOM_AI_KEY
    })}:{};
    const runtime=createServerlessEducationRuntime({env,resolveScope,approvedProviders,primary,allowFallback:false});
    const run=createDurableWeeklyRunner({
      loadJob:jobId=>call("load-job",{jobId}),
      planWeek:input=>runtime.weekly.plan(input),
      claimLesson:key=>call("claim-lesson",key),
      resolveScope,
      generateLesson:scope=>runtime.generateLesson(scope),
      saveOutcome:(key,outcome)=>call("save-outcome",{...key,outcome}),
      finishJob:(key,result)=>call("finish-job",{...key,result})
    });
    return run({jobId:event.payload?.jobId,step});
  }
}
// This module is not registered with live Pages. No public access.
export default {fetch(){return new Response("Not found",{status:404})}};
