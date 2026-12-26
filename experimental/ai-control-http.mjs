// Preview HTTP contract. The real authenticate adapter is mandatory; no local bypass.
export function createAIControlHandler({authenticate,control,origin}){
  if(typeof authenticate!=="function"||!control||typeof origin!=="string"||!origin.startsWith("https://"))throw Error("CONTROL_HTTP_CONFIG_INVALID");
  const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  return async function handle(request){
    const path=new URL(request.url).pathname;
    const pref=path==="/api/ai/preferences",admin=path==="/api/ai/admin/config";
    if(!pref&&!admin)return json({error:"NOT_FOUND"},404);
    if(!["GET","PUT"].includes(request.method))return json({error:"METHOD_NOT_ALLOWED"},405);
    if(request.method==="PUT"&&request.headers.get("origin")!==origin)return json({error:"ORIGIN_DENIED"},403);
    const actor=await authenticate(request).catch(()=>null);
    if(!actor?.authorized)return json({error:"UNAUTHORIZED"},401);
    if(admin&&actor.role!=="admin")return json({error:"ADMIN_REQUIRED"},403);
    try{
      if(request.method==="GET")return json(pref?await control.getTeacherPreferences(actor):await control.getAdminConfig(actor));
      if(!String(request.headers.get("content-type")).toLowerCase().startsWith("application/json"))return json({error:"CONTENT_TYPE_REQUIRED"},415);
      const raw=await request.text();if(raw.length>12000)return json({error:"BODY_TOO_LARGE"},413);
      let body;try{body=JSON.parse(raw)}catch{return json({error:"INVALID_JSON"},400)}
      if(!body||Object.keys(body).length!==2||!Object.hasOwn(body,"value")||!Number.isInteger(body.revision))return json({error:"INVALID_BODY"},400);
      // No API for writing provider URLs or keys. Secrets/config are provisioned server-side.
      return json(pref?await control.saveTeacherPreferences(actor,body.value,body.revision):await control.saveAdminConfig(actor,body.value,body.revision));
    }catch(e){
      const known={UNAUTHORIZED:401,ADMIN_REQUIRED:403,REVISION_CONFLICT:409,PREFERENCES_INVALID:400,POLICY_INVALID:400,PROVIDER_NOT_CONFIGURED:422};
      return Object.hasOwn(known,e?.message)?json({error:e.message},known[e.message]):json({error:"CONTROL_FAILED"},500);
    }
  };
}
