// Preview-only SQLite Durable Object. Bind internally, never expose as public HTTP API.
import {DurableObject} from "cloudflare:workers";
import {createAIControlCenter} from "./ai-control-center.mjs";

export class RphAIControlStore extends DurableObject {
  #control;
  constructor(ctx,env){
    super(ctx,env);
    if(env.RPH_EDUCATION_PILOT!=="1")throw Error("EDUCATION_PILOT_DISABLED");
    this.#control=createAIControlCenter({
      transaction:fn=>ctx.storage.transaction(()=>fn(ctx.storage)),
      approvedProviders:[
        {id:"workers-ai",label:"Workers AI",configured:typeof env.AI?.run==="function"},
        {id:"custom",label:"Custom API",configured:Boolean(env.RPH_CUSTOM_AI_KEY&&env.RPH_CUSTOM_AI_MODEL&&env.RPH_CUSTOM_AI_ENDPOINT&&env.RPH_CUSTOM_AI_ENDPOINT===env.RPH_CUSTOM_AI_APPROVED_ENDPOINT)}
      ]
    });
  }
  // Caller MUST derive actor identity/role from trusted authentication, not a request body.
  // Use one named object per school for the school-wide quota.
  getTeacherPreferences(actor){return this.#control.getTeacherPreferences(actor)}
  saveTeacherPreferences(actor,value,revision){return this.#control.saveTeacherPreferences(actor,value,revision)}
  getAdminConfig(actor){return this.#control.getAdminConfig(actor)}
  saveAdminConfig(actor,value,revision){return this.#control.saveAdminConfig(actor,value,revision)}
  prepareJob(actor,input){return this.#control.prepareJob(actor,input)}
  reserveAttempt(actor,input){return this.#control.reserveAttempt(actor,input)}
  permitFallback(actor,input){return this.#control.permitFallback(actor,input)}
  fetch(){return new Response("Not found",{status:404})}
}
