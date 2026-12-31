const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest'));
assert.equal(manifest.theme_color,'#0b1223');
assert.equal(manifest.background_color,manifest.theme_color);
assert.ok(html.includes('name="theme-color" content="'+manifest.theme_color+'"'));
const script=html.split('id="hubLaunch" hidden>')[1].split('<script>')[1].split('</script>')[0];
function launch(){
 const timers={},root={hidden:true,classList:{add(){}},style:{setProperty(k,v){root.width=v}}};
 const document={readyState:'loading',getElementById:id=>id==='hubLaunch'?root:{},addEventListener(k,fn){this[k]=fn}};
 const window={addEventListener(){}};
 vm.runInNewContext(script,{window,document,setTimeout(fn,n){timers[n]=fn;return n},clearTimeout(n){delete timers[n]}});
 return {root,document,timers,boot:window.portalBoot};
}
const {root,document,timers,boot}=launch();
assert.equal(root.hidden,false);
boot.step(56,'data');boot.step(34,'session');assert.equal(root.width,'56%');
boot.finish();assert.equal(root.width,'56%');
document.readyState='interactive';document.DOMContentLoaded();
assert.equal(root.width,'100%');timers[540]();assert.equal(root.hidden,true);
const slow=launch();slow.timers[15000]();slow.boot.finish();assert.equal(slow.root.hidden,true);
const failed=launch();failed.boot.dismiss();failed.boot.step(80,'data');assert.equal(failed.root.hidden,true);
assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
const worker=fs.readFileSync('sw.js','utf8');
for(const icon of manifest.icons){
  const png=fs.readFileSync(icon.src);
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20));
  assert.ok(worker.includes('./'+icon.src));
}
