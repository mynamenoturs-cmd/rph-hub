// Actual Cloudflare Agents SDK bridge; install agents in isolated Worker package.
import { manifest, loadSkillCatalog } from "agents/skills";
import { EDUCATION_SKILLS } from "./education-skills.mjs";
export async function loadEducationCatalog(){
  return loadSkillCatalog([manifest({id:"rph-education-v1",skills:EDUCATION_SKILLS.map(s=>({...s,metadata:{version:"1"}}))})]);
}
