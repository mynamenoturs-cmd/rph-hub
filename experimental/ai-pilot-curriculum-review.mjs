// Curriculum review is session-specific and never writes the production Lesson Map.
// AI may propose only these two fields; teacher confirmation and fresh source proof are mandatory.
const norm=v=>typeof v==="string"?v.replace(/\s+/g," ").trim():"";
const words=v=>norm(v).toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
const stop=new Set("murid guru dapat boleh akhir pembelajaran mengikut berdasarkan menggunakan bimbing mengenal pasti melalui dengan diberikan betul pelajaran pupils teacher students able lesson correctly using based identify learning given complete".split(" "));
export function validateCurriculumGoals(scope,input){
  const fail=()=>{throw Error("CURRICULUM_GOALS_INVALID")};
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).sort().join(",")!=="criteria,objective")fail();
  const objective=norm(input.objective),criteria=norm(input.criteria);
  if(objective.length<20||objective.length>450||criteria.length<15||criteria.length>450||words(objective).length>65||words(criteria).length>65||objective.toLowerCase()===criteria.toLowerCase())fail();
  if(/@|\b\d{10,}\b|https?:\/\//i.test(objective+" "+criteria))fail();
  const anchors=new Set(words([scope.curriculum.title,scope.reviewInfo?.focus,...scope.coreTasks.map(t=>t.text)].join(" ")).filter(w=>w.length>=4&&!stop.has(w)));
  if(!anchors.size||![objective,criteria].every(v=>words(v).some(w=>anchors.has(w))))fail();
  // A concrete observable performance or measurable target is required; the teacher
  // still checks semantic alignment and suitability for their pupils.
  if(!/\b(?:\d+|satu|dua|tiga|empat|lima|enam|tujuh|one|two|three|four|five|six|membina|menyatakan|mengenal pasti|menjawab|menulis|menyusun|membaca|menerangkan|mengelaskan|menyenaraikan|menyelesaikan|mendemonstrasi|identify|write|build|answer|list|explain|solve|read|classify)\b/i.test(criteria))fail();
  return {objective,criteria};
}
