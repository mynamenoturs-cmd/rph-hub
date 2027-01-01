// Run from repository root with Node 24. No network or real session.
const vm=require('node:vm');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app-v03334-original.js','utf8');
const part=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
(async()=>{
 const elements={};
 function element(){
   const flags=new Set();
   return {value:'1',checked:true,addEventListener(){},scrollIntoView(){},removeAttribute(){},
     classList:{add:k=>flags.add(k),remove:k=>flags.delete(k),contains:k=>flags.has(k)},
     replaceChildren(){this.textContent=''},
     set innerHTML(html){this.textContent=html;elements.retryGenerateRph=html.includes('retryGenerateRph')?element():null}};
 }
 for(const id of ['generateRph','rphFreshAi','rphClass','rphSubject','rphDate','rphWeek','rphTime','rphPreview','rphEmpty'])elements[id]=element();
 const ctx=vm.createContext({performance,AbortSignal,AbortController,Response,DOMException,CustomEvent,
   console:{error(){},warn(){}},setTimeout,clearTimeout,addEventListener(){},dispatchEvent(){},
   document:{getElementById:id=>elements[id],querySelector:s=>elements[s.slice(1)],createElement:element,head:{appendChild(){}}}});
 ctx.window=ctx;
 const evaluate=(fn,arg)=>vm.runInContext('('+fn+')('+JSON.stringify(arg)+')',ctx);
 vm.runInContext([
 part('function withTimeout','// PostgREST'),part('function isLogicalObjectiveText','function measurableObjective'),
 part('function rphContentStatusLabel','function rphBuildClosure'),
 part('async function generateRph()','function generatedRphEditableElements'),
 `const $=s=>document.querySelector(s),state={students:[],user:{id:'test'},client:{auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}}};
 let mode='ok',calls=0,localCalls=0,payload;
 const requireAuth=()=>true,getClass=()=>({name:'Sample',year:1}),getSubject=()=>({name:mode.startsWith('pai')?'PENDIDIKAN ISLAM':'BM'}),
 selectedRphSchedule=()=>null,timetableLessonRoute=()=>({}),isAdmin=()=>true,
 selectVerifiedLessonMap=()=>({verification_status:mode==='draft'?'needs_review':'verified',title:'Buah',sk:'1.1',sp:'1.1.1',week_no:1,year:1,session_no:1,textbook_page_start:8,objective:'OLD',source_evidence:{meta:{main_sp:'1.1.1'}}}),
 rphResolvedLessonTime=()=> '60 minit',lessonMapWeekDisposition=()=>({}),
 lessonPageEvidence=async()=>({bt:[{page_no:8,content:'Buah'}],ba:[]}),
 buildSourceActivities=()=>({exactTextbookCount:mode==='missing'?0:1,activities:['BT: Baca nama buah.', 'BT: '+ 'Murid membaca. '.repeat(35)+'Tugasan kedua.']}),
 detail=window.rphStandardDetailFromSources=(map,code)=>({description:'Deskripsi tepat '+code}),
 windowMap=window.effectiveRphLessonMap=m=>m,validateRphMap=m=>({checks:[{ok:mode!=='gate'},{n:'Objektif & kriteria khusus dan boleh ukur',ok:m.objective!=='OLD'||!$('#rphFreshAi').checked}]}),
 renderRphGate=()=>{},rphSubjectKey=()=>'bm',lessonLanguage=()=>mode.startsWith('pai')?'jawi':'ms',
 buildSourceAwarePedagogy=()=>{localCalls++;return {penutup:'LOCAL'}},
 escapeHtml=s=>String(s??'').replaceAll('<','&lt;'),stageLabel=()=>'',snippet=()=>'',reflectionLabels=()=>({}),
 rphAdditionalRowsHtml=()=>'',rphAssessmentDetailRows=()=>[],rphClosureDetailRows=()=>[],
 rphLaneDetailsHtml=()=>'',rphInductionExtraHtml=()=>'',ensureRphClassroomBrowser=()=>{},
 updateClassroomAssignmentActions=()=>{},toggleGeneratedRphEdit=()=>{},generateReflectionText=()=>{},
 clearSourceReadCache=()=>{},toast=()=>{};
 window.fetch=async(url,opts)=>{
 if(url.endsWith('health'))return new Promise(()=>{});
 calls++;payload=opts.body;if(JSON.parse(payload).generation!==true)throw Error("Generation mode missing");
 if(mode==='timeout')throw new DOMException('timeout','TimeoutError');
 if(mode==='change')$('#rphClass').value='2';
 if(mode==='pending')await new Promise(resolve=>window.finish=resolve);
 const {blocks}=JSON.parse(payload);
 if(mode!=='echo')blocks.forEach((b,i)=>b.text=i===0?'Murid dapat membaca 3 nama buah dengan tepat.':i===1?'Murid menyebut 3 nama buah dengan betul.':'Hasil buah '+i);
 if(mode==='pai')blocks.forEach((b,i)=>b.text='موريد ممباچ 3 ايات دڠن بتول دان مڽبوت کلمە '+i);
 if(mode==='partial')blocks.pop();
 if(mode==='mixed')blocks[7].text='Kumpulan bimbingan menyebut ayat dan kumpulan mantap menyemak.';
 if(mode==='han')blocks[6].text='Murid membaca 五个 ayat.';
 if(mode==='notes')blocks[9].text='correction: semak ayat.';
 return Response.json({ok:true,blocks,model:'sample',violations:mode==='violation'?['SP']:[]},{status:mode==='auth'?401:200});
 };`].join('\n'),ctx);
 vm.runInContext(fs.readFileSync('rph-fresh-ai.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync('rph-fusion-edit.js','utf8'),ctx);
 const run=mode=>evaluate(async m=>{
   mode=m;await generateRph();
   return {calls,localCalls,payload,hidden:$('#rphPreview').classList.contains('hidden'),text:$('#rphPreview').textContent,error:$('#rphEmpty').textContent,active:!!state.currentGeneratedRph,retry:!!$('#retryGenerateRph')};
 },mode);
 const pending=run('pending');
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(ctx.finish, elements.rphEmpty.textContent);
 assert.equal(await evaluate(()=>!state.currentGeneratedRph&&$('#rphPreview').classList.contains('hidden')&&$('#generateRph').disabled),true);
 await evaluate(()=>finish());
 const ok=await pending;
 assert.ok(ok.active&&!ok.hidden,ok.error);
 assert.match(ok.text,/AI Fusion.*sample/);assert.match(ok.text,/Hasil buah 11/);
 assert.doesNotMatch(ok.payload,/OLD|LOCAL|fake|Balas JSON/);assert.ok(ok.payload.includes("[[12]]"));assert.match(ok.payload,/Baca nama buah/);assert.match(ok.payload,/Tugasan kedua/);assert.match(ok.payload,/Deskripsi tepat 1.1.1/);
 assert.equal(ok.calls,1);assert.equal(ok.localCalls,0);
 for(const m of ['auth','partial','echo','timeout','violation','change','gate','draft','missing']){
   const r=await run(m);
   assert.ok(r.hidden&&!r.active&&!r.text&&!r.localCalls,m);
   assert.equal(r.retry,!['gate','draft','missing'].includes(m),m);
 }
 assert.match(ok.payload,/Kelompok Peneroka.*Kelompok Pembina.*Kelompok Pencabar/);
 const {isBM,checkBM}=ctx.rphBmText;
 assert.ok(isBM('Bahasa Melayu')&&isBM('BM'));
 assert.ok(!isBM('Bahasa Cina')&&!isBM('English'));
 assert.equal(checkBM('kumpulan mantap menyiapkan五个 ayat... correction: kumpulan mantap menyiapkan lima ayat secara bebas.',2),'Kelompok Pencabar menyiapkan lima ayat secara bebas.');
 assert.equal(checkBM('Guru Providing cabaran. Kemudian dua sesiapa mencuba.'),'Guru memberikan cabaran. Kemudian dua orang murid mencuba.');
 assert.equal(checkBM('Kumpulan sederhana membaca.',1),'Kelompok Pembina membaca.');
 assert.equal(checkBM('Kumpulan bimbingan membaca.',0),'Kelompok Peneroka membaca.');
 for(const m of ['mixed','han','notes']){
   const r=await run(m);
   assert.ok(r.hidden&&!r.active&&!r.text&&!r.localCalls,m);
 }
 elements.rphFreshAi.checked=false;
 const local=await run('ok');
 assert.equal(local.calls,10);assert.equal(local.localCalls,1);assert.match(local.text,/LOCAL/);
 elements.rphFreshAi.checked=true;
 const jawi=await run('pai');
 assert.ok(jawi.active,jawi.error);
 assert.match(jawi.payload,/tulisan Jawi/);
 assert.match(jawi.text,/موريد ممباچ/);
 assert.match(jawi.text,/ڤنوتوڤ/);
 const rumi=await run('paiRumi');
 assert.ok(!rumi.active);assert.match(rumi.error,/Jawi/);
 assert.throws(()=>ctx.rphJawi.requireJawi('موريد membaca'),/Jawi/);
 vm.runInContext('const xmlEscape=x=>x;'+part('function rphDocxParagraph','function rphDocxCell'),ctx);
 assert.match(ctx.rphDocxParagraph('موريد'),/w:bidi.*right.*w:rtl/);
 assert.doesNotMatch(ctx.rphDocxParagraph('Murid'),/w:bidi|w:rtl/);
 console.log('PASS pending, success before health, authorization, incomplete, echo, timeout, violation, stale selection, gate, Library');

})().catch(e=>{console.error(e);process.exitCode=1});
