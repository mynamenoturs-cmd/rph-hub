const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=path=>fs.readFileSync(path,'utf8');
const nodes={},el=id=>nodes[id]??={id,dataset:{},parentElement:{style:{setProperty(){}}},classList:{toggle(k,v){this[k]=v},contains(k){return this[k]}},addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},querySelectorAll:()=>[]};
const stages=['session','source','model','verify'].map(el);
el('hubCore').querySelectorAll=()=>stages;
el('rphFreshAi').checked=true;
const window={addEventListener(){}},settings=new Map();
let now=0,tick;
vm.runInNewContext(read('hub-display.js'),{window,state:{lessonMaps:[{verification_status:'verified'},{}]},document:{getElementById:el,body:el('body'),addEventListener(){}},matchMedia:()=>({matches:true}),navigator:{},localStorage:{getItem:k=>settings.get(k),setItem:(k,v)=>settings.set(k,v)},performance:{now:()=>now},setInterval:fn=>tick=fn,clearInterval:()=>tick=null});
const hud=window.hubDisplay;
assert.equal(el('mapScene').dataset.ratio,'0.5');
el('loginTheme').onclick();assert.ok(el('body').classList.midnight);
assert.equal(settings.get('hub-theme'),'night');
el('hubTheme').onclick();assert.equal(el('loginTheme')['aria-pressed'],'false');
assert.ok(el('hubMotion').disabled);
hud.phase('session');now=61000;hud.phase('model');tick();
assert.equal(el('phaseClock').textContent,'1:01');
assert.ok(stages[2].classList.live&&!stages[2].classList.lit);
hud.phase('verify');assert.equal(stages.filter(x=>x.classList.lit).length,3);
hud.phase('done');assert.equal(tick,null);assert.ok(stages.every(x=>x.classList.lit));
hud.phase('edit');hud.phase('editError');assert.equal(tick,null);assert.ok(stages.every(x=>!x.classList.live));
(async()=>{
 const three=await import('data:text/javascript;base64,'+Buffer.from(read('vendor/three.module.js')).toString('base64'));
 let frame,scene;
 class Renderer{
   domElement={addEventListener(){},remove(){}};
   setSize(){}
   render(s,c){scene=s;s.updateMatrixWorld();c.updateMatrixWorld()}
 }
 const ctx={T:{...three,WebGLRenderer:Renderer},performance:{now:()=>100},requestAnimationFrame:fn=>frame=fn,cancelAnimationFrame:()=>frame=null};
 vm.runInNewContext(read('hub-scenes.js').replace(/^import .*\n/,'').replace('export function','function'),ctx);
 const ui=ctx.createScenes(),host=id=>({id,dataset:{ratio:'0.5'},classList:{add(){},remove(){}},appendChild(){}});
 ui.show(host('mapScene'));
 const [meter,book]=scene.children.filter(x=>x.isGroup);
 assert.ok(meter.visible&&!book.visible);
 assert.equal(meter.children[1].geometry.drawRange.count,7200);
 ui.show(host('bookScene'));frame(500);
 assert.ok(book.visible&&!meter.visible);
 book.traverse(x=>{if(x.geometry)assert.ok(x.geometry.attributes.position.array.every(Number.isFinite))});
 ui.show(null);assert.equal(frame,null);
 console.log('PASS theme, motion preference, timer, stages and Three.js geometry with mock renderer');
})().catch(e=>{console.error(e.message);process.exitCode=1});

(async()=>{
 const three=await import('data:text/javascript;base64,'+Buffer.from(read('vendor/three.module.js')).toString('base64'));
 let frame,scene,camera;
 class Renderer{
   domElement={addEventListener(){}};
   setSize(w,h){assert.ok(w<=1280&&h>0)}
   render(s,c){scene=s;camera=c;s.updateMatrixWorld();c.updateMatrixWorld()}
 }
 const ctx={T:{...three,WebGLRenderer:Renderer},window:{addEventListener(){},devicePixelRatio:3},
   document:{createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})},
   requestAnimationFrame:fn=>{frame=fn;return 1},cancelAnimationFrame:()=>frame=null};
 vm.runInNewContext(read('hub-orb.js').replace(/^import .*\n/,'').replace('export function','function'),ctx);
 const host={clientWidth:320,clientHeight:153,classList:{toggle(){}},appendChild(){},addEventListener(){}};
 const core=el('hubCore'),orb=ctx.createOrb(host,core);
 for(const width of [275,320,720]){
   host.clientWidth=width;orb.show(true);
   for(const phase of ['session','source','model','verify','done','error']){
     hud.phase(phase);frame(now+=100);
     assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
     scene.traverse(x=>{if(x.geometry)assert.ok(x.geometry.attributes.position.array.every(Number.isFinite))});
   }
   orb.show(false);assert.equal(frame,null);
 }
 console.log('PASS Three.js generation scene, six phases, responsive camera, pause');
})().catch(e=>{console.error(e);process.exitCode=1});
