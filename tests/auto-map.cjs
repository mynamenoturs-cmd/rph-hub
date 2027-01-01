const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const js=fs.readFileSync('app-v03334-original.js','utf8');
const part=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const field={value:'',options:[],add(o){this.options.push(o)}};
const box={replaceChildren(){},append(x){if(x.textContent)this.reason=x.textContent}};
const user={id:'t'},state={user,connected:true,access:{status:'allowed'},lessonMaps:[],lessonCandidate:{title:'Keep'}};
let writes=0,selection='a',payload,failed=false;
const query={select(){return this},abortSignal(){return this},async single(){return failed?{error:true}:{data:{...payload,id:'new'}}}};
state.client={from(){return {insert(p){writes++;payload=p;return query}}}};
const ctx={state,window:{},document:{createElement:()=>({})},$:id=>id==='#rphLessonMap'?field:box,
 Option:function(text,value){this.value=value},isAdmin:()=>false,renderRphGate(){},logAudit:async()=>{},
 validSpCode:x=>x==='1.1.1',isLogicalObjectiveText:Boolean,suspiciousTitle:()=>false,
 scienceTaskPattern:()=>null,lessonMapWeekDisposition:()=>({blocked:false}),requireAuth:()=>true,
 getChunksForSubject:async()=>[],weekCoverageFromRptChunks:()=>ctx.coverage};
vm.runInNewContext(part('function lessonSaveIssue','async function saveLessonMap')+
 part('function autoMapIssue','async function generateRph()')+
 part('async function buildLessonCandidate','function fillLessonCandidate'),ctx);
const session={id:'BM1-M42-S1',session:1,complete:true};
const args={cls:{year:1,academic_year:2026},week:42,subjectId:'bm',route:{},selection:()=>selection,signal:new AbortController().signal};
const ev={text:'Baca petikan'},candidate={weekExact:true,spCrosscheck:true,sk:'1.1',sp:'1.1.1',
 title:'Buah',objective:'Baca dua ayat',success_criteria:'Dua ayat betul',source_activities:'Baca petikan dan jawab soalan.',
 confidence_score:85,textbook_page_start:8,evidence:{rpt:ev,dskp:ev,textbook:ev,meta:{
 session_exact:true,main_sp:'1.1.1',rpt_session_authoritative:true,stable_session_id:session.id,
 week_source_complete:true,page_route_verified:true,declared_bt_pages:[8],textbook_printed_page:8,
 rpt_sp_codes:['1.1.1'],dskp_codes_matched:['1.1.1']}}};
