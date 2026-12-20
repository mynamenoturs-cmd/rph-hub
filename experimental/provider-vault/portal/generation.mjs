const el=(tag,text,attrs={})=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;for(const [k,v] of Object.entries(attrs)){if(k==="class")node.className=v;else node.setAttribute(k,v)}return node};
const option=(value,label)=>el("option",label,{value});
const errorLabels={
  PRIMARY_PROVIDER_REQUIRED:"Aktifkan provider yang telah lulus ujian, pilih sebagai provider utama dan simpan pilihan.",
  RPT_WEEK_NOT_FOUND:"Minggu tidak dapat dikenal pasti daripada julat Kumpulan B RPT. Semak sumber atau masukkan minggu sebenar secara manual; Accuracy Gate tetap wajib lulus.",
  RPT_WEEK_AMBIGUOUS:"Lebih daripada satu julat RPT sepadan. Pilih minggu sebenar secara manual selepas menyemak RPT; tiada minggu diteka.",
  INVALID_SELECTION:"Pilih tarikh, slot dan minggu RPT yang sah.",
  DURATION_MISMATCH:"Jumlah minit semua fasa mesti sama dengan slot jadual.",
  PHASE_INVALID:"Lengkapkan setiap fasa dengan minit yang sah dan tindakan yang jelas.",
  CORE_TASK_COVERAGE_FAILED:"Tugasan buku teks mesti kekal dalam fasa utama.",
  DRAFT_TOO_VERBOSE:"Suntingan terlalu panjang untuk pilihan panjang RPH. Ringkaskan ayat.",
  PEDAGOGY_GENERIC_MAIN_ACTIVITY:"Nyatakan tindakan guru, tugas murid dan bentuk pentaksiran yang lebih khusus.",
  PEDAGOGY_GENERIC_OPEN_CLOSE:"Lengkapkan set induksi dan penutup dengan tindakan ringkas yang jelas.",
  PEDAGOGY_SOURCE_ANCHOR_REQUIRED:"Kaitkan aktiviti utama dengan tajuk atau tugasan sumber sebenar.",
  PEDAGOGY_PAK21_NOT_EMBEDDED:"Kekalkan interaksi PAK21 yang jelas: murid berpasangan atau berkumpulan membincangkan, membanding atau membentangkan jawapan.",
  PEDAGOGY_DIFFERENTIATION_TOO_GENERIC:"Bezakan bimbingan, asas dan pengayaan dengan tugasan yang khusus.",
  PEDAGOGY_PBD_EVIDENCE_TOO_GENERIC:"Nyatakan bukti pembelajaran yang dapat diperhatikan.",
  PEDAGOGY_PHASE_SEQUENCE:"Kekalkan susunan set induksi, aktiviti utama dan penutup.",
  SUGGESTION_INVALID:"Cadangan pilihan mesti memenuhi tempoh fasa dan kekal berkaitan tugasan utama.",
  TIMETABLE_MISSING:"Tiada slot jadual milik akaun ini bagi tarikh dipilih. Semak jadual dan sesi akademik.",
  LESSON_MAP_MISSING:"Tiada Lesson Map bagi sesi jadual ini. Pilih sesi sumber RPT yang sesuai.",
  MAPPING_SOURCE_UNAVAILABLE:"Tiada sesi RPT eksplisit yang dapat dikenal pasti daripada sumber berindeks minggu ini. Semak dokumen asal.",
  MAPPING_SELECTION_REQUIRED:"Pilih sesi RPT dan tujuan pengajaran yang sah.",
  LESSON_MAP_AMBIGUOUS:"Lebih daripada satu Lesson Map sepadan. Betulkan padanan sumber.",
  CURRICULUM_REVIEW_UNSUPPORTED:"Lesson Map ini tidak layak untuk semakan pilot. Padanan sumber asal perlu dibetulkan dahulu.",
  CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS:"Liputan RPT dan jadual tidak sepadan. Sesi ini tidak boleh dipastikan; penyelarasan jadual diperlukan.",
  CURRICULUM_GOALS_INVALID:"Objektif dan kriteria perlu khusus, ringkas, boleh diukur dan berkaitan dengan tajuk/tugasan sumber.",
  CURRICULUM_APPROVAL_REQUIRED:"Pengesahan guru belum tersedia atau telah luput. Semak sumber dan sahkan semula.",
  MAP_REVIEW_REQUIRED:"Lesson Map belum memenuhi semakan sumber lengkap. Penjanaan disekat sehingga disahkan.",
  SOURCE_LINK_MISSING:"RPT, DSKP atau Buku Teks tepat belum dipautkan.",
  SOURCE_NOT_INDEXED:"Sumber belum lengkap berindeks atau masih bergantung pada OCR yang belum disahkan.",
  RPT_SESSION_UNPROVEN:"Sesi, kod atau halaman sebenar tidak dapat dibuktikan dalam RPT.",
  RPT_DATE_UNPROVEN:"Tarikh tidak berada dalam julat Kumpulan B minggu RPT yang dipilih.",
  DSKP_UNPROVEN:"Kod atau fokus pembelajaran tidak dapat dibuktikan dalam teks DSKP.",
  TEXTBOOK_UNPROVEN:"Halaman atau petikan Buku Teks tidak sepadan dengan Lesson Map.",
  SOURCE_TASK_UNPROVEN:"Tugasan sebenar tidak dapat dipadankan secara literal dalam RPT dan Buku Teks.",
  SOURCE_SCOPE_UNSUPPORTED:"Pilot pertama menyokong satu SK/SP, satu halaman Buku Teks dan sesi RPT eksplisit sahaja.",
  SOURCE_CHANGED:"Sumber atau tetapan provider berubah. Semak semula sebelum penjanaan.",
  REVISION_CONFLICT:"Tetapan provider berubah. Semak semula.",
  GENERATION_DAILY_LIMIT:"Had harian penjanaan RPH telah dicapai. Semak AI Usage & Quota Manager.",
  CURRICULUM_DAILY_LIMIT:"Had harian cadangan objektif telah dicapai. Isi manual atau semak AI Usage & Quota Manager.",
  GENERATION_PROVIDER_LIMIT:"Had penjanaan RPH provider utama telah dicapai.",
  CURRICULUM_PROVIDER_LIMIT:"Had cadangan objektif provider utama telah dicapai. Isi secara manual.",
  GENERATION_COOLDOWN:"Jeda pendek sebelum penjanaan seterusnya.",
  GENERATION_BUSY:"AI sedang memproses permintaan lain. Tunggu sehingga selesai.",
  GENERATION_LEASE_EXPIRED:"Permintaan telah tamat tempoh. Semak baki kuota sebelum cuba lagi.",
  GENERATION_PROVIDER_NOT_SELECTED:"Provider tidak lagi tersedia. Semak tetapan dan sumber semula.",
  ADMIN_REQUIRED:"Sesi pentadbir tamat. Sila log masuk semula.",
  AI_RATE_LIMITED:"Kuota provider dicapai.",AI_PROVIDER_AUTH_FAILED:"Sambungan provider ditolak. Semak tetapan provider.",
  AI_PROVIDER_UNAVAILABLE:"Provider tidak memberikan respons atau sambungan tamat tempoh.",
  AI_RESPONSE_INCOMPLETE:"Provider memulangkan jawapan tidak lengkap. Draf tidak diluluskan.",
  AI_COMPACT_UNEXPECTED_FORMAT:"Provider tidak mengikut format ringkas RPH. Semak model atau pilih sandaran.",
  AI_COMPACT_FIELDS_INVALID:"Bilangan atau susunan medan RPH tidak sah. Draf tidak diluluskan.",
  AI_GATEWAY_INVALID_JSON:"Respons API provider tidak dapat dibaca sebagai JSON. Semak status provider atau pilih alternatif yang sudah lulus.",
  AI_RESPONSE_INVALID_JSON:"Kandungan draf bukan satu objek JSON yang sah. Draf ditolak. Jika berulang, pilih provider alternatif yang sudah lulus.",
  AI_SCHEMA_INVALID:"Struktur jawapan AI tidak memenuhi format RPH.",
  QUALITY_OR_VALIDATION_FAILED:"Jawapan AI tidak lulus semakan. Draf tidak dipaparkan.",
  GENERATION_PRECHECK_TIMEOUT:"Semakan sumber atau sesi mengambil masa terlalu lama. Tiada panggilan AI dibuat. Semak sumber semula.",
  SOURCE_READ_FAILED:"Sambungan sumber kurikulum tidak berjaya. Semak ketepatan sumber semula.",
  GENERATION_CLIENT_TIMEOUT:"Sambungan tamat tempoh. AI mungkin masih memproses atau kuota mungkin sudah digunakan. Semak status sebelum mencuba semula.",
  GENERATION_NETWORK_ERROR:"Sambungan terputus. Semak status permintaan sebelum mencuba lagi.",
  GENERATION_RESPONSE_INVALID:"Respons server tidak dapat dibaca. Semak status sebelum mencuba lagi.",
  GENERATION_DISPLAY_FAILED:"Respons diterima tetapi draf tidak dapat dipaparkan. Tiada penjanaan automatik semula.",
  GENERATION_FAILED:"Penjanaan tidak berjaya. Tiada RPH disimpan."
};
// Only offer the reading scaffold when the verified evidence supports the
// question sequence. The review endpoint re-resolves all sources and both gates.
function readingScaffold(p,input){
  const c=p.curriculum,prefs=input.teachingPreferences;
  if(input.language!=="ms"||p.year!==2||p.duration!==30||prefs?.length!=="compact"||prefs.mode!=="balanced"||
    !prefs.activities.includes("pak21")||prefs.activities.some(k=>!["pak21","diff"].includes(k))||
    !/\b2\.3\.2\b/.test(c.sp)||!/^baca dan fahami teks/i.test(p.coreTask.trim())||
    !/sebutan/i.test(c.objective)||!/intonasi/i.test(c.objective)||!/(?:lima|5)\s+soalan/i.test(c.criteria))return null;
  const book=p.sources.find(s=>s.kind==="textbook"),text=book?.excerpt?.replace(/\s+/g," ")??"";
  if(!book?.page||!c.title||c.title.length>80||!(/siapa\s*\?.{0,150}bila\s*\?.{0,20}apakah[^?]+\?.{0,20}mengapakah[^?]+\?.{0,20}bagaimanakah[^?]+\?/i.test(text)))return null;
  const topic=/kebersihan kawasan sekolah/i.test(text)?"menjaga kebersihan kawasan sekolah":"mengamalkan perkara yang dibaca";
  const guided=p.reviewInfo?.teachingPurpose==="remediation";
  return {phases:[
    {name:"Set induksi",minutes:4,coreTaskIds:[],teacher:"Paparkan tajuk “"+c.title+"” pada halaman "+book.page+". Minta murid meramal satu tindakan watak.",pupils:"Kongsi ramalan dengan pasangan dan nyatakan petunjuk daripada tajuk.",assessment:"Dengar alasan bagi ramalan murid."},
    {name:"Bacaan berpasangan dan pemahaman",minutes:21,coreTaskIds:["task-1"],teacher:"Modelkan sebutan dan jeda pada ayat pertama “"+c.title+"”. "+(guided?"Bimbing bacaan gema mengikut frasa. ":"")+"Tunjukkan cara mencari bukti bagi soalan siapa.",pupils:"Baca bergilir dan semak intonasi rakan. Jawab lima soalan sendiri. Bandingkan bukti bagi siapa, bila dan apa. Bincangkan sebab bagi soalan keempat dan cadangkan cara "+topic+" bagi soalan kelima.",assessment:"Catat sebutan dan intonasi setiap pembaca. Semak jawapan 1–4 berpandukan teks dan kesesuaian cadangan bagi soalan 5."},
    {name:"Penutup",minutes:5,coreTaskIds:[],teacher:"Minta murid membaca ayat yang menyokong jawapan keempat.",pupils:"Bacakan ayat bukti dan jelaskan sebab pilihan.",assessment:"Semak kaitan bukti dengan jawapan."}
  ],suggestions:[],differentiation:{support:"Tandakan jeda dan gunakan kad siapa, bila dan apa sebelum menjawab kelima-lima soalan.",core:"Garis bukti dalam petikan dan lengkapkan lima jawapan secara kendiri.",challenge:"Jelaskan perbezaan antara bukti daripada teks dan cadangan sendiri bagi soalan kelima."},
  pbd:{method:"Bacaan lisan dan respons bertulis",evidence:"Senarai semak sebutan dan intonasi serta skor lima jawapan individu.",criterion:c.criteria}};
}
export function mountGeneration(root,{getAccessToken,isCurrent,refreshUsage=()=>{}}){
  root.replaceChildren();
  const makeSelect=(options)=>{const n=el("select");for(const [v,l] of options)n.append(option(v,l));return n};
  const field=(label,input)=>{const l=el("label",label);l.append(input);return l};
  const date=el("input",null,{type:"date",required:"",min:"2026-01-01"});
  // Malaysia calendar date, not the browser's UTC date.
  date.value=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const loadSlots=el("button","Semak jadual",{type:"button"});
  const slot=makeSelect([["","Pilih tarikh dan semak jadual"]]);
  const week=el("input",null,{type:"number",min:"1",max:"53",placeholder:"Auto daripada RPT"});
  const matchStatus=el("p","Minggu akan diisi berdasarkan tarikh RPT.",{class:"muted","aria-live":"polite"});
  const language=makeSelect([["ms","Bahasa Melayu"],["en","English / DLP"]]);
  const style=makeSelect([["balanced","Balanced"],["strict","Berpandukan sumber"],["creative","Kreatif terkawal"]]);
  const length=makeSelect([["compact","Compact · padat dan jelas"],["standard","Standard · lebih terperinci"]]);
  const pak=el("input",null,{type:"checkbox",checked:""}),game=el("input",null,{type:"checkbox"}),hands=el("input",null,{type:"checkbox"});
  const prefs=el("details");prefs.append(el("summary","Laraskan pilihan pengajaran"),field("Bahasa RPH",language),field("Gaya",style),field("Panjang",length));
  for(const [cb,label] of [[pak,"PAK21"],[game,"Cadangan permainan"],[hands,"Hands-on"]]){const l=el("label",null,{class:"check-label"});l.append(cb,document.createTextNode(label));prefs.append(l)}
  prefs.append(el("p","PdP terbeza sentiasa disertakan.",{class:"muted"}));
  const prepare=el("button","Semak ketepatan sumber",{type:"button"}),status=el("p","Pilih tarikh pengajaran dahulu.",{"aria-live":"polite"}),preview=el("div"),draft=el("div");
 /***** no data persists in local storage *****/
  let verified=null,busy=false,requestTimer=null,panelVersion=0,requestUpdate=null;
  const active=()=>isCurrent()&&root.isConnected;
  const validWeek=()=>Number.isInteger(+week.value)&&+week.value>=1&&+week.value<=53;
  const setBusy=b=>{busy=b;for(const input of [date,slot,week,language,style,length,pak,game,hands,loadSlots,prepare])input.disabled=b;prepare.disabled=b||!slot.value||!validWeek();requestUpdate?.()};
  const say=msg=>{if(active())status.textContent=msg};
  const stopRequestTimer=()=>{if(requestTimer!==null)clearTimeout(requestTimer);requestTimer=null;requestUpdate=null;panelVersion++};
  const clear=()=>{stopRequestTimer();verified=null;preview.replaceChildren();draft.replaceChildren()};
  const selection=()=>({date:date.value,slotId:slot.value,week:Number(week.value),language:language.value,teachingPreferences:{mode:style.value,length:length.value,activities:[...(pak.checked?["pak21"]:[]),...(game.checked?["game"]:[]),...(hands.checked?["hands"]:[]),"diff"]}});
  const errorCode=e=>/^[A-Z_]{1,65}$/.test(e?.message??"")?e.message:"GENERATION_FAILED";
  const describe=e=>(errorLabels[errorCode(e)]??"Penjanaan tidak berjaya. Semak baki kuota sebelum mencuba semula.")+" ("+errorCode(e)+")";
  // A broken browser connection or token refresh must not leave controls disabled forever.
  // Aborting the browser request does NOT guarantee the upstream inference is cancelled.
  async function call(body){
    const inference=["suggestMap","generate"].includes(body.action),controller=new AbortController();
    let timer;
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error("GENERATION_CLIENT_TIMEOUT"));controller.abort()},inference?125000:body.action==="requestStatus"?12000:45000)});
    const work=async()=>{
      const token=await getAccessToken();
      if(controller.signal.aborted)throw Error("GENERATION_CLIENT_TIMEOUT");
      if(!token||!active())throw Error("ADMIN_REQUIRED");
      let r;
      try{r=await fetch("/api/pilot/generation",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body),credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"strict-origin",signal:controller.signal})}
      catch{throw Error(controller.signal.aborted?"GENERATION_CLIENT_TIMEOUT":"GENERATION_NETWORK_ERROR")}
      let out;try{out=await r.json()}catch{throw Error("GENERATION_RESPONSE_INVALID")}
      if(!out||typeof out!=="object"||Array.isArray(out))throw Error("GENERATION_RESPONSE_INVALID");
      if(!r.ok){const e=Error(typeof out.error==="string"&&/^[A-Z_]{1,65}$/.test(out.error)?out.error:"GENERATION_FAILED");if(e.message==="MAP_REVIEW_REQUIRED")e.readiness=out.readiness;throw e}
      return out;
    };
    try{return await Promise.race([deadline,work()])}
    finally{clearTimeout(timer);if(active()&&inference)void Promise.resolve().then(refreshUsage).catch(()=>{});}
  }
  const readinessLabels={MAP_NOT_VERIFIED:"Lesson Map belum disahkan guru.",CONFIDENCE_BELOW_THRESHOLD:"Skor sumber belum mencapai ambang pilot 95%.",SESSION_NOT_PROVEN:"Padanan sesi atau SK/SP belum dapat disahkan.",WEEK_COVERAGE_NOT_PROVEN:"Liputan sesi RPT berbanding jadual belum dibuktikan.",TEXTBOOK_ROUTE_NOT_PROVEN:"Padanan halaman buku teks belum lengkap.",SOURCE_REVIEW_PENDING:"Rekod pengesahan silang masih menunggu semakan.",OBJECTIVE_MISSING_OR_INVALID:"Objektif pembelajaran belum lengkap.",CRITERIA_MISSING_OR_INVALID:"Kriteria kejayaan belum lengkap."};
  const fail=e=>{
    say((errorLabels[e.message]??"Semakan atau penjanaan tidak lulus. Tiada draf disimpan.")+" ("+(/^[A-Z_]{1,65}$/.test(e.message)?e.message:"GENERATION_FAILED")+")");
    if(["LESSON_MAP_MISSING","CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS","CURRICULUM_REVIEW_UNSUPPORTED"].includes(e.message)){
      const box=el("div",null,{class:"lesson-block"});
      box.append(el("h3","Smart Lesson Mapping 2.0"),el("p","Pilih sesi sumber yang benar-benar terdapat dalam RPT minggu ini. Tiada Lesson Map baharu disimpan ke production."));
      box.append(mappingButton());preview.replaceChildren(box);
    }
    if(e.message==="MAP_REVIEW_REQUIRED"&&e.readiness&&Array.isArray(e.readiness.issues)){
      const box=el("div",null,{class:"lesson-block"}),r=e.readiness;
      box.append(el("h3","Perkara yang perlu disahkan"));
      if(typeof r.confidence==="number")box.append(el("p","Skor sumber: "+r.confidence+"%"));
      const list=el("ul");for(const issue of r.issues)if(Object.hasOwn(readinessLabels,issue))list.append(el("li",readinessLabels[issue]));
      box.append(list,el("p","Semak sumber asal dahulu. Tiada kuota AI digunakan untuk semakan manual.",{class:"muted"}));
      const open=el("button","Semak dan lengkapkan Lesson Map",{type:"button"});
      open.onclick=async()=>{if(busy)return;const input=selection();setBusy(true);open.disabled=true;say("Mengesahkan petikan sumber asal untuk sesi terpilih…");
        try{const out=await call({action:"inspectMap",...input});if(active()){renderCurriculumReview(out,input);say("Bukti sumber disemak. Lengkapkan objektif dan kriteria serta sahkan sebagai guru.")}}
        catch(err){if(active())fail(err)}finally{if(active()){setBusy(false);open.disabled=false}}};
      box.append(open,mappingButton());preview.replaceChildren(box);
    }
  };
  function mappingButton(){
    const button=el("button","Pilih sesi sumber RPT",{type:"button",class:"secondary"});
    button.onclick=async()=>{if(busy)return;setBusy(true);button.disabled=true;say("Mencari sesi eksplisit dalam RPT minggu terpilih…");
      try{const input=selection(),out=await call({action:"mappingOptions",...input});if(active()){renderMapping(out.mapping,input);say("Pilih sesi sumber dan tujuan PdP; ketepatan sumber masih perlu disahkan.")}}
      catch(e){if(active())fail(e)}finally{if(active()){setBusy(false);button.disabled=false}}
    };return button;
  }
  function renderMapping(m,input){
    preview.replaceChildren();const box=el("div",null,{class:"lesson-block"});
    box.append(el("h3","Smart Lesson Mapping 2.0"),el("p","Sesi jadual "+m.session+" · "+m.rptSessions+" sesi RPT / "+m.timetableSessions+" slot jadual"));
    if(m.holidays.length)box.append(el("p","Cuti dalam RPT: "+m.holidays.join(", "),{class:"muted"}));
    box.append(el("p","Pilih sesi berdasarkan pengajaran sebenar. Pilihan ini belum disahkan; sistem tidak menganggap sesi RPT sama dengan sesi jadual.",{class:"notice"}));
    const source=makeSelect([["","Pilih sesi sumber RPT"],...m.choices.map(x=>[String(x.sourceSession),"Sesi "+x.sourceSession+" · "+x.title+" · BT m/s "+x.page])]);
    const purpose=makeSelect([["","Pilih tujuan PdP"],...m.purposes.map(p=>[p.id,p.label])]);
    const detail=el("p","",{class:"muted"}),check=el("button","Semak RPT, DSKP dan buku teks",{type:"button",disabled:""});
    const update=()=>{const c=m.choices.find(x=>x.sourceSession===Number(source.value));detail.textContent=c?"SK "+c.sk+" · SP "+c.sp+" · "+c.focus:"";check.disabled=busy||!source.value||!purpose.value};
    source.onchange=update;purpose.onchange=update;
    check.onclick=async()=>{if(busy||!source.value||!purpose.value)return;const selected={...input,sourceSession:Number(source.value),teachingPurpose:purpose.value};setBusy(true);check.disabled=true;
      try{const out=await call({action:"inspectMap",...selected});if(active()){renderCurriculumReview(out,selected);say("Sumber terpilih dibuktikan. Sahkan padanan sesi dan objektif.")}}
      catch(e){if(active())say((errorLabels[e.message]??"Sumber pilihan belum dapat dibuktikan. Pilih sesi lain atau semak dokumen.")+" ("+e.message+")")}
      finally{if(active()){setBusy(false);update()}}
    };
    box.append(field("Sesi sumber RPT",source),field("Tujuan pengajaran",purpose),detail,check);preview.append(box);update();
  }
  const resetSlots=()=>{clear();slot.replaceChildren(option("","Semak jadual dahulu"));week.value="";matchStatus.textContent="Minggu akan diisi berdasarkan tarikh RPT.";prepare.disabled=true;say("Semak jadual bagi tarikh baharu.")};
  date.onchange=resetSlots;
  for(const input of [week,language,style,length,pak,game,hands])input.onchange=()=>{
    clear();prepare.disabled=busy||!slot.value||!validWeek();
    if(input===week)matchStatus.textContent="Pilihan manual · padanan tarikh akan disemak semula.";
    say("Semak ketepatan sumber untuk pilihan ini.");
  };
  async function matchSlot(){
    if(busy)return;
    clear();week.value="";matchStatus.textContent="";setBusy(true);
    if(!slot.value){setBusy(false);return}
    say("Mencari minggu berdasarkan tarikh dalam RPT Kumpulan B…");
    try{
      const out=await call({action:"match",date:date.value,slotId:slot.value});if(!active())return;
      week.value=String(out.match.week);
      matchStatus.textContent="Padanan RPT: "+out.match.start+" hingga "+out.match.end+" · Sesi jadual "+out.match.session;
      say("Minggu RPT diisi secara automatik. Tekan semak ketepatan sumber.");
    }catch(e){if(active()){matchStatus.textContent="Padanan automatik tidak tersedia. Minggu manual masih tertakluk kepada Accuracy Gate.";fail(e)}}
    finally{if(active())setBusy(false)}
  }
  slot.onchange=matchSlot;
  loadSlots.onclick=async()=>{
    if(busy)return;clear();week.value="";matchStatus.textContent="";slot.replaceChildren(option("","Memuatkan…"));setBusy(true);say("Menyemak jadual milik akaun ini…");
    let onlySlot=null;
    try{
      const out=await call({action:"slots",date:date.value});if(!active())return;
      slot.replaceChildren(option("","Pilih slot pembelajaran"));
      for(const s of out.slots)slot.append(option(s.id,s.subjectLabel+" · "+s.classLabel+" · "+s.duration+" min · sesi "+s.session));
      if(out.slots.length===1)onlySlot=out.slots[0].id;
      say(out.slots.length?"Pilih slot untuk padanan minggu RPT automatik.":"Tiada slot pengajaran untuk tarikh dan akaun ini. Semak jadual dalam RPH Hub.");
    }catch(e){slot.replaceChildren(option("","Tiada slot"));fail(e)}finally{if(active())setBusy(false)}
    if(onlySlot&&active()){slot.value=onlySlot;await matchSlot()}
  };
  const serialise=d=>{
    const lines=[d.curriculum.title,"Tarikh: "+d.scope.date+" | Minggu "+d.scope.week+" | Sesi "+d.scope.session+" | "+d.scope.duration+" minit","SK "+d.curriculum.sk+" · SP "+d.curriculum.sp,"Objektif: "+d.curriculum.objective,"Kriteria: "+d.curriculum.criteria,"Rujukan: RPT, DSKP, Buku Teks m/s "+d.sourceEvidence.filter(x=>x.kind==="textbook").map(x=>x.page).join(", "),""];
    if(d.mapping)lines.push("Sesi sumber RPT: "+d.mapping.sourceSession+" · "+d.mapping.purposeLabel,"");
    for(const p of d.phases){lines.push(p.name+" ("+p.minutes+" min)","Guru: "+p.teacher,"Murid: "+p.pupils,"Pentaksiran: "+p.assessment,"")}
    lines.push("PdP Terbeza","Bimbingan: "+d.differentiation.support,"Asas: "+d.differentiation.core,"Pengayaan: "+d.differentiation.challenge,"PBD: "+d.pbd.method+" — "+d.pbd.evidence);
    for(const a of d.suggestions)lines.push("Cadangan pilihan: "+a.title+" ("+a.minutes+" min dalam fasa berkaitan)",a.steps,"BBM: "+a.materials,"Pentaksiran: "+a.assessment);
    return lines.join("\n");
  };
  function mountEditor(container,result,input,fingerprint,onValidated,onCancel){
    const d=result.draft,fields=el("fieldset",null,{class:"draft-editor"}),message=el("p","Sunting aktiviti. SK/SP, objektif, kriteria dan tugasan sumber dikunci.",{"aria-live":"polite",class:"muted"});
    const area=(label,value)=>{
      const n=el("textarea",null,{rows:"2",maxlength:"1800"});n.value=value;return {node:field(label,n),value:()=>n.value.trim()};
    };
    const number=(label,value)=>{
      const n=el("input",null,{type:"number",min:"1",max:String(d.scope.duration),step:"1"});n.value=String(value);return {node:field(label,n),value:()=>+n.value};
    };
    function group(title,description,items,open=false){
      const details=el("details",null,{class:"lesson-block"});details.open=open;details.append(el("summary",title));
      if(description)details.append(el("p",description,{class:"muted"}));
      for(const item of items)details.append(item.node);
      fields.append(details);
    }
    const phases=d.phases.map(p=>{
      const minutes=number("Minit",p.minutes),teacher=area("Tindakan guru",p.teacher),pupils=area("Aktiviti murid",p.pupils),assessment=area("Pentaksiran",p.assessment);
      group(p.name+" · "+p.minutes+" min",p.coreTasks?.length?"Tugasan sumber: "+p.coreTasks.map(t=>t.text).join("; "):null,[minutes,teacher,pupils,assessment],!!p.coreTaskIds.length);
      return ()=>({name:p.name,minutes:minutes.value(),coreTaskIds:[...p.coreTaskIds],teacher:teacher.value(),pupils:pupils.value(),assessment:assessment.value()});
    });
    const support=area("Bimbingan",d.differentiation.support),core=area("Asas",d.differentiation.core),challenge=area("Pengayaan",d.differentiation.challenge);
    group("PdP terbeza",null,[support,core,challenge]);
    const method=area("Kaedah",d.pbd.method),evidence=area("Bukti pembelajaran",d.pbd.evidence);
    group("PBD","Kriteria dikunci: "+d.curriculum.criteria,[method,evidence]);
    const suggestions=d.suggestions.map(a=>{
      const include=el("input",null,{type:"checkbox",checked:""}),label=el("label",null,{class:"check-label"});label.append(include,document.createTextNode("Kekalkan cadangan ini"));
      const title=area("Tajuk",a.title),minutes=number("Minit dalam fasa",a.minutes),steps=area("Langkah",a.steps),materials=area("BBM",a.materials),assessment=area("Pentaksiran",a.assessment);
      group("Cadangan pilihan · "+a.title,null,[{node:label},title,minutes,steps,materials,assessment]);
      return ()=>include.checked?{kind:a.kind,title:title.value(),minutes:minutes.value(),coreTaskId:a.coreTaskId,steps:steps.value(),materials:materials.value(),assessment:assessment.value()}:null;
    });
    const total=el("p","",{class:"muted","aria-live":"polite"});
    const update=()=>{const sum=phases.reduce((n,p)=>n+p().minutes,0);total.textContent="Jumlah fasa: "+sum+" / "+d.scope.duration+" minit";total.className=sum===d.scope.duration?"muted":"error-text";};
    fields.addEventListener("input",update);update();
    const validate=el("button","Semak draf suntingan",{type:"button"}),cancel=el("button","Batal suntingan",{type:"button",class:"secondary"});
    fields.append(total,validate,cancel);
    cancel.onclick=()=>{if(!busy)onCancel()};
    validate.onclick=async()=>{
      if(busy)return;
      const edits={phases:phases.map(f=>f()),suggestions:suggestions.map(f=>f()).filter(Boolean),differentiation:{support:support.value(),core:core.value(),challenge:challenge.value()},pbd:{method:method.value(),evidence:evidence.value(),criterion:d.curriculum.criteria}};
      fields.disabled=true;setBusy(true);message.textContent="Menyemak sumber dan kualiti suntingan…";
      try{
        const out=await call({action:"review",...input,fingerprint,edits});
        if(active()){onValidated(out.draft);say("Draf suntingan lulus semakan kedua-dua gate.")}
      }catch(e){if(active())message.textContent=(errorLabels[e.message]??"Suntingan tidak lulus semakan.")+" ("+e.message+")"}
      finally{if(active()){fields.disabled=false;setBusy(false)}}
    };
    container.append(message,fields);
  }
  const renderDraft=(result,input,fingerprint,edited=false)=>{
    draft.replaceChildren();const d=result.draft;
    draft.append(el("h3",edited?"Draf disunting — lulus semakan":"Draf RPH — perlu semakan guru"),el("p",d.curriculum.title+" · "+d.scope.duration+" minit"),el("p","Accuracy Gate dan Pedagogical Quality Gate lulus. Guru masih perlu menyemak ketepatan isi."),el("p","SK "+d.curriculum.sk+" · SP "+d.curriculum.sp),el("p","Objektif: "+d.curriculum.objective),el("p","Kriteria: "+d.curriculum.criteria));
    if(d.mapping)draft.append(el("p","Sesi jadual "+d.scope.session+" · Sesi sumber RPT "+d.mapping.sourceSession+" · "+d.mapping.purposeLabel,{class:"notice"}));
    const content=el("div");
    for(const p of d.phases){const box=el("div",null,{class:"lesson-block"});box.append(el("h4",p.name+" · "+p.minutes+" min"),el("p","Guru: "+p.teacher),el("p","Murid: "+p.pupils),el("p","Pentaksiran: "+p.assessment));content.append(box)}
    content.append(el("h4","PdP terbeza"),el("p","Bimbingan: "+d.differentiation.support),el("p","Asas: "+d.differentiation.core),el("p","Pengayaan: "+d.differentiation.challenge),el("h4","PBD"),el("p",d.pbd.method+" — "+d.pbd.evidence));
    for(const a of d.suggestions)content.append(el("h4","Cadangan pilihan: "+a.title),el("p",a.steps+" · BBM: "+a.materials+" · "+a.minutes+" min dalam fasa berkaitan"),el("p","Pentaksiran: "+a.assessment));
    const edit=el("button","Sunting draf",{type:"button"}),copy=el("button","Salin draf",{type:"button",class:"secondary"}),actions=el("div",null,{class:"draft-actions"}),editor=el("div");
    actions.append(edit,copy);content.append(actions);
    edit.onclick=()=>{
      if(busy)return;content.hidden=true;
      mountEditor(editor,result,input,fingerprint,checked=>renderDraft({...result,draft:checked},input,fingerprint,true),()=>{editor.replaceChildren();content.hidden=false});
    };
    copy.onclick=async()=>{
      const text=serialise(d);
      try{await navigator.clipboard.writeText(text);say("Draf disalin.")}
      catch{const t=el("textarea",null,{readonly:"",rows:"8","aria-label":"Salin draf"});t.value=text;actions.append(t);t.focus();t.select();say("Pilih dan salin teks draf secara manual.")}
    };
    if(result.provider)draft.append(el("p","Dijana melalui "+result.provider.label+" · "+result.provider.model,{class:"muted"}));
    draft.append(content,editor,el("p",result.local?"Draf berpandukan sumber tanpa AI. Salin draf sebelum keluar. Tiada simpanan atau penghantaran automatik.":"Percubaan penjanaan hari ini: "+result.used+" / "+result.limit+". Suntingan manual tidak menggunakan kuota AI. Draf pilot sahaja; tidak disimpan atau dihantar ke Classroom.",{class:"notice"}));
  };
  // Server is the authority. The timer only updates the UI; no automatic inference.
  function requestControls(out,purpose,consent,button,container){
    stopRequestTimer();const version=panelVersion;
    const choices=out.providers?.length?out.providers:(out.provider?[out.provider]:[]);
    let selected=choices.find(p=>p.role==="primary")??choices[0],snapshot=out.quota,received=Date.now(),invalid=false,finished=false,polling=false,statusFailed=false;
    const selector=choices.length>1?makeSelect(choices.map(p=>[p.id,p.label+" · "+p.model+(p.role==="fallback"?" (Sandaran)":" (Utama)")])):null;
    if(selector)selector.value=selected?.id??"";
    const summary=el("p","",{class:"muted"}),wait=el("p","",{"aria-live":"polite",class:"muted"}),diagnostic=el("p","",{class:"muted","aria-live":"polite"});
    if(selector)container.append(field("Provider untuk permintaan ini",selector));
    container.append(summary,wait,diagnostic);
    const live=()=>active()&&version===panelVersion;
    const remaining=()=>snapshot?.providers?.find(p=>p.id===selected?.id)?.available[purpose];
    const leftMs=()=>Math.max(0,(Date.parse(purpose==="draft"?snapshot?.draftCooldownUntil:snapshot?.cooldownUntil)||0)-(Date.parse(snapshot?.serverTime)||received)-(Date.now()-received));
    const update=()=>{
      if(!live())return;
      const seconds=Math.ceil(leftMs()/1000),working=!!snapshot?.requestBusy;
      summary.textContent=selected?"Provider: "+selected.label+" · "+selected.model+(selected.endpoint?" · "+selected.endpoint:"")+(remaining()===undefined?"":" · Baki: "+remaining()):"Tiada provider yang aktif.";
      wait.textContent=statusFailed?"Status AI tidak dapat disemak. Semak ketepatan sumber semula sebelum mencuba.":invalid?"Tetapan berubah. Semak ketepatan sumber semula.":finished?"Permintaan selesai.":working?"AI sedang memproses permintaan lain. Status disemak secara automatik.":seconds?"Tunggu "+seconds+" saat.":remaining()===0?"Kuota provider ini habis. Pilih sandaran jika tersedia.":"";
      button.disabled=busy||invalid||finished||!selected||!consent.checked||working||seconds>0||remaining()===0;
      if(selector)selector.disabled=busy||invalid||finished;
      if(requestTimer!==null)clearTimeout(requestTimer);requestTimer=null;
      if(!busy&&!invalid&&!finished&&(working||seconds>0)&&!polling)requestTimer=setTimeout(()=>{requestTimer=null;if(!live())return;if(working)void refresh();else update()},working?3000:Math.min(1000,leftMs()+20));
    };
    async function refresh(){
      if(!live()||polling)return;polling=true;
      try{const r=await call({action:"requestStatus"});if(!live())return;if(r.revision!==out.revision){invalid=true;return}snapshot=r.quota;received=Date.now();out.quota=snapshot;
        const last=r.lastRequest;
        if(last&&last.purpose===purpose&&Number.isFinite(last.startedAt)){
          const code=errorCode({message:last.code}),when=new Date(last.startedAt).toLocaleTimeString("ms-MY",{timeZone:"Asia/Kuching"});
          diagnostic.textContent="Permintaan terakhir ("+when+"): "+(last.status==="RUNNING"?"Masih diproses.":last.status==="SUCCEEDED"?"Lulus di server. Jika draf tidak dipaparkan, respons mungkin terputus; draf tidak disimpan.":(errorLabels[code]??"Gagal semakan.")+" ("+code+")"+(Number.isInteger(last.httpStatus)?" · HTTP "+last.httpStatus:"")+(last.transport==="TIMEOUT"?" · Had masa provider dicapai.":last.transport==="NETWORK_ERROR"?" · Sambungan gagal sebelum respons.":""));
        }else diagnostic.textContent="Tiada rekod penjanaan terkini untuk jenis permintaan ini.";
      }
      catch{if(live()){invalid=true;statusFailed=true}}
      finally{polling=false;if(live())update()}
    }
    if(selector)selector.onchange=()=>{selected=choices.find(p=>p.id===selector.value);consent.checked=false;update()};
    consent.onchange=update;requestUpdate=update;
    return {update,refresh,pick:()=>selected,body:()=>selected?.id?{providerId:selected.id}:{},setQuota:q=>{if(q){out.quota=q;snapshot=q;received=Date.now()}},finish:()=>{finished=true;update()}};
  }
  function renderCurriculumReview(out,input){
    preview.replaceChildren();const p=out.preview,info=p.reviewInfo;
    const box=el("div",null,{class:"lesson-block"}),fields=el("fieldset",null,{class:"draft-editor"}),message=el("p","Lengkapkan dua medan. Jangan masukkan nama murid atau data peribadi.",{class:"muted","aria-live":"polite"});
    box.append(el("h3","Smart Curriculum Review Center"),el("p",p.subject+" Tahun "+p.year+" · Minggu "+p.week+" · Sesi "+p.session),el("p",p.curriculum.title+" · "+p.duration+" minit"),el("p","SK "+p.curriculum.sk+" · SP "+p.curriculum.sp),el("p","Fokus: "+info.focus),el("p","Tugasan: "+p.coreTask),el("p","Julat RPT: "+info.range.start+" hingga "+info.range.end));
    if(info.manualMapping)box.append(el("p","Sesi jadual "+p.session+" → sesi sumber RPT "+info.sourceSession+" · "+info.purposeLabel+". Sahkan pemilihan berdasarkan pengajaran sebenar.",{class:"notice"}),mappingButton());
    if(info.firstSessionOnly)box.append(el("p","RPT mempunyai "+info.rptSessions+" sesi, jadual mempunyai "+info.timetableSessions+". Semakan ini terhad kepada sesi pertama pada tarikh terpilih. Sesi lain belum disahkan.",{class:"notice"}));
    const details=el("details");details.open=true;details.append(el("summary","Petikan sumber untuk semakan guru"));
    for(const s of p.sources){const part=el("details");part.append(el("summary",s.kind==="textbook"?"Buku Teks m/s "+s.page:s.kind.toUpperCase()),el("p",s.excerpt));details.append(part)}
    box.append(details);
    const objective=el("textarea",null,{rows:"2",maxlength:"450"}),criteria=el("textarea",null,{rows:"2",maxlength:"450"});
    objective.value=out.previous?.objective??p.curriculum.objective??"";criteria.value=out.previous?.criteria??p.curriculum.criteria??"";
    if(out.previous)box.append(el("p","Objektif dan kriteria daripada pengesahan pilot terdahulu diisi semula.",{class:"muted"}));
    fields.append(field("Objektif pembelajaran",objective),field("Kriteria kejayaan",criteria));
    const aiConsent=el("input",null,{type:"checkbox"}),aiLabel=el("label",null,{class:"check-label"}),suggest=el("button","Cadangkan objektif dan kriteria (AI)",{type:"button",disabled:""});
    aiLabel.append(aiConsent,document.createTextNode("Benarkan petikan kurikulum dihantar ke provider yang dipilih untuk cadangan. Menggunakan satu percubaan kuota cadangan objektif (berasingan daripada RPH)."));
    const controls=requestControls(out,"curriculum",aiConsent,suggest,fields);
    if(out.provider)fields.append(aiLabel,suggest);
    const schoolConfirm=el("input",null,{type:"checkbox"}),schoolLabel=el("label",null,{class:"check-label"});
    schoolLabel.append(schoolConfirm,document.createTextNode(info.manualMapping?"Saya sahkan sesi RPT yang dipilih dan tujuan PdP sesuai untuk slot jadual ini.":"Saya sahkan tarikh dan sesi jadual ini sepadan dengan sesi RPT terpilih."));
    const teacherConfirm=el("input",null,{type:"checkbox"}),teacherLabel=el("label",null,{class:"check-label"});
    teacherLabel.append(teacherConfirm,document.createTextNode("Saya telah menyemak RPT, DSKP, buku teks, objektif dan kriteria kejayaan. Saya sahkan kesesuaian untuk sesi ini sahaja."));
    const approve=el("button","Sahkan sesi pilot & teruskan",{type:"button",disabled:""});
    const enable=()=>{approve.disabled=busy||!schoolConfirm.checked||!teacherConfirm.checked||objective.value.trim().length<20||criteria.value.trim().length<15;controls.update()};
    aiConsent.onchange=enable;schoolConfirm.onchange=enable;teacherConfirm.onchange=enable;
    for(const n of [objective,criteria])n.oninput=()=>{teacherConfirm.checked=false;enable()};
    suggest.onclick=async()=>{
      if(busy||suggest.disabled||!aiConsent.checked||!controls.pick())return;fields.disabled=true;setBusy(true);message.textContent="Meminta satu cadangan AI berdasarkan petikan yang disemak…";
      try{const r=await call({action:"suggestMap",...input,...controls.body(),fingerprint:out.fingerprint,revision:out.revision,confirm:true});if(active()){controls.setQuota(r.quota);objective.value=r.suggestion.objective;criteria.value=r.suggestion.criteria;teacherConfirm.checked=false;aiConsent.checked=false;message.textContent="Cadangan AI tersedia. Sunting dan semak sebelum mengesahkan. Selepas pengesahan, RPH boleh dijana terus. Kuota: "+r.used+" / "+r.limit;}}
      catch(e){if(active()){message.textContent=(errorLabels[e.message]??"Cadangan tidak berjaya; guru boleh isi secara manual.")+" ("+e.message+")";await controls.refresh()}}
      finally{if(active()){fields.disabled=false;setBusy(false);enable()}}
    };
    approve.onclick=async()=>{
      if(busy||!schoolConfirm.checked||!teacherConfirm.checked)return;fields.disabled=true;setBusy(true);message.textContent="Menyemak semula sumber dan menyimpan pengesahan pilot…";
      try{
        const r=await call({action:"approveMap",...input,fingerprint:out.fingerprint,objective:objective.value.trim(),criteria:criteria.value.trim(),confirm:true,scheduleConfirmed:true});
        if(!active())return;
        const approvedInput={...input,approvalId:r.approvalId};
        const ready=await call({action:"prepare",...approvedInput});if(!active())return;verified=ready;renderPreview(ready,approvedInput);say("Sesi pilot disahkan guru. Accuracy Gate lulus untuk sesi ini sahaja.");
      }catch(e){if(active())message.textContent=(errorLabels[e.message]??"Semakan tidak berjaya.")+" ("+e.message+")"}
      finally{if(active()){fields.disabled=false;setBusy(false);enable()}}
    };
    fields.append(schoolLabel,teacherLabel,approve);box.append(message,fields,el("p","Pengesahan ini disimpan dalam stor pilot sehingga 30 hari, bukan Lesson Map production. Penjanaan tetap memerlukan semakan sumber semula.",{class:"muted"}));preview.append(box);enable();
  }
  function renderPreview(out,input){
    preview.replaceChildren();const p=out.preview;
    const card=el("div",null,{class:"lesson-block"});card.append(el("h3","Accuracy Gate · lulus"),el("p",p.subject+" Tahun "+p.year+" · Minggu "+p.week+" · Sesi "+p.session),el("p",p.curriculum.title+" · "+p.duration+" minit"),el("p","Julat RPT Kumpulan B: "+p.rptRange.start+" hingga "+p.rptRange.end,{class:"muted"}),el("p","SK "+p.curriculum.sk+" · SP "+p.curriculum.sp),el("p","Tugasan: "+p.coreTask));
    if(p.reviewInfo?.manualMapping)card.append(el("p","Sumber RPT: sesi "+p.reviewInfo.sourceSession+" · "+p.reviewInfo.purposeLabel,{class:"notice"}));
    if(p.reviewedInPilot)card.append(el("p","Pengesahan guru · pilot sahaja. Lesson Map asal tidak diubah.",{class:"notice"}));
    const checks=el("ul");for(const c of p.checks)checks.append(el("li",c.name));card.append(checks,el("p","Objektif: "+p.curriculum.objective),el("p","Kriteria: "+p.curriculum.criteria));
    for(const source of p.sources){const details=el("details");details.append(el("summary",source.kind==="textbook"?"Buku Teks m/s "+source.page:source.kind.toUpperCase()),el("p",source.excerpt));card.append(details)}
    const confirm=el("input",null,{type:"checkbox"}),label=el("label",null,{class:"check-label"}),go=el("button","Jana draf RPH",{type:"button",disabled:""});
    label.append(confirm,document.createTextNode("Saya telah menyemak semua petikan RPT, DSKP dan Buku Teks. Benarkan petikan kurikulum ini dihantar ke provider yang dipilih (mungkin menggunakan kuota)."));
    const localEdits=readingScaffold(p,input);
    const local=el("button","Bina draf tanpa AI",{type:"button",class:"secondary"});
    if(localEdits){
      card.append(el("p","Aktiviti bacaan berpasangan berdasarkan petikan dan lima soalan. Tiada penggunaan kuota AI.",{class:"muted"}),local);
      local.onclick=async()=>{
        if(busy||verified!==out)return;
        setBusy(true);local.disabled=true;confirm.disabled=true;
        progress.className="notice";progress.textContent="Menyemak semula sumber dan aktiviti bacaan…";elapsed.textContent="";
        try{
          const result=await call({action:"review",...input,fingerprint:out.fingerprint,edits:localEdits});
          if(!active()||verified!==out)return;
          if(result.reviewStatus!=="PASS_BOTH_GATES"||!result.draft)throw Error("GENERATION_RESPONSE_INVALID");
          renderDraft({...result,local:true},input,out.fingerprint);
          verified=null;controls.finish();local.textContent="Draf tanpa AI tersedia";
          progress.textContent="Draf tanpa AI lulus kedua-dua semakan. Sila semak sebelum digunakan.";
          say(progress.textContent);draft.scrollIntoView?.({block:"start",behavior:"smooth"});
        }catch(e){if(active()){progress.className="notice error-text";progress.textContent=describe(e);say(progress.textContent)}}
        finally{if(active()){setBusy(false);local.disabled=confirm.disabled=verified!==out;controls.update()}}
      };
    }
    const controls=requestControls(out,"draft",confirm,go,card);
    const progress=el("p","Status penjanaan: Sedia selepas pengesahan.",{class:"notice","role":"status","aria-live":"polite"}),elapsed=el("p","",{class:"muted"});
    card.append(label,go,progress,elapsed);
    go.onclick=async()=>{
      if(busy||go.disabled||!confirm.checked||verified!==out)return;
      setBusy(true);local.disabled=true;go.disabled=true;confirm.disabled=true;go.textContent="Sedang menjana RPH…";
      say("Menjana satu draf melalui provider dipilih…");
      const started=Date.now();let ticker;
      const tick=()=>{if(!active())return;const sec=Math.floor((Date.now()-started)/1000);elapsed.textContent="Masa menunggu: "+sec+" saat"+(sec>=45?" · Respons mengambil masa lebih lama daripada biasa.":"");};
      progress.className="notice";progress.textContent="Status penjanaan: Menyemak sumber dan menunggu jawapan AI. Jangan tekan semula.";
      tick();ticker=setInterval(tick,1000);
      try{
        const result=await call({action:"generate",...input,...controls.body(),confirm:true,fingerprint:out.fingerprint,revision:out.revision});
        if(!active())return;
        controls.setQuota(result.quota);
        try{renderDraft(result,input,out.fingerprint)}catch{draft.replaceChildren();throw Error("GENERATION_DISPLAY_FAILED")}
        verified=null;controls.finish();go.textContent="Draf RPH tersedia";
        progress.textContent="Status penjanaan: Berjaya. Draf lulus kedua-dua gate dan tersedia di bawah.";
        say("Draf tersedia untuk semakan guru.");draft.scrollIntoView?.({block:"start",behavior:"smooth"});
      }
      catch(e){if(active()){
        const code=errorCode(e),msg=describe(e);progress.textContent="Status penjanaan: "+msg;progress.className="notice error-text";say(msg);
        if(["SOURCE_CHANGED","REVISION_CONFLICT","CURRICULUM_APPROVAL_REQUIRED","GENERATION_PROVIDER_NOT_SELECTED","GENERATION_PRECHECK_TIMEOUT"].includes(code)){verified=null;controls.finish()}
        else{go.textContent="Menyemak status AI…";await controls.refresh()}
      }}
      finally{clearInterval(ticker);if(active()){elapsed.textContent="Tempoh permintaan: "+Math.floor((Date.now()-started)/1000)+" saat.";if(verified)go.textContent="Jana draf RPH";else if(go.textContent!=="Draf RPH tersedia")go.textContent="Semak sumber semula";setBusy(false);local.disabled=confirm.disabled=!verified;controls.update()}}
    };
    preview.append(card);controls.update();
  }
  prepare.onclick=async()=>{
    if(busy||!slot.value||!validWeek())return;clear();setBusy(true);say("Menyemak sesi RPT, SK/SP DSKP dan halaman Buku Teks…");
    try{const input=selection(),out=await call({action:"prepare",...input});if(!active())return;verified=out;renderPreview(out,input);say("Sumber sepadan. Buka petikan dan sahkan sebelum menjana.")}
    catch(e){fail(e)}finally{if(active())setBusy(false)}
  };
  root.append(field("Tarikh pengajaran",date),loadSlots,field("Slot jadual",slot),field("Minggu RPT",week),matchStatus,prefs,prepare,status,preview,draft);
  setBusy(false);
}
