// Lightweight UI state smoke test; no browser, provider, credentials or network.
import test from "node:test";
import assert from "node:assert/strict";
import {mountProviderManager} from "../experimental/ai-provider-manager-client.mjs";
import {mountGeneration} from "../experimental/provider-vault/portal/generation.mjs";
class StubElement{
  constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.value="";this.textContent="";this.checked=false;this.disabled=false;this.isConnected=true;this.hidden=false;this.listeners={};this.style={};this.ownerDocument={createElement:t=>new StubElement(t)}}
  setAttribute(k,v){this.attrs[k]=v;if(k==="checked")this.checked=true;if(k==="disabled")this.disabled=true;if(k==="value")this.value=v}
  append(...nodes){for(const n of nodes)n.parentElement=this;this.children.push(...nodes);if(this.tagName==="select"&&this.children.length===nodes.length)this.value=this.children[0]?.value??""}
  replaceChildren(...nodes){this.children=[];if(this.tagName==="select")this.value="";this.append(...nodes)}
  addEventListener(k,v){this.listeners[k]=v}
  querySelectorAll(tag){return all(this).filter(e=>e.tagName===tag)}
  checkValidity(){return this.value!==""&&Number(this.value)>=Number(this.min)&&Number(this.value)<=Number(this.max)}
  scrollIntoView(){this.scrolled=true}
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
  assert.ok(all(root).some(e=>e.scrolled));
  assert.ok(all(root).some(e=>e.textContent.startsWith("Status penjanaan: Berjaya")));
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

test("review center presents evidence, confirms goals, then obtains source-approved preview",async()=>{
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch;
 globalThis.document={createElement:t=>new StubElement(t),createTextNode:t=>Object.assign(new StubElement("#text"),{textContent:t})};
 const root=new StubElement("div"),actions=[],goals={objective:"Murid membina dua ayat menggunakan frasa nama.",criteria:"Membina dua ayat frasa nama dengan betul."};
 const reviewPreview={subject:"Bahasa Melayu",year:2,week:3,session:1,duration:30,rptRange:{start:"2027-01-18",end:"2027-01-22"},curriculum:{...curriculum,objective:"",criteria:""},coreTask:task.text,sources:[{kind:"rpt",excerpt:"Minggu 3"},{kind:"dskp",excerpt:"5.3.1"},{kind:"textbook",page:8,excerpt:task.text}],reviewInfo:{focus:"(i) pola ayat",range:{start:"2027-01-18",end:"2027-01-22"},rptSessions:1,timetableSessions:2,firstSessionOnly:true}};
 const provider={label:"Test",model:"test",endpoint:"https://fictional.example"};
 globalThis.fetch=async(url,opts)=>{
  const b=JSON.parse(opts.body);actions.push(b.action);
  if(b.action==="slots")return Response.json({slots:[{id:"slot",subjectLabel:"BM",classLabel:"2 Sapphire",duration:30,session:1}]});
  if(b.action==="match")return Response.json({match:{week:3,start:"2027-01-18",end:"2027-01-22",session:1}});
  if(b.action==="prepare"&&!b.approvalId)return Response.json({error:"MAP_REVIEW_REQUIRED",readiness:{confidence:88,issues:["OBJECTIVE_MISSING_OR_INVALID","CRITERIA_MISSING_OR_INVALID"]}},{status:422});
  if(b.action==="inspectMap")return Response.json({preview:reviewPreview,provider,revision:1,fingerprint:"a".repeat(64),previous:null});
  if(b.action==="suggestMap"){assert.equal(b.confirm,true);return Response.json({suggestion:goals,used:1,limit:3})}
  if(b.action==="approveMap"){assert.equal(b.confirm,true);assert.equal(b.scheduleConfirmed,true);assert.equal(b.objective,goals.objective);assert.equal(b.criteria,goals.criteria);return Response.json({approvalId:"00000000-0000-0000-0000-000000000001"})}
  if(b.action==="prepare"){assert.equal(b.approvalId,"00000000-0000-0000-0000-000000000001");return Response.json({preview:{...reviewPreview,reviewedInPilot:true,curriculum:{...curriculum,...goals},checks:[{name:"Sumber dan guru disahkan"}]},provider,revision:1,fingerprint:"b".repeat(64)})}
  if(b.action==="generate"){assert.ok(b.approvalId);return Response.json({draft:d,used:2,limit:3})}
  throw Error("unhandled");
 };
 try{
  mountGeneration(root,{getAccessToken:async()=>"fake",isCurrent:()=>true});
  all(root).find(e=>e.attrs.type==="date").value="2027-01-18";
  await byText(root,"button","Semak jadual").onclick();
  await byText(root,"button","Semak ketepatan sumber").onclick();
  await byText(root,"button","Semak dan lengkapkan Lesson Map").onclick();
  assert.ok(byText(root,"h3","Smart Curriculum Review Center"));
  const fieldset=all(root).find(e=>e.tagName==="fieldset");
  const check=all(fieldset).filter(e=>e.attrs.type==="checkbox");
  assert.equal(check.length,3);
  assert.equal(byText(root,"button","Sahkan sesi pilot & teruskan").disabled,true);
  check[0].checked=true;check[0].onchange();await byText(root,"button","Cadangkan objektif dan kriteria (AI)").onclick();
  assert.equal(all(fieldset).filter(e=>e.tagName==="textarea")[0].value,goals.objective);
  check[1].checked=true;check[1].onchange();check[2].checked=true;check[2].onchange();
  assert.equal(byText(root,"button","Sahkan sesi pilot & teruskan").disabled,false);
  await byText(root,"button","Sahkan sesi pilot & teruskan").onclick();
  assert.ok(byText(root,"h3","Accuracy Gate · lulus"));assert.deepEqual(actions,["slots","match","prepare","inspectMap","suggestMap","approveMap","prepare"]);
 }finally{globalThis.document=previousDocument;globalThis.fetch=previousFetch}
});

