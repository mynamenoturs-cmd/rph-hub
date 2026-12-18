import test from "node:test";
import assert from "node:assert/strict";
import {createPilotSourceResolver,matchRptCalendar} from "../experimental/ai-pilot-source-resolver.mjs";
import {createPilotGenerationHandler} from "../experimental/ai-pilot-generation-http.mjs";
import {createProviderVault,DEFAULT_ENDPOINTS} from "../experimental/ai-provider-vault.mjs";
import {createCurriculumSuggestion,createPilotGeneration} from "../experimental/ai-provider-vault-smoke.mjs";
const id=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const actor={id:id(1),authorized:true,role:"admin"};
const origin="https://pilot.example.org", env={SUPABASE_URL:"https://example.supabase.co",SUPABASE_ANON_KEY:"public-test-key"};
const token="Bearer synthetic.test.token.abc1234567890";
const req=body=>new Request(origin+"/api/pilot/generation",{method:"POST",headers:{origin,authorization:token,"content-type":"application/json"},body:JSON.stringify(body)});
const selection={date:"2027-01-18",slotId:id(2),week:3,language:"ms",teachingPreferences:{mode:"balanced",length:"compact",activities:["pak21","diff"]}};
const action="Bimbing murid membina ayat berdasarkan frasa yang diberikan.";
const book="8 Latihan frasa. "+action+" Susun Frasa Membina ayat dengan frasa nama dan frasa kerja. Contoh: Kucing itu tidur.";
const validDraft=criterion=>({phases:[{name:"Set induksi",minutes:5,coreTaskIds:[],teacher:"Tunjukkan contoh frasa nama.",pupils:"Murid membaca contoh frasa.",assessment:"Respons lisan"},{name:"Bina ayat",minutes:20,coreTaskIds:["task-1"],teacher:"Modelkan frasa nama dan frasa kerja menggunakan contoh kucing itu tidur.",pupils:"Murid berpasangan membina dan membanding ayat berdasarkan frasa nama.",assessment:"Semak dua ayat murid."},{name:"Penutup",minutes:5,coreTaskIds:[],teacher:"Pilih dua contoh ayat.",pupils:"Murid jelaskan pola ayat.",assessment:"Tiket keluar"}],suggestions:[],differentiation:{support:"Susun kad frasa dengan bimbingan guru.",core:"Bina dua ayat menggunakan frasa diberi.",challenge:"Jelaskan peranan setiap frasa dalam ayat."},pbd:{method:"Pemerhatian",evidence:"Dua ayat bertulis murid.",criterion}});
const fixture=()=>{
 const rows={
  timetable_entries:[{id:id(2),class_id:id(3),subject_id:id(4),day_of_week:1,start_time:"08:00:00",end_time:"08:30:00"}],
  classes:[{id:id(3),name:"Test class — not external",year:2}],
  subjects:[{id:id(4),name:"Bahasa Melayu"}],
  lesson_maps:[{id:id(5),title:"Susun Frasa",sk:"5.3",sp:"5.3.1",objective:"Murid dapat membina dua ayat berpola frasa nama dan frasa kerja.",success_criteria:"Membina dua ayat yang betul.",source_document_ids:[id(6),id(7),id(8)],source_activities:action,source_evidence:{meta:{session_exact:true,rpt_session_authoritative:true,week_source_complete:true,page_route_verified:true,textbook_mapping_confidence:100,session_inferred:false,week_expected_sessions:1,week_source_complete_count:1,dskp_codes_matched:["5.3.1"],dskp_codes_missing:[],stable_session_id:"BM2-M03-S1",main_sp:"5.3.1",rpt_sp_codes:["5.3.1"],rpt_sp_focus:"(i) pola ayat",textbook_pdf_page:12,textbook_printed_page:8,declared_bt_pages:[8],rpt_activity:action},textbook:{text:book}},textbook_page_start:8,textbook_page_end:8,confidence_score:100,week_exact:true,sp_crosscheck:true,verification_status:"verified",updated_at:"2027-01-01"}],
  source_documents:["rpt","dskp","textbook"].map((source_type,i)=>({id:id(6+i),source_type,updated_at:"2027-01-01",extraction_status:"indexed"})),
  source_pages:{
    [id(6)]:[{page_no:1,content:"MINGGU 3\n\nKump A: 17.01.2027-21.01.2027 | Kump B: 18.01.2027-22.01.2027\n\nBM2-M03-S1Sesi 1Pembelajaran Utama\n\n5.3 Memahami dan membina ayat mengikut konteks → 5.3.1 Memahami pola ayat\n\nSusun FrasaBT2 m/s 8\n\n"+action+"\n\nDisahkan silang BT\n\nBM2-M04-S1Sesi 1\nTajuk lain"}],
    [id(7)]:[{page_no:52,content:"5.3 Memahami dan membina ayat mengikut konteks 5.3.1 Memahami, mengenal pasti dan menggunakan ayat mengikut konteks; (i) pola ayat (ii) ayat penyata 5.3.2 Menggunakan ayat dasar"}],
    [id(8)]:[{page_no:12,content:book}]
  }};
 const calls=[];
 const fetcher=async(url,opts)=>{
  const u=new URL(url),table=u.pathname.split("/").at(-1);
  assert.equal(u.origin,env.SUPABASE_URL);
  assert.equal(opts.headers.authorization,token);
  assert.equal(opts.redirect,"manual");
  assert.equal(opts.method,undefined);
  calls.push(table);
  if(table!=="source_pages"){if(table==="subjects")assert.equal(u.searchParams.get("id"),"in.("+id(4)+")");else assert.equal(u.searchParams.get("teacher_id"),"eq."+actor.id);return Response.json(table==="source_documents"&&u.searchParams.get("source_type")==="eq.rpt"?rows[table].filter(d=>d.source_type==="rpt"&&d.extraction_status==="indexed"):rows[table]??[])}
  const doc=u.searchParams.get("document_id").slice(3);assert.ok([id(6),id(7),id(8)].includes(doc));if(u.searchParams.has("or")){assert.equal(doc,id(6));assert.match(u.searchParams.get("or"),/18\.01\.2027/)}return Response.json(rows.source_pages[doc]);
 };
 const resolver=createPilotSourceResolver({env,request:req({}),actor,fetcher});
 return {rows,calls,fetcher,resolver};
};
test("valid exact source packet, actual dates, timetable ordinal, aliases, source-only",async()=>{
 const f=fixture(),p=await f.resolver.prepare(selection);
 assert.equal(p.scope.gate.score,100);assert.equal(p.scope.session,1);assert.equal(p.scope.duration,30);
 assert.equal(p.scope.curriculum.sp,"5.3.1");assert.equal(p.scope.coreTasks[0].text,action);
 assert.equal(p.preview.sources.length,3);assert.equal(p.fingerprint.length,64);
 assert.ok(!JSON.stringify(p.scope.sources).includes(id(6)));
 assert.ok(!JSON.stringify(p.scope).includes("Test class"));
 assert.equal(p.fingerprint,(await f.resolver.prepare(selection)).fingerprint);
});
test("wrong week date, unverified source, OCR, wrong page, truncated activity, wrong DSKP, and missing links fail closed",async()=>{
 const cases=[
  [f=>{}, {...selection,date:"2027-01-25"},/RPT_DATE_UNPROVEN/],
  [f=>f.rows.lesson_maps[0].source_evidence.meta.revalidation_status="calendar_source_review_required", selection,/MAP_REVIEW_REQUIRED/],
  [f=>f.rows.source_documents[1].extraction_status="indexed_ocr_partial",selection,/SOURCE_NOT_INDEXED/],
  [f=>f.rows.source_pages[id(8)][0].content="Different page and unrelated lesson.",selection,/TEXTBOOK_UNPROVEN/],
  [f=>f.rows.lesson_maps[0].source_evidence.meta.rpt_activity="Bimbing murid membina ayat",selection,/SOURCE_TASK_UNPROVEN/],
  [f=>f.rows.source_pages[id(7)][0].content="6.3 Memahami ayat 6.3.1 Standard lain",selection,/DSKP_UNPROVEN/],
  [f=>f.rows.lesson_maps[0].source_document_ids=[id(6),id(7)],selection,/SOURCE_LINK_MISSING/],
  [f=>f.rows.lesson_maps[0].source_evidence.meta.session_inferred=true,selection,/MAP_REVIEW_REQUIRED/],
  [f=>f.rows.timetable_entries.push({...f.rows.timetable_entries[0],id:id(9)}),selection,/TIMETABLE_MISSING/]
 ];
 for(const [change,selected,error] of cases){const f=fixture();change(f);await assert.rejects(f.resolver.prepare(selected),error)}
});
test("generation HTTP re-resolves and rejects raw context, no confirmation, and stale source; preview costs no inference",async()=>{
 const f=fixture();let calls=0;const provider={id:"p",label:"Pilot",model:"synthetic",endpoint:DEFAULT_ENDPOINTS[0],enabled:true,revision:1,test:{status:"PASS",configRevision:1}};
 const vault={list:async()=>({revision:1,primary:"p",providers:[provider],approvedEndpoints:DEFAULT_ENDPOINTS}),generate:async(a,input)=>{calls++;assert.equal(input.scope.curriculum.sp,"5.3.1");return {draft:{status:"DRAFT_REVIEW_REQUIRED"}}}};
 const h=createPilotGenerationHandler({env,vault,authenticate:async()=>actor,origin,fetcher:f.fetcher});
 assert.equal((await h(new Request(origin+"/api/pilot/generation",{method:"POST"}))).status,403);
 assert.equal((await h(req({action:"generate",...selection,confirm:true,scope:{fake:true}}))).status,422);
 const preview=await (await h(req({action:"prepare",...selection}))).json();assert.ok(preview.fingerprint);assert.equal(calls,0);
 const gen={action:"generate",...selection,confirm:true,revision:preview.revision,fingerprint:preview.fingerprint};
 assert.equal((await h(req({...gen,confirm:false}))).status,422);
 f.rows.lesson_maps[0].updated_at="2027-01-02";
 assert.equal((await (await h(req(gen))).json()).error,"SOURCE_CHANGED");assert.equal(calls,0);
 f.rows.lesson_maps[0].updated_at="2027-01-01";
 assert.equal((await h(req(gen))).status,200);assert.equal(calls,1);
});
test("vault real generator uses selected tested primary only, quota separate, no fallback, no key exposed",async()=>{
 const f=fixture(),{scope}=await f.resolver.prepare(selection);
 const store=new Map();let now=Date.parse("2027-01-18T01:00:00Z"),calls=0;
 const modelDraft=validDraft(scope.curriculum.criteria);
 const generator=createPilotGeneration({loadCatalog:async()=>({activate:()=>({ok:true,value:"Use source tasks."})}),approvedEndpoints:DEFAULT_ENDPOINTS,fetcher:async(url,opts)=>{
  calls++;assert.equal(url,DEFAULT_ENDPOINTS[0]);assert.equal(opts.headers.authorization,"Bearer test-secret");const body=JSON.parse(opts.body),context=JSON.parse(body.messages[1].content);
  assert.equal(body.model,"test-model");assert.equal(context.classId,undefined);assert.equal(context.date,undefined);assert.equal(context.sources[0].id,"rpt");assert.ok(!JSON.stringify(body).includes(actor.id));return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify(modelDraft)}}]})
 }});
 const vault=createProviderVault({transaction:async fn=>fn({get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v))}),masterKey:"ab".repeat(32),clock:()=>now,runTest:async()=>({status:"PASS_BOTH_GATES"}),runGeneration:generator});
 let v=await vault.save(actor,{label:"Test",model:"test-model",endpoint:DEFAULT_ENDPOINTS[0],apiKey:"test-secret",revision:0}),p=v.providers[0].id;
 await assert.rejects(vault.generate(actor,{scope,confirm:true,revision:v.revision}),/PRIMARY_PROVIDER_REQUIRED/);
 v=await vault.test(actor,{id:p,confirm:true,revision:v.revision});v=await vault.setEnabled(actor,{id:p,enabled:true,revision:v.revision});v=await vault.select(actor,{primary:p,revision:v.revision});
 for(let i=0;i<20;i++){
  const result=await vault.generate(actor,{scope,confirm:true,revision:v.revision});assert.equal(result.draft.status,"DRAFT_REVIEW_REQUIRED");assert.equal(result.used,i+1);assert.ok(!JSON.stringify(result).includes("test-secret"));
  if(i===0)await assert.rejects(vault.generate(actor,{scope,confirm:true,revision:v.revision}),/GENERATION_COOLDOWN/);
  now+=60000;
 }
 await assert.rejects(vault.generate(actor,{scope,confirm:true,revision:v.revision}),/GENERATION_DAILY_LIMIT/);assert.equal(calls,20);assert.equal((await vault.list(actor)).used,1);
});

