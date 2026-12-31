const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const ids=[...html.matchAll(/data-desk="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(ids,['rphDraftPane','rphCloudPane','rphVersionHistory']);
function element(desk){
  return {dataset:{desk},value:'',classList:{add(){}},childElementCount:0,
    addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},
    replaceChildren(){this.childElementCount=0},scrollIntoView(){this.scrolled=true}};
}
const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],element()]));
const tabs=ids.map(element),hero=element();
let historyCalls=0,cloudCalls=0;
const window={ensureRphClassroomBrowser(){cloudCalls++},renderRphVersionHistory(){historyCalls++;nodes.rphVersionHistory.childElementCount++}};
const document={getElementById:id=>nodes[id],querySelectorAll:()=>tabs,querySelector:()=>hero};
vm.runInNewContext(fs.readFileSync('rph-workspace.js','utf8'),{window,document,state:{user:{id:"a"},access:{status:"allowed"}},MutationObserver:class{observe(){}}});
const desk=window.rphDesk;
assert.match(nodes.rphDate.value,/^\d{4}-\d\d-\d\d$/);
nodes.rphPreview.value='Draf guru';
for(const i of [1,2,0,2]){
  tabs[i].click();
  assert.deepEqual(ids.filter(id=>!nodes[id].hidden),[ids[i]]);
  assert.equal(tabs[i]['aria-pressed'],'true');
}
assert.equal(historyCalls,1);assert.equal(cloudCalls,1);
hero.click();assert.equal(nodes.rphDraftPane.hidden,false);
assert.equal(nodes.rphPreview.value,'Draf guru');
nodes.rphSourceBadges.querySelectorAll=()=>[true,false,true,true].map(have=>({classList:{contains:()=>have}}));
desk.review(null);assert.equal(nodes.reviewBrief.textContent,'2/3 sumber utama');
desk.review({checks:[{ok:false}],score:80});desk.showIssue();
assert.ok(nodes.sourceReview.open&&nodes.sourceReview.scrolled);
desk.review({checks:[{ok:true}],score:100});
assert.equal(nodes.reviewBrief.textContent,'100% lulus');
desk.showIssue();assert.ok(nodes.rphEmpty.scrolled);
desk.reset();assert.equal(nodes.rphVersionHistory.childElementCount,0);
assert.equal(nodes.sourceReview.open,false);
nodes.openHomeClassroom.click();
assert.equal(nodes.rphCloudPane.hidden,false);
assert.equal(cloudCalls,2);
hero.click();
assert.equal(nodes.rphDraftPane.hidden,false);
let focused=false;
nodes.saveGeneratedRph={focus(){focused=true},scrollIntoView(){this.scrolled=true}};
nodes.jumpActions.click();
assert.ok(focused&&nodes.saveGeneratedRph.scrolled);
assert.equal(nodes.rphPreview.value,'Draf guru');
assert.equal(nodes.aiSettings.open,false);
console.log('RPH workspace OK');