test("authenticated quota manager shows separate usage, refresh and saves limits",async()=>{
 const root=new StubElement("div"),calls=[];
 const stat=(used,limit)=>({used,limit,remaining:Math.max(0,limit-used)});
 let state={revision:6,providers:[],primary:null,fallback:null,approvedEndpoints:[],limit:5,used:1,quota:{global:{draft:stat(3,20),curriculum:stat(0,5)},maxLimits:{draft:50,curriculum:20},providers:[],resetAt:"2027-01-01T16:00:00Z",legacyDrafts:3}};
 const api=async(action,body)=>{calls.push({action,body});if(action==="quota"){assert.deepEqual(body,{id:null,draftLimit:25,suggestionLimit:7,revision:6});state.revision++;state.quota.global={draft:stat(4,25),curriculum:stat(1,7)}}return structuredClone(state)};
 const refresh=await mountProviderManager(root,{api});
 assert.ok(byText(root,"h3","AI Usage & Quota Manager"));
 assert.ok(all(root).some(n=>n.textContent.includes("RPH: 3 / 20")));
 state.quota.global.draft=stat(4,20);await refresh();
 assert.ok(all(root).some(n=>n.textContent.includes("RPH: 4 / 20")));
 const form=all(root).find(n=>n.className==="quota-form"),inputs=all(form).filter(n=>n.type==="number");
 inputs[0].value="25";inputs[1].value="7";await form.onsubmit({preventDefault(){}});
 assert.ok(all(root).some(n=>n.textContent.includes("RPH: 4 / 25")));
 assert.deepEqual(calls.map(c=>c.action),["list","list","quota"]);
});

