const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const app=fs.readFileSync('app-v03334-original.js','utf8');
const html=fs.readFileSync('index.html','utf8');
assert.match(html,/script src="rph-weekly.js/);
assert.ok(app.includes('window.rphWeekly?.bind()')&&app.includes('window.rphWeekly?.render(course,assignment)'));
for(const id of ['weeklySend','weeklyReport','weeklyCreate','weeklyNumber','weeklyDue','addRphMyWork'])assert.equal(app.split('id="'+id+'"').length,2);
const nodes={},el=id=>nodes[id]??={value:'',add(){}};
const c={id:'c',name:'Sekolah',canPublish:false},a={id:'a',state:'PUBLISHED',title:'eRPH Minggu 1',associatedWithDeveloper:true,workType:'ASSIGNMENT'};
const draft={week:1,validation:{checks:[{ok:true}]}};
const state={user:{id:'u',email:'test@example.invalid'},access:{status:'allowed'},currentGeneratedRph:draft};
const sub={id:'s',state:'NEW',associatedWithDeveloper:true,courseWorkId:'a',assignmentSubmission:{attachments:[]}};
let saves=0,uploads=0,adds=0,sends=0,posts=0,confirm=true,change=false,account=state.user.email;
el('rphClassroomCourse').value='c';el('rphClassroomAssignment').value='a';
const ctx={state,window:{},document:{getElementById:el},CLASSROOM_COURSES:[c],CLASSROOM_ASSIGNMENTS:[a],classroomRevision:2,DRIVE_ACCESS_TOKEN:'token',
 driveAccountMode:()=>'current',isAdmin:()=>true,AbortSignal,URLSearchParams,toast(){},normEmail:x=>x,confirm:()=>confirm,
 generatedRphEditableSnapshot:()=>({}),generatedRphFileName:()=>'test.docx',currentReflectionData:()=>({}),
 driveJson:async()=>({user:{emailAddress:account}}),listMySubmission:async()=>structuredClone(sub),
 saveGeneratedRphRecord:async()=>{saves++;return true},ensureGeneratedRphDriveFile:async()=>{uploads++;if(change)ctx.classroomRevision++;return {file:{id:'file'}}},
 modifyMySubmissionAttachments:async()=>{adds++;sub.assignmentSubmission.attachments.push({driveFile:{id:'file'}})},
 fetch:async(url,opts)=>{assert.ok(url.endsWith('/a/studentSubmissions/s:turnIn'));assert.equal(opts.method,'POST');assert.equal(opts.body,undefined);sends++;sub.state='TURNED_IN';return {ok:true}},
 requestDriveToken:async(mode,manage)=>{assert.ok(manage);return 'admin'},
 listStudentAssignments:async()=>ctx.CLASSROOM_ASSIGNMENTS,updateClassroomAssignmentActions(){},
 googleJson:async(url,t,opts)=>{
 if(opts?.method==='POST'){
  posts++;const data=JSON.parse(opts.body);
  assert.equal(t,'admin');assert.equal(data.workType,'ASSIGNMENT');assert.deepEqual(data.dueDate,{year:2098,month:12,day:31});
  assert.deepEqual(data.dueTime,{hours:17,minutes:30});return {...data,id:'new'};
 }
 if(url.includes('studentSubmissions?'))return url.includes('pageToken=next')?{studentSubmissions:[{state:'NEW'}]}:{studentSubmissions:[{state:'TURNED_IN',late:true},{state:'RETURNED'}],nextPageToken:'next'};
 return a;
 }};
vm.runInNewContext(fs.readFileSync('rph-weekly.js','utf8'),ctx);
const ui=ctx.window.rphWeekly;ui.bind();
const click=id=>el(id).onclick(),send=()=>click('weeklySend');
(async()=>{
 await click('weeklyCreate');assert.equal(posts,0);
 draft.editMode=true;ui.shortcut();assert.match(el('draftClassroom').textContent,/Selesai edit/);
 draft.editMode=false;ui.shortcut();assert.match(el('draftClassroom').textContent,/Semak & hantar/);
 let focused=false;
 el('weeklySend').focus=()=>focused=true;el('weeklySend').scrollIntoView=()=>{};
 ui.focusTarget();assert.ok(focused);assert.equal(sends,0);
 a.associatedWithDeveloper=false;ui.render(c,a);assert.ok(el('weeklySend').hidden);assert.match(el('draftClassroom').textContent,/manual/);await send();
 ctx.classroomReadToken=()=> 'token';ctx.withTimeout=p=>p;
 const get=ctx.googleJson;
 ctx.googleJson=async()=>({...a,courseId:c.id});
 await ui.inspect();assert.match(el('weeklyHint').textContent,/tidak mengesahkan/);
 ctx.googleJson=async()=>{throw Error('offline')};
 await ui.inspect();assert.match(el('weeklyHint').textContent,/belum dapat/);
 ctx.googleJson=async()=>({...a,courseId:c.id,associatedWithDeveloper:true});
 sub.state='TURNED_IN';await ui.inspect();assert.match(el('weeklyHint').textContent,/Sudah dihantar/);
 sub.state='NEW';await ui.inspect();assert.equal(a.associatedWithDeveloper,true);assert.equal(saves,0);assert.equal(sends,0);
 ctx.googleJson=get;
 a.associatedWithDeveloper=true;ui.render(c,a);assert.ok(!el('weeklySend').hidden);
 sub.associatedWithDeveloper=false;await send();sub.associatedWithDeveloper=true;
 draft.week=2;await send();draft.week=1;
 draft.validation.checks[0].ok=false;await send();draft.validation.checks[0].ok=true;
 account='other';await send();account=state.user.email;
 confirm=false;await send();confirm=true;assert.equal(saves,0);
 change=true;await send();assert.equal(adds,0);change=false;
 await click('addRphMyWork');assert.equal(adds,1);assert.equal(sends,0);
 await send();assert.match(el('weeklyResult').textContent,/Dihantar/);assert.equal(adds,1);assert.equal(sends,1);
 await send();assert.equal(sends,1);assert.equal(uploads,3);
 c.canPublish=true;ui.render(c,a);assert.ok(!el('weeklyAdmin').hidden);assert.ok(el('weeklySend').hidden);
 el('weeklyNumber').value='2';el('weeklyDue').value='2099-01-01T01:30';
 await click('weeklyCreate');assert.equal(posts,1);
 await click('weeklyCreate');assert.equal(posts,1);
 await click('weeklyReport');assert.match(el('weeklyCounts').textContent,/Dihantar 1 · Dipulangkan 1 · Belum dihantar 1 · Lewat 1/);
 console.log('PASS weekly admin creation, timezone, paged reports, eligibility, confirmation, file reuse, account and submission guards');
})().catch(e=>{console.error(e);process.exitCode=1});
