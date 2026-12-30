const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app-v03334-original.js','utf8');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const nodes={},label={classList:{add(){},remove(){}}},$=k=>nodes[k]??={value:'',dataset:{},closest:()=>label,removeAttribute(k){delete this[k]},set innerHTML(html){this.html=html;this.value=''}};
const participant={id:'p',name:'eRPH SKPT 2026',alternateLink:'https://classroom.google.com/c/p'},teacher={id:'t',name:'Class'};
let courses=[teacher,participant],late;
const ctx={$,state:{},CLASSROOM_COURSES:[],CLASSROOM_ASSIGNMENTS:[],classroomRevision:0,DRIVE_ACCESS_TOKEN:'demo',DRIVE_TOKEN_EXPIRES_AT:Date.now()+900000,
 escapeHtml:s=>s,ensureRphClassroomBrowser(){},ensureStudentAddWorkUi(){},driveAccountMode:()=>'current',requestDriveToken:async()=>'demo',
 listAccessibleClassrooms:async()=>courses,listTeacherClassrooms:async()=>courses.filter(c=>c===teacher),listClassroomTopics:async()=>[],
 listStudentAssignments:async(token,id)=>[{id,title:id,alternateLink:'https://classroom.google.com/a/'+id}],
 toast:msg=>{throw Error(msg)}};
vm.runInNewContext(part('function updateClassroomAssignmentActions','async function addGeneratedRphToMyWork')+part('function setClassroomStatus','function classroomMaterialPayload'),ctx);
(async()=>{
 const course=$('#rphClassroomCourse'),a=$('#rphClassroomAssignment'),open=$('#openClassroomAssignment'),auto=$('#rphClassroomAuto');
 await ctx.connectGoogleClassroom();
 assert.match(course.html,/eRPH SKPT 2026 — Peserta/);assert.doesNotMatch(course.html,/disabled/);
 course.value='t';await ctx.refreshClassroomTarget();assert.equal(auto.disabled,false);auto.checked=true;
 course.value='p';await ctx.refreshClassroomTarget();a.value='p';ctx.updateClassroomAssignmentActions();
 assert.ok(auto.disabled&&!auto.checked&&$('#sendRphClassroom').hidden);
 assert.equal(open.dataset.href,'https://classroom.google.com/a/p');assert.ok(!open.disabled&&!open.hidden);
 assert.equal($('#classroomCourseLink').href,participant.alternateLink);
 courses=[participant];await ctx.connectGoogleClassroom();assert.equal(course.value,'p');
 ctx.listStudentAssignments=()=>new Promise(r=>late=r);
 const pending=ctx.refreshClassroomTarget();await Promise.resolve();
 course.value='';await ctx.refreshClassroomTarget();late([{id:'old'}]);await pending;
 assert.equal(ctx.CLASSROOM_ASSIGNMENTS.length,0);assert.ok(open.hidden);
 console.log('PASS participant assignment, teacher controls, only participant and stale selection');
})().catch(e=>{console.error(e);process.exitCode=1});
