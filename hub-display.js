(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const core=el('hubCore'),prefs=el('hubPrefs'),motion=el('hubMotion'),orb=el('hubOrb');
  if(!core||!prefs||!motion||!orb)return;
  const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
  const write=(key,value)=>{try{localStorage.setItem(key,value);return true}catch{return false}};
  const controls=[...prefs.querySelectorAll('input,select')];
  let key=null, busy=false;
  const value=c=>c.type==='checkbox'?c.checked:c.value;
  function load(){
    const id=typeof state==='undefined'?null:state.user?.id;
    const next=id?'rph-prefs-v1-'+id:'';
    if(next===key)return;
    key=next;
    let data;
    try{data=JSON.parse(read(key))}catch{}
    for(const c of controls){
      const v=data?.[c.id];
      if(c.type==='checkbox')c.checked=typeof v==='boolean'?v:c.defaultChecked;
      else c.value=[...c.options].some(o=>o.value===v)?v:c.options[0].value;
    }
    summary();
  }
  function summary(){
    el('prefSummary').textContent=el('prefStyle').value+' · '+el('prefLength').value;
  }
  prefs.addEventListener('change',()=>{
    summary();
    if(!key||!write(key,JSON.stringify(Object.fromEntries(controls.map(c=>[c.id,value(c)])))))
      el('prefNote').textContent='Pilihan hanya digunakan untuk sesi ini.';
  });
  function instruction(){
    load();
    const methods=['Permainan','PAK-21','Amali','PdP terbeza'].filter((_,i)=>controls[i+2].checked);
    return 'Gaya '+el('prefStyle').value+', panjang '+el('prefLength').value+'. '+
      (methods.length?'Utamakan '+methods.join(', ')+' jika sesuai dengan sumber.':'Ikut aktiviti sumber.');
  }
  const phases={
    idle:['Pilih sesi untuk bermula',0],session:['Menyemak sesi',1],source:['Membaca sumber sesi',2],
    model:['Menunggu jawapan AI',3],verify:['Menyemak draf',4],done:['Draf sedia untuk semakan',4],
    blocked:['Semak pilihan dan sumber',0],error:['Penjanaan gagal',0],edit:['Menyunting draf',3],
    edited:['Semak hasil suntingan',4],editError:['Suntingan gagal',0]
  };
  function phase(name){
    if(!phases[name])return;
    const [caption,step]=phases[name];
    core.dataset.phase=name;
    el('hubPhase').textContent=caption;
    core.querySelectorAll('i').forEach((bar,i)=>bar.classList.toggle('lit',i<step));
    core.classList.toggle('failed',['error','blocked','editError'].includes(name));
    core.classList.toggle('complete',['done','edited'].includes(name));
  }
  const route=()=>{
    const on=el('rphFreshAi').checked;
    core.hidden=prefs.hidden=!on;
    if(!busy)phase('idle');
    load();sync();
  };
  function refresh(){
    window.rphPlan?.account();
    load();
    const maps=state.lessonMaps||[],count=maps.filter(m=>m.verification_status==='verified').length;
    const percent=maps.length?Math.round(count/maps.length*100):0;
    el('mapPercent').textContent=maps.length?percent+'%':'—';
    el('mapPercent').parentElement.style.setProperty('--fill',percent+'%');
    el('mapCount').textContent=count+' daripada '+maps.length+' rekod';
    el('hubOverview').textContent=maps.length?((maps.length-count)?(maps.length-count)+' Lesson Map masih perlu disemak.':'Semua Lesson Map yang dimuatkan sudah disahkan.'):'Muat naik sumber untuk mula merancang pengajaran.';
  }
  const theme=el('hubTheme');
  function display(dark){
    document.body.classList.toggle('midnight',dark);
    theme.textContent=dark?'☀':'☾';
    theme.setAttribute('aria-pressed',String(dark));
    theme.title=dark?'Gunakan Pearl Ivory':'Gunakan Midnight Aurora';
  }
  display(read('hub-theme')==='night');
  theme.onclick=()=>{const night=!document.body.classList.contains('midnight');display(night);write('hub-theme',night?'night':'day')};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const eco=navigator.connection?.saveData||navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4;
  let enabled=read('hub-3d')===null?!eco:read('hub-3d')==='yes';
  let visible=false,loading=false,scene,unavailable=false;
  async function sync(){
    const allow=enabled&&!reduce.matches&&!unavailable;
    motion.disabled=reduce.matches||unavailable;
    motion.title=unavailable?'Paparan ringan sahaja':reduce.matches?'Kurangkan gerakan aktif':'Animasi 3D';
    motion.setAttribute('aria-pressed',String(allow));
    const show=allow&&!document.hidden&&visible&&!core.hidden&&!document.body.classList.contains('auth-locked');
    if(scene){scene.show(show);return}
    if(!show||loading)return;
    loading=true;
    try{
      const {createOrb}=await import('./hub-orb.js?v=20261230b');
      scene=await createOrb(orb,core);
    }catch{unavailable=true;orb.replaceChildren()}
    finally{loading=false;sync()}
  }
  motion.onclick=()=>{enabled=!enabled;write('hub-3d',enabled?'yes':'no');sync()};
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(core);
  else unavailable=true;
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener?.('change',sync);
  window.addEventListener('pagehide',()=>scene?.show(false));
  window.addEventListener('pageshow',sync);
  el('rphRoute').addEventListener('change',route);
  for(const id of ['rphClass','rphSubject','rphLessonMap','rphDate','rphWeek','rphSchedule'])
    el(id)?.addEventListener('change',()=>{if(!busy)phase('idle')});
  window.hubDisplay={phase,refresh,instruction,lock(on){window.rphPlan?.lock(on);busy=on;controls.forEach(c=>c.disabled=on)}};
  route();
  document.addEventListener('DOMContentLoaded',route);
  if(typeof state!=='undefined')refresh();
})();
