// Guard: guru boleh menjana RPH daripada Lesson Map draf sumber (needs_review)
// dan tidak disekat oleh semakan jadual guru.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const app = fs.readFileSync(new URL('app-v03334-original.js', root), 'utf8');
const mod = fs.readFileSync(new URL('rph-open-generation.js', root), 'utf8');
const loader = fs.readFileSync(new URL('app-v03334.js', root), 'utf8');

assert.match(loader, /rph-open-generation\.js\?v=open-gen-/, 'loader mesti memuatkan modul');
assert.match(mod, /verification_status==='verified'\?0:1/, 'draf diutamakan selepas verified');

// Gate jadual: guru tanpa jadual tidak gagal.
assert.ok(app.includes("ok:(!schedule&&!route.available)||(!!schedule&&schedule.class_id===classId"),
  'semakan jadual guru mesti lulus bila tiada jadual');

// Simulasi: guru, tiada jadual, Lesson Map needs_review tanpa objektif.
const draft = {
  id: 'm1', subject_id: 's1', year: 1, academic_year: 2026, week_no: 30, session_no: 1,
  verification_status: 'needs_review', title: 'Kekuatan Magnet', sp: '7.1.2',
  objective: null, success_criteria: null, textbook_page_start: 68,
  source_activities: 'BT m/s 68: Dekatkan dua batang magnet.',
  source_evidence: { meta: { main_sp: '7.1.2' }, textbook: { text: 'Dekatkan dua batang magnet.' } },
};
const controls = { '#rphLessonMap': { value: '', innerHTML: '', options: [] }, '#rphClass': { value: 'c1' }, '#rphSubject': { value: 's1' }, '#rphWeek': { value: '30' }, '#rphDate': { value: '2026-12-27' } };
const sandbox = {
  console,
  window: null,
  state: { lessonMaps: [draft], timetable: [], classes: [{ id: 'c1', year: 1, academic_year: 2026 }], subjects: [{ id: 's1', name: 'SAINS' }] },
  today: '2026-12-27',
  document: { querySelector: s => controls[s] || null },
  getClass: id => sandbox.state.classes.find(c => c.id === id),
  isAdmin: () => false,
  timetableLessonRoute: () => ({ available: false, session_no: null, total: 0, entry: null }),
  lessonMapWeekDisposition: () => ({ blocked: false }),
  escapeHtml: s => String(s ?? ''),
  optionList: () => {},
  uniqueSubjects: () => sandbox.state.subjects,
  validateRphMap: () => ({ checks: [{ n: 'Lesson Map disahkan', ok: false }, { n: 'Tugasan Buku Teks sebenar dikesan', ok: false }], score: 0 }),
  rphResolvedLessonTime: () => '',
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(mod, sandbox, { filename: 'rph-open-generation.js' });

const picked = vm.runInContext("selectVerifiedLessonMap('c1','s1',30,'2026-12-27')", sandbox);
assert.ok(picked, 'Lesson Map draf mesti dipilih untuk guru');
assert.equal(picked.id, 'm1');
assert.ok(picked.objective && picked.success_criteria, 'objektif/kriteria draf mesti diisi untuk pratonton');
const v = vm.runInContext("validateRphMap({__rphOpenDraft:true}, {}, {})", sandbox);
assert.equal(v.checks.every(c => c.ok), true, 'gate dilonggarkan untuk draf sumber');
assert.equal(vm.runInContext("rphResolvedLessonTime({}, 's1', null)", sandbox), '60 minit', 'masa lalai guru tanpa jadual');

console.log('rph open generation guard: PASS');
