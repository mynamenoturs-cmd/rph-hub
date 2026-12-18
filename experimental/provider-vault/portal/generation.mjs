const el=(tag,text,attrs={})=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;for(const [k,v] of Object.entries(attrs)){if(k==="class")node.className=v;else node.setAttribute(k,v)}return node};
const option=(value,label)=>el("option",label,{value});
const errorLabels={
  PRIMARY_PROVIDER_REQUIRED:"Aktifkan provider yang telah lulus ujian, pilih sebagai provider utama dan simpan pilihan.",
  TIMETABLE_MISSING:"Tiada slot jadual milik akaun ini bagi tarikh dipilih. Semak jadual dan sesi akademik.",
  LESSON_MAP_MISSING:"Tiada Lesson Map bagi minggu dan sesi jadual ini. Sahkan sumber terlebih dahulu pada RPH Hub.",
  LESSON_MAP_AMBIGUOUS:"Lebih daripada satu Lesson Map sepadan. Betulkan padanan sumber.",
  MAP_REVIEW_REQUIRED:"Lesson Map belum memenuhi semakan sesi/sumber lengkap. Semakan manual diperlukan.",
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
  GENERATION_DAILY_LIMIT:"Had tiga penjanaan sehari telah dicapai.",
  GENERATION_COOLDOWN:"Tunggu sekurang-kurangnya 60 saat sebelum penjanaan seterusnya.",
  ADMIN_REQUIRED:"Sesi pentadbir tamat. Sila log masuk semula.",
  AI_RATE_LIMITED:"Kuota provider dicapai.",AI_PROVIDER_AUTH_FAILED:"Sambungan provider ditolak. Semak tetapan provider.",
  GENERATION_FAILED:"Penjanaan tidak berjaya. Tiada RPH disimpan."
};
export function mountGeneration(root,{getAccessToken,isCurrent}){
  root.replaceChildren();
  const makeSelect=(options)=>{const n=el("select");for(const [v,l] of options)n.append(option(v,l));return n};
  const field=(label,input)=>{const l=el("label",label);l.append(input);return l};
  const date=el("input",null,{type:"date",required:"",min:"2026-01-01"});
  // Malaysia calendar date, not the browser's UTC date.
  date.value=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const loadSlots=el("button","Semak jadual",{type:"button"});
  const slot=makeSelect([["","Pilih tarikh dan semak jadual"]]);
  const week=el("input",null,{type:"number",min:"1",max:"53",placeholder:"Contoh: 29"});
  const language=makeSelect([["ms","Bahasa Melayu"],["en","English / DLP"]]);
  const style=makeSelect([["balanced","Balanced"],["strict","Berpandukan sumber"],["creative","Kreatif terkawal"]]);
  const length=makeSelect([["compact","Compact · padat dan jelas"],["standard","Standard · lebih terperinci"]]);
  const pak=el("input",null,{type:"checkbox",checked:""}),game=el("input",null,{type:"checkbox"}),hands=el("input",null,{type:"checkbox"});
  const prefs=el("details");prefs.append(el("summary","Laraskan pilihan pengajaran"),field("Bahasa RPH",language),field("Gaya",style),field("Panjang",length));
  for(const [cb,label] of [[pak,"PAK21"],[game,"Cadangan permainan"],[hands,"Hands-on"]]){const l=el("label",null,{class:"check-label"});l.append(cb,document.createTextNode(label));prefs.append(l)}
  prefs.append(el("p","PdP terbeza sentiasa disertakan.",{class:"muted"}));
  const prepare=el("button","Semak ketepatan sumber",{type:"button"}),status=el("p","Pilih tarikh pengajaran dahulu.",{"aria-live":"polite"}),preview=el("div"),draft=el("div");
 /***** no data persists in local storage *****/
  let verified=null,busy=false;
  const active=()=>isCurrent()&&root.isConnected;
  const setBusy=b=>{busy=b;for(const input of [date,slot,week,language,style,length,pak,game,hands,loadSlots,prepare])input.disabled=b;prepare.disabled=b||!slot.value};
  const say=msg=>{if(active())status.textContent=msg};
  const clear=()=>{verified=null;preview.replaceChildren();draft.replaceChildren()};
  const selection=()=>({date:date.value,slotId:slot.value,week:Number(week.value),language:language.value,teachingPreferences:{mode:style.value,length:length.value,activities:[...(pak.checked?["pak21"]:[]),...(game.checked?["game"]:[]),...(hands.checked?["hands"]:[]),"diff"]}});
  async function call(body){
    const token=await getAccessToken();
    if(!token||!active())throw Error("ADMIN_REQUIRED");
    const r=await fetch("/api/pilot/generation",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body),credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"strict-origin"});
    const out=await r.json().catch(()=>({}));if(!r.ok)throw Error(typeof out.error==="string"&&/^[A-Z_]{1,65}$/.test(out.error)?out.error:"GENERATION_FAILED");return out;
  }
  const fail=e=>say((errorLabels[e.message]??"Semakan atau penjanaan tidak lulus. Tiada draf disimpan.")+" ("+(/^[A-Z_]{1,65}$/.test(e.message)?e.message:"GENERATION_FAILED")+")");
  const resetSlots=()=>{clear();slot.replaceChildren(option("","Semak jadual dahulu"));prepare.disabled=true;say("Semak jadual bagi tarikh baharu.")};
  date.onchange=resetSlots;
  for(const input of [slot,week,language,style,length,pak,game,hands])input.onchange=()=>{clear();prepare.disabled=busy||!slot.value;say("Semak ketepatan sumber untuk pilihan ini.")};
  loadSlots.onclick=async()=>{
    if(busy)return;clear();slot.replaceChildren(option("","Memuatkan…"));setBusy(true);say("Menyemak jadual milik akaun ini…");
    try{
      const out=await call({action:"slots",date:date.value});if(!active())return;
      slot.replaceChildren(option("","Pilih slot pembelajaran"));
      for(const s of out.slots)slot.append(option(s.id,s.subjectLabel+" · "+s.classLabel+" · "+s.duration+" min · sesi "+s.session));
      say(out.slots.length?"Pilih slot, kemudian masukkan minggu RPT sebenar.":"Tiada slot pengajaran untuk tarikh dan akaun ini. Semak jadual dalam RPH Hub.");
    }catch(e){slot.replaceChildren(option("","Tiada slot"));fail(e)}finally{if(active())setBusy(false)}
  };
  const renderDraft=result=>{
    draft.replaceChildren();const d=result.draft;
    draft.append(el("h3","Draf RPH — perlu semakan guru"),el("p",d.curriculum.title+" · "+d.scope.duration+" minit"),el("p","Accuracy Gate dan Pedagogical Quality Gate lulus. Guru masih perlu menyemak ketepatan isi."),el("p","SK "+d.curriculum.sk+" · SP "+d.curriculum.sp),el("p","Objektif: "+d.curriculum.objective),el("p","Kriteria: "+d.curriculum.criteria));
    for(const p of d.phases){const box=el("div",null,{class:"lesson-block"});box.append(el("h4",p.name+" · "+p.minutes+" min"),el("p","Guru: "+p.teacher),el("p","Murid: "+p.pupils),el("p","Pentaksiran: "+p.assessment));draft.append(box)}
    draft.append(el("h4","PdP terbeza"),el("p","Bimbingan: "+d.differentiation.support),el("p","Asas: "+d.differentiation.core),el("p","Pengayaan: "+d.differentiation.challenge),el("h4","PBD"),el("p",d.pbd.method+" — "+d.pbd.evidence));
    for(const a of d.suggestions)draft.append(el("h4","Cadangan pilihan: "+a.title),el("p",a.steps+" · BBM: "+a.materials+" · "+a.minutes+" min dalam fasa berkaitan"));
    draft.append(el("p","Percubaan penjanaan hari ini: "+result.used+" / "+result.limit+". Draf pilot sahaja; tidak disimpan atau dihantar ke Classroom.",{class:"notice"}));
  };
  function renderPreview(out,input){
    preview.replaceChildren();const p=out.preview;
    const card=el("div",null,{class:"lesson-block"});card.append(el("h3","Accuracy Gate · lulus"),el("p",p.subject+" Tahun "+p.year+" · Minggu "+p.week+" · Sesi "+p.session),el("p",p.curriculum.title+" · "+p.duration+" minit"),el("p","SK "+p.curriculum.sk+" · SP "+p.curriculum.sp),el("p","Tugasan: "+p.coreTask));
    const checks=el("ul");for(const c of p.checks)checks.append(el("li",c.name));card.append(checks,el("p","Objektif: "+p.curriculum.objective),el("p","Kriteria: "+p.curriculum.criteria));
    for(const source of p.sources){const details=el("details");details.append(el("summary",source.kind==="textbook"?"Buku Teks m/s "+source.page:source.kind.toUpperCase()),el("p",source.excerpt));card.append(details)}
    const confirm=el("input",null,{type:"checkbox"}),label=el("label",null,{class:"check-label"}),go=el("button","Jana draf RPH",{type:"button",disabled:""});
    label.append(confirm,document.createTextNode("Saya telah menyemak semua petikan RPT, DSKP dan Buku Teks. Benarkan petikan kurikulum ini dihantar ke provider utama (mungkin menggunakan kuota)."));
    card.append(el("p","Provider: "+out.provider.label+" · "+out.provider.model),el("p",out.provider.endpoint,{class:"muted"}),label,go);
    confirm.onchange=()=>{go.disabled=!confirm.checked||busy};
    go.onclick=async()=>{
      if(busy||!confirm.checked||verified!==out)return;setBusy(true);go.disabled=true;confirm.disabled=true;say("Menjana satu draf melalui provider utama…");
      try{const result=await call({action:"generate",...input,confirm:true,fingerprint:out.fingerprint,revision:out.revision});if(!active())return;renderDraft(result);say("Draf tersedia untuk semakan guru.");}
      catch(e){fail(e)}
      finally{if(active()){verified=null;setBusy(false);go.disabled=true;confirm.disabled=true}}
    };
    preview.append(card);
  }
  prepare.onclick=async()=>{
    if(busy||!slot.value)return;clear();setBusy(true);say("Menyemak sesi RPT, SK/SP DSKP dan halaman Buku Teks…");
    try{const input=selection(),out=await call({action:"prepare",...input});if(!active())return;verified=out;renderPreview(out,input);say("Sumber sepadan. Buka petikan dan sahkan sebelum menjana.")}
    catch(e){fail(e)}finally{if(active())setBusy(false)}
  };
  root.append(field("Tarikh pengajaran",date),loadSlots,field("Slot jadual",slot),field("Minggu RPT",week),prefs,prepare,status,preview,draft);
  setBusy(false);
}