test("missing map UI exposes explicit source mapping and carries selected purpose through approval",async()=>{
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch;
 globalThis.document={createElement:t=>new StubElement(t),createTextNode:t=>Object.assign(new StubElement("#text"),{textContent:t})};
 const root=new StubElement("div"),actions=[],provider={label:"Test",model:"test",endpoint:"https://fictional.example"},goals={objective:"Murid membina dua ayat menggunakan frasa nama.",criteria:"Membina dua ayat frasa nama dengan betul."};
 const reviewInfo={manualMapping:true,sourceSession:3,teachingPurpose:"reinforcement",purposeLabel:"Pengukuhan",focus:"(i) pola ayat",range:{start:"2027-01-18",end:"2027-01-22"},rptSessions:3,timetableSessions:5};
 const preview={subject:"Bahasa Melayu",year:2,week:3,session:4,duration:30,rptRange:reviewInfo.range,curriculum:{...curriculum,...goals},coreTask:task.text,sources:[{kind:"rpt",excerpt:"Minggu 3"},{kind:"dskp",excerpt:"5.3.1"},{kind:"textbook",page:8,excerpt:task.text}],reviewInfo,checks:[{name:"Sumber disahkan"}]};
 globalThis.fetch=async(url,opts)=>{
  const b=JSON.parse(opts.body);actions.push(b.action);
  if(b.action==="slots")return Response.json({slots:[{id:"slot",subjectLabel:"BM",classLabel:"2 Sapphire",duration:30,session:4}]});
  if(b.action==="match")return Response.json({match:{week:3,...reviewInfo.range,session:4}});
  if(b.action==="prepare"&&!b.approvalId)return Response.json({error:"LESSON_MAP_MISSING"},{status:422});
  if(b.action==="mappingOptions")return Response.json({mapping:{session:4,rptSessions:3,timetableSessions:5,holidays:["2027-01-19"],choices:[{sourceSession:3,title:"Susun Frasa",sk:"5.3",sp:"5.3.1",page:8,focus:"(i) pola ayat"}],purposes:[{id:"reinforcement",label:"Pengukuhan"}]}});
  assert.equal(b.sourceSession,3);assert.equal(b.teachingPurpose,"reinforcement");
  if(b.action==="inspectMap")return Response.json({preview,provider,revision:1,fingerprint:"a".repeat(64),previous:null});
  if(b.action==="approveMap"){assert.equal(b.scheduleConfirmed,true);assert.equal(b.confirm,true);return Response.json({approvalId:"00000000-0000-0000-0000-000000000001"})}
  if(b.action==="prepare")return Response.json({preview:{...preview,reviewedInPilot:true},provider,revision:1,fingerprint:"b".repeat(64)});
  throw Error("unhandled");
 };
 try{
  mountGeneration(root,{getAccessToken:async()=>"fake",isCurrent:()=>true});
  all(root).find(e=>e.attrs.type==="date").value="2027-01-21";
  await byText(root,"button","Semak jadual").onclick();
  await byText(root,"button","Semak ketepatan sumber").onclick();
  await byText(root,"button","Pilih sesi sumber RPT").onclick();
  const source=byText(root,"label","Sesi sumber RPT").children[0],purpose=byText(root,"label","Tujuan pengajaran").children[0];
  source.value="3";source.onchange();purpose.value="reinforcement";purpose.onchange();
  await byText(root,"button","Semak RPT, DSKP dan buku teks").onclick();
  const fields=all(root).find(e=>e.tagName==="fieldset"),checks=all(fields).filter(e=>e.attrs.type==="checkbox");
  checks[1].checked=true;checks[1].onchange();checks[2].checked=true;checks[2].onchange();
  await byText(root,"button","Sahkan sesi pilot & teruskan").onclick();
  assert.ok(byText(root,"h3","Accuracy Gate · lulus"));assert.deepEqual(actions,["slots","match","prepare","mappingOptions","inspectMap","approveMap","prepare"]);
 }finally{globalThis.document=previousDocument;globalThis.fetch=previousFetch}
});