test("auto week from explicit Kumpulan B ranges; no ISO guessing and ambiguous ranges rejected",async()=>{
 const f=fixture();
 const result=await f.resolver.matchWeek({date:selection.date,slotId:selection.slotId});
 assert.deepEqual(result,{week:3,start:"2027-01-18",end:"2027-01-22",session:1});
 assert.deepEqual(matchRptCalendar("MINGGU 12\nKump A: 25.04.2027-29.04.2027 | Kump B: 26.04.2027-02.05.2027\nBM2-M12-S1Sesi 1", "2027-05-01"),[{week:12,start:"2027-04-26",end:"2027-05-02"}]);
 assert.deepEqual(matchRptCalendar("MINGGU 3\nKump A: 17.01.2027-21.01.2027","2027-01-18"),[]);
 assert.deepEqual(matchRptCalendar("MINGGU 3\nKump B: 18.01.2026-22.01.2026","2027-01-18"),[]);
 assert.deepEqual(matchRptCalendar("MINGGU 3\nKump B: 18.01.2027-29.01.2027","2027-01-18"),[]);
 f.rows.source_pages[id(6)][0].content+="\nMINGGU 4\nKump B: 18.01.2027-22.01.2027\nBM2-M04-S1Sesi 1";
 await assert.rejects(f.resolver.matchWeek({date:selection.date,slotId:selection.slotId}),/RPT_WEEK_AMBIGUOUS/);
 f.rows.source_pages[id(6)][0].content="MINGGU 3\nKump A: 18.01.2027-22.01.2027";
 await assert.rejects(f.resolver.matchWeek({date:selection.date,slotId:selection.slotId}),/RPT_WEEK_NOT_FOUND/);
});

