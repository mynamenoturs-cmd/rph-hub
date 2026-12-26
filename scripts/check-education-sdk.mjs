// Requires the official agents npm package. No AI, credentials or network inference.
import {loadEducationCatalog} from "../experimental/cloudflare-education-catalog.mjs";
import {EDUCATION_SKILLS} from "../experimental/education-skills.mjs";
const catalog=await loadEducationCatalog();
if(catalog.diagnostics.length)throw Error("SDK skill catalog diagnostics: "+JSON.stringify(catalog.diagnostics));
for(const s of EDUCATION_SKILLS){
  const active=catalog.activate(s.name);
  if(!active.ok||typeof active.value!=="string"||!active.value.includes(s.body))throw Error("SDK activation failed: "+s.name);
  console.log("PASS "+s.name);
}
console.log("Official SDK catalog loaded; no model calls.");
