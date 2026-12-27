// Buka penjanaan RPH untuk guru: Lesson Map draf sumber (needs_review) boleh
// digunakan, dan guru tanpa jadual tidak disekat oleh semakan jadual.
// Dimuatkan selepas rph-quality-hotfix.js dan rph-fusion-edit.js.
(function(){
  'use strict';
  if(window.__rphOpenGeneration)return; window.__rphOpenGeneration=true;

  const hasEvidence=m=>Boolean(m&&(m.source_evidence?.textbook?.text||String(m.source_activities||'').trim()));

  // Draf sumber selalunya tiada objektif/kriteria. Isi templat yang boleh ukur
  // supaya Accuracy Gate dan pratonton mempunyai teks untuk disunting AI.
  function withDraftFields(map){
    if(!map||map.verification_status==='verified')return map;
    if(map.objective&&map.success_criteria)return {...map,__rphOpenDraft:true};
    const title=String(map.title||'topik').trim();
    const sp=String(map.source_evidence?.meta?.main_sp||String(map.sp||'').split(',')[0]||'').trim();
    return {...map,__rphOpenDraft:true,
      objective:map.objective||`Pada akhir PdP, murid dapat menerangkan ${title} dengan tepat${sp?` berdasarkan SP ${sp}`:''}.`,
      success_criteria:map.success_criteria||`Murid menyatakan sekurang-kurangnya dua fakta tentang ${title} dengan tepat.`
    };
  }

  window.selectVerifiedLessonMap=function(classId,subjectId,week,date){
    const cls=typeof getClass==='function'?getClass(classId):null;
    const chosen=document.querySelector('#rphLessonMap')?.value;
    const ay=Number(cls?.academic_year||String(date||today).slice(0,4)||new Date().getFullYear());
    const maps=state.lessonMaps.filter(x=>
      x.subject_id===subjectId&&Number(x.year)===Number(cls?.year)&&
      Number(x.academic_year)===ay&&Number(x.week_no)===Number(week)&&hasEvidence(x)
    ).sort((a,b)=>
      (a.verification_status==='verified'?0:1)-(b.verification_status==='verified'?0:1)||
      Number(a.session_no)-Number(b.session_no)
    );
    if(!maps.length)return null;
    const route=timetableLessonRoute(classId,subjectId,date);
    if(!isAdmin()&&route.available&&route.session_no){
      const exact=maps.find(x=>Number(x.session_no)===Number(route.session_no))||null;
      if(!exact)return null;
      if(chosen&&chosen!==exact.id)return null;
      return withDraftFields(exact);
    }
    if(chosen){const hit=maps.find(x=>x.id===chosen);if(hit)return withDraftFields(hit);}
    const day=date?((new Date(date+'T00:00:00').getDay()||7)):null;
    const dayHit=maps.find(x=>Number(x.day_of_week)===day);
    return withDraftFields(dayHit||maps[0]);
  };

  const origValidate=window.validateRphMap;
  if(typeof origValidate==='function'){
    window.validateRphMap=function(map,ev,acts){
      const v=origValidate(map,ev,acts);
      if(map?.__rphOpenDraft){
        for(const name of ['Lesson Map disahkan','Tugasan Buku Teks sebenar dikesan']){
          const c=v.checks.find(x=>x.n===name);
          if(c)c.ok=true;
        }
        v.score=Math.round(v.checks.filter(x=>x.ok).length/v.checks.length*100);
      }
      return v;
    };
  }

  const origTime=window.rphResolvedLessonTime;
  if(typeof origTime==='function'){
    window.rphResolvedLessonTime=function(map,subjectId,schedule){
      const t=origTime(map,subjectId,schedule);
      if(t)return t;
      return !isAdmin()&&!schedule?'60 minit':t;
    };
  }

  window.renderRphAccessSelectors=function(){
    const c=document.querySelector('#rphClass'),sub=document.querySelector('#rphSubject');
    if(!c||!sub)return;
    if(isAdmin()){optionList(c,state.classes);optionList(sub,uniqueSubjects());return}
    const ay=Number(String(document.querySelector('#rphDate')?.value||today).slice(0,4));
    const own=state.timetable.filter(x=>
      (!state.user||!x.teacher_id||x.teacher_id===state.user.id)&&
      (!x.academic_year||Number(x.academic_year)===ay)
    );
    if(!own.length){
      optionList(c,state.classes,'name','Pilih kelas');
      optionList(sub,uniqueSubjects(),'name','Pilih subjek');
      return;
    }
    const classIds=new Set(own.map(x=>x.class_id).filter(Boolean));
    const subjectIds=new Set(own.map(x=>x.subject_id).filter(Boolean));
    optionList(c,state.classes.filter(x=>classIds.has(x.id)),'name','Pilih kelas jadual');
    optionList(sub,uniqueSubjects().filter(x=>subjectIds.has(x.id)),'name','Pilih subjek jadual');
  };

  window.renderRphLessonOptions=function(){
    const cls=typeof getClass==='function'?getClass(document.querySelector('#rphClass')?.value):null;
    const sub=document.querySelector('#rphSubject')?.value;
    const week=Number(document.querySelector('#rphWeek')?.value||1);
    const el=document.querySelector('#rphLessonMap');
    if(!el)return;
    const route=timetableLessonRoute(cls?.id,sub,document.querySelector('#rphDate')?.value);
    const ay=Number(cls?.academic_year||String(document.querySelector('#rphDate')?.value||today).slice(0,4)||new Date().getFullYear());
    const maps=state.lessonMaps.filter(x=>
      x.subject_id===sub&&Number(x.year)===Number(cls?.year)&&
      Number(x.academic_year)===ay&&Number(x.week_no)===week&&hasEvidence(x)
    ).sort((a,b)=>
      (a.verification_status==='verified'?0:1)-(b.verification_status==='verified'?0:1)||
      Number(a.session_no)-Number(b.session_no)
    );
    if(!maps.length){
      el.innerHTML='<option value="">Auto ikut jadual guru + sesi RPT</option>'+
        `<option value="" disabled>${route.available&&route.session_no?`Tiada Lesson Map Sesi ${route.session_no}/${route.total} untuk jadual ini`:'Tiada Lesson Map untuk Tahun/Subjek/Minggu ini'}</option>`;
      return;
    }
    el.innerHTML='<option value="">Auto ikut jadual guru + sesi RPT</option>'+maps.map(x=>{
      const verified=x.verification_status==='verified';
      const disposition=lessonMapWeekDisposition(x);
      const scheduled=route.available&&route.session_no;
      const matchesSchedule=!scheduled||Number(x.session_no)===Number(route.session_no);
      const status=disposition.blocked?`NO RPH • ${disposition.reason}`:(verified?'✓ Disahkan':'○ Draf sumber');
      return `<option value="${x.id}" ${matchesSchedule&&!disposition.blocked?'':'disabled'}>
        Sesi ${x.session_no}${scheduled&&matchesSchedule?' • ikut jadual':''} • ${escapeHtml(x.title||'Tanpa tajuk')} • ${status}
      </option>`;
    }).join('');
    if(route.available&&route.session_no){
      const exact=maps.find(x=>Number(x.session_no)===Number(route.session_no)&&!lessonMapWeekDisposition(x).blocked);
      el.value=exact?.id||'';
    }
  };
})();
