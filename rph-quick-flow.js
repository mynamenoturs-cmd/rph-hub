// Quick RPH path: keeps advanced routing available without making it the default.
(function(){
  const $=s=>document.querySelector(s);
  function boot(){
    const toggle=$('#rphAdvancedToggle');
    if(!toggle)return;
    const ids=['#rphSchedule','#rphTime','#rphLessonMap'];
    const fields=ids.map(id=>$(id)?.closest('label')).filter(Boolean);
    fields.forEach(el=>el.classList.add('rph-advanced-field'));
    const set=open=>{
      fields.forEach(el=>el.classList.toggle('rph-advanced-open',open));
      toggle.setAttribute('aria-expanded',String(open));
      toggle.textContent=open?'Tetapan lanjutan ▴':'Tetapan lanjutan ▾';
    };
    set(false);
    toggle.addEventListener('click',()=>set(!fields[0]?.classList.contains('rph-advanced-open')));
    const date=$('#rphDate');
    if(date&&!date.value)date.value=new Date().toISOString().slice(0,10);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
