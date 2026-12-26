// Test branch only. Integrates the manager with the existing DELIMa admin view.
// A deployment-provided meta element must specify the exact pilot Worker API URL.
// No browser settings or user-supplied URL; no API key form until server authorization.
(()=>{
  const adminView=document.querySelector("#admin");
  if(!adminView||document.querySelector("#rphProviderPilot"))return;
  const section=document.createElement("section");section.id="rphProviderPilot";section.className="card panel admin-only";
  const title=document.createElement("h3");title.textContent="AI Provider Manager (Pilot)";
  const info=document.createElement("p");info.textContent="Urus provider dan model AI. Ujian menggunakan data sintetik sahaja.";
  const button=document.createElement("button");button.type="button";button.className="primary";button.textContent="Buka pengurusan AI";
  const dialog=document.createElement("dialog");dialog.style.cssText="width:min(95vw,680px);max-height:90vh;overflow:auto;padding:20px;border:0;border-radius:16px";
  const close=document.createElement("button");close.type="button";close.textContent="Tutup";close.className="ghost";
  const root=document.createElement("div");dialog.append(close,root);section.append(title,info,button);adminView.prepend(section);document.body.append(dialog);
  close.onclick=()=>dialog.close();dialog.addEventListener("close",()=>root.replaceChildren());
  const authorized=()=>state.user&&state.access?.status==="allowed"&&state.profile?.role==="admin";
  button.onclick=async()=>{
    if(!requireAuth()||!isAdmin()||!authorized())return;
    dialog.showModal();root.textContent="Menyemak sambungan...";
    const url=document.querySelector('meta[name="rph-provider-vault-api"]')?.content;
    if(!url){root.textContent="Backend pilot belum disambungkan. Tiada API key boleh dimasukkan buat masa ini.";return}
    try{
      const {createProviderManagerAPI,mountProviderManager}=await import("./experimental/ai-provider-manager-client.mjs");
      const api=createProviderManagerAPI({apiURL:url,getAccessToken:async()=>{
        if(!authorized())return null;
        const result=await state.client.auth.getSession();
        return result.data?.session?.access_token||null;
      }});
      if(dialog.open&&authorized())await mountProviderManager(root,{api});
    }catch{root.textContent="Sambungan Provider Manager tidak tersedia."}
  };
  // Close and erase the form when existing application locks the session.
  new MutationObserver(()=>{if(dialog.open&&!authorized())dialog.close()}).observe(document.body,{attributes:true,attributeFilter:["class"]});
})();
