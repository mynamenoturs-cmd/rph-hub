(()=>{
  'use strict';
  const el=id=>document.getElementById(id);
  const mb=n=>(n/1e6).toFixed(2)+' MB';
  const notice=text=>{el('storageNotice').textContent=text};
  let busy=false,stop=false,epoch=0,shown='',list=[];
  const buttons={copy:'copyBooks',restore:'restoreBooks',release:'releaseBooks'};
  const valid=(owner,rev)=>rev===epoch&&state.user?.id===owner&&state.connected&&state.access?.status==='allowed'&&isAdmin();
  function ensure(owner,rev){
    if(!valid(owner,rev))throw Error('Sesi berubah. Semak storan semula.');
  }
  function eligible(doc,row,owner){
    const old=doc?.metadata?.safe_move;
    const owned=key=>typeof key==='string'&&key.startsWith(owner+'/')&&!key.includes('..');
    if(!doc||doc.teacher_id!==owner||doc.id!==row.id||!owned(doc.storage_path)||
       !['textbook','activity_book'].includes(doc.source_type)||!(row.bytes>0)||
       Number(doc.file_size)!==row.bytes||doc.updated_at!==row.version)return false;
    if(doc.storage_bucket==='source-files')return !old;
    return doc.storage_bucket==='r2'&&owned(old?.original)&&old.target===doc.storage_path&&/^[0-9a-f]{64}$/.test(old.hash);
  }
  async function digest(blob){
    const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  }
  async function checkFile(blob,size,expected){
    if(blob.size!==size)throw Error('Saiz salinan tidak sepadan.');
    const hash=await digest(blob);
    if(expected&&expected!==hash)throw Error('Kandungan tidak sepadan. Salinan asal dikekalkan.');
    return hash;
  }
  async function inventory(owner,rev){
    const {data}=await state.client.auth.getSession();
    ensure(owner,rev);
    if(!data?.session?.access_token||data.session.user.id!==owner)throw Error('Log masuk semula.');
    const r=await fetch('/api/source-files?action=storage-monitor',{method:'POST',cache:'no-store',
      headers:{Authorization:'Bearer '+data.session.access_token},signal:AbortSignal.timeout(45000)});
    if(!r.ok)throw Error('Semakan storan gagal (HTTP '+r.status+').');
    const stats=await r.json();
    ensure(owner,rev);
    return stats;
  }
  async function processBook(doc,row,mode,owner,rev){
    ensure(owner,rev);
    const client=state.client,storage=client.storage.from('source-files');
    const copying=mode==='copy';
    if(!Object.hasOwn(buttons,mode)||!eligible(doc,row,owner)||copying!==(doc.storage_bucket==='source-files'))throw Error('Rekod berubah. Semak storan semula.');
    const meta={...doc.metadata},old=meta.safe_move;
    if(old?.releasing&&mode==='restore')throw Error('Pembuangan telah dimulakan. Semak storan semula.');
    const original=copying?doc.storage_path:old.original;
    const target=copying?owner+'/books/'+crypto.randomUUID()+'.bin':doc.storage_path;
    const {data:blob,error}=await storage.download(original);
    if(error||!blob)throw Error('Fail asal gagal dibaca.');
    const hash=await checkFile(blob,row.bytes,old?.hash);
    ensure(owner,rev);
    if(copying){
      const file=new File([blob],doc.file_name||'buku.pdf',{type:doc.mime_type||blob.type||'application/pdf'});
      const result=await uploadBinary(file,target,pct=>{
        if(valid(owner,rev))notice(doc.file_name+' · Muat naik '+pct+'% · Semakan integriti menyusul.');
      });
      if(result?.path!==target||result.bucket!=='r2')throw Error('Laluan R2 tidak sah.');
    }
    ensure(owner,rev);
    if(mode!=='restore'){
      notice(doc.file_name+' · Menyemak salinan R2…');
      const auth=await r2AuthHeaders();
      const r=await fetch('/api/source-files/'+target.split('/').map(encodeURIComponent).join('/'),{
        headers:auth,cache:'no-store',signal:AbortSignal.timeout(120000)});
      if(!r.ok)throw Error('Salinan R2 gagal dibaca semula.');
      await checkFile(await r.blob(),row.bytes,hash);
    }
    ensure(owner,rev);
    const match=q=>q.eq('id',doc.id).eq('teacher_id',owner).eq('storage_path',doc.storage_path)
      .eq('storage_bucket',doc.storage_bucket).eq('updated_at',row.version);
    if(mode==='release'){
      const current=await inventory(owner,rev);
      if(!current.books.some(r=>eligible(doc,r,owner)))throw Error('Rekod sumber berubah.');
      // Claim this record before removing the old copy. A stale restore
      // fails its version check, including from a second device.
      const claim={...meta,safe_move:{...old,releasing:true}};
      const check=await match(client.from('source_documents').update({metadata:claim,updated_at:new Date().toISOString()})).select('id').single();
      if(check.error||check.data?.id!==doc.id)throw Error('Pautan telah berubah.');
      ensure(owner,rev);
      const result=await storage.remove([original]);
      if(result.error||result.data?.length!==1)throw Error('Pembuangan belum disahkan. Semak storan.');
      return;
    }
    if(copying)meta.safe_move={original,target,hash,verified_at:new Date().toISOString()};
    else delete meta.safe_move;
    const change={updated_at:new Date().toISOString(),metadata:meta,storage_bucket:copying?'r2':'source-files',storage_path:copying?target:original};
    const saved=await match(client.from('source_documents').update(change)).select('*').single();
    if(saved.error||saved.data?.storage_path!==change.storage_path)throw Error('Pautan belum disahkan. Fail asal tidak dibuang.');
    ensure(owner,rev);
    const local=state.sources.find(d=>d.id===doc.id);
    if(local)Object.assign(local,saved.data);
    clearSourceReadCache();
  }
  function meter(name,bytes,limit,description){
    const card=document.createElement('article'),label=document.createElement('strong'),detail=document.createElement('small');
    label.textContent=name;
    card.append(label);
    if(Number.isFinite(bytes)){
      const pct=100*bytes/limit;
      const bar=document.createElement('progress');
      bar.max=100;bar.value=Math.min(pct,100);bar.setAttribute('aria-label',name);
      card.className=pct>=85?'critical':pct>=70?'warn':'';
      card.append(mb(bytes)+' · '+pct.toFixed(1)+'%',bar);
      detail.textContent=(pct>=95?'Hampir penuh · ':pct>=85?'Tinggi · ':pct>=70?'Perhatian · ':'')+description;
    }else detail.textContent='Bacaan tidak lengkap. Cuba semula.';
    card.append(detail);el('storageMeters').append(card);
  }
  function selection(){
    return list.filter(x=>x.input.checked);
  }
  function lock(){
    const chosen=selection();
    for(const [key,id] of Object.entries(buttons)){
      el(id).disabled=busy||!chosen.length||(key==='restore'&&chosen.some(x=>x.doc.metadata?.safe_move?.releasing))||chosen.some(x=>(x.doc.storage_bucket==='source-files')!==(key==='copy'));
    }
    list.forEach(x=>x.input.disabled=busy);
    el('storageRefresh').disabled=busy;
  }
  async function refresh(prefix=''){
    const owner=state.user?.id,rev=epoch;
    if(busy||!owner||!valid(owner,rev))return;
    busy=true;lock();notice(prefix+' Semakan storan…');
    list=[];el('storageMeters').replaceChildren();el('storageBooks').replaceChildren();el('storageActions').hidden=true;
    try{
      const stats=await inventory(owner,rev);
      const {data:docs,error}=await fetchAllRows(state.client.from('source_documents').select('*').eq('teacher_id',owner).in('source_type',['textbook','activity_book']));
      ensure(owner,rev);
      if(error)throw Error('Senarai sumber tidak lengkap. Cuba semula.');
      meter('Supabase Storage',stats.storageBytes,1e9,'Had rujukan 1 GB');
      meter('Pangkalan data',stats.dbBytes,5e8,'Had rujukan 500 MB');
      meter('R2 · Fail dan indeks',stats.r2Bytes,1e10,'Saiz bucket semasa berbanding 10 GB. Penggunaan bulanan akaun mungkin berbeza.');
      for(const row of stats.books.sort((a,b)=>a.bytes-b.bytes)){
        const doc=docs.find(d=>d.id===row.id);
        if(!eligible(doc,row,owner))continue;
        const input=document.createElement('input'),label=document.createElement('label');
        input.type='checkbox';input.addEventListener('change',lock);
        label.append(input,(doc.metadata?.safe_move?.releasing?'Pembuangan belum selesai · ':doc.storage_bucket==='r2'?'R2 disahkan · ':'Supabase · ')+doc.file_name+' · '+mb(row.bytes));
        el('storageBooks').append(label);list.push({doc,row,input});
      }
      shown=owner;
      el('storageActions').hidden=!list.length;
      notice(prefix+' '+list.length+' buku mempunyai salinan Supabase yang boleh diurus ('+mb(list.reduce((n,x)=>n+x.row.bytes,0))+'). '+stats.missingPaths+' rekod buku tanpa lokasi fail dikecualikan.');
    }catch(e){if(valid(owner,rev))notice(prefix+' '+e.message)}
    finally{if(epoch===rev){busy=false;lock()}}
  }
  async function run(mode){
    const owner=state.user?.id,rev=epoch,chosen=selection();
    if(busy||!valid(owner,rev)||!chosen.length||el(buttons[mode]).disabled)return;
    const size=mb(chosen.reduce((n,x)=>n+x.row.bytes,0));
    const title={copy:'Salin ke R2 dan tukar pautan selepas pengesahan? Fail Supabase dikekalkan.',
      restore:'Pulihkan pautan Supabase? Salinan R2 dikekalkan.',
      release:'Padam salinan Supabase secara kekal? Selepas ini hanya salinan R2 kekal dan pautan lama tidak boleh dipulihkan.'}[mode];
    if(!confirm(title+'\n'+chosen.length+' fail · '+size+'\n'+chosen.map(x=>x.doc.file_name).join('\n')))return;
    busy=true;stop=false;lock();el('stopBooks').hidden=false;
    let done=0,reason='';
    try{
      for(const {doc,row} of chosen){
        if(stop)break;
        ensure(owner,rev);
        notice('Fail '+(done+1)+'/'+chosen.length+' · '+doc.file_name+' · Jangan tutup portal.');
        await processBook(doc,row,mode,owner,rev);
        done++;
      }
    }catch(e){reason=' Dihentikan. '+e.message}
    finally{
      if(epoch===rev){
        busy=false;el('stopBooks').hidden=true;lock();
        renderSources();
        await refresh('Selesai '+done+'/'+chosen.length+'.'+reason);
      }
    }
  }
  function reset(){
    epoch++;stop=true;busy=false;shown='';list=[];el('storageMeters').replaceChildren();el('storageBooks').replaceChildren();
    el('storageActions').hidden=true;el('stopBooks').hidden=true;notice('');lock();
  }
  for(const [mode,id] of Object.entries(buttons))el(id).onclick=()=>run(mode);
  el('stopBooks').onclick=()=>{stop=true};
  el('storageRefresh').onclick=()=>refresh();
  window.rphStorage={open:()=>{if(shown!==state.user?.id)refresh()},reset,busy:()=>busy};
})();