test("request manager retains verified source after provider failure and requires fresh consent for fallback",async()=>{
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch;
 globalThis.document={createElement:t=>new StubElement(t),createTextNode:t=>Object.assign(new StubElement("#text"),{textContent:t})};
 const root=new StubElement("div"),actions=[];
 const provider={id:"a",label:"Utama",model:"test",endpoint:"https://fictional.example",role:"primary"},fallback={id:"b",label:"Sandaran",model:"test2",endpoint:"https://fictional2.example",role:"fallback"};
 const quota={requestBusy:false,serverTime:new Date().toISOString(),draftCooldownUntil:null,cooldownUntil:null,providers:[{id:"a",available:{draft:1}},{id:"b",available:{draft:1}}]};
 const preview={subject:"Bahasa Melayu",year:2,week:3,session:1,duration:30,rptRange:{start:"2027-01-18",end:"2027-01-22"},curriculum,coreTask:task.text,checks:[{name:"Sumber disahkan"}],sources:[{kind:"textbook",page:8,excerpt:task.text}]};
 globalThis.fetch=async(url,opts)=>{
  const b=JSON.parse(opts.body);actions.push(b.action);
  if(b.action==="slots")return Response.json({slots:[{id:"slot",subjectLabel:"BM",classLabel:"2 Sapphire",duration:30,session:1}]});
  if(b.action==="match")return Response.json({match:{week:3,start:"2027-01-18",end:"2027-01-22",session:1}});
  if(b.action==="prepare")return Response.json({preview,provider,providers:[provider,fallback],quota,fingerprint:"a".repeat(64),revision:1});
  if(b.action==="requestStatus")return Response.json({revision:1,provider,providers:[provider,fallback],quota});
  if(b.action==="generate"){assert.equal(b.confirm,true);if(b.providerId==="a")return Response.json({error:"AI_RATE_LIMITED"},{status:429});assert.equal(b.providerId,"b");return Response.json({draft:d,provider:fallback,quota,used:2,limit:20})}
  throw Error("unhandled");
 };
 try{
  mountGeneration(root,{getAccessToken:async()=>"fake",isCurrent:()=>true});
  all(root).find(e=>e.attrs.type==="date").value="2027-01-18";await byText(root,"button","Semak jadual").onclick();await byText(root,"button","Semak ketepatan sumber").onclick();
  const consent=all(root).find(e=>e.tagName==="label"&&e.children.some(c=>c.textContent.startsWith("Saya telah menyemak"))).children[0],go=byText(root,"button","Jana draf RPH");
  consent.checked=true;consent.onchange();await go.onclick();
  assert.equal(go.disabled,false);assert.ok(byText(root,"h3","Accuracy Gate · lulus"));assert.ok(all(root).some(n=>n.textContent.includes("AI_RATE_LIMITED")));
  const select=byText(root,"label","Provider untuk permintaan ini").children[0];select.value="b";select.onchange();assert.equal(consent.checked,false);assert.equal(go.disabled,true);
  await go.onclick();assert.equal(actions.filter(a=>a==="generate").length,1);
  consent.checked=true;consent.onchange();await go.onclick();
  assert.ok(byText(root,"h3","Draf RPH — perlu semakan guru"));assert.deepEqual(actions,["slots","match","prepare","generate","requestStatus","generate"]);
 }finally{globalThis.document=previousDocument;globalThis.fetch=previousFetch}
});

