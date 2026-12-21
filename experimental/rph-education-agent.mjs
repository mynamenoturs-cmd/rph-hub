// Server-only deterministic skill selection; no autonomous tools or submission.
export function createEducationAgent({loadCatalog,providers,primary,fallback=null,allowFallback=false}){
  const fail=(ok,c)=>{if(!ok)throw Error(c)};
  fail(typeof loadCatalog==="function"&&providers&&Object.hasOwn(providers,primary)&&typeof providers[primary]==="function","PROVIDER_REQUIRED");
  if(allowFallback)fail(fallback!==primary&&Object.hasOwn(providers,fallback)&&typeof providers[fallback]==="function","FALLBACK_INVALID");
  const clone=v=>JSON.parse(JSON.stringify(v));
  const allowed=["game","pak21","hands","diff"];
  const fallbackCodes=new Set(["AI_PROVIDER_UNAVAILABLE","AI_RATE_LIMITED","AI_BINDING_MISSING"]);
  return async function model(request){
    const c=request?.context,p=c?.teachingPreferences;
    fail(c?.referencePolicy==="SOURCE_ONLY"&&Array.isArray(c.sources)&&c.sources.length>0&&["rpt","dskp","textbook"].every(k=>c.sources.some(s=>s.kind===k))&&Array.isArray(p?.activities)&&p.activities.includes("diff")&&p.activities.every(k=>allowed.includes(k)),"AGENT_SCOPE_INVALID");
    const names=["curriculum-grounding","compact-rph","differentiated-learning","pbd-assessment","pedagogical-review"];
    if(p.activities.includes("pak21"))names.push("pak21");
    if(p.activities.includes("game"))names.push("game-based-learning");
    if(p.activities.includes("hands"))names.push("hands-on-learning");
    const catalog=await loadCatalog();
    fail(catalog&&typeof catalog.activate==="function"&&(!catalog.diagnostics||catalog.diagnostics.length===0),"SKILLS_CATALOG_INVALID");
    const active=names.map(name=>{
      const skill=catalog.activate(name);
      fail(skill?.ok===true&&typeof skill.value==="string"&&skill.value.trim(),"REQUIRED_SKILL_MISSING");
      return name+"\n"+skill.value;
    });
    const enhanced={instruction:request.instruction+"\n\nTrusted education skill instructions:\n"+active.join("\n\n"),context:clone(c)};
    fail(enhanced.instruction.length<=12000,"SKILL_BUDGET_EXCEEDED");
    // No arbitrary URLs, model names, secrets or fallback provider supplied by a teacher.
    // Only server-configured providers authorized for the same data class.
    try{return await providers[primary](clone(enhanced))}
    catch(e){
      if(!allowFallback||!fallbackCodes.has(e?.message))throw e;
      return providers[fallback](clone(enhanced));
    }
  };
}
