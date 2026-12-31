const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync('rph-install.js','utf8');
const html=fs.readFileSync('index.html','utf8');
assert.equal(html.match(/data-install-hub hidden/g).length,2);
const node=()=>({addEventListener(key,fn){this[key]=fn}});
function start(userAgent,extra={}){
  const buttons=[node(),node()],native=node(),window=node();
  const choices=['android','ios','desktop'].map(platform=>({dataset:{platform}}));
  const guide={showModal(){this.open=true},close(){this.open=false},querySelectorAll:()=>choices};
  const document={querySelectorAll:()=>buttons,getElementById:id=>id==='installGuide'?guide:native};
  vm.runInNewContext(js,{window,document,navigator:{userAgent,...extra},matchMedia:()=>({matches:false})});
  return {buttons,guide,window,choices,native};
}
(async()=>{
  for(const [ua,options,index] of [['Android',{},0],['iPhone',{},1],['Macintosh',{platform:'MacIntel',maxTouchPoints:5},1],['Windows',{},2]]){
    const {buttons,guide,choices}=start(ua,options);
    await buttons[0].click();
    assert.ok(guide.open&&choices[index].open);
    assert.equal(choices.filter(x=>x.open).length,1);
  }
  assert.ok(start('iPad',{standalone:true}).buttons.every(b=>b.hidden));
  const {buttons,window,guide,native}=start('Android');
  let prompts=0;
  const fire=outcome=>window.beforeinstallprompt({preventDefault(){},prompt(){prompts++},userChoice:Promise.resolve({outcome})});
  fire('dismissed');await buttons[1].click();await buttons[0].click();
  assert.equal(prompts,1);assert.ok(guide.open);
  fire('accepted');await native.click();assert.equal(prompts,2);
  assert.ok(!guide.open&&buttons.every(b=>b.hidden));
  window.appinstalled();assert.ok(buttons.every(b=>b.hidden));
})();
