// Guard: mod "Jana semula dengan AI" — penjanaan mesti boleh langkau
// blueprint/source-plan dan pustaka aktiviti/induksi (kandungan library).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const app = fs.readFileSync(new URL('app-v03334-original.js', root), 'utf8');
const mod = fs.readFileSync(new URL('rph-fresh-ai.js', root), 'utf8');
const loader = fs.readFileSync(new URL('app-v03334.js', root), 'utf8');
const html = fs.readFileSync(new URL('index.html', root), 'utf8');

// 1. Urutan loader: fresh-ai selepas app asal, sebelum hotfix blueprint.
const appAt = loader.indexOf('app-v03334-original.js');
const freshAt = loader.indexOf('rph-fresh-ai.js');
const firstBlueprintAt = loader.indexOf('rph-bm-year2-unit1-blueprint-hotfix.js');
assert.ok(appAt > -1 && freshAt > appAt, 'rph-fresh-ai.js mesti dimuatkan selepas app-v03334-original.js');
assert.ok(firstBlueprintAt > freshAt, 'rph-fresh-ai.js mesti dimuatkan sebelum hotfix blueprint membalut fungsi');

// 2. Penjanaan guna fungsi asal + langkau override BM1 bila mod fresh aktif.
assert.ok(app.includes('const freshAI=window.__RPH_FRESH_AI__?.enabled===true;'), 'bendera freshAI mesti wujud');
assert.ok(app.includes('(freshAI&&window.rphFreshAiBuildPedagogy)?window.rphFreshAiBuildPedagogy(map,activities,btRef,uiEn,classId):buildSourceAwarePedagogy('), 'pedagogi fresh guna fungsi asal');
assert.ok(app.includes('(freshAI&&window.rphFreshAiEffectiveMap)?window.rphFreshAiEffectiveMap(map,ev,built):effectiveRphLessonMap('), 'effective map fresh guna fungsi asal');
assert.ok(app.includes('if(!freshAI&&!approvedContext&&window.BmYear1CanonicalRph?.applies('), 'kanonik BM1 dilangkau dalam mod fresh');
for (const w of ['29Plan', '30Review', '31Plan', '32Plan', '33Plan', '34Plan', '35Plan', '36Plan', '28Plan']) {
  assert.ok(app.includes(`const needsW${w}=!freshAI&&!approvedContext`), `override BM1 W${w} mesti dilangkau dalam mod fresh`);
}
assert.ok(app.includes('const isBm1W37=!freshAI&&!approvedContext'), 'override BM1 W37 mesti dilangkau dalam mod fresh');
assert.ok(app.includes('const exactWordSession=!freshAI&&!approvedContext&&Boolean(reviewedBm1?.applies('), 'rujukan Word BM1 dilangkau dalam mod fresh');
assert.ok(app.includes("const wordSessionSelected=!freshAI&&subjectRoute==='bm'"), 'gate Word BM1 dilangkau dalam mod fresh');

// 3. UI: checkbox mod jana semula.
assert.ok(html.includes('id="rphFreshAi"'), 'checkbox rphFreshAi mesti ada dalam index.html');
assert.ok(html.includes('class="rph-fresh-toggle"'), 'label toggle mesti ada');

// 4. Simulasi modul: tangkap fungsi asal, kosongkan pustaka semasa bina, pulihkan.
const calls = [];
const checkbox = { checked: false, listeners: {}, addEventListener(n, fn) { this.listeners[n] = fn; } };
const sandbox = {
  console,
  state: { rphActivityLibrary: [{ key: 'a' }], rphInductionLibrary: [{ key: 'i' }] },
  document: { readyState: 'complete', getElementById: id => (id === 'rphFreshAi' ? checkbox : null) },
  localStorage: { store: {}, getItem(k) { return this.store[k] ?? null; }, setItem(k, v) { this.store[k] = v; } },
  buildSourceAwarePedagogy(map, acts, btRef, uiEn, classId) {
    calls.push({ lib: sandbox.state.rphActivityLibrary.length, ind: sandbox.state.rphInductionLibrary.length });
    return { sourceSteps: [], librarySteps: {} };
  },
  effectiveRphLessonMap(map) { return { ...map, __effective: true }; },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(mod, sandbox, { filename: 'rph-fresh-ai.js' });

assert.equal(sandbox.__RPH_FRESH_AI__.enabled, true, 'mod fresh aktif secara lalai');
assert.equal(checkbox.checked, true, 'checkbox diselaraskan dengan mod');

const ped = sandbox.rphFreshAiBuildPedagogy({ id: 'm1' }, ['akt'], 'm/s 33', false, 'c1');
assert.ok(ped && Array.isArray(ped.sourceSteps), 'pedagogi asal dipanggil');
assert.deepEqual(calls[0], { lib: 0, ind: 0 }, 'pustaka aktiviti/induksi dikosongkan semasa bina');
assert.equal(sandbox.state.rphActivityLibrary.length, 1, 'pustaka aktiviti dipulihkan');
assert.equal(sandbox.state.rphInductionLibrary.length, 1, 'pustaka induksi dipulihkan');

const eff = sandbox.rphFreshAiEffectiveMap({ id: 'm1' }, {}, {});
assert.equal(eff.__effective, true, 'effective map asal dipanggil');

checkbox.checked = false;
checkbox.listeners.change();
assert.equal(sandbox.__RPH_FRESH_AI__.enabled, false, 'uncheck mematikan mod fresh');
assert.equal(sandbox.localStorage.store['rph-fresh-ai-v1'], '0', 'pilihan disimpan');

console.log('rph fresh AI (jana semula) guard: PASS');
