const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
assert.ok(html.indexOf('id="rphRoute"')>0 && html.indexOf('id="rphRoute"')<html.indexOf('id="generateRph"'));
const nodes={};
for(const id of ['rphFreshAi','rphLibraryMode','generateRph','rphModeInfo']){
  assert.equal(html.split('id="'+id+'"').length,2);
  nodes[id]={addEventListener(k,f){this[k]=f}};
}
const ctx={window:{},document:{getElementById:id=>nodes[id]}};
vm.runInNewContext(fs.readFileSync('rph-fresh-ai.js','utf8'),ctx);
assert.match(nodes.generateRph.textContent,/AI Fusion/);
nodes.rphFreshAi.checked=false;
nodes.rphLibraryMode.change();
assert.match(nodes.generateRph.textContent,/Library/);
nodes.rphFreshAi.checked=true;
nodes.rphFreshAi.change();
assert.match(nodes.generateRph.textContent,/AI Fusion/);
const release=html.match(/fusion=(\d+[a-z])/)[1];
for(const path of ['app-v03334-original.js','app-v03334.js','sw.js'])assert.ok(fs.readFileSync(path,'utf8').includes(release));
console.log('PASS mobile controls, labels, release consistency');