test("countdown automatically enables generation without another source check or AI request",async()=>{
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch,oldNow=Date.now,oldSet=globalThis.setTimeout,oldClear=globalThis.clearTimeout;
 let now=Date.parse("2027-01-18T01:00:00Z"),timer,actions=[];
 Date.now=()=>now;globalThis.setTimeout=fn=>{timer=fn;return 1};globalThis.clearTimeout=()=>{timer=null};
 globalThis.document={createElement:t=>new StubElement(t),createTextNode:t=>Object.assign(new StubElement("#text"),{textContent:t})};
 const root=new StubElement("div"),provider={id:"a",label:"Test",model:"test",endpoint:"https://fictional.example"},quota={requestBusy:false,serverTime:new Date(now).toISOString(),draftCooldownUntil:new Date(now+3000).toISOString(),providers:[{id:"a",available:{draft:2}}]};
 globalThis.fetch=async(url,opts)=>{
  const b=JSON.parse(opts.body);actions.push(b.action);
  if(b.action==="slots")return Response.json({slots:[{id:"slot",subjectLabel:"BM",classLabel:"2 Sapphire",duration:30,session:1}]});
  if(b.action==="match")return Response.json({match:{week:3,start:"2027-01-18",end:"2027-01-22",session:1}});
  if(b.action==="prepare")return Response.json({preview:{subject:"Bahasa Melayu",year:2,week:3,session:1,duration:30,rptRange:{start:"2027-01-18",end:"2027-01-22"},curriculum,coreTask:task.text,checks:[{name:"Sumber disahkan"}],sources:[{kind:"textbook",page:8,excerpt:task.text}]},provider,quota,fingerprint:"a".repeat(64),revision:1});
  throw Error("no automatic generation");
 };
 try{
  mountGeneration(root,{getAccessToken:async()=>"fake",isCurrent:()=>true});
  await byText(root,"button","Semak jadual").onclick();await byText(root,"button","Semak ketepatan sumber").onclick();
  const consent=all(root).find(e=>e.tagName==="label"&&e.children.some(c=>c.textContent.startsWith("Saya telah menyemak"))).children[0],go=byText(root,"button","Jana draf RPH");
  consent.checked=true;consent.onchange();assert.equal(go.disabled,true);assert.ok(all(root).some(n=>n.textContent==="Tunggu 3 saat."));
  now+=3000;timer();assert.equal(go.disabled,false);assert.deepEqual(actions,["slots","match","prepare"]);
 }finally{Date.now=oldNow;globalThis.setTimeout=oldSet;globalThis.clearTimeout=oldClear;globalThis.document=previousDocument;globalThis.fetch=previousFetch}
});

test("hung generation shows pending status, aborts at deadline, refreshes quota and never retries AI automatically",async()=>{
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch,oldSet=globalThis.setTimeout;
 globalThis.document={createElement:t=>new StubElement(t),createTextNode:t=>Object.assign(new StubElement("#text"),{textContent:t})};
 const root=new StubElement("div"),actions=[],provider={id:"a",label:"Test",model:"test"},quota={requestBusy:false,providers:[{id:"a",available:{draft:2}}]};
 let deadline,signal,started;const ready=new Promise(r=>started=r);
 globalThis.setTimeout=(fn,ms,...rest)=>{if(ms===125000){deadline=fn;return -42}return oldSet(fn,ms,...rest)};
 globalThis.fetch=async(url,opts)=>{
  const b=JSON.parse(opts.body);actions.push(b.action);
  if(b.action==="slots")return Response.json({slots:[{id:"slot",subjectLabel:"BM",classLabel:"2 Sapphire",duration:30,session:1}]});
  if(b.action==="match")return Response.json({match:{week:3,start:"2027-01-18",end:"2027-01-22",session:1}});
  if(b.action==="prepare")return Response.json({preview:{subject:"Bahasa Melayu",year:2,week:3,session:1,duration:30,rptRange:{start:"2027-01-18",end:"2027-01-22"},curriculum,coreTask:task.text,checks:[],sources:[]},provider,quota,fingerprint:"a".repeat(64),revision:1});
  if(b.action==="generate"){signal=opts.signal;started();return new Promise(()=>{})}
  if(b.action==="requestStatus")return Response.json({revision:1,quota,lastRequest:{purpose:"draft",status:"FAILED",code:"AI_PROVIDER_UNAVAILABLE",startedAt:Date.now()}});
  throw Error("unexpected");
 };
 try{
  mountGeneration(root,{getAccessToken:async()=>"fake",isCurrent:()=>true});
  await byText(root,"button","Semak jadual").onclick();await byText(root,"button","Semak ketepatan sumber").onclick();
  const consent=all(root).find(e=>e.tagName==="label"&&e.children.some(c=>c.textContent.startsWith("Saya telah menyemak"))).children[0],go=byText(root,"button","Jana draf RPH");
  consent.checked=true;consent.onchange();const pending=go.onclick();await ready;
  assert.equal(go.disabled,true);assert.equal(go.textContent,"Sedang menjana RPH…");assert.ok(all(root).some(e=>e.textContent.includes("Status penjanaan: Menyemak")));
  deadline();await pending;
  assert.ok(signal.aborted);assert.equal(go.disabled,false);assert.equal(go.textContent,"Jana draf RPH");
  assert.ok(all(root).some(e=>e.textContent.includes("GENERATION_CLIENT_TIMEOUT")));assert.ok(all(root).some(e=>e.textContent.includes("AI_PROVIDER_UNAVAILABLE")));
  assert.deepEqual(actions,["slots","match","prepare","generate","requestStatus"]);
 }finally{globalThis.document=previousDocument;globalThis.fetch=previousFetch;globalThis.setTimeout=oldSet}
});

