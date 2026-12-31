(()=>{
  const el=id=>document.getElementById(id);
  const tabs=[...document.querySelectorAll('#rph [data-desk]')];
  const source=el('sourceReview'),brief=el('reviewBrief');
  const show=id=>{
    tabs.forEach(tab=>{
      const active=tab.dataset.desk===id;
      tab.setAttribute('aria-pressed',String(active));
      el(tab.dataset.desk).hidden=!active;
    });
  };
  const draft=()=>show('rphDraftPane');
  const showIssue=()=>{
    draft();
    const target=source.dataset.failed==='true'?source:el('rphEmpty');
    target.scrollIntoView({block:'nearest'});
  };
  function session(){
    const sel=el('rphLessonMap'),time=el('rphTime').value;
    const option=sel.value?sel.selectedOptions[0]?.textContent:'';
    el('sessionBrief').textContent=[option,time].filter(x=>x&&x!=='—').join(' · ')||'Automatik';
  }
  function review(v){
    const missing=v?.checks?.filter(x=>!x.ok).length||0;
    source.dataset.failed=String(!!missing);
    if(missing)source.open=true;
    if(!v){
      const badges=el('rphSourceBadges').querySelectorAll('.source-badge');
      const present=Array.from(badges).slice(0,3).filter(x=>x.classList.contains('have')).length;
      brief.textContent=badges.length?present+'/3 sumber utama':'Pilih sesi';
    }else brief.textContent=missing?missing+' perlu disemak':v.score+'% lulus';
    session();
  }
  tabs.forEach(tab=>tab.addEventListener('click',()=>{
    const id=tab.dataset.desk;
    if(id==='rphCloudPane')window.ensureRphClassroomBrowser?.();
    if(id==='rphVersionHistory'&&!el(id).childElementCount)window.renderRphVersionHistory?.();
    show(id);
  }));
  document.querySelector('#dashboard .hero [data-go=rph]')?.addEventListener('click',draft);
  el('openHomeClassroom').addEventListener('click',()=>{
    if(typeof state!=='undefined'&&state.user&&state.access?.status==='allowed')
      tabs.find(t=>t.dataset.desk==='rphCloudPane')?.click();
  });
  const preview=el('rphPreview');
  function syncDraft(){
    el('draftHeading').hidden=preview.classList.contains('hidden')||!preview.childElementCount;
  }
  new MutationObserver(syncDraft).observe(preview,{childList:true,attributes:true,attributeFilter:['class']});
  el('jumpActions').addEventListener('click',()=>{
    const save=el('saveGeneratedRph');
    if(!save)return;
    save.focus({preventScroll:true});
    save.scrollIntoView({block:'center'});
  });
  const date=el('rphDate');
  if(!date.value)date.value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  for(const id of ['rphSchedule','rphLessonMap','rphDate','rphWeek','rphSubject','rphClass'])
    el(id).addEventListener('change',session);
  new MutationObserver(session).observe(el('rphLessonMap'),{childList:true});
  window.rphDesk={draft,showIssue,review,reset(){
    draft();source.open=false;
    el('aiSettings').open=el('sessionDetails').open=el('hubPrefs').open=false;
    el('homeReports').open=false;
    el('rphVersionHistory').replaceChildren();
    el('rphEmpty').classList.add('hidden');
    el('fusionPanel')?.classList.add('hidden');
  }};
  session();
})();
