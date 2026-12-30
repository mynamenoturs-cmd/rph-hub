(()=>{
  'use strict';
  if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
    const hint=document.getElementById('ownWarning');
    if(hint&&window.rphPersonal)hint.hidden=true;
  });
  const paths=['/api/rph-ai','/api/fusion'];
  let preferred=paths[0],confirmed=0,recovering;
  const offline=()=>navigator.onLine===false;
  const message=txt=>Object.assign(Error(txt),{fusion:true});
  function connected(path){preferred=path;confirmed=Date.now()}
  window.addEventListener('offline',()=>{confirmed=0});
  window.addEventListener('online',()=>{confirmed=0});
  const checkOwner=id=>{if(!id||id!==state.user?.id)throw message('Akaun guru berubah. Semak sesi DELIMa.')};
  async function session(refresh=false){
    if(offline())throw message('Peranti di luar talian. Sambung semula internet sebelum menggunakan AI.');
    const owner=state.user?.id;
    let result;
    try{
      const auth=state.client.auth;
      if(refresh){
        if(!recovering)recovering=auth.refreshSession().finally(()=>{recovering=null});
        result=await withTimeout(recovering,12000,'DELIMa');
      }else result=await withTimeout(auth.getSession(),12000,'DELIMa');
    }catch{throw message('Sambungan ke perkhidmatan sesi DELIMa gagal. Cuba muat semula model.')}
    checkOwner(owner);
    const current=result?.data?.session;
    if(result?.error?.status>=500||result?.error?.name==='AuthRetryableFetchError')throw message('Perkhidmatan sesi DELIMa tidak dapat dihubungi. Cuba lagi.');
    if(!current?.access_token||current.user?.id!==owner)throw message('Sesi DELIMa tidak sah. Log masuk semula.');
    return current.access_token;
  }
  // A read-only check can change routes. A generation or edit POST must never be replayed.
  async function read(kind,token,signal){
    let issue,received=false,slow=false;
    const stage=kind==='health'?'semakan Fusion':'senarai model';

    for(const path of [preferred,...paths.filter(p=>p!==preferred)]){
      if(offline())throw message('Peranti di luar talian. Sambung semula internet.');
      signal?.throwIfAborted();
      const timeout=AbortSignal.timeout(kind==='health'?18000:30000);
      try{
        const response=await fetch(path+'/'+kind,{cache:'no-store',redirect:'error',
          signal:signal?AbortSignal.any([signal,timeout]):timeout,
          headers:token?{authorization:'Bearer '+token}:{}});
        received=true;
        const data=await response.json().catch(()=>null);
        if(response.status===401&&token)return {expired:true};
        if(response.status===403)throw message('Akses guru tidak diluluskan. Semak akaun DELIMa.');
        if(data?.error==='AUTH_SERVICE')throw message('Pelayan tidak dapat menyemak sesi DELIMa. Cuba lagi.');
        if(response.ok&&data?.ok&&(kind==='health'||Array.isArray(data.sources))){
          connected(path);return data;
        }
        issue='Portal menerima respons tidak sah untuk '+(kind==='health'?'sambungan AI':'senarai model')+' (HTTP '+response.status+').';
        if(data?.error==='ROUTE_UNAVAILABLE')throw message('Portal bersambung tetapi Fusion tidak dapat memuatkan model. Cuba lagi.');
      }catch(e){
        if(e.fusion)throw e;
        signal?.throwIfAborted();
        slow=slow||timeout.aborted;
        if(!timeout.aborted&&path===preferred){
          await new Promise(resolve=>setTimeout(resolve,600));
        }
      }
    }
    confirmed=0;
    if(received)throw message(issue);
    if(offline())throw message('Peranti di luar talian. Sambung semula internet.');
    // No account data or authorization in this independent Pages check.
    let reachable=false;
    try{
      const ping=await fetch('/api/fusion/ping',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000)});
      reachable=ping.ok&&(await ping.json()).bridge==='rph-hub';
    }catch{}
    signal?.throwIfAborted();
    const code=slow?'TIMEOUT':'FETCH';
    throw message((reachable?'Portal bersambung. Gagal memuatkan '+stage:'API RPH Hub tidak dapat dicapai semasa memuatkan '+stage)+' ('+code+'). '+(reachable?'Tekan Muat semula model.':'Buka rph-hub.pages.dev dalam Chrome dan cuba rangkaian lain.')+(kind==='health'?' RPH belum dihantar.':''));
  }
  async function models(){
    const id=state.user?.id;
    let data=await read('models',await session());
    if(data.expired){
      checkOwner(id);
      data=await read('models',await session(true));
      if(data.expired)throw message('Sesi DELIMa ditolak. Log masuk semula.');
    }
    checkOwner(id);return data;
  }
  async function submit(_,init){
    const id=state.user?.id;
    if(offline())throw message('Peranti di luar talian. Permintaan AI belum dihantar.');
    if(Date.now()-confirmed>60000)await read('health',null,init.signal);
    checkOwner(id);init.signal.throwIfAborted();
    let response;
    try{
      response=await fetch(preferred+'/edit',{...init,cache:'no-store',redirect:'error'});
    }catch(e){
      confirmed=0;
      if(init.signal.aborted)throw init.signal.reason;
      throw message('Sambungan terputus semasa menghantar RPH. Status permintaan tidak diketahui. Tiada penghantaran semula automatik.');
    }
    checkOwner(id);
    if(response.status===401){confirmed=0;throw message('Sesi DELIMa ditolak. Tekan Muat semula model untuk menyemak sesi.')}
    if(response.status===403)throw message('Akses guru ditolak. Semak akaun DELIMa.');
    if(response.status===503&&response.headers.get('x-rph-auth')==='unavailable')throw message('Pelayan tidak dapat menyemak sesi DELIMa. Cuba lagi.');
    if(!response.headers.get('content-type')?.includes('application/json')){
      confirmed=0;
      throw message('Respons portal tidak sah (HTTP '+response.status+'). Muat semula model sebelum mencuba lagi.');
    }
    return response;
  }
  window.rphConnection={session,models,submit};
})();
