// Isolated pilot: assess existing RPH through trusted adapters and a human rubric.
// No database writes, no automatic inclusion in model requests. Source-only generation remains default.
export function createLibraryQualityGate({verifyCurriculum,loadReview}){
  // Both adapters must obtain trusted, version-bound data; never trust browser/AI supplied approval flags.
  const weights=Object.freeze({curriculum:30,specificity:20,objectives:15,differentiation:15,pak21pbd:10,practicality:10});
  const critical=["curriculum","specificity","objectives","differentiation","pak21pbd","practicality"];
  const clone=v=>JSON.parse(JSON.stringify(v));
  const nonempty=v=>typeof v==="string"&&v.trim().length>0;
  const hash=v=>typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);
  if(typeof verifyCurriculum!=="function"||typeof loadReview!=="function")throw Error("TRUSTED_ADAPTERS_REQUIRED");
  const classification=n=>n>=90?"EXCELLENT":n>=75?"GOOD":n>=60?"NEEDS_IMPROVEMENT":"LOW_QUALITY";
  function identity(e){return e&&nonempty(e.id)&&hash(e.contentHash)&&nonempty(e.subjectId)&&Number.isInteger(e.year)&&e.year>0&&Number.isInteger(e.academicYear)&&e.academicYear>0&&Number.isInteger(e.week)&&e.week>0&&Number.isInteger(e.session)&&e.session>0}
  const matches=(x,e)=>x&&["id","contentHash","subjectId","year","academicYear","week","session"].every(k=>x[k]===e[k]);
  const result=(e,status,reason,score=null)=>({id:e?.id??null,contentHash:e?.contentHash??null,status,reason,score,classification:score===null?null:classification(score),eligible:status==="CURATED_REFERENCE_CANDIDATE",autoUse:false});
  async function assess(entry){
    if(!identity(entry))return result(entry,"BLOCKED","INVALID_ENTRY");
    // Pass identity only. Adapters must fetch canonical content by ID and verify its hash.
    const e=Object.fromEntries(["id","contentHash","subjectId","year","academicYear","week","session"].map(k=>[k,entry[k]]));
    let evidence,review;
    try{evidence=await verifyCurriculum(clone(e))}catch{return result(e,"PENDING","CURRICULUM_CHECK_UNAVAILABLE")}
    if(!matches(evidence,e)||evidence.current!==true||!nonempty(evidence.sourceRevision))return result(e,"PENDING","CURRICULUM_EVIDENCE_STALE_OR_MISSING");
    const required=["rpt","dskp","textbook","exactSession","standardMatch","taskMatch"];
    if(!required.every(k=>evidence.checks?.[k]===true))return result(e,"BLOCKED","CURRICULUM_MISMATCH");
    try{review=await loadReview(clone(e))}catch{return result(e,"PENDING","REVIEW_UNAVAILABLE")}
    if(!matches(review,e)||review.sourceRevision!==evidence.sourceRevision)return result(e,"PENDING","NO_CURRENT_PEDAGOGICAL_REVIEW");
    if(review.origin!=="AUTHORIZED_HUMAN_REVIEW"||review.authorized!==true||!nonempty(review.reviewerId)||review.rubricVersion!=="v1")return result(e,"PENDING","HUMAN_REVIEW_REQUIRED");
    const scores=review.criteria;
    if(!scores||Object.keys(scores).length!==critical.length||!critical.every(k=>Number.isInteger(scores[k]?.points)&&scores[k].points>=0&&scores[k].points<=weights[k]&&nonempty(scores[k].reason)))return result(e,"PENDING","INCOMPLETE_RUBRIC");
    const score=critical.reduce((n,k)=>n+scores[k].points,0);
    if(review.decision!=="APPROVED_AS_REFERENCE")return result(e,"EXCLUDED","REVIEW_NOT_APPROVED",score);
    // Strong marks elsewhere cannot compensate for a weak core pedagogical dimension.
    if(scores.curriculum.points!==weights.curriculum)return result(e,"BLOCKED","CURRICULUM_RUBRIC_NOT_FULL",score);
    if(critical.some(k=>scores[k].points<Math.ceil(weights[k]*0.75)))return result(e,"EXCLUDED","CRITERION_BELOW_MINIMUM",score);
    if(score<90)return result(e,"EXCLUDED","BELOW_REFERENCE_THRESHOLD",score);
    return result(e,"CURATED_REFERENCE_CANDIDATE","QUALITY_AND_HUMAN_REVIEW_PASSED",score);
  }
  async function audit(entries){
    if(!Array.isArray(entries)||entries.length>200)throw Error("INVALID_AUDIT_BATCH");
    const seen=new Set(),results=[];
    for(const entry of entries){
      const key=JSON.stringify([entry?.id,entry?.contentHash]);
      if(seen.has(key))continue;
      seen.add(key);results.push(await assess(entry));
    }
    return {results,counts:{total:results.length,eligible:results.filter(x=>x.eligible).length,pending:results.filter(x=>x.status==="PENDING").length,excluded:results.filter(x=>x.status==="EXCLUDED").length,blocked:results.filter(x=>x.status==="BLOCKED").length},generationPolicy:"SOURCE_ONLY"};
  }
  return {weights,assess,audit};
}