(async()=>{
 for(const coverage of [{nonTeaching:true},{sessions:[]},{sessions:[{...session,id:'Isnin'}]},
    {sessions:[{...session,conflicting:true}]},{sessions:[session,{id:'BM1-M42-S2',session:2}]}]){
   ctx.coverage=coverage;
   assert.equal(await ctx.prepareRphMap(args),null);
 }
 assert.equal(field.options.length,2);
 assert.equal(state.lessonCandidate.title,'Keep');
 field.value='auto-session-1';
 ctx.buildLessonCandidate=async()=>({candidate});
 const prep=await ctx.prepareRphMap(args);
 assert.equal(prep.p.session_no,1);
 for(const patch of [{confidence_score:84},{sp_crosscheck:false},{week_exact:false},{objective:''}]){
   assert.ok(ctx.autoMapIssue({...prep.p,...patch}));
 }
 for(const patch of [{dskp_codes_matched:[]},{page_route_verified:false},{declared_bt_pages:[7]},{week_source_complete:false}]){
   assert.ok(ctx.autoMapIssue({...prep.p,source_evidence:{...prep.p.source_evidence,meta:{...prep.p.source_evidence.meta,...patch}}}));
 }
 selection='changed';await assert.rejects(ctx.saveAutoMap(prep,args.signal));selection='a';
 state.lessonMaps=[{...prep.p,verification_status:'draft',title:'Edited',updated_at:'1'}];
 assert.equal(await ctx.saveAutoMap(prep,args.signal),null);
 assert.equal(writes,0);
 state.lessonMaps=[];failed=true;assert.equal(await ctx.saveAutoMap(prep,args.signal),null);
 assert.equal(state.lessonMaps.length,0);failed=false;
 const saved=await ctx.saveAutoMap(prep,args.signal);
 assert.equal(saved.verification_status,'verified');assert.equal(saved.teacher_id,'t');
 assert.equal(saved.source_evidence.meta.verification_method,'automatic');
 assert.equal(state.lessonMaps[0].id,'new');
 // Exercise the real generation preflight up to the provider boundary.
 const inputs={rphLessonMap:field,rphFreshAi:{checked:true},rphWeek:{value:'42'},rphEmpty:box,rphPreview:box};
 box.classList={add(){},remove(){}};
 field.value='';field.options=[];state.lessonMaps=[];
 ctx.document.getElementById=id=>inputs[id]||{value:'x'};
 ctx.$=s=>ctx.document.getElementById(s.slice(1));
 let exact=0,analyses=0;
 Object.assign(ctx,{getClass:()=>args.cls,getSubject:()=>({name:'BM'}),selectedRphSchedule:()=>null,
   timetableLessonRoute:()=>({}),selectVerifiedLessonMap:()=>state.lessonMaps[0],
   rphResolvedLessonTime:()=>'',withTimeout:p=>p,lessonPageEvidence:async()=>({bt:[{}]}),
   buildSourceActivities:()=>({exactTextbookCount:exact,activities:['A']}),
   validateRphMap:()=>({checks:[{ok:true}]}),toast(){},AbortController,
   buildLessonCandidate:async f=>{analyses++;f.session_no=1;return {candidate}}});
 ctx.window.__RPH_FRESH_AI__={generate(){},effectiveMap:m=>m};
 vm.runInNewContext(part('async function generateRphContent','// Gate dahulu, kemudian gunakan')+'return map.id;}',ctx);
 assert.equal(await ctx.generateRphContent(),null);
 assert.equal(state.lessonMaps.length,0);
 exact=1;
 assert.equal(await ctx.generateRphContent(),'new');
 assert.equal(await ctx.generateRphContent(),'new');
 assert.equal(analyses,2);
 assert.equal(writes,3);
 let action,focus=false;
 const filter={subject_id:'bm',year:1,academic_year:2026,week_no:42,session_no:1};
 box.append=el=>{if(el.onclick)action=el.onclick};
 Object.assign(ctx,{go(){},currentMapFilter:()=>filter,refreshWeekCoverage(){},invalidateLessonAnalysis(){},
   fillLessonCandidate(x){assert.equal(x.title,'ibu')},buildLessonCandidate:async()=>({candidate:{
     ...candidate,...filter,title:'ibu',evidence:{...candidate.evidence,meta:{...candidate.evidence.meta,title_match:{conflict:true}}}
   }})});
 inputs.mapTitle={focus(){focus=true},scrollIntoView(){}};
 field.value='auto-session-1';
 assert.equal(await ctx.prepareRphMap(args),null);
 action();assert.equal(state.lessonCandidate.title,'Keep');
 state.lessonCandidate=null;
 action();assert.ok(focus);assert.equal(state.lessonCandidate.title,'ibu');
 assert.equal(writes,3);
 console.log('Auto map checks passed');
})();

