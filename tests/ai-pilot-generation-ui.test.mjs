// Lightweight UI state smoke test; no browser, provider, credentials or network.
import test from "node:test";
import assert from "node:assert/strict";
import {mountGeneration} from "../experimental/provider-vault/portal/generation.mjs";
class StubElement{
  constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.value="";this.textContent="";this.checked=false;this.disabled=false;this.isConnected=true;this.hidden=false;this.listeners={}}
  setAttribute(k,v){this.attrs[k]=v;if(k==="checked")this.checked=true;if(k==="disabled")this.disabled=true;if(k==="value")this.value=v}
  append(...nodes){this.children.push(...nodes);if(this.tagName==="select"&&this.children.length===nodes.length)this.value=this.children[0]?.value??""}
  replaceChildren(...nodes){this.children=[];if(this.tagName==="select")this.value="";this.append(...nodes)}
  addEventListener(k,v){this.listeners[k]=v}
  focus(){}
  select(){}
}
const all=n=>[n,...n.children.flatMap(all)];
const byText=(n,tag,t)=>all(n).find(e=>e.tagName===tag&&e.textContent===t);
const curriculum={title:"Susun Frasa",sk:"5.3",sp:"5.3.1",objective:"Murid membina ayat berdasarkan frasa nama dan kerja.",criteria:"Membina dua ayat yang betul."};
const task={id:"task-1",text:"Bimbing murid membina ayat berdasarkan frasa yang diberikan.",sourceId:"bt"};
const d={curriculum,scope:{duration:30,date:"2027-01-18",week:3,session:1},sourceEvidence:[{kind:"textbook",page:8}],phases:[{name:"Set induksi",minutes:5,coreTaskIds:[],coreTasks:[],teacher:"Tunjukkan contoh frasa nama.",pupils:"Murid membaca contoh frasa.",assessment:"Respons lisan"},{name:"Bina ayat",minutes:20,coreTaskIds:["task-1"],coreTasks:[task],teacher:"Modelkan frasa nama dan kerja menggunakan contoh berikut.",pupils:"Murid berpasangan membina dan membanding ayat.",assessment:"Semak dua ayat murid."},{name:"Penutup",minutes:5,coreTaskIds:[],coreTasks:[],teacher:"Pilih dua contoh ayat.",pupils:"Murid jelaskan pola ayat.",assessment:"Tiket keluar"}],differentiation:{support:"Susun kad frasa dengan bimbingan guru.",core:"Bina dua ayat menggunakan frasa diberi.",challenge:"Jelaskan peranan setiap frasa dalam ayat."},pbd:{method:"Pemerhatian",evidence:"Dua ayat bertulis murid.",criterion:curriculum.criteria},suggestions:[]};
test("UI chooses week automatically and validates manual edits without another generation request",async()=>{
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch;
 globalThis.document={createElement:t=>new StubElement(t),createTextNode:t=>Object.assign(new StubElement("#text"),{textContent:t})};
 const actions=[],root=new StubElement("div");
 globalThis.fetch=async(url,opts)=>{
  assert.equal(url,"/api/pilot/generation");const b=JSON.parse(opts.body);actions.push(b.action);
  if(b.action==="slots")return Response.json({slots:[{id:"slot",subjectLabel:"BM",classLabel:"2 Sapphire",duration:30,session:1}]});
  if(b.action==="match")return Response.json({match:{week:3,start:"2027-01-18",end:"2027-01-22",session:1}});
  if(b.action==="prepare"){assert.equal(b.week,3);return Response.json({preview:{subject:"Bahasa Melayu",year:2,week:3,session:1,duration:30,rptRange:{start:"2027-01-18",end:"2027-01-22"},curriculum,coreTask:task.text,checks:[{name:"Sumber disahkan"}],sources:[{kind:"textbook",page:8,excerpt:task.text}]},provider:{label:"Test",model:"test",endpoint:"https://fictional.example"},fingerprint:"a".repeat(64),revision:1})}
  if(b.action==="generate"){assert.equal(b.confirm,true);return Response.json({draft:d,used:1,limit:3})}
  if(b.action==="review"){assert.equal(b.fingerprint,"a".repeat(64));assert.equal(b.edits.curriculum,undefined);assert.equal(b.edits.pbd.criterion,curriculum.criteria);if(b.edits.phases.reduce((n,p)=>n+p.minutes,0)!==30)return Response.json({error:"DURATION_MISMATCH"},{status:422});return Response.json({reviewStatus:"PASS_BOTH_GATES",draft:{...d,phases:b.edits.phases.map((p,i)=>({...p,coreTasks:d.phases[i].coreTasks})),differentiation:b.edits.differentiation,pbd:b.edits.pbd}})}
  throw Error("unhandled");
 };
 try{
  mountGeneration(root,{getAccessToken:async()=>"fake",isCurrent:()=>true});
  all(root).find(e=>e.attrs.type==="date").value="2027-01-18";
  await byText(root,"button","Semak jadual").onclick();
  assert.equal(all(root).find(e=>e.attrs.placeholder==="Auto daripada RPT").value,"3");
  await byText(root,"button","Semak ketepatan sumber").onclick();
  const confirmation=all(root).find(e=>e.tagName==="label"&&e.children.some(c=>c.textContent.startsWith("Saya telah menyemak"))).children[0];confirmation.checked=true;confirmation.onchange();
  await byText(root,"button","Jana draf RPH").onclick();
  byText(root,"button","Sunting draf").onclick();
  const editor=all(root).find(e=>e.tagName==="fieldset");
  const phase=editor.children[1],mins=all(phase).find(e=>e.attrs.type==="number");
  mins.value="15";await byText(root,"button","Semak draf suntingan").onclick();
  assert.ok(all(root).some(e=>e.textContent.includes("DURATION_MISMATCH")));
  mins.value="20";all(phase).find(e=>e.tagName==="textarea").value="Modelkan frasa nama dan kata kerja pada papan.";
  await byText(root,"button","Semak draf suntingan").onclick();
  assert.ok(byText(root,"h3","Draf disunting — lulus semakan"));
  assert.deepEqual(actions,["slots","match","prepare","generate","review","review"]);
 }finally{globalThis.document=previousDocument;globalThis.fetch=previousFetch}
});