test("inline RPH confirmation, progress and read-only status check do not duplicate provider calls",async()=>{
 const root=new StubElement("div"),actions=[];
 const provider={id:"x",label:"Xyrus",model:"demo",endpoint:"https://example.org/v1/chat/completions",enabled:false};
 const state={providers:[provider],approvedEndpoints:[provider.endpoint],revision:1,used:1,limit:5};
 let finish;
 const api=async(action,args)=>{
  actions.push(action);
  if(action==="test"){
   assert.equal(args.confirm,true);assert.equal(args.kind,"quality");
   await new Promise(resolve=>finish=resolve);
   provider.test={status:"PASS"};state.revision++;state.used++;
  }
  return structuredClone(state);
 };
 await mountProviderManager(root,{api});
 byText(root,"button","Uji RPH").onclick();
 byText(root,"button","Batal").onclick();assert.deepEqual(actions,["list"]);
 byText(root,"button","Uji RPH").onclick();
 const start=byText(root,"button","Sahkan ujian"),pending=start.onclick();await start.onclick();
 assert.ok(all(root).some(e=>e.textContent.includes("Ujian RPH sedang berjalan")));
 finish();await pending;
 assert.equal(byText(root,"button","Aktifkan").disabled,false);
 await byText(root,"button","Semak status ujian").onclick();
 assert.deepEqual(actions,["list","test","list"]);
 assert.ok(all(root).some(e=>e.textContent.includes("Baki ujian: 3 / 5")));
});
test("shared test daily limit disables both tests but permits status lookup",async()=>{
 const root=new StubElement("div"),provider={id:"x",label:"Xyrus",model:"demo",endpoint:"https://example.org/v1/chat/completions"};
 const state={providers:[provider],approvedEndpoints:[provider.endpoint],used:5,limit:5,revision:1};
 await mountProviderManager(root,{api:async action=>{assert.equal(action,"list");return state}});
 for(const title of ["Uji RPH","Uji sambungan"])assert.ok(byText(root,"button",title).disabled);
 assert.equal(byText(root,"button","Semak status ujian").disabled,false);
 assert.ok(all(root).some(e=>e.textContent.includes("Had harian dicapai")));
});

test("only exhausted test button locks, admin can edit independent limits",async()=>{
 const root=new StubElement("div"),provider={id:"x",label:"Xyrus",model:"demo",endpoint:"https://example.org/v1/chat/completions"};
 const state={providers:[provider],approvedEndpoints:[provider.endpoint],used:10,limit:20,revision:1,tests:{max:50,connection:{used:10,remaining:0,limit:10},quality:{used:0,remaining:10,limit:10}}};
 const calls=[];
 await mountProviderManager(root,{api:async(action,args)=>{if(action!=="list")calls.push([action,args]);return state}});
 assert.equal(byText(root,"button","Uji RPH").disabled,false);
 assert.equal(byText(root,"button","Uji sambungan").disabled,true);
 const form=byText(root,"button","Simpan had ujian").parentElement;
 form.querySelectorAll("input")[1].value="12";
 await form.onsubmit({preventDefault(){}});
 assert.deepEqual(calls,[["testQuota",{connection:10,quality:12,revision:1}]]);
 assert.equal(byText(root,"button","Reset ujian RPH").disabled,true);
 const previous=globalThis.confirm;
 try{
  globalThis.confirm=()=>false;await byText(root,"button","Reset ujian sambungan").onclick();assert.equal(calls.length,1);
  globalThis.confirm=()=>true;await byText(root,"button","Reset ujian sambungan").onclick();
  assert.deepEqual(calls[1],["testQuota",{reset:"connection",confirm:true,revision:1}]);
 }finally{globalThis.confirm=previous}
});