// Real title and approval rules for an exact M2/S2 page.
{
 const rules={validSpCode:ctx.validSpCode,isLogicalObjectiveText:Boolean,lessonMapWeekDisposition:ctx.lessonMapWeekDisposition};
 vm.runInNewContext(part('function suspiciousTitle','function detectTitleFromContext')+
   part('function sessionTitleMatch','async function buildLessonCandidate')+
   part('function lessonSaveIssue','async function saveLessonMap')+
   part('function matchedShortTitle','function autoMapPayload'),rules);
 const row={id:'BM3-M02-S2',bt:{pages:[8]},title:'ibu',context:'BM3-M02-S2\nibu BT m/s 8'};
 const page={printed_page:8,_pageVerified:true,content:'Membaca\nIbu\nBaca petikan.'};
 const match=rules.sessionTitleMatch(row,page);
 assert.equal(match.title,'Ibu');
 const meta={...candidate.evidence.meta,stable_session_id:row.id,rpt_title:row.title,title_match:match};
 const p={...candidate,subject_id:'bm',week_exact:true,sp_crosscheck:true,title:match.title,source_evidence:{...candidate.evidence,meta}};
 assert.equal(rules.autoMapIssue(p),'');
 for(const patch of [{title:'Air'},{textbook_page_start:9},{confidence_score:84},{sp_crosscheck:false}])
   assert.ok(rules.autoMapIssue({...p,...patch}));
 for(const patch of [{stable_session_id:'BM3-M02-S1'},{title_match:{conflict:true}},{dskp_codes_matched:[]}])
   assert.ok(rules.autoMapIssue({...p,source_evidence:{...p.source_evidence,meta:{...meta,...patch}}}));
 for(const patch of [{printed_page:9},{_pageVerified:false},{content:'Ibu saya'}])
   assert.ok(!rules.sessionTitleMatch(row,{...page,...patch}).title);
 const labelled={...row,title:'',context:'Tajuk: alam kita'};
 assert.equal(rules.sessionTitleMatch(labelled,{...page,content:'Alam Kita'}).title,'Alam Kita');
 assert.ok(rules.sessionTitleMatch(labelled,{...page,content:'Tajuk: Keluarga Saya'}).conflict);
 for(const word of ['Membaca','Unit','1.2.3','SK','dan'])
   assert.ok(!rules.sessionTitleMatch({...row,title:word,context:word},{...page,content:word}).title);
}

// Exercise the workbook parser, printed page routing and PDF.js flat text together.
{
 const lib={sourceActivityLines:()=>[],cleanSourceActivityPhrase:s=>s,isManualReviewActivityPlaceholder:()=>false};
 const line=name=>js.split('\n').find(x=>x.startsWith('function '+name+'('))+'\n';
 vm.runInNewContext(['normalizeText','normKey','validSpCode','extractSkSp','cleanLessonTitle','suspiciousTitle'].map(line).join('')+
   part('const KNOWN_BOOK_PROFILES','function bookFamilyForDoc')+
   part('function declaredBookRefs','function murniSpFocusFromBlock')+
   part('function mappedRptField','function englishMurniWeekTitle')+
   part('function isGenericRptSessionTitle','function subjectRPTSessionLimit')+
   part('function sessionTitleMatch','async function buildLessonCandidate'),lib);
 const doc={source_type:'textbook',file_name:'BM-Tahun-3-SK-Jilid-1.pdf'};
 for(const [i,title,sp] of [[1,'Suria Pagi','1.1.1'],[2,'Bantu-membantu di Dapur','2.1.1']]){
   const row='Mapping_ID: BM3-2026B-W02-S'+i+' | Generate_Flag: YES | Learning_Standard: '+sp+
    ' | LS_Description: Fokus | Title: '+title+' | Textbook_Jilid: Jilid 1 | BT_Printed_Range: '+(i+1)+' | BT_PDF_Range: '+(i+7);
   const session=lib.extractMurniWeekSessions(row,2)[0];
   assert.equal(session.title,title);
   assert.equal(session.bt.volume,1);
   assert.equal(lib.extractWorkbookMappedSessions(row.replace('YES','NO'),2).length,0);
   const content=process.env.BM_TEST_PAGES?fs.readFileSync(process.env.BM_TEST_PAGES+(i+1),'utf8').replace(/\s+/g,' '):
     'Nota Guru. '+title+' • Bimbing murid. '+sp+' (i) Aktiviti';
   const pages=[{page_no:i+5,doc:{...doc,file_name:'BM-Tahun-3-SK-Jilid-2.pdf'}},
      {page_no:i+1,doc},{page_no:i+7,doc,content}];
   const bt=lib.routeExactDeclaredBookPage(pages,session.bt);
   assert.equal(bt.page_no,i+7);
   assert.equal(lib.sessionTitleMatch(session,bt).title,title);
   assert.ok(lib.sessionTitleMatch(session,{...bt,content:'Teks lain '+sp}).unconfirmed);
   assert.ok(lib.sessionTitleMatch(session,{...bt,content:'Nota '+title+' 9.9.9'}).conflict);
   assert.equal(lib.routeExactDeclaredBookPage(pages,{...session.bt,pdfStart:20}),null);
   const unspecified={...session.bt,volume:null,pdfStart:null};
   const noVolume={...session,bt:unspecified};
   assert.equal(lib.routeExactDeclaredBookPage(pages,unspecified,noVolume).page_no,i+7);
   assert.equal(lib.routeExactDeclaredBookPage([{...pages[0],content},...pages.slice(1)],unspecified,noVolume),null);
   const bare={...session,title:'',context:'SP '+sp+'\nBT1 m/s '+(i+1)};
   assert.equal(lib.sessionTitleMatch(bare,bt).title,title);
   assert.ok(!lib.sessionTitleMatch({...bare,spCodes:['5.1.1']},bt).title);
 }
}

