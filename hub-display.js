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
  let timer=null,start=null;
  function tick(){
    const seconds=Math.floor((performance.now()-start)/1000);
    el('phaseClock').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  function phase(name){
    if(!phases[name])return;
    const [caption,step]=phases[name];
    core.dataset.phase=name;
    el('hubPhase').textContent=caption;
    const running=['session','source','model','verify','edit'].includes(name);
    const complete=['done','edited'].includes(name);
    if(running&&start===null&&typeof setInterval==='function'){
      start=performance.now();tick();timer=setInterval(tick,1000);
    }else if(!running){
      if(start!==null){tick();clearInterval(timer);timer=null;start=null}
      if(name==='idle'||name==='blocked')el('phaseClock').textContent='';
    }
    core.dataset.working=String(running);
    core.querySelectorAll('.stageLine span').forEach((bar,i)=>{
      bar.classList.toggle('lit',complete||(running&&i<step-1));
      bar.classList.toggle('live',running&&i===step-1);
    });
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
    el('mapScene').dataset.ratio=maps.length?String(count/maps.length):'0';
    el('mapPercent').textContent=maps.length?percent+'%':'—';
    el('mapPercent').parentElement.style.setProperty('--fill',percent+'%');
    el('mapCount').textContent=count+' daripada '+maps.length+' rekod';
    el('hubOverview').textContent=maps.length?((maps.length-count)?(maps.length-count)+' Lesson Map masih perlu disemak.':'Semua Lesson Map yang dimuatkan sudah disahkan.'):'Muat naik sumber untuk mula merancang pengajaran.';
  }
  const theme=el('hubTheme'),loginTheme=el('loginTheme');
  function display(dark){
    document.body.classList.toggle('midnight',dark);
    document.querySelector?.('meta[name=theme-color]')?.setAttribute('content',dark?'#0b1223':'#f4f5fa');
    theme.setAttribute('aria-label',dark?'Gunakan mod cerah':'Gunakan mod gelap');
    theme.textContent=dark?'☀':'☾';
    theme.setAttribute('aria-pressed',String(dark));
    theme.title=dark?'Gunakan Pearl Ivory':'Gunakan Midnight Aurora';
    if(loginTheme){
      loginTheme.hidden=false;
      loginTheme.textContent=theme.textContent;
      loginTheme.setAttribute('aria-pressed',String(dark));
      loginTheme.setAttribute('aria-label',dark?'Gunakan mod cerah':'Gunakan mod gelap');
    }
  }
  display(read('hub-theme')==='night');
  theme.onclick=()=>{const night=!document.body.classList.contains('midnight');display(night);write('hub-theme',night?'night':'day')};
  if(loginTheme)loginTheme.onclick=theme.onclick;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const eco=navigator.connection?.saveData||navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4;
  let enabled=core.dataset.demo?true:read('hub-3d')===null?!eco:read('hub-3d')==='yes';
  let visible=false,loading=false,scene,unavailable=false;
  const hosts=[el('mapScene'),el('bookScene')].filter(Boolean);
  const inView=new Set();
  let art,pending=false,failed=false;
  async function showArt(allow){
    const target=allow&&hosts.find(h=>inView.has(h))||null;
    if(art)return art.show(target);
    if(!target||failed||pending)return;
    pending=true;
    try{art=(await import('./hub-scenes.js?v=20261230f')).createScenes()}
    catch{failed=true}
    finally{pending=false;sync()}
  }
  async function sync(){
    const allow=enabled&&!reduce.matches&&!unavailable;
    core.dataset.lightMotion=String(unavailable&&enabled&&!reduce.matches&&visible&&!document.hidden&&!core.hidden);
    motion.disabled=reduce.matches||!('IntersectionObserver' in window);
    motion.textContent=unavailable?'FX':'3D';
    motion.setAttribute('aria-label',unavailable?'Animasi ringan penjanaan RPH':'Animasi 3D penjanaan RPH');
    motion.title=reduce.matches?'Kurangkan gerakan aktif':unavailable?'Animasi ringan':'Animasi 3D';
    motion.setAttribute('aria-pressed',String(allow||core.dataset.lightMotion==='true'));
    showArt(allow&&!document.hidden&&!document.body.classList.contains('auth-locked'));
    const show=allow&&!document.hidden&&visible&&!core.hidden&&!document.body.classList.contains('auth-locked');
    if(scene){scene.show(show);return}
    if(!show||loading)return;
    loading=true;
    try{
      const {createOrb}=await import('./hub-orb.js?v=20261231j');
      scene=await createOrb(orb,core);
    }catch{unavailable=true;orb.querySelector?.('canvas')?.remove()}
    finally{loading=false;sync()}
  }
  motion.onclick=()=>{enabled=!enabled;if(!core.dataset.demo)write('hub-3d',enabled?'yes':'no');sync()};
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(core);
  else unavailable=true;
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting)inView.add(e.target);else inView.delete(e.target);
      sync();
    });
    hosts.forEach(h=>observer.observe(h));
  }
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener?.('change',sync);
  window.addEventListener('pagehide',()=>{scene?.show(false);art?.show(null)});
  window.addEventListener('pageshow',sync);
  el('rphRoute').addEventListener('change',route);
  for(const id of ['rphClass','rphSubject','rphLessonMap','rphDate','rphWeek','rphSchedule'])
    el(id)?.addEventListener('change',()=>{if(!busy)phase('idle')});
  window.hubDisplay={phase,refresh,instruction,lock(on){window.rphPlan?.lock(on);busy=on;controls.forEach(c=>c.disabled=on)}};
  route();
  document.addEventListener('DOMContentLoaded',route);
  if(typeof state!=='undefined')refresh();
})();
