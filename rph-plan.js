(()=>{
  'use strict';
  const get=id=>document.getElementById(id);
  const panel=get('aiSettings'),provider=get('planSource'),model=get('planModel'),mode=get('planMode'),format=get('planFormat'),backup=get('planBackup'),status=get('planStatus');
  const formats={standard:'Standard',compact:'Compact',professional:'Professional',observation:'Pencerapan',custom:'Templat Word'};
  const hints={
    balanced:'Utamakan model seimbang dalam provider pilihan.',
    instant:'Utamakan model ringan. Tempoh sebenar bergantung pada provider.',
    advanced:'Utamakan model penaakulan dan penjajaran objektif dengan PBD.',
    premium:'Dua panggilan AI untuk satu draf dan semakan kedua. Menggunakan kuota tambahan. Suntingan biasa menggunakan satu laluan.',
    manual:'Gunakan model pilihan. Jika sandaran dipilih, model sandaran dipilih secara automatik.',
    auto:'Pilih model dalam provider ini mengikut keutamaan, latensi dan kegagalan terkini pada pelayan.'
  };
  const info={compact:'Satu ayat setiap bahagian.',professional:'Perincikan tindakan guru, respons murid dan hasil kerja.',observation:'Fokus KBAT, PAK-21 dan evidens PBD.',standard:'Ikut gaya pengajaran.',custom:'Ikut fokus templat yang dikesan.'};
  let owner=null,items=[],sections=[],revision=0,reading=0,locked=false,loading=false;
  const set=(node,options,selected)=>{
    node.replaceChildren(...options.map(([key,label])=>new Option(label,key)));
    if(options.some(([key])=>key===selected))node.value=selected;
  };
  const current=()=>items.find(x=>x.id===provider.value);
  const search=get('planSearch');
  function rateLabel(rate){
    if(!rate)return '';
    return (rate.special?' · Kuota khas':'')+(rate.multiplier==null?' · Kadar tidak diketahui':' · '+(rate.estimated?'anggaran ':'')+rate.multiplier+'×');
  }
  function filterModels(){
    const src=current(),all=src?.models||[],q=search.value.trim().toLowerCase();
    const matches=all.filter(id=>id.toLowerCase().includes(q));
    const options=matches.map(id=>[id,id+rateLabel(src.rates?.[id])]);
    if(src?.id==='worker'||!matches.length)options.unshift(['',matches.length?'Pilih model':'Tiada model sepadan']);
    set(model,options,model.value);
    model.disabled=!matches.length;
    const origin=src?.catalog==='live'?' · Senarai langsung Xyrus':src?.catalog==='reference'?' · Xyrus tidak dapat disahkan. Katalog rujukan sahaja.':'';
    get('planCount').textContent=matches.length+' daripada '+all.length+' model'+origin;
  }
  search.oninput=()=>{filterModels();render()};
  function render(){
    const source=current();
    get('manualField').hidden=mode.value!=='manual';
    get('wordField').hidden=format.value!=='custom';
    get('backupField').hidden=mode.value==='premium';
    if(mode.value==='premium')backup.value='';
    get('planHint').textContent=hints[mode.value]+' Ketiga-tiga kelompok PdP dijana bersama. '+info[format.value]+(backup.value?' Jika gagal, sumber akan dihantar kepada provider sandaran. Kuota tambahan mungkin digunakan.':'')+(provider.value!=='worker'?' Data pengajaran dihantar kepada provider pilihan.':'');
    get('planSummary').textContent=[source?.name||'Xyrus',mode.value==='manual'?model.value||'Manual':mode.selectedOptions[0]?.textContent,formats[format.value]].join(' · ');
    get('planControls').disabled=locked;
    get('planLoad').disabled=loading;
  }
  function rebuild(){
    const src=current();
    filterModels();
    set(backup,[['','Tiada'],...items.filter(p=>p!==src&&p.automatic.length).map(p=>[p.id,p.name])],backup.value);
    render();
  }
  function reset(){
    window.rphPersonal?.reset();
    revision++;reading++;owner=null;items=[];sections=[];loading=false;
    get('planCode').value=get('planWord').value=status.textContent='';
    get('wordHint').textContent='Hanya kategori tajuk digunakan. Susun atur A–G dikekalkan.';
    search.value='';mode.value='balanced';format.value='standard';panel.open=false;
    get('planLink').open=false;
    set(provider,[['worker','Xyrus (Worker)']]);rebuild();
  }
  function account(){
    const id=state.user?.id||null;
    if(id!==owner){reset();owner=id}
    window.rphPersonal?.account();
  }
  async function load(){
    account();if(window.rphPersonal?.active()||!owner||locked||loading)return;
    const version=++revision;
    loading=true;render();status.textContent='Memuatkan pilihan Fusion…';
    try{
      const data=await window.rphConnection.models();
      if(version!==revision||owner!==state.user?.id)return;
      if(locked){status.textContent='Muat semula model selepas penjanaan selesai.';return}
      if(!data.sources?.length)throw Error('Tiada provider tersedia.');
      const prev=provider.value,prevModel=model.value;
      items=data.sources;
      set(provider,items.map(p=>[p.id,p.name]),prev);
      if(provider.value!==prev)provider.selectedIndex=-1;
      get('planCode').value=data.code;
      rebuild();
      if(mode.value==='manual'&&prevModel&&model.value!==prevModel)model.selectedIndex=-1;
      status.textContent=items.length+' provider. '+(items.some(p=>!p.models.length)?'Jalankan Sync models untuk provider kosong.':'Model kuota khas dan pengganda melebihi 1 ditapis bagi provider dipautkan.');
    }catch(e){
      if(version===revision)status.textContent=(e.fusion?e.message:'Senarai model tidak tersedia. Muat semula portal.')+(items.length?' Senarai terdahulu dipaparkan.':'');
    }finally{if(version===revision){loading=false;render()}}
  }
  function choice(edit=false){
    account();
    if(get('ownAI')?.tagName==='FIELDSET'&&!window.rphPersonal)throw Error('Muat semula modul API peribadi.');
    const personal=window.rphPersonal?.choice(edit);
    if(personal)return personal;
    const src=current();
    if(!provider.value||(!src&&provider.value!=='worker'))throw Error('Pilih semula provider Fusion.');
    if(mode.value==='manual'&&!model.value)throw Error('Muat semula dan pilih model.');
    if(src&&mode.value!=='manual'&&!src.automatic.length)throw Error('Tiada model automatik. Semak Sync models atau pilih Manual.');
    if(!edit&&format.value==='custom'&&!sections.length)throw Error('Pilih dokumen Word yang mengandungi tajuk bahagian RPH.');
    let quotaAck;
    if(mode.value==='manual'&&provider.value==='worker'){
      const id=model.value,rate=src?.rates?.[id];
      if(!src?.models.includes(id)||!rate||loading)throw Error('Muat semula model Xyrus dan pilih semula.');
      if(rate.special||rate.multiplier==null||rate.multiplier>1){
        const msg=id+rateLabel(rate)+'\n'+(edit?'Setiap permintaan suntingan menggunakan kuota.':'Penjanaan ini menggunakan kuota Xyrus.')+' Teruskan?';
        if(!window.confirm(msg))throw Error('Dibatalkan. Tiada permintaan dihantar kepada model.');
        quotaAck=JSON.stringify([id,rate.multiplier,rate.special]);
      }
    }
    return {quotaAck,provider:provider.value,mode:mode.value,model:mode.value==='manual'?model.value:undefined,backup:backup.value||undefined,format:edit?'standard':format.value,sections:!edit&&format.value==='custom'?sections.slice():[]};
  }
  const patterns={objektif:/objektif|learning objective/,kriteria:/kriteria|success criteria/,induksi:/induksi|induction/,aktiviti:/aktiviti|langkah|activities/,terbeza:/terbeza|pengayaan|pemulihan|differentiat/,pbd:/pentaksiran|pbd|assessment/,penutup:/penutup|closure/,kbat:/kbat|hots|aras tinggi/,pak21:/pak\s*-?\s*21|abad ke-?21/,emk:/emk|merentas kurikulum/,bbm:/bbm|bahan bantu/,refleksi:/refleksi|reflection/};
  function identify(lines){
    return Object.keys(patterns).filter(k=>lines.some(line=>line.length<=70&&patterns[k].test(line.toLowerCase())));
  }
  get('planWord').onchange=async e=>{
    const version=++reading,file=e.target.files[0],hint=get('wordHint');
    sections=[];hint.textContent='Membaca tajuk bahagian…';
    try{
      if(!file||file.size>5*1024*1024||!file.name.toLowerCase().endsWith('.docx'))throw Error();
      const entry=(await JSZip.loadAsync(file)).file('word/document.xml');
      if(!entry||entry._data?.uncompressedSize>8000000)throw Error();
      const doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml');
      if(version!==reading)return;
      if(doc.querySelector('parsererror'))throw Error();
      sections=identify([...doc.getElementsByTagNameNS('*','p')].slice(0,2500).map(p=>p.textContent.trim()));
      if(!sections.length)throw Error();
      hint.textContent='Fokus dikesan · '+sections.join(', ')+'. Fail kekal pada peranti. Susun atur A–G dikekalkan.';
    }catch{if(version===reading)hint.textContent='Tajuk tidak dikesan. Gunakan .docx sehingga 5 MB dengan tajuk RPH berbentuk teks.'}
  };
  panel.ontoggle=()=>{if(panel.open&&!items.length)load()};
  get('planLoad').onclick=load;
  window.addEventListener('online',()=>{if(panel.open&&!panel.hidden)load()});
  window.addEventListener('offline',()=>{status.textContent='Peranti di luar talian. Senarai akan dimuat semula apabila bersambung.'});
  get('planCode').onclick=e=>e.target.select();
  provider.onchange=()=>{search.value='';backup.value='';model.selectedIndex=-1;rebuild()};
  mode.onchange=format.onchange=model.onchange=backup.onchange=render;
  const route=()=>{
    panel.hidden=!get('rphFreshAi').checked;
    get('aiPlan').hidden=panel.hidden||!!window.rphPersonal?.active();
  };
  get('ownProvider').addEventListener('change',()=>{
    if(panel.open&&!get('ownProvider').value&&!items.length)load();
  });
  get('rphRoute').addEventListener('change',route);
  document.addEventListener('DOMContentLoaded',route);
  window.rphPlan={reset,account,choice,formatLabel:key=>formats[key],extended:()=>!window.rphPersonal?.active()&&(mode.value==='premium'||!!backup.value),lock:on=>{locked=on;window.rphPersonal?.lock(on);render()}};
  account();route();render();
})();