// DOCX weekly summary, wrapped OCR and real approval gates (no external writes).
(async()=>{
 const subjects=[{name:'Bahasa Melayu',id:'bm',code:'BM'}];
 const docs=['rpt','dskp','textbook'].map((source_type,i)=>({source_type,id:String(i),subject_id:'bm',year:3,academic_year:2026,
   file_name:['RPT_BM_Tahun3_2026.docx','DSKP BM THN 3.pdf','BM-Tahun-3-SK-Jilid-1.pdf'][i]}));
 const block='2\n\n19.01.2026 - 23.01.2026\n\nUNIT 1: Keluarga Cergas\n\nSuria Pagi | SP 1.1.1 | BT 2 (Jilid 1)\n\nBantu-membantu di Dapur | SP 2.1.1 | BT 3 (Jilid 1)\n\nButang Kenangan | SP 3.1.1 | BT 4 (Jilid 1)\n\n3\n26.01.2026 - 30.01.2026';
 const chunks=[block,'1.1.1 Mendengar dan menyebut ayat tunggal. 2.1.1 Membaca ayat tunggal dan ayat majmuk. 3.1.1 Menulis huruf dengan menggunakan tulisan berangkai.']
   .map((content,i)=>({content,doc:docs[i],document_id:docs[i].id,chunk_no:0}));
 const pages=['Suria Pagi\nAktiviti :\nMendengar dan menyebut ayat tunggal.',
   'Bantu-membantu di Dapur\nAktiviti\nMembaca ayat tunggal dan ayat majmuk dengan sebutan dan\nintonasi yang betul.',
   'Butang Kenangan\nAktiviti\nMenulis huruf dengan menggunakan tulisan\nberangkai.']
   .map((content,i)=>({content,doc:docs[2],document_id:'2',page_no:8+i}));
 const env={window:{},console,state:{subjects,sources:docs,user,lessonMaps:[],activityHistory:[],standards:[],rpt:[]},
  getChunksForSubject:async()=>chunks,getPagesForSubject:async()=>pages,scienceTaskPattern:()=>'',rphVerifiedVisualContext:()=>false,
  requireAuth:()=>true,isLowTextPdf:()=>false,$:()=>null,escapeHtml:x=>x};
 const one=n=>js.split('\n').find(x=>x.startsWith('function '+n+'('))+'\n';
 vm.runInNewContext(['normalizeText','getSubject','normKey','isScienceSubject','snippet','sourceRef'].map(one).join('')+
  part('const SUBJECT_SOURCE_ALIASES','function sourceRef')+part('const STOPWORDS','async function saveLessonMap')+
  part('function buildSourceActivities','function renderRphGate')+part('function matchedShortTitle','async function prepareRphMap'),env);
 for(const d of docs)assert.equal(env.sourceDocMatchScore({...d,year:1},'bm',1,2026),-999);
 for(const session_no of [1,2,3]){
   const f={subject_id:'bm',year:3,academic_year:2026,week_no:2,session_no};
   const {candidate}=await env.buildLessonCandidate(f);
   const p=env.autoMapPayload(f,candidate);
   assert.equal(p.title,['Suria Pagi','Bantu-membantu di Dapur','Butang Kenangan'][session_no-1]);
   assert.equal(env.autoMapIssue(p),'');
   if(session_no===1)assert.match(p.objective,/dua ayat tunggal.*halaman 2/);
   if(session_no===3){
     assert.match(p.objective,/tiga huruf dalam tulisan berangkai.*halaman 4/);
     assert.match(p.success_criteria,/arah goresan/);
     assert.equal(env.bmTextbookOutcome('3.1.1','Membaca ayat tunggal.',4,'bm'),null);
     const nodes={};
     env.$=id=>nodes[id]??={classList:{toggle(){}}};
     env.renderMapGate(candidate,false);
     assert.equal(nodes['#verifyLessonMap'].disabled,false);
     env.renderMapGate({...p,success_criteria:''},false);
     assert.equal(nodes['#verifyLessonMap'].disabled,true);
     assert.match(nodes['#mapVerifyHelp'].textContent,/Kriteria kejayaan/);
     env.renderMapGate(p,false);
     assert.equal(nodes['#mapVerifyHelp'].hidden,true);
     assert.equal(env.lessonSaveIssue(p,'verified'),'');
   }
   const ev={bt:[env.applyKnownBookProfilePages(pages)[session_no-1]],hasBA:false};
   const acts=env.buildSourceActivities(p,ev,null);
   assert.ok(acts.exactTextbookCount);
   assert.equal(env.validateRphMap(p,ev,acts).score,100);
 }
 chunks[0].content='3\n26.01.2026 - 30.01.2026\n\nUnit 2: Keluarga\n\nLatihan | SP 2.1.1 | BT 6 (Jilid 1)\n\nKejayaan Kita Bersama | SP 1.1.1 | BT 7 (Jilid 1)\n\n4\n02.02.2026 - 06.02.2026';
 chunks[1].content='1.1.1 Mendengar dan menyebut ayat tunggal dan ayat majmuk. 2.1.1 Membaca ayat tunggal.';
 pages.push({...pages[0],page_no:12,content:'Latihan\nAktiviti\nMembaca ayat tunggal.'},
   {...pages[0],page_no:13,content:'Kejayaan Kita Bersama\nAktiviti\nMendengar dan menyebut\nayat majmuk.'});
 const filter={subject_id:'bm',year:3,academic_year:2026,week_no:3,session_no:2};
 const {candidate}=await env.buildLessonCandidate(filter);
 const map=env.autoMapPayload(filter,candidate);
 assert.equal(map.title,'Kejayaan Kita Bersama');
 assert.equal(env.autoMapIssue(map),'');
 assert.match(map.objective,/dua ayat majmuk.*halaman 7/);
 assert.match(map.success_criteria,/dua ayat majmuk/);
 env.renderMapGate(candidate,false);
 assert.equal(env.$('#verifyLessonMap').disabled,false);
 assert.equal(env.lessonSaveIssue(map,'verified'),'');
 assert.equal(env.bmTextbookOutcome('1.1.1','Membaca ayat majmuk.',7,'bm'),null);
 assert.equal(env.bmTextbookOutcome('2.1.1',pages.at(-1).content,7,'bm'),null);
 assert.match(env.bmTextbookOutcome('1.1.1','Mendengar dan menyebut ayat tunggal dan ayat majmuk',9,'bm').criteria,/satu ayat tunggal dan satu ayat majmuk/);
 chunks[0].content='4\n02.02.2026 - 06.02.2026\n\nUNIT 2: Kejayaan Keluarga\n\nUsaha Gigih Datuk | SP 3.2.1 | BT 9 (Jilid 1)\n\n5\n09.02.2026 - 13.02.2026';
 chunks[1].content='3.2.1 Membina dan menulis ayat.';
 const noisy={...pages[0],page_no:15,content:'Menuli\n© ene Usaha Gigih Datuk\nNG lt\n@ Aktiviti\na Menulislagat berdasarkan rasa dan gambar\nHi ena'};
 pages.push(noisy);
 const w4={...filter,week_no:4,session_no:1};
 const draft=(await env.buildLessonCandidate(w4)).candidate;
 const p4=env.autoMapPayload(w4,draft);
 assert.equal(env.autoMapIssue(p4),'');
 assert.equal(p4.title,'Usaha Gigih Datuk');
 assert.match(p4.objective,/ayat.*frasa dan gambar/);
 assert.match(p4.source_activities,/ayat berdasarkan frasa dan gambar/i);
 env.renderMapGate(draft,false);
 assert.equal(env.$('#verifyLessonMap').disabled,false);
 const fixed=env.applyKnownBookProfilePages([noisy])[0];
 const proof={bt:[fixed],hasBA:false};
 assert.equal(env.validateRphMap(p4,proof,env.buildSourceActivities(p4,proof,null)).score,100);
 assert.equal(env.applyKnownBookProfilePages([fixed])[0].content,fixed.content);
 for(const bad of [{...noisy,page_no:16},{...noisy,content:noisy.content.replace('Datuk','Ibu')},{...noisy,content:noisy.content+'\n5.1.1'}])
   assert.equal(env.applyKnownBookProfilePages([bad])[0].content,bad.content);
 const other=env.extractMurniSummaryTableMarks(block.replace('Suria Pagi | SP 1.1.1 | BT 2 (Jilid 1)','SP 1.1.1 | BT 2 | Tajuk Asal'),2);
 assert.equal(other[0].titleHint,'Tajuk Asal');
 console.log('DOCX and source validation passed');
})();

