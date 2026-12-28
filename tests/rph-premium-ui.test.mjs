// Guard: premium UI layer mesti dimuatkan selepas gaya asas dan kekal sebagai
// lapisan visual sahaja (tiada JS/ID baharu yang diperlukan enjin RPH).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const html = await fs.readFile(new URL('index.html', root), 'utf8');
const premium = await fs.readFile(new URL('style-premium.css', root), 'utf8');
const base = await fs.readFile(new URL('style-v03334.css', root), 'utf8');
const sw = await fs.readFile(new URL('sw.js', root), 'utf8');
const headers = await fs.readFile(new URL('_headers', root), 'utf8');

// 1. Urutan cascade: gaya asas dahulu, kemudian lapisan premium.
const baseAt = html.indexOf('href="style-v03334.css"');
const premiumAt = html.indexOf('href="style-premium.css"');
assert.ok(baseAt > -1, 'style-v03334.css mesti masih dilink');
assert.ok(premiumAt > baseAt, 'style-premium.css mesti dimuatkan SELEPAS style-v03334.css');

// 2. Gaya asas tidak disentuh oleh lapisan premium (fail asli dikekalkan).
assert.ok(base.includes('body{margin:0;font-family:Inter'), 'style-v03334.css asal dikekalkan');

// 3. PWA: aset premium dicache dan shell network-first.
assert.ok(sw.includes("'./style-premium.css'"), 'style-premium.css mesti dalam ASSETS servis worker');
assert.ok(sw.includes('style-premium\\.css'), 'style-premium.css mesti dianggap shell (network-first)');
assert.ok(headers.includes('/style-premium.css'), '_headers mesti nyahcache style-premium.css');

// 4. Lapisan premium: token & komponen utama.
for (const marker of [
  '--brand-deep', '--gold', '--shadow-lift',
  '.brand-mark', '.hud-nav button.active', '.hud-nav button.active::before',
  '.topbar', '.hero', '.stat::before', '.stat strong', '.primary',
  '.ghost', '.quick-grid button', '.upload-card', '.upload-icon',
  '.bottom-nav button.active', 'body .fusion-panel', '.auth-gate-card',
  '.rph-flow li', '.rph-preview', '.week-session-card',
  '@media (prefers-reduced-motion: reduce)', '@media print',
]) {
  assert.ok(premium.includes(marker), `style-premium.css hilang penanda: ${marker}`);
}

// 5. Tiada perubahan pada struktur ID/kelas yang dibaca JS: lapisan premium
//    hanya menyasarkan kelas yang sudah wujud dalam index.html atau JS.
const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
for (const id of ['authGate','gateGoogleLogin','hud','toggleHud','rphPreview','dashboard','rph','bottom-nav']) {
  assert.ok(id === 'bottom-nav' || htmlIds.has(id), `ID penting hilang dalam index.html: ${id}`);
}
assert.ok(html.includes('class="bottom-nav"'), 'bottom-nav kekal dalam index.html');

// 6. Tema warna diselaraskan (Midnight & Gold).
assert.ok(html.includes('<meta name="theme-color" content="#0d1030" />'), 'theme-color premium');
assert.ok(html.includes('<meta name="color-scheme" content="light" />'), 'color-scheme meta');

// 7. Susun atur portal: kumpulan HUD, butang HUD, portal modul.
for (const marker of [
  '.hud-nav-label', '.hud-foot-actions', '.portal-grid', '.portal-tile',
  '.portal-ico', '.portal-copy', '.portal-go', '.hero-tags', '.hero-copy',
]) {
  assert.ok(premium.includes(marker), `style-premium.css hilang penanda: ${marker}`);
}
assert.ok(html.includes('class="hud-nav-label"'), 'HUD nav mesti berkumpulan');
assert.ok(html.includes('class="hud-foot-actions"'), 'Butang HUD berkumpulan');
assert.ok(html.includes('class="quick-grid portal-grid"'), 'Portal modul guna grid portal');
assert.ok(!html.includes('class="quick-grid seven"'), 'Quick grid lama diganti portal grid');

console.log('Premium UI layer: cascade order, PWA assets, tokens and components PASS');
