const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium'});
 try{
 const page=await browser.newPage();
 page.on('pageerror',e=>console.log(e.message));
 page.on('console',m=>console.log(m.text().slice(0,250)));
 await page.route('**/*',r=>r.abort());
 const read=f=>fs.readFileSync(f,'utf8');
 await page.setContent(read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,''));
 await page.addScriptTag({path:require.resolve('jszip/dist/jszip.min.js')});
 await page.addScriptTag({content:read('app-v03334-original.js').split("$$('[data-go]').forEach")[0]});
 await page.evaluate(()=>{
  Object.assign(state,{user:{id:'t'},profile:{full_name:'Guru'},students:[],classes:[{id:'c',year:3,name:'3 Sapphire'}],subjects:[{id:'s',name:'Pendidikan Islam',code:'PI'}],
   timetable:[{id:'slot',day_of_week:1,class_id:'c',subject_id:'s',subject_code:'TAS',start_time:'15:45',end_time:'16:45'}],
   sources:[{subject_id:'s',year:3,academic_year:2027,source_type:'rpt',storage_bucket:'r2',storage_path:'test',metadata:{method:'docx'},file_name:'RPT.docx'}]});
  for(const [id,v] of Object.entries({rphDate:'2027-01-11',rphClass:'c',rphSubject:'s',rphSchedule:'slot',rphWeek:'2'})){
   const e=document.getElementById(id);if(e.options)e.add(new Option(v,v));e.value=v;
  }
  requireAuth=()=>true;toast=console.log;
  readPaiWordTables=async()=>[[['ميڠݢو','بيدڠ','ستندرد كاندوڠن','ستندرد ڤمبلاجرن'],['2 Kump A: 10.01.2027-14.01.2027 Kump B: 11.01.2027-15.01.2027','تسميع','ختم','سورة 77-95','هدف','نشاط']]];
  window.rphPlan={choice:()=>({mode:'standard'}),extended:()=>false,formatLabel:()=>''};
  window.calls=0;
  window.rphConnection={session:async()=>'test',submit:async(_,opts)=>{
   calls++;window.payload=JSON.parse(opts.body);
   return Response.json({ok:true,blocks:payload.blocks.map((b,i)=>({text:'موريد ممباچ ٢ ڤتيقن دڠن بتول دان برتجويد '+(i+1)}))});
  }};
  document.querySelector('#generateRph').addEventListener('click',generateRph);
 });
 for(const path of ['rph-fresh-ai.js','rph-pai.js'])await page.addScriptTag({path});
 for(const type of ['tas','khatam','library','quran','ulum','jawi']){
  await page.evaluate(type=>{
   const field=document.getElementById('paiChoice');field.value=type==='library'?'tas':type;field.dispatchEvent(new Event('change'));
   if(['quran','ulum','jawi'].includes(type)){
    document.getElementById('paiSourceMode').value='rpt';
    const read=readPaiWordTables;
    readPaiWordTables=async()=>{
     const tables=await read(),code={quran:'1',ulum:'3',jawi:'7'}[type];
     tables[0][1].splice(1,5,'بيدڠ',code+'.1',code+'.1.1','هدف','نشاط');
     return tables;
    };
   }
   window.confirm=()=>true;
   document.getElementById('rphFreshAi').checked=type!=='library';
   document.getElementById('generateRph').click();
  },type);
  await page.waitForFunction(()=>!document.querySelector('#generateRph').disabled,null,{timeout:4000});
  const result=await page.evaluate(()=>({sections:[...document.querySelectorAll('#rphPreview [data-rph-section]')].map(e=>e.dataset.rphSection).join(''),calls,err:document.querySelector('#rphEmpty').textContent,request:payload.instruction}));
  assert.equal(result.sections,'ABCDEFG',JSON.stringify({...result,request:null}));
  assert.equal(result.calls,({tas:1,khatam:2,library:2,quran:3,ulum:4,jawi:5})[type]);
  if(type==='tas')assert(!result.request.includes('77-95'));
  const data=await page.evaluate(async()=>[...new Uint8Array(await (await buildDocxBlob(state.currentGeneratedRph)).arrayBuffer())]);
  if(process.env.PAI_OUTPUT)fs.writeFileSync(process.env.PAI_OUTPUT+'/'+type+'.docx',Buffer.from(data));
  console.log(type,result.sections,data.length);
 }
 const blocked=await page.evaluate(async()=>{
  const field=document.getElementById('paiChoice');field.value='khatam';field.dispatchEvent(new Event('change'));
  window.confirm=()=>false;
  readPaiWordTables=async()=>[[['ميڠݢو','بيدڠ','ستندرد كاندوڠن','ستندرد ڤمبلاجرن'],['2 Kump A: 10.01.2027-14.01.2027 Kump B: 11.01.2027-15.01.2027','تسميع','ختم','سورة 77-95','هدف','نشاط']]];
  await generateRph();
  return [calls,state.currentGeneratedRph,document.getElementById('rphEmpty').textContent.includes('belum disahkan guru')];
 });
 assert.deepEqual(blocked,[5,null,true]);
 }finally{await browser.close()}
})();