// Existing class retained across sessions, with a new PAI Word RPT in R2.
{
 const cls={id:'old',academic_year:2026,year:3};
 const doc={id:'p',subject_id:'pi',year:3,academic_year:2027,source_type:'rpt',
   file_name:'RPT_PENDIDIKAN_ISLAM_TAHUN_3_SK_2027_KUMPULAN_A_B.docx',metadata:{method:'docx',r2_index_path:'idx'}};
 const data={chunks:[{content:'wrong overlap'}],pages:[{content:
  '٢\n\nKumpulan A\n10.01.2027 - 14.01.2027\nKumpulan B\n11.01.2027 - 15.01.2027\nSesi 1\nTajuk: Adab Belajar\nSP ٣.١.١\nBuku Teks 12\nMinggu 3\nSesi 1\nTajuk: Adab Makan\nSP 3.1.2\nBT 14'}]};
 const state={sources:[doc],subjects:[{name:'PENDIDIKAN ISLAM',code:'PAI',id:'pi'}],lessonMaps:[]};
 const e={state,window:{},console};
 const line=n=>js.split('\n').find(x=>x.startsWith('function '+n+'('))+'\n';
 vm.runInNewContext(['normalizeText','getSubject','normKey','isScienceSubject','snippet','sourceRef'].map(line).join('')+
  part('function rptIndexParts','async function getRptWeekRangesForRph')+part('function rphSourceYear','async function prepareRphMap')+
  part('const SUBJECT_SOURCE_ALIASES','function sourceRef')+part('const STOPWORDS','async function saveLessonMap'),e);
 assert.equal(e.rphSourceYear(cls,'pi','2027-01-11'),2027);
 assert.equal(e.rphSourceYear(cls,'pi','2026-01-11'),2026);
 assert.equal(e.rphSourceYear(cls,'other','2027-01-11'),2026);
 assert.equal(e.smartSourceDocs('pi',3,2027,['rpt']).length,1);
 assert.equal(e.smartSourceDocs('pi',3,2026,['rpt']).length,0);
 const {chunks,pages}=e.rptIndexParts(doc,data);
 assert.equal(chunks.length,1);assert.equal(pages.length,0);
 assert.equal(e.extractRptWeekRanges(chunks[0].content)[0].start,'2027-01-11');
 const cov=week_no=>e.weekCoverageFromRptChunks([{...chunks[0],document_id:'p',doc}],{week_no,year:3,subject_id:'pi',academic_year:2027});
 const s=cov(2).sessions[0];
 assert.equal(s.id,'M02-S1');assert.equal(s.spCodes[0],'3.1.1');assert.equal(s.bt.pages[0],12);
 assert.equal(s.title,'Adab Belajar');assert.doesNotMatch(s.context,/Adab Makan/);
 assert.equal(cov(3).sessions[0].bt.pages[0],14);
 assert.equal(cov(1).sessions.length,0);
 assert.equal(cls.academic_year,2026);
 const summary='Minggu 2\nKumpulan A: 10.01.2027 - 14.01.2027\nKumpulan B: 11.01.2027 - 15.01.2027\nAdab Belajar | SP 3.1.1 | BT m/s 12\nMinggu 3\nAdab Makan | SP 3.1.2 | BT 14';
 assert.equal(e.extractMurniWeekSessions(summary,2,{pai:true})[0].bt.pages[0],12);
 assert.equal(e.extractMurniWeekSessions(summary.replace('Minggu 3',''),2,{pai:true}).length,0);
 assert.equal(e.extractMurniWeekSessions('PAI3-M02-S1\nSP 3.1.1\nBT m/s 12',2,{pai:true})[0].id,'PAI3-M02-S1');
}