test("verified BM reading scaffold uses only review after a new source check, no inference consent or quota",async()=>{
 const {createGroundedEngine}=await import("../experimental/ai-source-grounded.mjs");
 const {syntheticProviderScope}=await import("../scripts/ai-provider-smoke-fixture.mjs");
 const s=syntheticProviderScope(),root=new StubElement("div"),actions=[];
 Object.assign(s.curriculum,{title:"Budaya Sekolah Elis",sk:"2.3",sp:"2.3.2",objective:"Baca dengan sebutan yang betul dan intonasi yang sesuai.",criteria:"Jawab sekurang-kurangnya empat daripada lima soalan dengan tepat."});
 s.language="ms";s.coreTasks[0].id="task-1";s.coreTasks[0].text="Baca dan fahami teks, kemudian jawab soalan di bawah.";
 s.sources[0].excerpt=s.curriculum.title;s.sources[1].excerpt="2.3 dan 2.3.2";
 const book=s.sources[2];book.page=41;book.excerpt=s.coreTasks[0].text+" 1. Siapa? 2. Bila? 3. Apakah tindakan mereka? 4. Mengapakah mereka bekerjasama? 5. Bagaimanakah kamu menjaga kebersihan kawasan sekolah?";
 const previousDocument=globalThis.document,previousFetch=globalThis.fetch;
 globalThis.document={createElement:t=>new StubElement(t),createTextNode:t=>Object.assign(new StubElement("#text"),{textContent:t})};
 let ready=false,stale=true;
 globalThis.fetch=async(url,opts)=>{
  const b=JSON.parse(opts.body);actions.push(b.action);
  if(b.action==="slots")return Response.json({slots:[{id:"slot",subjectLabel:"BM",classLabel:"2 Sapphire",duration:30,session:1}]});
  if(b.action==="match")return Response.json({match:{week:3,start:"2027-01-18",end:"2027-01-22",session:1}});
  if(b.action==="prepare")return Response.json({preview:{subject:"Bahasa Melayu",year:2,week:3,session:1,duration:30,rptRange:{start:"2027-01-18",end:"2027-01-22"},curriculum:s.curriculum,coreTask:s.coreTasks[0].text,checks:[],sources:ready?s.sources:[]},provider:{label:"Test",model:"test"},fingerprint:"a".repeat(64),revision:1});
  assert.equal(b.action,"review");assert.equal(b.fingerprint,"a".repeat(64));assert.equal(b.confirm,undefined);
  if(stale)return Response.json({error:"SOURCE_CHANGED"},{status:409});
  const draft=createGroundedEngine().reviewPilotEdits(s,b.edits);
  return Response.json({draft,reviewStatus:"PASS_BOTH_GATES"});
 };
 try{
  mountGeneration(root,{getAccessToken:async()=>"fake",isCurrent:()=>true});
  all(root).find(e=>e.attrs.type==="date").value="2027-01-18";
  await byText(root,"button","Semak jadual").onclick();
  const prepare=byText(root,"button","Semak ketepatan sumber");
  await prepare.onclick();
  assert.equal(byText(root,"button","Bina draf tanpa AI"),undefined);
  ready=true;await prepare.onclick();
  await byText(root,"button","Bina draf tanpa AI").onclick();
  assert.equal(byText(root,"button","Salin draf"),undefined);
  stale=false;await prepare.onclick();
  await byText(root,"button","Bina draf tanpa AI").onclick();
  assert.ok(byText(root,"button","Salin draf"));assert.ok(byText(root,"button","Sunting draf"));
  assert.ok(all(root).some(e=>e.textContent.includes("menjaga kebersihan kawasan sekolah bagi soalan kelima")));
  assert.deepEqual(actions,["slots","match","prepare","prepare","review","prepare","review"]);
 }finally{globalThis.document=previousDocument;globalThis.fetch=previousFetch}
});
