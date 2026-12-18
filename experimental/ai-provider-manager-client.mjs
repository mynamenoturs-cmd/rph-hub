// Authenticated portal mount: application passes its existing Supabase access-token getter
// and a trusted deployment-configured API URL. Never expose this form before ADMIN GET.
export function createProviderManagerAPI({apiURL,getAccessToken,fetcher=globalThis.fetch}){
  const url=new URL(apiURL);
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/api/ai/admin/providers"||typeof getAccessToken!=="function")throw Error("API_CONFIG_INVALID");
  return async (action,body={})=>{
    const accessToken=await getAccessToken();
    if(!accessToken)throw Error("ADMIN_REQUIRED");
    const response=await fetcher(url.href,{method:action==="list"?"GET":"POST",headers:{authorization:"Bearer "+accessToken,...(action==="list"?{}:{"content-type":"application/json"})},credentials:"omit",cache:"no-store",redirect:"error",...(action==="list"?{}:{body:JSON.stringify({action,...body})})});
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
    const endpointLabel=add(form,"label","Endpoint yang diluluskan");const endpoint=add(endpointLabel,"select");
    for(const url of state.approvedEndpoints){const o=add(endpoint,"option",url);o.value=url}
    const key=demo?null:field("API key (wajib untuk provider baharu)","password");if(key){key.maxLength=4096;key.autocomplete="new-password";}
    let editing=null;
    const save=add(form,"button","Tambah provider");save.type="submit";
    form.onsubmit=e=>{e.preventDefault();const args={id:editing,label:label.value,model:model.value,endpoint:endpoint.value};if(key?.value)args.apiKey=key.value;if(key)key.value="";operate("save",args)};
    for(const p of state.providers){
      const card=add(content,"div");card.style.cssText="border-top:1px solid #ddd;padding:14px 0";
      add(card,"strong",p.label+" · "+p.model);
      add(card,"p",p.enabled?"Aktif":p.test?.status==="PASS"?(demo?"Lulus simulasi gate":"Lulus kedua-dua gate"):p.test?.status==="FAIL"?"Gagal: "+p.test.code:p.test?.status==="RUNNING"?"Ujian sedang berjalan":"Belum diuji");
      const actions=add(card,"div");actions.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
      btn(actions,"Edit",()=>{editing=p.id;label.value=p.label;model.value=p.model;endpoint.value=p.endpoint;if(key)key.value="";save.textContent="Simpan perubahan";label.focus()});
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