// Exercise Jana with the date and class mismatch, not the Lesson Map editor.
(async()=>{
 const cls={id:'sapphire',name:'3 Sapphire',year:3,academic_year:2026};
 const subjects=[{id:'pi',code:'PAI',name:'PENDIDIKAN ISLAM'}];
 const sources=['rpt','dskp','textbook'].map(source_type=>({id:source_type,source_type,year:3,academic_year:2027,
   subject_id:'pi',storage_bucket:'r2',storage_path:'sample',metadata:{method:'docx'}}));
 const state={sources,subjects,classes:[cls],user,access:{status:'allowed'},connected:true,lessonMaps:[],timetable:[]};
 const nodes={};
 const el=id=>nodes[id]??={value:'',options:[],classList:{add(){},remove(){},contains(){return true}},
   replaceChildren(){},append(){},add(o){this.options.push(o)}};
 for(const [k,v] of Object.entries({rphClass:cls.id,rphSubject:'pi',rphWeek:'2',rphDate:'2027-01-11'}))el(k).value=v;
 el('rphFreshAi').checked=true;
 const e={state,window:{JSZip:{}},console,AbortController,document:{getElementById:el,createElement:()=>({})},
  $:s=>el(s.slice(1)),Option:function(text,value){this.value=value},getClass:()=>cls,requireAuth:()=>true,
  isAdmin:()=>false,renderRphLessonOptions(){},renderRphGate(){},renderRphClassHelper(){},SOURCE_TYPES:{rpt:'RPT',dskp:'DSKP',textbook:'BT'},
  selectedRphSchedule:()=>null,timetableLessonRoute:()=>({}),selectVerifiedLessonMap:()=>null,withTimeout:p=>p,
  clearSourceReadCache(){},escapeHtml:s=>s};
 const one=n=>js.split('\n').find(x=>x.startsWith('function '+n+'('))+'\n';
 vm.runInNewContext(['normalizeText','getSubject','normKey','isScienceSubject','snippet','sourceRef','isIslamicEducationSubject','sourceCount'].map(one).join('')+
  part('function renderRphBadges','async function getChunksForSubject')+
  part('const SUBJECT_SOURCE_ALIASES','function sourceRef')+part('const STOPWORDS','async function saveLessonMap')+
  part('function autoMapIssue','function generatedRphEditableElements'),e);
 e.renderRphBadges();
 assert.match(el('rphSourceBadges').innerHTML,/Sesi sumber 2027/);
 assert.equal((el('rphSourceBadges').innerHTML.match(/class="source-badge have"/g)||[]).length,3);
 const header=['Minggu','Sesi','Tajuk','Standard Pembelajaran','Buku Teks'];
 const row=['٢','١','Adab Belajar','٣.١.١','١٢'];
 assert.equal(e.paiWordRows([header,row],2).results[0].page,12);
 assert.equal(e.paiWordRows([header,row],1).results.length,0);
 assert.equal(e.paiWordRows([header,row.slice(0,4)],2).blocked,true);
 let yearRead,weekRead;
 e.getChunksForSubject=async(s,y,ay)=>{yearRead=ay;return [{doc:sources[0],document_id:'rpt',content:'Minggu 2\nJadual'}]};
 e.readPaiWordWeek=async(d,w)=>{weekRead=w;return {content:'PAI3-M02-S1\nSP 3.1.1\nAdab Belajar\nBT m/s 12\nPAI3-M02-S2\nSP 3.1.2\nAdab Makan\nBT m/s 14'}};
 await e.generateRph();
 assert.equal(yearRead,2027);assert.equal(weekRead,2);
 assert.deepEqual(el('rphLessonMap').options.map(o=>o.value),['auto-session-1','auto-session-2']);
 console.log('PASS Jana RPH 3 Sapphire 2027, 3/3, Word fallback and session choice');
})();