test("manual editor rechecks both gates and locked curriculum, never calls provider or consumes quota",async()=>{
 const f=fixture(),prepared=await f.resolver.prepare(selection),edits=validDraft(prepared.scope.curriculum.criteria);
 const h=createPilotGenerationHandler({env,vault:{list:async()=>{throw Error("provider config accessed")},generate:async()=>{throw Error("provider called")}},authenticate:async()=>actor,origin,fetcher:f.fetcher});
 const match=await (await h(req({action:"match",date:selection.date,slotId:selection.slotId}))).json();
 assert.equal(match.match.week,3);
 const review={action:"review",...selection,fingerprint:prepared.fingerprint,edits};
 let out=await (await h(req(review))).json();
 assert.equal(out.reviewStatus,"PASS_BOTH_GATES");assert.equal(out.draft.curriculum.sp,"5.3.1");assert.equal(out.draft.phases[1].coreTasks[0].text,action);
 assert.equal((await (await h(req({...review,edits:{...edits,curriculum:{sp:"9.9.9"}}}))).json()).error,"AI_SCHEMA_INVALID");
 assert.equal((await (await h(req({...review,edits:{...edits,pbd:{...edits.pbd,criterion:"Changed criterion"}}}))).json()).error,"PBD_CRITERION_MISMATCH");
 const wrong=structuredClone(edits);wrong.phases[1].minutes=10;
 assert.equal((await (await h(req({...review,edits:wrong}))).json()).error,"DURATION_MISMATCH");
 const generic=structuredClone(edits);generic.phases[1].teacher="Bimbing murid";
 assert.equal((await (await h(req({...review,edits:generic}))).json()).error,"PEDAGOGY_GENERIC_MAIN_ACTIVITY");
 const noCore=structuredClone(edits);noCore.phases[1].coreTaskIds=[];
 assert.equal((await (await h(req({...review,edits:noCore}))).json()).error,"CORE_TASK_COVERAGE_FAILED");
 const noPak=structuredClone(edits);noPak.phases[1].pupils="Murid secara individu membina tiga ayat menggunakan frasa nama.";
 assert.equal((await (await h(req({...review,edits:noPak}))).json()).error,"PEDAGOGY_PAK21_NOT_EMBEDDED");
 f.rows.lesson_maps[0].updated_at="2027-01-02";
 assert.equal((await (await h(req(review))).json()).error,"SOURCE_CHANGED");
});

