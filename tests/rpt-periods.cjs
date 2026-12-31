const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app-v03334-original.js','utf8');
const nodes={},ctx={subjectRPTSessionLimit:()=>0,extractMurniWeekSessions:()=>[],rptWeekDisposition:()=>({blocked:false}),
  $:id=>nodes[id]??={},escapeHtml:x=>x,normalizeActivity:s=>s};
vm.runInNewContext(src.slice(src.indexOf('function specialRptPeriod'),src.indexOf('function renderInteractiveRptText')),ctx);
const text='MINGGU\n1-4\n\nMINGGU TRANSISI MURID TAHUN 1\n5\nKump A\n39–40\nUjian Akhir Sesi Akademik (UASA)\n41-43\nPengurusan Akhir Tahun';
const coverage=week_no=>ctx.weekCoverageFromRptChunks([{document_id:'r',content:text}],{week_no});
for(const w of [1,2,3,4,39,40,41,42,43])assert.ok(coverage(w).nonTeaching);
for(const w of [5,12,38,44])assert.ok(!coverage(w).nonTeaching);
assert.equal(ctx.specialRptPeriod('BT: 1-4\nMINGGU TRANSISI',2),null);
assert.equal(ctx.specialRptPeriod('12.1.2026-06.02.2026\nProgram Transisi',2),null);
assert.ok(ctx.specialRptPeriod('Minggu 01 hingga 04 | Program Transisi',2));
ctx.renderSpecialMap(coverage(2),{week_no:2});
assert.match(nodes['#mapAccuracyGate'].innerHTML,/TRANSISI/);
assert.doesNotMatch(nodes['#mapAccuracyGate'].innerHTML,/%/);
assert.equal(nodes['#verifyLessonMap'].disabled,true);
ctx.extractMurniWeekSessions=()=>[{id:'BM1-M02-S1',complete:true,activity:'A'}];
assert.equal(coverage(2).conflict,true);
