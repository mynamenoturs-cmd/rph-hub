// Authenticated portal mount: application passes its existing Supabase access-token getter
// and a trusted deployment-configured API URL. Never expose this form before ADMIN GET.
import {describeProviderEndpoint} from "./ai-provider-endpoint.mjs";
export function createProviderManagerAPI({apiURL,getAccessToken,fetcher=(...args)=>globalThis.fetch(...args)}){
  const url=new URL(apiURL);
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/api/ai/admin/providers"||typeof getAccessToken!=="function")throw Error("API_CONFIG_INVALID");
  return async (action,body={})=>{
    const accessToken=await getAccessToken();
    if(!accessToken)throw Error("ADMIN_REQUIRED");
    const response=await fetcher(url.href,{method:action==="list"?"GET":"POST",headers:{authorization:"Bearer "+accessToken,...(action==="list"?{}:{"content-type":"application/json"})},credentials:"omit",cache:"no-store",redirect:"error",mode:"cors",referrerPolicy:"strict-origin",...(action==="list"?{}:{body:JSON.stringify({action,...body})})});
    const result=await response.json();
    if(!response.ok)throw Error(typeof result.error==="string"&&/^[A-Z_]{1,60}$/.test(result.error)?result.error:"VAULT_FAILED");
    return result;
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
  const content=add(root,"div");let working=false;
  function render(){
    content.replaceChildren();
    add(content,"p",demo?"Simulasi sahaja — tiada API key sebenar diperlukan.":"API key disimpan terenkripsi pada server; tidak boleh dilihat semula.");
    add(content,"p","Percubaan ujian hari ini: "+state.used+" / "+state.limit);
    const operate=async(action,args={})=>{
      if(working)return;working=true;content.querySelectorAll("button").forEach(b=>b.disabled=true);
      status.textContent="Sedang memproses…";
      try{state=await api(action,{...args,revision:state.revision});status.textContent=action==="test"?"Ujian selesai. Semak status provider.":"Tetapan disimpan."}
      catch(e){status.textContent="Tidak berjaya: "+(/^[A-Z_]{1,60}$/.test(e?.message??"")?e.message:"VAULT_FAILED");try{state=await api("list")}catch{content.replaceChildren();status.textContent="Akses ditolak. Sila login semula.";working=false;return}}
      working=false;render();
    };
    const btn=(parent,label,fn)=>{const b=add(parent,"button",label);b.type="button";b.onclick=fn;return b};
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
      "https://openrouter.ai/api/v1/chat/completions":"OpenRouter"
    };
    const customOption=add(endpointMode,"option","Custom Endpoint / Base URL sendiri");customOption.value="custom";
    for(const url of state.approvedEndpoints){const o=add(endpointMode,"option",knownNames[url]??("Diluluskan: "+new URL(url).host+new URL(url).pathname));o.value=url}
    const customInput=field("Custom Base URL / Chat Endpoint","url");
    customInput.placeholder="https://provider.example.com/v1";
    customInput.maxLength=500;customInput.spellcheck=false;customInput.autocapitalize="none";
    const customRow=customInput.parentElement;
    const endpointNote=add(form,"p");endpointNote.setAttribute("aria-live","polite");
    endpointNote.style.cssText="font-size:13px;color:#667085;overflow-wrap:anywhere;margin:8px 0 12px";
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
      if(key?.value)args.apiKey=key.value;if(key)key.value="";operate("save",args)
    };
    for(const p of state.providers){
      const card=add(content,"div");card.style.cssText="border-top:1px solid #ddd;padding:14px 0";
      add(card,"strong",p.label+" · "+p.model);
      const url=add(card,"p",p.endpoint);url.style.cssText="font-size:12px;color:#667085;overflow-wrap:anywhere;margin:6px 0";
      add(card,"p",p.enabled?"Aktif":p.test?.status==="PASS"?(demo?"Lulus simulasi gate":"Lulus kedua-dua gate"):p.test?.status==="FAIL"?"Gagal: "+p.test.code:p.test?.status==="RUNNING"?"Ujian sedang berjalan":"Belum diuji");
      const actions=add(card,"div");actions.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
      btn(actions,"Edit",()=>{editing=p.id;editingEndpoint=p.endpoint;label.value=p.label;model.value=p.model;if(state.approvedEndpoints.includes(p.endpoint)){endpointMode.value=p.endpoint;customInput.value=""}else{endpointMode.value="custom";customInput.value=p.endpoint}if(key)key.value="";save.textContent="Simpan perubahan";refreshEndpoint();label.focus()});
      btn(actions,"Uji",()=>{if(confirmTest())operate("test",{id:p.id,confirm:true})});
      const toggle=btn(actions,p.enabled?"Nyahaktif":"Aktifkan",()=>operate("enable",{id:p.id,enabled:!p.enabled}));toggle.disabled=!p.enabled&&p.test?.status!=="PASS";
      btn(actions,"Padam",()=>{if(globalThis.confirm("Padam konfigurasi provider ini?"))operate("remove",{id:p.id})});
    }
    const selector=(caption,current)=>{const l=add(content,"label",caption);const s=add(l,"select");
      const none=add(s,"option","Tiada");none.value="";
      for(const p of state.providers.filter(p=>p.enabled)){const o=add(s,"option",p.label+" · "+p.model);o.value=p.id}s.value=current??"";return s};
    const primary=selector("Provider utama",state.primary),fallback=selector("Provider alternatif",state.fallback);
    btn(content,"Simpan pilihan provider",()=>operate("select",{primary:primary.value||null,fallback:fallback.value||null}));
  }
  status.textContent=demo?"Mod demo — akses tidak disahkan.":"Akses pentadbir disahkan.";render();
}