test("identical repeated Group B ranges are accepted; conflicts and explicit holiday dates fail closed",()=>{
 const text="MINGGU 30\n\nKump A: 23.08.2026-27.08.2026 | Kump B: 24.08.2026-28.08.2026\n\n23.08.2026-27.08.2026 Kump B: 24.08.2026-28.08.2026 25.8.2026 (Selasa) Cuti Maulud Nabi\n\nBM2-M30-S1Sesi 1";
 assert.deepEqual(matchRptCalendar(text,"2026-08-24"),[{week:30,start:"2026-08-24",end:"2026-08-28"}]);
 assert.deepEqual(matchRptCalendar(text,"2026-08-25"),[]);
 assert.deepEqual(matchRptCalendar(text.replace("Kump B: 24.08.2026-28.08.2026 25.","Kump B: 24.08.2026-27.08.2026 25."),"2026-08-24"),[]);
});
test("map readiness returns exact blocking reasons and never invokes inference",async()=>{
 const f=fixture(),m=f.rows.lesson_maps[0];m.verification_status="needs_review";m.confidence_score=88;m.objective=null;m.success_criteria=null;
 m.source_evidence.meta.revalidation_status="source_consistent_2026_rpt";delete m.source_evidence.meta.week_source_complete_count;
 const provider={id:"p",label:"Pilot",model:"synthetic",endpoint:DEFAULT_ENDPOINTS[0],enabled:true,revision:1,test:{status:"PASS",configRevision:1}};
 const vault={list:async()=>({revision:1,primary:"p",providers:[provider],approvedEndpoints:DEFAULT_ENDPOINTS}),generate:async()=>{throw Error("must not generate")}};
 const h=createPilotGenerationHandler({env,vault,authenticate:async()=>actor,origin,fetcher:f.fetcher});
 const res=await h(req({action:"prepare",...selection})),body=await res.json();assert.equal(res.status,422);assert.equal(body.error,"MAP_REVIEW_REQUIRED");assert.equal(body.readiness.confidence,88);assert.equal(body.readiness.verified,false);
 for(const issue of ["MAP_NOT_VERIFIED","CONFIDENCE_BELOW_THRESHOLD","WEEK_COVERAGE_NOT_PROVEN","SOURCE_REVIEW_PENDING","OBJECTIVE_MISSING_OR_INVALID","CRITERIA_MISSING_OR_INVALID"])assert.ok(body.readiness.issues.includes(issue));
 assert.equal(body.fingerprint,undefined);
});

