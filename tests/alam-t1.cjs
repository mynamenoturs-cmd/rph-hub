const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const subject='Alam dan Manusia';
const base={sourceSteps:[{text:'Contoh'},{text:'Padankan',bbm:'Carta'},{text:'Nilai'}],pbdEvidence:{method:'Lisan'}};
let request;
const ctx={performance,AbortSignal,document:{getElementById:()=>null},isLogicalObjectiveText:()=>true,
  getSubject:()=>({name:subject}),buildSourceAwarePedagogy:()=>base,
  rphConnection:{session:async()=>'test',submit:async(url,opts)=>{
    request=JSON.parse(opts.body);
    return {ok:true,json:async()=>({ok:true,blocks:request.blocks.map((_,i)=>({text:'Murid mengenal '+(i+1)+' ciri.'}))})};
  }}};
ctx.window=ctx;
for(const file of ['rph-fresh-ai.js','rph-alam-t1.js'])vm.runInNewContext(read(file),ctx);
const api=ctx.rphAlamT1;
const rows=read('rph-alam-t1.js').split('\n').filter(s=>s.startsWith('    ["')).map(s=>JSON.parse(s.trim().slice(0,-1)));
assert.equal(rows.length,72);
const map={year:1,academic_year:2027,week_no:1,session_no:1,title:'Badan saya',sp:'1.1.1'};
for(const [i,[title,sp,pak,diff]] of rows.entries()){
  const m={...map,week_no:1+Math.floor(i/2),session_no:1+i%2,title,sp};
  const p=ctx.buildSourceAwarePedagogy(m);
  assert.ok(p.sourceSteps[1].text.includes(pak)&&p.sourceSteps[1].text.includes(diff),title);
  assert.equal(p.sourceSteps[1].bbm,'Carta');
  assert.equal(p.pbdEvidence,base.pbdEvidence);
  assert.ok(p.sourceSteps.every(s=>s.text.includes('Guru 1')&&s.text.includes('Guru 2')));
}
assert.equal(base.sourceSteps[1].text,'Padankan');
assert.equal(ctx.buildSourceAwarePedagogy({...map,year:2}),base);
assert.equal(api.applies(subject,{...map,academic_year:2026}),false);
for(const change of [{sp:'1.1.10'},{title:'Bunyi'},{session_no:3},{week_no:37}]){
  assert.ok(!api.instruction({...map,...change}).includes(rows[0][2]));
}
async function run(name){
  return ctx.__RPH_FRESH_AI__.generate({map,subject:name,activities:['Kenal muka'],btRef:'BT',signal:new AbortController().signal});
}
(async()=>{
  const result=await run(subject);
  assert.equal(request.blocks.length,12);
  assert.ok(request.instruction.includes(rows[0][2]));
  assert.match(result.pedagogy.sourceSteps[1].text,/PAK21.*\nGuru 2.*PdP Terbeza/);
  assert.match(result.pedagogy.sourceSteps[0].text,/Penyertaan sukarela/);
  assert.equal(result.map.sp,map.sp);
  const other=await run('Sains');
  assert.ok(!request.instruction.includes('Pengajaran bersama'));
  assert.equal(other.pedagogy.sourceSteps[1].text,'Murid mengenal 5 ciri.');
  console.log('72 sessions, source guards, template, mock Fusion and Sains passed');
})().catch(e=>{console.error(e);process.exitCode=1});
