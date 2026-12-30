(()=>{
  'use strict';
  const node=id=>document.getElementById(id);
  const course=()=>CLASSROOM_COURSES.find(c=>c.id===node('rphClassroomCourse')?.value);
  const task=()=>CLASSROOM_ASSIGNMENTS.find(a=>a.id===node('rphClassroomAssignment')?.value);
  const url=c=>'https://classroom.googleapis.com/v1/courses/'+encodeURIComponent(c.id)+'/courseWork';
  const workURL=(c,a)=>url(c)+'/'+encodeURIComponent(a.id);
  const eligible=a=>a?.associatedWithDeveloper===true&&a.workType==='ASSIGNMENT'&&a.state==='PUBLISHED';
  const weekOf=a=>Number(a?.title?.match(/\bminggu\s*0*(\d+)\b/i)?.[1]);
  const admin=c=>!!c?.canPublish&&isAdmin()&&driveAccountMode()==='current';
  const buttons=['weeklySend','addRphMyWork','weeklyCreate','weeklyReport'];
  let busy=false,sequence=0;
  const results=new WeakMap();
  const manual='Simpan Word ke Drive, buka tugasan, lampirkan fail dan tekan Hantar di Classroom.';
  async function inspect(){
    const seq=++sequence,c=course(),a=task(),rev=classroomRevision,owner=state.user?.id;
    if(!c||!a||c.canPublish||busy||driveAccountMode()!=='current')return;
    const current=()=>seq===sequence&&rev===classroomRevision&&c===course()&&a===task()&&state.user?.id===owner&&state.access?.status==='allowed';
    function show(message){
      if(!current())return;
      if(message)results.set(a,message);else results.delete(a);
      render(c,a);
    }
    show('Menyemak tugasan dan status penghantaran dengan Google…');
    try{
      const token=await classroomReadToken();
      if(!current())return;
      const live=await googleJson(workURL(c,a),token,{signal:AbortSignal.timeout(15000)});
      if(!current())return;
      if(live.id!==a.id||live.title!==a.title||live.courseId!==c.id)return show('Tugasan berubah. Hubungkan semula Classroom.');
      const sub=await withTimeout(listMySubmission(token,c.id,a.id),15000,'Semakan tugasan');
      if(!current())return;
      if(!sub?.id||sub.courseWorkId!==a.id)return show('Rekod penghantaran belum ditemui. Semak akaun dan buka tugasan.');
      if(sub.state==='TURNED_IN')return show('Sudah dihantar. Buka tugasan untuk melihat rekod di Classroom.');
      if(live.state!=='PUBLISHED'||live.workType!=='ASSIGNMENT')return show('Tugasan ini tidak aktif untuk penghantaran terus.');
      if(live.associatedWithDeveloper!==true||sub.associatedWithDeveloper!==true)
        return show('Google tidak mengesahkan pautan tugasan ini kepada projek RPH Hub. '+manual);
      if(!['NEW','CREATED','RETURNED','RECLAIMED_BY_STUDENT'].includes(sub.state))return show('Semak status tugasan di Classroom sebelum meneruskan.');
      Object.assign(a,{associatedWithDeveloper:true,state:live.state,workType:live.workType});
      show('');
    }catch{show('Kelayakan belum dapat disahkan. Semak semula atau buka tugasan di Classroom.')}
  }
  const say=msg=>{node('weeklyResult').textContent=msg};
  function destination(){
    const c=course(),a=task();
    if(!CLASSROOM_COURSES.length)return ['loadClassrooms','Hubungkan Classroom'];
    if(!c)return ['rphClassroomCourse','Pilih kelas di Classroom'];
    if(c.canPublish)return ['rphClassroomAssignment','Urus tugasan Classroom'];
    if(!a)return ['rphClassroomAssignment','Pilih tugasan Classroom'];
    if(results.has(a))return ['weeklyCheck','Classroom · Semak status'];
    if(!eligible(a))return ['openClassroomAssignment','Classroom · Hantar manual'];
    if(driveAccountMode()!=='current')return ['rphDriveAccountMode','Classroom · Pilih akaun DELIMa'];
    return ['weeklySend','Classroom · Semak & hantar'];
  }
  function shortcut(){
    const btn=node('draftClassroom');
    if(btn)btn.textContent=state.currentGeneratedRph?.editMode?'Selesai edit & buka Classroom →':destination()[1]+' →';
  }
  function focusTarget(){
    const target=node(destination()[0]);
    if(!target)return;
    const visible=target.hidden||target.disabled?node('rphClassroomCourse'):target;
    visible.focus({preventScroll:true});
    visible.scrollIntoView({block:'center'});
  }
  function render(c,a){
    shortcut();
    if(!node('weeklyTools'))return;
    const manage=admin(c),participant=c&&!c.canPublish;
    node('weeklyCheck').hidden=!(participant&&a&&driveAccountMode()==='current');
    node('weeklyCheck').disabled=busy;
    const ready=participant&&!results.has(a)&&eligible(a)&&driveAccountMode()==='current'&&!!state.currentGeneratedRph;
    node('weeklyTools').hidden=!manage&&!participant;
    node('weeklyAdmin').hidden=!manage;
    node('weeklyCounts').textContent='';
    if(!busy)say('');
    for(const id of buttons)node(id).disabled=busy;
    node('weeklyReport').disabled=busy||!a;
    for(const id of ['weeklySend','addRphMyWork'])node(id).hidden=!ready;
    node('weeklyHint').textContent=manage?'Pilih tugasan untuk menyemak status atau terbitkan tugasan baharu.':
      !a?'Pilih tugasan pentadbir. ★ menandakan minggu RPT yang sepadan.':
      results.has(a)?results.get(a):
      !eligible(a)?'Penghantaran manual · '+manual:
      driveAccountMode()!=='current'?'Sambungkan akaun DELIMa semasa untuk penghantaran terus.':
      !ready?'Tugasan dipautkan. Jana dan semak RPH dahulu.':
      'Tugasan dipautkan · Lampir setiap RPH. Tekan Simpan & Hantar pada RPH terakhir sahaja untuk menghantar semua lampiran.';
  }
  function guard(ok,msg){if(!ok)throw Error(msg)}
  function begin(manage=false){
    const c=course(),a=task(),id=state.user?.id,rev=classroomRevision,token=DRIVE_ACCESS_TOKEN;
    const check=()=>{
      guard(id&&state.user?.id===id&&state.access?.status==='allowed'&&driveAccountMode()==='current'&&
        token&&token===DRIVE_ACCESS_TOKEN&&rev===classroomRevision&&c&&c===course()&&a===task()&&
        (manage?admin(c):!c.canPublish),'Semak semula akaun DELIMa, kelas dan tugasan.');
    };
    check();
    return {c,a,check,token};
  }
  async function verify(token,check){
    const account=await driveJson('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',token,{signal:AbortSignal.timeout(12000)});
    check();
    guard(account?.user?.emailAddress&&normEmail(account.user.emailAddress)===normEmail(state.user.email),'Akaun Google tidak sepadan dengan DELIMa.');
  }
  const files=s=>s.assignmentSubmission?.attachments||[];
  const fileIds=s=>files(s).map(x=>x.driveFile?.id);
  const fingerprint=s=>JSON.stringify(files(s).map(x=>x.driveFile?.id||x.link?.url||x.youTubeVideo?.id||JSON.stringify(x)).sort());
  async function submit(final){
    const {c,a,token,check}=begin();
    const ctx=state.currentGeneratedRph;
    guard(ctx&&!results.has(a)&&eligible(a)&&!ctx.editMode,'Selesaikan suntingan dan pilih tugasan yang dipautkan dahulu.');
    guard(ctx.validation?.checks?.length&&ctx.validation.checks.every(x=>x.ok),'Semakan ketepatan RPH perlu lulus dahulu.');
    guard(!ctx._saveFlowBusy&&!ctx._classBusy&&!ctx._drivePending&&!ctx._versionSaveBusy,'Simpanan lain sedang berjalan.');
    guard(!weekOf(a)||weekOf(a)===Number(ctx.week),'Minggu tugasan berbeza daripada minggu RPH.');
    const snapshot=()=>JSON.stringify([ctx.date,ctx.week,ctx.classId,ctx.subjectId,generatedRphEditableSnapshot(),currentReflectionData()]);
    const before=snapshot();
    const safe=()=>{
      check();
      guard(ctx===state.currentGeneratedRph&&before===snapshot()&&!ctx.editMode,'Draf berubah. Semak tugasan sebelum meneruskan.');
    };
    const read=async()=>{
      const s=await listMySubmission(token,c.id,a.id);
      safe();
      guard(s?.id&&s.courseWorkId===a.id&&s.associatedWithDeveloper===true,'Penghantaran terus tidak tersedia. Gunakan Buka Assignment.');
      guard(['NEW','CREATED','RETURNED','RECLAIMED_BY_STUDENT'].includes(s.state),s.state==='TURNED_IN'?'Tugasan ini sudah dihantar.':'Status tugasan tidak membenarkan penghantaran.');
      return s;
    };
    ctx._classBusy=true;
    try{
      say('Menyemak akaun dan tugasan…');
      await verify(token,safe);
      const live=await googleJson(workURL(c,a),token);
      safe();
      guard(eligible(live)&&live.id===a.id&&live.title===a.title,'Tugasan berubah. Muat semula Classroom.');
      const first=await read();
      const name=generatedRphFileName(ctx).replace(/_(DRAF|V\d+)\.docx$/i,'.docx');
      const details=[state.user.email,c.name,c.section,a.title,'RPH disemak · '+name].filter(Boolean).join('\n');
      const action=final?'Hantar seluruh tugasan termasuk semua lampiran? Hak milik fail Drive yang dilampirkan akan berpindah kepada pengajar.':'Simpan dan lampirkan RPH ini tanpa menghantar tugasan?';
      if(!confirm([action,details,'Lampiran sedia ada: '+files(first).length,...files(first).map(x=>x.driveFile?.title||x.link?.url||'Lampiran lain')].join('\n'))){say('Dibatalkan.');return}
      safe();
      say('Menyimpan versi RPH…');
      guard(await saveGeneratedRphRecord(ctx),'Versi RPH gagal disimpan. Penghantaran dihentikan.');
      safe();
      say('Menyediakan fail Word di Drive…');
      const {file}=await ensureGeneratedRphDriveFile(ctx,token);
      safe();
      guard(file?.id,'Fail Word belum disahkan.');
      const current=await read();
      guard(first.id===current.id&&fingerprint(first)===fingerprint(current),'Lampiran berubah. Semak tugasan di Classroom.');
      let attached=current;
      if(!fileIds(current).includes(file.id)){
        guard(files(current).length<20,'Had lampiran dicapai. Semak tugasan.');
        guard(!files(current).some(x=>x.driveFile?.title===file.name),'Fail bernama sama sudah dilampirkan. Semak di Classroom sebelum menghantar.');
        say('Melampirkan Word…');
        await modifyMySubmissionAttachments(token,c.id,a.id,current.id,file);
        safe();
        attached=await read();
        guard(attached.id===first.id&&fileIds(attached).includes(file.id)&&
          fingerprint(attached)===fingerprint({assignmentSubmission:{attachments:[...files(first),{driveFile:{id:file.id}}]}}),
          'Senarai lampiran tidak sepadan. Semak di Classroom.');
      }
      if(!final){say('Word dilampirkan. Tugasan belum dihantar.');return}
      safe();
      say('Menghantar tugasan…');
      const res=await fetch(workURL(c,a)+'/studentSubmissions/'+encodeURIComponent(attached.id)+':turnIn',{
        method:'POST',headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)
      });
      safe();
      guard(res.ok,'Google tidak mengesahkan penghantaran. Semak di Classroom.');
      const done=await listMySubmission(token,c.id,a.id);
      safe();
      guard(done?.id===attached.id&&done.state==='TURNED_IN','Status belum disahkan. Semak di Classroom.');
      results.set(a,'Sudah dihantar. Buka tugasan untuk melihat rekod di Classroom.');render(c,a);
      say('Dihantar · '+a.title);toast('Penghantaran disahkan oleh Google Classroom.');
    }finally{ctx._classBusy=false}
  }
  function deadline(value){
    const d=new Date(value+':00+08:00');
    guard(Number.isFinite(+d)&&+d>Date.now(),'Pilih tarikh dan masa akhir yang akan datang.');
    return {dueDate:{year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate()},dueTime:{hours:d.getUTCHours(),minutes:d.getUTCMinutes()}};
  }
  async function manage(create){
    const {c,a,check}=begin(true);
    const week=Number(node('weeklyNumber').value),due=node('weeklyDue').value;
    let payload;
    if(create){
      guard(Number.isInteger(week)&&week>=1&&week<=53,'Masukkan minggu RPT 1 hingga 53.');
      payload={title:'eRPH Minggu '+week+' · '+due.slice(0,4),workType:'ASSIGNMENT',state:'PUBLISHED',
        description:'Lampirkan semua fail Word RPH minggu ini dan hantar selepas semakan.',...deadline(due)};
      if(!confirm(['Terbitkan kepada semua peserta?',c.name,c.section,payload.title,due.replace('T',' ')+' (Malaysia)'].filter(Boolean).join('\n')))return;
    }else guard(a,'Pilih tugasan dahulu.');
    say('Menyemak kebenaran pengajar…');
    const token=await requestDriveToken('current',true);
    check();await verify(token,check);
    if(create){
      const existing=await listStudentAssignments(token,c.id);check();
      guard(!existing.some(x=>x.title===payload.title),'Tugasan minggu ini sudah ada. Semak senarai Classroom.');
      guard(Number(node('weeklyNumber').value)===week&&node('weeklyDue').value===due,'Tetapan berubah. Semak semula.');
      const created=await googleJson(url(c),token,{method:'POST',body:JSON.stringify(payload)});
      check();
      guard(created?.id&&created.state==='PUBLISHED','Semak penerbitan dalam Classroom.');
      CLASSROOM_ASSIGNMENTS.unshift(created);
      const select=node('rphClassroomAssignment');
      select.add(new Option(created.title,created.id));select.value=created.id;
      updateClassroomAssignmentActions();
      say('Diterbitkan · '+created.title);return;
    }
    const counts={sent:0,returned:0,pending:0,late:0};
    let page='';
    do{
      const params=new URLSearchParams({pageSize:'100',fields:'studentSubmissions(state,late),nextPageToken'});
      if(page)params.set('pageToken',page);
      const data=await googleJson(workURL(c,a)+'/studentSubmissions?'+params,token);check();
      for(const s of data.studentSubmissions||[]){
        if(s.state==='TURNED_IN')counts.sent++;
        else if(s.state==='RETURNED')counts.returned++;
        else counts.pending++;
        if(s.late&&['TURNED_IN','RETURNED'].includes(s.state))counts.late++;
      }
      page=data.nextPageToken;
    }while(page);
    node('weeklyCounts').textContent='Dihantar '+counts.sent+' · Dipulangkan '+counts.returned+' · Belum dihantar '+counts.pending+' · Lewat '+counts.late;
    say('Status terkini · '+a.title);
  }
  async function run(job){
    if(busy)return;
    busy=true;
    const panel=node('weeklyTools'),owner=state.user?.id;
    say('');
    buttons.forEach(id=>node(id).disabled=true);
    try{await job()}catch(e){
      if(panel===node('weeklyTools')&&owner===state.user?.id){
        say((e.message||'Operasi gagal.')+' Semak Classroom sebelum mencuba lagi.');
      }
    }finally{
      busy=false;
      if(node('weeklyTools')){
        buttons.forEach(id=>node(id).disabled=false);
        node('weeklyReport').disabled=!task();
      }
    }
  }
  function bind(){
    node('weeklyCheck').onclick=inspect;
    node('weeklySend').onclick=()=>run(()=>submit(true));
    node('addRphMyWork').onclick=()=>run(()=>submit(false));
    node('weeklyCreate').onclick=()=>run(()=>manage(true));
    node('weeklyReport').onclick=()=>run(()=>manage(false));
    node('weeklyNumber').value=node('rphWeek')?.value||'';
  }
  window.rphWeekly={bind,render,shortcut,focusTarget,inspect};
})();