function reviewFixture(){
 const f=fixture(),m=f.rows.lesson_maps[0];m.verification_status="needs_review";m.confidence_score=88;m.objective=null;m.success_criteria=null;
 Object.assign(m.source_evidence.meta,{mapping_status:"bulk-draft-needs-teacher-review",revalidation_status:"source_consistent_2026_rpt",declared_bt_pages:[8,8]});
 delete m.source_evidence.meta.rpt_sp_codes;delete m.source_evidence.meta.dskp_codes_matched;delete m.source_evidence.meta.dskp_codes_missing;delete m.source_evidence.meta.rpt_sp_focus;delete m.source_evidence.meta.week_source_complete_count;
 const page=f.rows.source_pages[id(6)][0];
 page.content=page.content.replace("5.3.1 Memahami pola ayat","5.3.1 Memahami pola ayat; (i) pola ayat").replace("BM2-M04-S1","MINGGU 4\n\nBM2-M04-S1");
 f.rows.source_pages[id(8)][0].content+=" Pola ayat dan frasa. pola ayat";
 f.rows.lesson_maps[0].source_evidence.textbook.text=f.rows.source_pages[id(8)][0].content;
 return f;
}
const reviewedGoals={objective:"Murid dapat mengenal pasti frasa nama dan membina dua ayat berpola frasa.",criteria:"Membina dua ayat menggunakan frasa nama yang betul."};
test("independent source review stays blocked until teacher confirms exact goals and session",async()=>{
 const f=reviewFixture(),c=await f.resolver.inspectReview(selection);
 assert.equal(c.scope.gate.score,0);assert.equal(c.scope.mapVerified,false);assert.equal(c.preview.reviewInfo.focus,"(i) pola ayat");
 await assert.rejects(f.resolver.prepare(selection),/MAP_REVIEW_REQUIRED/);
 await assert.rejects(f.resolver.finalizeReview(selection,{id:"bad",fingerprint:"bad",...reviewedGoals}),/SOURCE_CHANGED/);
 await assert.rejects(f.resolver.finalizeReview(selection,{id:"bad",fingerprint:c.fingerprint,objective:"Murid belajar dengan baik dan seronok.",criteria:"Murid menguasai pembelajaran."}),/CURRICULUM_GOALS_INVALID/);
 const a=await f.resolver.finalizeReview(selection,{id:"approval",fingerprint:c.fingerprint,...reviewedGoals});
 assert.equal(a.scope.gate.score,100);assert.equal(a.scope.mapVerified,true);assert.equal(a.scope.curriculum.objective,reviewedGoals.objective);assert.equal(a.scope.curriculum.sp,"5.3.1");assert.equal(a.preview.reviewedInPilot,true);assert.notEqual(a.fingerprint,c.fingerprint);
 assert.equal(f.rows.lesson_maps[0].verification_status,"needs_review");assert.equal(f.rows.lesson_maps[0].objective,null);
});
test("review lane rejects ambiguous later sessions, missing proof, wrong scope, mismatched focus or multiple textbook pages",async()=>{
 const cases=[
  [f=>f.rows.lesson_maps[0].source_evidence.meta.revalidation_status="calendar_source_review_required",/CURRICULUM_REVIEW_UNSUPPORTED/],
  [f=>f.rows.source_documents[2].extraction_status="indexed_ocr",/SOURCE_NOT_INDEXED/],
  [f=>f.rows.source_pages[id(6)][0].content=f.rows.source_pages[id(6)][0].content.replace("(i) pola ayat","(iii) kata tanya"),/DSKP_UNPROVEN/],
  [f=>f.rows.source_pages[id(6)][0].content=f.rows.source_pages[id(6)][0].content.replace("BT2 m/s 8","BT2 m/s 8–9"),/TEXTBOOK_UNPROVEN/],
  [f=>f.rows.source_pages[id(6)][0].content=f.rows.source_pages[id(6)][0].content.replace("MINGGU 4","NO NEXT HEADER"),/CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS/],
  [f=>f.rows.source_pages[id(8)][0].content="Unrelated",/TEXTBOOK_UNPROVEN/]
 ];
 for(const [change,error] of cases){const f=reviewFixture();change(f);await assert.rejects(f.resolver.inspectReview(selection),error)}
 const f=reviewFixture();f.rows.timetable_entries.push({...f.rows.timetable_entries[0],id:id(9),day_of_week:2});
 const first=await f.resolver.inspectReview(selection);assert.equal(first.preview.reviewInfo.firstSessionOnly,true);
 const later={...selection,date:"2027-01-19",slotId:id(9)};
 // Explicit S2 exists, but the week's RPT has fewer sessions than the schedule.
 f.rows.lesson_maps[0].source_evidence.meta.stable_session_id="BM2-M03-S2";
 f.rows.source_pages[id(6)][0].content=f.rows.source_pages[id(6)][0].content.replace("BM2-M03-S1Sesi 1","BM2-M03-S2Sesi 2");
 await assert.rejects(f.resolver.inspectReview(later),/CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS/);
});
test("pilot review approval isolated per actor; optional suggestion has separate quota, generation uses approved source only",async()=>{
 const f=reviewFixture(),store=new Map();let now=Date.parse("2027-01-18T01:00:00Z"),suggestions=0,generations=0;
 const suggestion=createCurriculumSuggestion({approvedEndpoints:DEFAULT_ENDPOINTS,fetcher:async(url,opts)=>{
   suggestions++;assert.equal(url,DEFAULT_ENDPOINTS[0]);const req=JSON.parse(opts.body),context=JSON.parse(req.messages[1].content);assert.equal(context.classId,undefined);assert.equal(context.date,undefined);assert.equal(context.curriculum.sp,"5.3.1");assert.ok(!req.messages[0].content.includes("Copy pbd.criterion"));return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify(reviewedGoals)}}]});
 }});
 const v=createProviderVault({transaction:async fn=>fn({get:async k=>structuredClone(store.get(k)),put:async(k,x)=>store.set(k,structuredClone(x))}),masterKey:"ab".repeat(32),clock:()=>now,runTest:async()=>({status:"PASS_BOTH_GATES"}),runCurriculumSuggestion:suggestion,runGeneration:async({scope})=>{generations++;assert.equal(scope.gate.score,100);assert.equal(scope.curriculum.objective,reviewedGoals.objective);return {status:"DRAFT_REVIEW_REQUIRED"}}});
 let p=await v.save(actor,{label:"Test",model:"test-model",endpoint:DEFAULT_ENDPOINTS[0],apiKey:"test-secret",revision:0}),idp=p.providers[0].id;
 p=await v.test(actor,{id:idp,confirm:true,revision:p.revision});p=await v.setEnabled(actor,{id:idp,enabled:true,revision:p.revision});p=await v.select(actor,{primary:idp,revision:p.revision});
 const h=createPilotGenerationHandler({env,vault:v,authenticate:async()=>actor,origin,fetcher:f.fetcher});
 const call=async body=>(await h(req(body))).json();
 const source=await call({action:"inspectMap",...selection});assert.equal(source.preview.reviewInfo.focus,"(i) pola ayat");assert.equal(suggestions,0);
 assert.equal((await call({action:"suggestMap",...selection,fingerprint:source.fingerprint,revision:source.revision,confirm:false})).error,"GENERATION_CONFIRM_REQUIRED");
 const proposed=await call({action:"suggestMap",...selection,fingerprint:source.fingerprint,revision:source.revision,confirm:true});
 assert.equal(proposed.used,1);assert.equal(suggestions,1);assert.deepEqual(proposed.suggestion,reviewedGoals);
 const approve={action:"approveMap",...selection,fingerprint:source.fingerprint,...reviewedGoals,confirm:true,scheduleConfirmed:true};
 assert.equal((await call({...approve,scheduleConfirmed:false})).error,"CURRICULUM_APPROVAL_REQUIRED");
 const approved=await call(approve);assert.ok(approved.approvalId);
 assert.equal(await v.getCurriculumApproval({...actor,id:id(999)},{id:approved.approvalId}),null);
 const review=await call({action:"prepare",...selection,approvalId:approved.approvalId});assert.equal(review.preview.reviewedInPilot,true);
 const gen={action:"generate",...selection,approvalId:approved.approvalId,fingerprint:review.fingerprint,revision:review.revision,confirm:true};
 assert.equal((await call(gen)).error,"GENERATION_COOLDOWN");assert.equal(generations,0);
 now+=60000;const draft=await call(gen);assert.equal(draft.used,1);assert.equal(draft.quota.global.curriculum.used,1);assert.equal(generations,1);
 f.rows.lesson_maps[0].updated_at="2027-01-02";
 assert.equal((await call(gen)).error,"SOURCE_CHANGED");assert.equal(generations,1);
 now+=31*86400000;assert.equal(await v.getCurriculumApproval(actor,{id:approved.approvalId}),null);
});

