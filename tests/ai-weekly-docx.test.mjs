import {buildWeeklyDocx} from '../experimental/ai-weekly-docx.mjs';
import {createGenerationCenter} from '../experimental/ai-generation-center.mjs';
import {createGenerationDemo} from '../experimental/ai-generation-demo.mjs';
import {createGroundedEngine} from '../experimental/ai-source-grounded.mjs';
import {createWeeklyGenerator} from '../experimental/ai-weekly-rph.mjs';
async function testWord(buildWeeklyDocx,createGenerationCenter,createGenerationDemo,createGroundedEngine,createWeeklyGenerator){
 const results=[],check=(n,v)=>{if(!v)throw Error(n);results.push(n)};
 const reject=async(n,fn,c)=>{let e;try{await fn()}catch(x){e=x}check(n,e?.message===c)};
 const demo=createGenerationDemo(),grounded=createGroundedEngine(),weekly=createWeeklyGenerator({grounded,resolveScope:demo.resolveScope,model:demo.model});
 const center=createGenerationCenter({...demo,grounded,weekly});let s=await center.plan({academicYear:demo.academicYear,week:demo.week});s=await center.generate();
 await reject("Unreviewed week cannot export",()=>center.prepareWeekly(),"WEEK_REVIEW_INCOMPLETE");
 const row=s.sessions.find(r=>r.draft),edit=center.editable(row.id);edit.phases[1].teacher="Model 23 & 14 < 40.";
 s=await center.edit(row.id,row.revision,s.runRevision,edit);
 for(const r of s.sessions.filter(r=>r.draft))s=await center.approve(r.id,r.revision,s.runRevision,{curriculum:true,pedagogy:true,timing:true});
 const bundle=await center.prepareWeekly(),doc=buildWeeklyDocx(bundle),v=new DataView(doc.bytes.buffer),entries=new Map();
 check("Word filename and MIME",doc.filename.endsWith(".docx")&&doc.mime.includes("wordprocessingml"));
 const decode=b=>decodeURIComponent([...b].map(n=>"%"+n.toString(16).padStart(2,"0")).join(""));
 let i=0;
 while(v.getUint32(i,true)===0x04034b50){
   const n=v.getUint16(i+26,true),extra=v.getUint16(i+28,true),size=v.getUint32(i+18,true),start=i+30+n+extra;
   const name=decode(doc.bytes.slice(i+30,i+30+n)),data=doc.bytes.slice(start,start+size);
   let crc=0xFFFFFFFF;for(const b of data){crc^=b;for(let k=0;k<8;k++)crc=crc>>>1^((crc&1)?0xEDB88320:0)}
   check("CRC "+name,((crc^0xFFFFFFFF)>>>0)===v.getUint32(i+14,true));
   entries.set(name,decode(data));i=start+size;
 }
 check("ZIP central directory valid",v.getUint32(i,true)===0x02014b50&&v.getUint32(doc.bytes.length-22,true)===0x06054b50&&v.getUint32(doc.bytes.length-6,true)===i);
 check("All five OOXML parts present",entries.size===5&&entries.has("[Content_Types].xml")&&entries.has("word/document.xml")&&entries.has("word/styles.xml"));
 const x=entries.get("word/document.xml");
 check("Four reviewed lessons and no holiday",x.split("DAILY LESSON PLAN").length===5&&!x.includes("2027-01-19"));
 check("Teacher edits and XML escaping preserved",x.includes("23 &amp; 14 &lt; 40."));
 check("Source tasks, differentiation and PBD retained",x.includes("23+14")&&x.includes("Peneroka:")&&x.includes("PBD"));
 check("Synthetic warning and empty reflection",x.includes("SIMULASI")&&x.includes("Reflection: ____________________"));
 const bad=JSON.parse(JSON.stringify(bundle));bad.lessons[0].approval.revision--;
 await reject("Stale approval refused by exporter",()=>buildWeeklyDocx(bad),"INVALID_EXPORT_APPROVAL");
 demo.setChanged(true);await reject("Changed source blocks fresh export",()=>center.prepareWeekly(),"SOURCE_CHANGED");
 return results;
}
const checks=await testWord(buildWeeklyDocx,createGenerationCenter,createGenerationDemo,createGroundedEngine,createWeeklyGenerator);
for(const c of checks)console.log('PASS '+c);
console.log(checks.length+' checks passed');
