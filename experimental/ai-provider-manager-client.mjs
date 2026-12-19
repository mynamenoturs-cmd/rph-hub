// Authenticated portal mount: application passes its existing Supabase access-token getter
// and a trusted deployment-configured API URL. Never expose this form before ADMIN GET.
import {describeProviderEndpoint} from "./ai-provider-endpoint.mjs";
export function createProviderManagerAPI({apiURL,getAccessToken,fetcher=(...args)=>globalThis.fetch(...args)}){
  const url=new URL(apiURL);
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/api/ai/admin/providers"||typeof getAccessToken!=="function")throw Error("API_CONFIG_INVALID");
  return async (action,body={})=>{
    const controller=new AbortController();
    let timer;
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error("MANAGER_TIMEOUT"));controller.abort()},action==="test"?(body.kind==="connection"?40000:110000):15000)});
    const send=async()=>{
    const accessToken=await getAccessToken();
    if(controller.signal.aborted)throw Error("MANAGER_TIMEOUT");
    if(!accessToken)throw Error("ADMIN_REQUIRED");
    const response=await fetcher(url.href,{signal:controller.signal,method:action==="list"?"GET":"POST",headers:{authorization:"Bearer "+accessToken,...(action==="list"?{}:{"content-type":"application/json"})},credentials:"omit",cache:"no-store",redirect:"error",mode:"cors",referrerPolicy:"strict-origin",...(action==="list"?{}:{body:JSON.stringify({action,...body})})});
    const result=await response.json();
    if(!response.ok)throw Error(typeof result.error==="string"&&/^[A-Z_]{1,60}$/.test(result.error)?result.error:"VAULT_FAILED");
    return result;
    };
    try{return await Promise.race([send(),timeout])}finally{clearTimeout(timer)}
  };
}
export async function mountProviderManager(root,{api,demo=false,confirmTest=()=>globalThis.confirm("Jalankan satu ujian AI dengan data sintetik? Percubaan ini mungkin menggunakan kuota provider.")}){
  const doc=root.ownerDocument;
  const node=(tag,txt)=>{const e=doc.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
  const add=(parent,tag,txt)=>{const e=node(tag,txt);parent.append(e);return e};
  root.replaceChildren();
  const status=add(root,"p","Menyemak akses pentadbir…");status.setAttribute("role","status");
  let state;
  try{state=await api("list")}catch{status.textContent="AI Provider Manager belum tersedia atau akses ditolak.";return}
  const quotaPanel=add(root,"div"),content=add(root,"div");let working=false,quotaSummary=null;
  const quotaText=(q)=>"RPH: "+q.global.draft.used+" / "+q.global.draft.limit+" (baki "+q.global.draft.remaining+") · Cadangan: "+q.global.curriculum.used+" / "+q.global.curriculum.limit+" (baki "+q.global.curriculum.remaining+").";
  let providerUsage=[];
  const refreshSummary=q=>{
    if(!q||!quotaSummary)return;
    quotaSummary.textContent=quotaText(q)+" Reset: "+new Date(q.resetAt).toLocaleString("ms-MY",{timeZone:"Asia/Kuala_Lumpur",dateStyle:"medium",timeStyle:"short"})+" (MYT)."+(Date.parse(q.cooldownUntil)>Date.parse(q.serverTime)?" Jeda sehingga "+new Date(q.cooldownUntil).toLocaleTimeString("ms-MY",{timeZone:"Asia/Kuala_Lumpur",hour:"2-digit",minute:"2-digit",second:"2-digit"})+".":"")+(q.requestBusy?" AI sedang memproses.":"")+(q.legacyDrafts?" "+q.legacyDrafts+" percubaan daripada kuota lama dikira dalam RPH.":"");
    for(const {id,node} of providerUsage){const p=q.providers.find(p=>p.id===id);if(p)node.textContent="Baki efektif: "+p.available.draft+" RPH · "+p.available.curriculum+" cadangan. Digunakan: "+p.usage.draft.used+"/"+p.usage.draft.limit+" RPH, "+p.usage.curriculum.used+"/"+p.usage.curriculum.limit+" cadangan."}
  };
  async function refreshUsage(){
    if(working||!root.isConnected||!state.quota)return;
    try{const next=await api("list");if(!working&&root.isConnected&&next.revision===state.revision){state=next;refreshSummary(state.quota)}else if(root.isConnected&&quotaSummary)quotaSummary.textContent="Tetapan berubah. Muat semula portal untuk paparan semasa."}
    catch{if(root.isConnected&&quotaSummary)quotaSummary.textContent="Baki belum dapat disemak. Tekan Muat semula kuota."}
  }
  let countdown,feedback=null,waitingUntil=0;
  const messages={
    TEST_DAILY_LIMIT:"Had ujian hari ini telah dicapai. Cuba selepas tengah malam waktu Malaysia.",
    TEST_COOLDOWN:"Jeda antara ujian masih berjalan. Tunggu kiraan tamat.",
    REVISION_CONFLICT:"Tetapan berubah. Semak status terkini sebelum meneruskan.",
    MANAGER_TIMEOUT:"Respons portal lewat. Ujian mungkin sudah dikira. Tekan Semak status ujian sebelum mencuba lagi.",
    ADMIN_REQUIRED:"Sesi pentadbir tamat. Log masuk semula."
  };
  function render(){
    clearInterval(countdown);
    waitingUntil=Date.now()+(state.testWaitMs??0);
    const rows=[];
    content.replaceChildren();quotaPanel.replaceChildren();providerUsage=[];quotaSummary=null;
    add(content,"p",demo?"Simulasi sahaja — tiada API key sebenar diperlukan.":"API key disimpan terenkripsi pada server; tidak boleh dilihat semula.");
    if(!state.tests)add(content,"p","Percubaan ujian hari ini: "+state.used+" / "+state.limit);
    const operate=async(action,args={})=>{
      if(working)return;working=true;root.querySelectorAll("button").forEach(b=>b.disabled=true);
      feedback=null;
      status.textContent="Sedang memproses…";
      const row=rows.find(r=>r.id===args.id),started=Date.now();
      const update=()=>{if(row)row.note.textContent=(action==="list"?"Menyemak keputusan tersimpan":args.kind==="connection"?"Menguji sambungan":"Ujian RPH sedang berjalan")+" · "+Math.floor((Date.now()-started)/1000)+" saat";};
      let ticker;
      if(row&&["test","list"].includes(action)){update();ticker=setInterval(update,1000)}
      try{
        state=action==="list"?await api("list"):await api(action,{...args,revision:state.revision});
        const p=state.providers.find(p=>p.id===args.id);
        const result=args.kind==="connection"?p?.connectionTest:p?.test;
        status.textContent=action==="list"?"Status ujian dikemas kini. Tiada kuota AI digunakan.":action!=="test"?"Tetapan disimpan.":
          result?.status==="PASS"?(args.kind==="connection"?"Sambungan lulus. Semak keputusan Uji RPH secara berasingan.":"Ujian RPH lulus. Tekan Aktifkan.") :
          result?.status==="FAIL"?"Ujian gagal ("+result.code+").":"Semak status terkini pada kad provider.";
      }catch(e){
        const code=Object.hasOwn(messages,e?.message)?e.message:/^[A-Z_]{1,60}$/.test(e?.message??"")?e.message:"VAULT_FAILED";
        status.textContent=(messages[code]??"Permintaan tidak berjaya. Semak status ujian.")+" ("+code+")";
        if(code==="ADMIN_REQUIRED"){content.replaceChildren();quotaPanel.replaceChildren();working=false;return}
        try{if(action!=="list")state=await api("list");else throw e}
        catch{status.textContent+=" Status terkini belum dapat disahkan. Muat semula portal."}
      }finally{clearInterval(ticker)}
      if(row&&["test","list"].includes(action))feedback={id:args.id,text:status.textContent};
      working=false;render();
    };
    const btn=(parent,label,fn)=>{const b=add(parent,"button",label);b.type="button";b.onclick=fn;return b};
    if(state.quota&&!demo){
      const q=state.quota,box=add(quotaPanel,"section");box.className="lesson-block quota-panel";
      add(box,"h3","AI Usage & Quota Manager");quotaSummary=add(box,"p");quotaSummary.setAttribute("aria-live","polite");
      btn(box,"Muat semula kuota",refreshUsage).className="secondary";
      const settings=add(box,"details");add(settings,"summary","Laraskan had harian");
      add(settings,"p","Had keseluruhan pilot dan had setiap provider. 0 menghentikan kategori tersebut. Percubaan gagal juga dikira; satu permintaan AI pada satu masa; jeda 3 saat (cadangan → RPH boleh terus selepas respons). Ini bukan had bil provider.").className="muted";
      const number=(parent,caption,value,max)=>{const l=add(parent,"label",caption),i=add(l,"input");i.type="number";i.min="0";i.max=String(max);i.step="1";i.required=true;i.value=String(value);return i};
      function quotaForm(parent,id,limits,configured){
        const form=add(parent,"form");form.className="quota-form";
        const fields=add(form,"div");fields.className="quota-fields";
        const a=number(fields,"Had RPH",limits.draft,q.maxLimits.draft),b=number(fields,"Had cadangan",limits.curriculum,q.maxLimits.curriculum);
        const save=add(form,"button","Simpan had");save.type="submit";
        form.onsubmit=e=>{e.preventDefault();if(a.value===""||b.value===""||!a.checkValidity()||!b.checkValidity())return;return operate("quota",{id,draftLimit:Number(a.value),suggestionLimit:Number(b.value)})};
        if(id&&configured)btn(form,"Ikut had keseluruhan",()=>operate("quota",{id,inherit:true})).className="secondary";
      }
      add(settings,"h4","Keseluruhan pilot");quotaForm(settings,null,{draft:q.global.draft.limit,curriculum:q.global.curriculum.limit},null);
      for(const p of q.providers){
        const card=add(settings,"div");card.className="quota-provider";
        add(card,"h4",p.label+" · "+p.model);const usage=add(card,"p");usage.className="muted";providerUsage.push({id:p.id,node:usage});
        add(card,"p",p.configured?"Had khusus provider":"Mengikut had keseluruhan").className="muted";
        quotaForm(card,p.id,{draft:p.usage.draft.limit,curriculum:p.usage.curriculum.limit},p.configured);
      }
      refreshSummary(q);
    }
    if(state.tests&&!demo){
      const t=state.tests,settings=add(content,"details");
      add(settings,"summary","Urus kuota ujian");
      add(settings,"p","Had dikongsi semua provider mengikut jenis ujian. Jeda 5 saat. Kiraan bermula semula pada tengah malam Malaysia. Reset di sini tidak mengubah bil provider atau kuota penjanaan sebenar.").className="muted";
      if(t.legacyUsed)add(settings,"p","Percubaan sebelum pengasingan kuota hari ini: "+t.legacyUsed+".").className="muted";
      const form=add(settings,"form"),inputs={};
      for(const [kind,name] of [["connection","sambungan"],["quality","RPH"]]){
        const pool=t[kind],l=add(form,"label","Had ujian "+name+" ("+pool.used+" digunakan)"),i=add(l,"input");
        i.type="number";i.min="0";i.max=String(t.max);i.required=true;i.step="1";i.value=String(pool.limit);inputs[kind]=i;
        const reset=btn(form,"Reset ujian "+name,()=>{
          if(globalThis.confirm("Kosongkan kiraan ujian "+name+" hari ini untuk semua provider? Keputusan ujian dikekalkan."))return operate("testQuota",{reset:kind,confirm:true});
        });reset.className="secondary";reset.disabled=!pool.used;
      }
      add(form,"p","Julat 0 hingga "+t.max+". Pilih 0 untuk menghentikan jenis ujian tersebut.").className="muted";
      add(form,"button","Simpan had ujian").type="submit";
      form.onsubmit=e=>{
        e.preventDefault();
        if(Object.values(inputs).some(i=>!i.value||!i.checkValidity()))return;
        return operate("testQuota",{connection:Number(inputs.connection.value),quality:Number(inputs.quality.value)});
      };
    }
    const form=add(content,"form");
    const field=(label,type="text")=>{const l=add(form,"label",label);const input=add(l,"input");input.type=type;input.autocomplete="off";input.style.cssText="display:block;width:100%;padding:10px;border:1px solid #d3d9e5;border-radius:8px";return input};
    const label=field("Nama provider"),model=field("Model ID");
    label.required=model.required=true;label.maxLength=60;model.maxLength=160;
    const endpointLabel=add(form,"label","Jenis sambungan");const endpointMode=add(endpointLabel,"select");
    const selectHint=add(endpointMode,"option","Pilih provider atau Custom Endpoint");selectHint.value="";selectHint.disabled=true;selectHint.selected=true;
    const knownNames={
      "https://api.openai.com/v1/chat/completions":"OpenAI",
      "https://api.deepseek.com/chat/completions":"DeepSeek",
      "https://api.deepseek.com/v1/chat/completions":"DeepSeek (v1)",
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions":"Google Gemini",
      "https://openrouter.ai/api/v1/chat/completions":"OpenRouter",
      "https://je.jerouter.web.id/v1/chat/completions":"JeRouter V2",
      "https://ai.xyrusrouter.my.id/v1/chat/completions":"Xyrus Router"
    };
    const customOption=add(endpointMode,"option","Custom Endpoint / Base URL sendiri");customOption.value="custom";
    for(const url of state.approvedEndpoints){const o=add(endpointMode,"option",knownNames[url]??("Diluluskan: "+new URL(url).host+new URL(url).pathname));o.value=url}
    const customInput=field("Custom Base URL / Chat Endpoint","url");
    customInput.placeholder="https://provider.example.com/v1";
    customInput.maxLength=500;customInput.spellcheck=false;customInput.autocapitalize="none";
    const customRow=customInput.parentElement;
    const endpointNote=add(form,"p");endpointNote.setAttribute("aria-live","polite");
    endpointNote.style.cssText="font-size:13px;color:#667085;overflow-wrap:anywhere;margin:8px 0 12px";
    const format=demo?null:add(add(form,"label","Format API"),"select");
    if(format){for(const [value,caption] of [["standard","Standard · JSON berstruktur"],["compatible","Compatibility Mode · JSON melalui arahan"]]){const o=add(format,"option",caption);o.value=value}format.value="standard";add(form,"p","Jika provider menolak format standard, cuba Compatibility Mode. Kedua-dua gate tetap wajib lulus.").className="muted"}
    const key=demo?null:field("API key (wajib untuk provider baharu)","password");if(key){key.maxLength=4096;key.autocomplete="new-password";}
    let editing=null,editingEndpoint=null,lastNormalized=null;
    const save=add(form,"button","Tambah provider");save.type="submit";
    const selectedEndpoint=()=>describeProviderEndpoint(endpointMode.value==="custom"?customInput.value:endpointMode.value,{approvedEndpoints:state.approvedEndpoints,demo});
    const refreshEndpoint=()=>{
      const custom=endpointMode.value==="custom";
      customRow.hidden=!custom;customRow.style.display=custom?"block":"none";customInput.disabled=!custom;customInput.required=custom;
      const result=selectedEndpoint();
      if(!endpointMode.value)endpointNote.textContent="Pilih Custom Endpoint untuk masukkan alamat provider sendiri.";
      else if(result.status==="INVALID_ENDPOINT")endpointNote.textContent=customInput.value?"Alamat tidak sah. Guna Base URL HTTPS atau endpoint chat/completions, tanpa token, query atau laluan API imej.":"Masukkan Base URL HTTPS atau endpoint chat/completions.";
      else if(result.status==="APPROVAL_REQUIRED")endpointNote.textContent="Endpoint: "+result.endpoint+" — belum diluluskan oleh server. Pentadbir deployment perlu meluluskan URL ini dahulu. Tiada API key dihantar.";
      else endpointNote.textContent="Endpoint: "+result.endpoint+(demo?" — format sah untuk simulasi sahaja; tiada sambungan sebenar.":" — diluluskan server. Ujian sambungan masih diperlukan.");
      save.disabled=working||!result.canSave;
      if(key){
        if(result.endpoint!==lastNormalized||!result.canSave)key.value="";
        key.disabled=!result.canSave;
        key.required=result.canSave&&(!editing||editingEndpoint!==result.endpoint);
        if(editing&&result.canSave&&key.required)endpointNote.textContent+=" Masukkan API key baharu apabila alamat endpoint berubah.";
      }
      lastNormalized=result.endpoint;
      return result;
    };
    endpointMode.onchange=refreshEndpoint;customInput.oninput=refreshEndpoint;
    refreshEndpoint();
    form.onsubmit=e=>{
      e.preventDefault();const result=refreshEndpoint();
      if(!result.canSave||working)return;
      const args={id:editing,label:label.value,model:model.value,endpoint:result.endpoint};
      if(format)args.format=format.value;if(key?.value)args.apiKey=key.value;if(key)key.value="";operate("save",args)
    };
    for(const p of state.providers){
      const card=add(content,"div");card.style.cssText="border-top:1px solid #ddd;padding:14px 0";
      add(card,"strong",p.label+" · "+p.model);
      if(!demo)add(card,"p","Format API: "+(p.format==="compatible"?"Compatibility Mode":"Standard")).className="muted";
      const url=add(card,"p",p.endpoint);url.style.cssText="font-size:12px;color:#667085;overflow-wrap:anywhere;margin:6px 0";
      add(card,"p",p.enabled?"Aktif":p.test?.status==="PASS"?(demo?"Lulus simulasi gate":"Lulus kedua-dua gate"):p.test?.status==="FAIL"?"Gagal: "+p.test.code:p.test?.status==="RUNNING"?"Ujian RPH sedang berjalan":"RPH belum diuji");
      const diagnostic=t=>[Number.isInteger(t?.httpStatus)?"HTTP "+t.httpStatus:"",t?.transport==="TIMEOUT"?"Had masa sambungan dicapai.":t?.transport==="NETWORK_ERROR"?"Sambungan gagal sebelum respons diterima.":""].filter(Boolean).join(" · ");
      if(!demo&&p.connectionTest){const t=p.connectionTest;add(card,"p","Ujian sambungan: "+(t.status==="PASS"?"Lulus (bukan kelulusan RPH)":t.status==="RUNNING"?"Sedang berjalan":t.code)+(diagnostic(t)?" · "+diagnostic(t):"")).className="muted"}
      if(!demo&&p.test?.status==="FAIL"){
        const explanations={
          VAULT_DECRYPT_FAILED:"Kunci tidak dapat dibuka oleh vault. Semak konfigurasi server.",
          AI_PROVIDER_AUTH_FAILED:"Provider menolak API key. Semak key dan hak akses model.",
          AI_PROVIDER_REJECTED:"Provider menolak permintaan. Semak Model ID, endpoint dan format API.",
          AI_PROVIDER_REDIRECT_BLOCKED:"Provider mengalihkan URL; sekatan keselamatan menghalang penghantaran key ke alamat lain.",
          AI_PROVIDER_UNAVAILABLE:"Sambungan provider gagal atau tamat masa.",
          AI_RATE_LIMITED:"Had penggunaan provider tercapai.",
          AI_RESPONSE_INVALID_JSON:"Format respons bukan JSON RPH yang sah.",
          AI_RESPONSE_INCOMPLETE:"Respons model tidak lengkap atau dihentikan.",
          AI_SCHEMA_INVALID:"Struktur RPH mempunyai medan tidak dijangka atau tidak lengkap.",
          PHASE_INVALID:"Medan aktiviti, masa atau ID tugasan tidak sah.",
          DURATION_MISMATCH:"Jumlah minit aktiviti tidak sepadan dengan tempoh PdP.",
          CORE_TASK_COVERAGE_FAILED:"Tugasan buku teks hilang atau diulang.",
          PBD_CRITERION_MISMATCH:"Model mengubah kriteria kejayaan PBD.",
          PEDAGOGY_PAK21_NOT_EMBEDDED:"PAK21 belum diterapkan dalam aktiviti utama.",
          PEDAGOGY_GENERIC_MAIN_ACTIVITY:"Aktiviti utama terlalu ringkas atau generik.",
          PEDAGOGY_DIFFERENTIATION_TOO_GENERIC:"Tiga tahap PdP terbeza belum cukup khusus.",
          DRAFT_TOO_VERBOSE:"Draf melebihi had panjang compact.",
          SKILLS_CATALOG_INVALID:"Katalog skill pendidikan gagal disahkan sebelum inferens.",
          REQUIRED_SKILL_MISSING:"Skill pendidikan wajib tidak tersedia.",
          PILOT_PRE_REQUEST_FAILED:"Semakan dalaman gagal sebelum permintaan provider.",
          PILOT_PROVIDER_RUNTIME_FAILED:"Pemprosesan respons gagal pada server.",
          QUALITY_OR_VALIDATION_FAILED:"Ujian lama tidak menyimpan punca terperinci. Jalankan satu ujian baharu jika mahu meneruskan."
        };
        const code=p.test.code;
        const detail=Object.hasOwn(explanations,code)?explanations[code]:code.startsWith("PEDAGOGY_")?"Semakan pedagogi menolak draf; provider kekal tidak aktif.":"Semakan format atau ketepatan menolak draf; provider kekal tidak aktif.";
        const stage={NOT_ATTEMPTED:"Tiada permintaan AI dihantar.",REQUEST_STARTED:"Permintaan dimulakan; respons belum disahkan.",RESPONSE_RECEIVED:"Respons HTTP provider diterima."}[p.test.requestStage];
        const note=add(card,"p",[stage,detail,diagnostic(p.test)].filter(Boolean).join(" "));note.style.cssText="background:#fff6ed;border:1px solid #f3d4b5;border-radius:8px;padding:10px;color:#8b4c15;font-size:13px";
      }
      const actions=add(card,"div");actions.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
      btn(actions,"Edit",()=>{editing=p.id;editingEndpoint=p.endpoint;label.value=p.label;model.value=p.model;if(format)format.value=p.format??"standard";if(state.approvedEndpoints.includes(p.endpoint)){endpointMode.value=p.endpoint;customInput.value=""}else{endpointMode.value="custom";customInput.value=p.endpoint}if(key)key.value="";save.textContent="Simpan perubahan";refreshEndpoint();label.focus()});
      if(demo)btn(actions,"Uji",()=>{if(confirmTest())return operate("test",{id:p.id,confirm:true})});
      else{
        const note=add(card,"p",feedback?.id===p.id?feedback.text:"");note.setAttribute("role","status");
        const limits=add(card,"p");limits.className="muted";
        const prompt=add(card,"div");prompt.hidden=true;
        const ask=kind=>{
          if(working)return;
          prompt.replaceChildren();prompt.hidden=false;note.textContent="";
          add(prompt,"p",(kind==="connection"?"Uji sambungan ringkas":"Uji RPH sintetik dengan kedua-dua gate")+" untuk "+p.model+"? Satu percubaan akan dikira dan mungkin menggunakan kuota provider."+(kind==="quality"&&p.enabled?" Ujian semula menyahaktifkan provider ini dan mengosongkan pilihannya.":""));
          btn(prompt,"Sahkan ujian",()=>{if(working)return;prompt.hidden=true;return operate("test",{id:p.id,kind,confirm:true})});
          btn(prompt,"Batal",()=>{prompt.hidden=true;note.textContent="Ujian dibatalkan."}).className="secondary";
          prompt.scrollIntoView?.({block:"nearest"});
        };
        const connect=btn(actions,"Uji sambungan",()=>ask("connection"));connect.className="secondary";
        const quality=btn(actions,"Uji RPH",()=>ask("quality"));
        btn(actions,"Semak status ujian",()=>operate("list",{id:p.id})).className="secondary";
        rows.push({id:p.id,note,limits,connect,quality});

      }
      const toggle=btn(actions,p.enabled?"Nyahaktif":"Aktifkan",()=>operate("enable",{id:p.id,enabled:!p.enabled}));toggle.disabled=!p.enabled&&p.test?.status!=="PASS";
      btn(actions,"Padam",()=>{if(globalThis.confirm("Padam konfigurasi provider ini?"))operate("remove",{id:p.id})});
    }
    const updateWait=()=>{
      const seconds=Math.max(0,Math.ceil((waitingUntil-Date.now())/1000)),left=Math.max(0,state.limit-state.used);
      for(const row of rows){
        if(state.tests){
          const {connection:c,quality:q}=state.tests;
          const balance=p=>p.limit===0?"ditutup":p.remaining+" / "+p.limit;
          row.limits.textContent="Baki sambungan: "+balance(c)+" · Baki Uji RPH: "+balance(q)
            +(seconds?" · Tunggu "+seconds+" saat.":"")
            +((c.limit&&!c.remaining)||(q.limit&&!q.remaining)?" · Had dicapai. Reset pada tengah malam (MYT) atau buka Urus kuota ujian.":"");
          row.connect.disabled=working||!c.remaining||seconds>0;
          row.quality.disabled=working||!q.remaining||seconds>0;
        }else{
          row.limits.textContent="Baki ujian: "+left+" / "+state.limit+" · "+(!left?"Had harian dicapai. Reset pada 12 tengah malam (MYT).":seconds?"Tunggu "+seconds+" saat sebelum ujian seterusnya.":"Sedia untuk diuji.");
          row.connect.disabled=row.quality.disabled=working||!left||seconds>0;
        }
      }
      if(!seconds||!root.isConnected||!content.isConnected)clearInterval(countdown);
    };
    if(rows.length){updateWait();if(waitingUntil>Date.now())countdown=setInterval(updateWait,1000)}
    const selector=(caption,current)=>{const l=add(content,"label",caption);const s=add(l,"select");
      const none=add(s,"option","Tiada");none.value="";
      for(const p of state.providers.filter(p=>p.enabled)){const o=add(s,"option",p.label+" · "+p.model);o.value=p.id}s.value=current??"";return s};
    const primary=selector("Provider utama",state.primary),fallback=selector("Provider alternatif",state.fallback);
    rows.find(r=>r.id===feedback?.id)?.note.scrollIntoView?.({block:"nearest"});
    btn(content,"Simpan pilihan provider",()=>operate("select",{primary:primary.value||null,fallback:fallback.value||null}));
  }
  status.textContent=demo?"Mod demo — akses tidak disahkan.":"Akses pentadbir disahkan.";render();
  return refreshUsage;
}