function mappingFixture(){
 const f=reviewFixture(),r=f.rows;
 r.lesson_maps=[];
 r.source_documents.push({id:id(9),source_type:"textbook",updated_at:"2027-01-01",extraction_status:"indexed"});
 r.source_pages[id(9)]=[{page_no:12,content:"8 Tajuk Buku Teks Jilid Lain."}];
 r.timetable_entries=Array.from({length:5},(_,i)=>({...r.timetable_entries[0],id:id(20+i),day_of_week:i+1}));
 r.source_pages[id(6)][0].content="MINGGU 3\nKump B: 18.01.2027-22.01.2027\n19.1.2027 (Selasa) Cuti sekolah\n"+[
 "BM2-M03-S1Sesi 1Pembelajaran Utama\n5.3 Memahami dan membina ayat mengikut konteks→ 5.3.1 Memahami pola ayat; (i) pola ayat\nSusun FrasaBT2 m/s 8\n"+action,
 "BM2-M03-S2Sesi 2Pengayaan\n5.3 Memahami dan membina ayat mengikut konteks→ 5.3.1 Memahami ayat penyata; (ii) ayat penyata\nHaiwan PeliharaanBT2 m/s 9\nLaksanakan tugasan berasaskan tajuk Haiwan Peliharaan dan kehendak 5.3.1 pada BT2 m/s 9.",
 "BM2-M03-S3Sesi 3Pengukuhan\n2.3 Membaca dan mengapresiasi karya sastera dan bukan sastera→ 2.3.2 Membaca petikan; (iv) petikan bukan sastera\nKebersihan SekolahBT2 m/s 11\nBaca dan fahami teks, kemudian jawab soalan di bawah."
 ].join("\n\n")+"\nNota minggu: 2.2.2 Nota tambahan\nMINGGU 4\n";
 r.source_pages[id(7)].push({page_no:43,content:"2.3 Membaca dan mengapresiasi karya sastera dan bukan sastera 2.3.1 Membaca karya sastera"},{page_no:44,content:"2.3.2 Membaca dan mempersembahkan karya sastera; (iv) petikan bukan sastera"});
 r.source_pages[id(8)].push({page_no:13,content:"9 Haiwan Peliharaan B. Bina ayat penyata tentang haiwan peliharaan yang ditunjukkan."},{page_no:15,content:"Baca dan fahami teks, kemudian jawab soalan di bawah. Kebersihan Sekolah Murid menyapu lantai dan mengutip sampah. 1 1 Peng u k u han"});
 const fetcher=async(url,opts)=>{
  const u=new URL(url),table=u.pathname.split("/").at(-1);assert.equal(opts.headers.authorization,token);assert.equal(opts.method,undefined);
  f.calls.push(table);
  if(table!=="source_pages"){if(table!=="subjects")assert.equal(u.searchParams.get("teacher_id"),"eq."+actor.id);return Response.json(r[table]??[])}
  const doc=u.searchParams.get("document_id").slice(3);let pages=r.source_pages[doc];
  if(u.searchParams.has("page_no"))pages=pages.filter(p=>p.page_no===+u.searchParams.get("page_no").slice(3));
  if(u.searchParams.has("content"))pages=pages.filter(p=>p.content.includes(u.searchParams.get("content").slice(6,-1)));
  return Response.json(pages);
 };
 const resolver=createPilotSourceResolver({env,request:req({}),actor,fetcher});
 return {...f,resolver,fetcher};
}
const mappedSelection={...selection,date:"2027-01-21",slotId:id(23),sourceSession:3,teachingPurpose:"reinforcement"};
const mapGoals={objective:"Murid membaca petikan Kebersihan Sekolah dan menjawab soalan.",criteria:"Menjawab tiga soalan tentang Kebersihan Sekolah dengan betul."};
test("smart mapping uses source week not a Lesson Map, explicit source session and holiday, adjacent DSKP page",async()=>{
 const f=mappingFixture(),base={...mappedSelection};delete base.sourceSession;delete base.teachingPurpose;
 await assert.rejects(f.resolver.prepare(base),/LESSON_MAP_MISSING/);
 f.calls.length=0;const list=await f.resolver.listMappings(base);
 assert.deepEqual(list.choices.map(c=>c.sourceSession),[1,2,3]);assert.equal(list.session,4);assert.deepEqual(list.holidays,["2027-01-19"]);
 const c=await f.resolver.inspectReview(mappedSelection);assert.equal(c.scope.gate.score,0);assert.equal(c.preview.reviewInfo.sourceSession,3);assert.equal(c.preview.session,4);assert.equal(c.preview.curriculum.title,"Kebersihan Sekolah");assert.equal(c.preview.sources[2].page,11);assert.ok(!f.calls.includes("lesson_maps"));
 const a=await f.resolver.finalizeReview(mappedSelection,{id:"synthetic",fingerprint:c.fingerprint,...mapGoals});assert.equal(a.scope.gate.score,100);assert.equal(a.scope.session,4);
 const two=await f.resolver.inspectReview({...mappedSelection,sourceSession:2,teachingPurpose:"enrichment"});assert.equal(two.preview.coreTask,"Bina ayat penyata tentang haiwan peliharaan yang ditunjukkan.");
 await assert.rejects(f.resolver.prepare(mappedSelection),/CURRICULUM_APPROVAL_REQUIRED/);
 await assert.rejects(f.resolver.finalizeReview({...mappedSelection,teachingPurpose:"remediation"},{id:"synthetic",fingerprint:c.fingerprint,...mapGoals}),/SOURCE_CHANGED/);
 await assert.rejects(f.resolver.inspectReview({...mappedSelection,sourceSession:4}),/MAPPING_SELECTION_REQUIRED/);
 await assert.rejects(f.resolver.inspectReview({...mappedSelection,date:"2027-01-19",slotId:id(21)}),/MAPPING_SOURCE_UNAVAILABLE/);
});
test("smart mapping fails closed for wrong page, ambiguous source, missing SK, and missing literal task",async()=>{
 for(const [change,code] of [
 [f=>f.rows.source_pages[id(8)][2].content=f.rows.source_pages[id(8)][2].content.replace("1 1 Peng","1 2 Peng"),/TEXTBOOK_UNPROVEN/],
 [f=>f.rows.source_pages[id(8)].push({...f.rows.source_pages[id(8)][2],page_no:16}),/TEXTBOOK_UNPROVEN/],
 [f=>f.rows.source_pages[id(7)][1].content="2.1 Heading not matching",/DSKP_UNPROVEN/],
 [f=>f.rows.source_pages[id(8)][2].content=f.rows.source_pages[id(8)][2].content.replace("Baca dan fahami teks, kemudian jawab soalan di bawah.","Aktiviti yang lain."),/SOURCE_TASK_UNPROVEN/]
 ]){const f=mappingFixture();change(f);await assert.rejects(f.resolver.inspectReview(mappedSelection),code)}
});
test("mapping HTTP requires approval, source proof, same selection and no extra provider traffic",async()=>{
 const f=mappingFixture();let calls=0;
 const store=new Map(),v=createProviderVault({transaction:async fn=>fn({get:async k=>structuredClone(store.get(k)),put:async(k,x)=>store.set(k,structuredClone(x))}),masterKey:"ab".repeat(32),runTest:async()=>({status:"PASS_BOTH_GATES"}),runGeneration:async({scope})=>{calls++;assert.equal(scope.reviewInfo.sourceSession,3);assert.equal(scope.gate.score,100);return {status:"DRAFT_REVIEW_REQUIRED"}}});
 let state=await v.save(actor,{label:"Test",model:"test",endpoint:DEFAULT_ENDPOINTS[0],apiKey:"test-secret",revision:0}),p=state.providers[0].id;
 state=await v.test(actor,{id:p,confirm:true,revision:state.revision});state=await v.setEnabled(actor,{id:p,enabled:true,revision:state.revision});state=await v.select(actor,{primary:p,revision:state.revision});
 const h=createPilotGenerationHandler({env,vault:v,authenticate:async()=>actor,origin,fetcher:f.fetcher}),call=async b=>(await h(req(b))).json(),base={...mappedSelection};delete base.sourceSession;delete base.teachingPurpose;
 assert.equal((await call({action:"mappingOptions",...base})).mapping.choices.length,3);
 assert.equal((await call({action:"prepare",...mappedSelection})).error,"CURRICULUM_APPROVAL_REQUIRED");
 const c=await call({action:"inspectMap",...mappedSelection});assert.equal(c.preview.reviewInfo.sourceSession,3);assert.equal(calls,0);
 const approval=await call({action:"approveMap",...mappedSelection,fingerprint:c.fingerprint,...mapGoals,confirm:true,scheduleConfirmed:true});assert.ok(approval.approvalId);
 const prepared=await call({action:"prepare",...mappedSelection,approvalId:approval.approvalId});assert.equal(prepared.preview.reviewedInPilot,true);
 const gen={action:"generate",...mappedSelection,approvalId:approval.approvalId,fingerprint:prepared.fingerprint,revision:prepared.revision,confirm:true};
 assert.equal((await call({...gen,teachingPurpose:"enrichment"})).error,"SOURCE_CHANGED");assert.equal(calls,0);
 assert.ok((await call(gen)).draft);assert.equal(calls,1);
});
