(()=>{
'use strict';
const labels={tas:'Tasmik',quran:'Al-Quran',ulum:'Ulum',jawi:'Jawi',khatam:'Khatam al-Quran'};
const names={tas:'تسميع القرآن',quran:'القرآن',ulum:'علوم',jawi:'جاوي',khatam:'ختم القرآن'};
function route(s){
 const code=String(s?.subject_code||'').toUpperCase().replace(/[^A-Z]/g,'');
 const min=v=>Number(v?.slice(0,2))*60+Number(v?.slice(3,5));
 const duration=min(s?.end_time)-min(s?.start_time);
 if(code==='PIQURAN')return duration===60?'khatam':duration===30?'quran':'';
 return ({TAS:'tas',TASMIK:'tas',PIULUM:'ulum',PIJAWI:'jawi',KHATAM:'khatam'})[code]||'';
}
const clean=v=>String(v||'').normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim();
const digits=v=>clean(v).replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16));
function readRows(tables){
 const list=[];
 for(const rows of tables){
  let block=null,header=false;
  for(const row of rows){
   const a=row.map(clean);
   if(/^(?:ميڠ[ݢگڬ]و|minggu)/i.test(a[0])&&/ڤمبلاجرن|pembelajaran|^SP$/i.test(a[3])){
    header=true;block=null;continue;
   }
   if(!header)continue;
   if(a[0]||!row.merges?.includes(0)){
    const week=Number(digits(a[0]).match(/^(\d{1,2})(?:\s|$)/)?.[1]);
    block=week>0&&week<54?{week,dates:a[0]}:null;
   }
   if(!block||!a[1]||!a[2]||!a[3]||a.length<6)continue;
   const codes=Array.from(new Set(digits(a[3]).match(/\b[1-7]\.\d{1,2}\.\d{1,2}\b/g)||[]));
   const type=/تسميع|ختم|tasmik|khatam/i.test(a[1]+' '+a[2])?'khatam':
     codes.length&&codes.every(c=>c[0]===codes[0][0])?(codes[0][0]==='1'?'quran':codes[0][0]==='7'?'jawi':'ulum'):'';
   if(type)list.push({...block,type,codes,field:a[1],sk:a[2],sp:a[3],objective:a[4],activity:a[5]});
  }
 }
 return list;
}
function weekFor(rows,date,group){
 const weeks=new Set(),iso=s=>s.split('.').reverse().join('-');
 for(const r of rows){
  const m=digits(r.dates).match(new RegExp('Kump(?:ulan)?\\s*'+group+'\\s*:\\s*(\\d{2}\\.\\d{2}\\.\\d{4})\\s*[-–—]\\s*(\\d{2}\\.\\d{2}\\.\\d{4})(?!\\d)','i'));
  if(m&&iso(m[1])<=date&&date<=iso(m[2]))weeks.add(r.week);
 }
 return weeks.size===1?[...weeks][0]:0;
}
function draft(row,type){
 if(!row||row.type!==(type==='tas'?'khatam':type))throw Error('Tiada baris RPT sepadan.');
 const parts=[['بيدڠ',type==='ulum'?row.field:names[type]]];
 if(type==='tas'){
  if(!/تسميع|tasmik/i.test(row.field+row.sk))throw Error('Baris ini tidak menyatakan Tasmik.');
  parts.push(['فوکوس','باچاءن اقراء اتاو القرآن مڠيکوت رکود تراخير ستياڤ موريد.'],
    ['اوبجيکتيف','موريد داڤت ممباچ ڤتيقن مڠيکوت تاهڤ ماسڠ٢ دان ممبتولکن کسالهن باچاءن دڠن بيمبيڠن ݢورو.'],
    ['کريتيريا کجاياءن','موريد ممباچ سمولا ڤتيقن يڠ دسمق دڠن مخارج يڠ بتول.'],
    ['اکتيۏيتي','١. ݢورو مڽمق رکود باچاءن دان ممبهاݢيکن موريد مڠيکوت تاهڤ.\n٢. موريد ممباچ سچارا اينديۏيدو دهادڤن ݢورو. راکن يڠ منوڠݢو برلاتيه سچارا برڤاسڠن.\n٣. ݢورو ممبري چونتوه دان موريد مڠولڠ باچاءن يڠ دبتولکن.'],
    ['ڤنتکسيرن','ݢورو منچاتت جلد اقراء اتاو سورة، موک سورت، ايات تراخير، کسالهن دان تيندقن سوسولن ستياڤ موريد.']);
 }else{
  const k=type==='khatam';
  if(k){
   if(!/سورة|سوره|surah/i.test(row.sp)||!/[0-9]/.test(digits(row.sp)))throw Error('Semak surah dan ayat dalam RPT.');
   parts.push(['باچاءن',row.sp],['اوبجيکتيف','موريد داڤت ممباچ ڤتيقن بريکوت دڠن بتول دان برتجويد.\n'+row.sp],
    ['کريتيريا کجاياءن','موريد ممباچ سمولا ڤتيقن ڤيليهن ݢورو دڠن مخارج دان حکوم تجويد يڠ بتول.']);
  }else{
   if(!row.codes.length||!row.objective||!row.activity)throw Error('Semak SP, objektif dan aktiviti dalam RPT.');
   parts.push(['ستندرد کاندوڠن',row.sk],['ستندرد ڤمبلاجرن',row.sp],['اوبجيکتيف',row.objective]);
  }
  parts.push(['اکتيۏيتي',row.activity||'ݢورو ممبري چونتوه باچاءن دان موريد مڠيکوت باچاءن سچارا تلقي دان مشافهة.'],
    ['ڤمبلاجرن تربيزا',type==='ulum'?'موريد يڠ ممرلوکن بيمبيڠن منجواب سوالن برڤندو. موريد يڠ تله مڠواساءي ممبري چونتوه دالم کهيدوڤن هارين.':type==='jawi'?'موريد برلاتيه دڠن کد ڤرکاتاءن. موريد يڠ تله مڠواساءي مڠݢوناکن ڤرکاتاءن دالم ايات.':'ݢورو ممبيمبيڠ باچاءن سچارا برڤريڠکت. موريد يڠ تله مڠواساءي ممباچ سچارا کنديري.'],
    ['ڤنتکسيرن',k?'ݢورو مڽمق باچاءن ستياڤ موريد دان منچاتت بهاݢين يڠ ڤرلو داولڠ.':'ݢورو مڽمق ڤنچاڤاين ستياڤ اوبجيکتيف ملاءلوي ڤمرهاتين دان حاصل کرجا موريد.']);
 }
 parts.push(['رفليکسي','']);
 return parts;
}
async function word(parts){
 const zip=new JSZip();
 const esc=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const para=(text,b)=>'<w:p><w:pPr><w:bidi/><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:rFonts w:cs="Arial"/>'+(b?'<w:b/><w:bCs/>':'')+'<w:szCs w:val="28"/><w:rtl/></w:rPr><w:t>'+esc(text)+'</w:t></w:r></w:p>';
 const xml='<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+parts.map(([k,v])=>para(k,true)+(v||'___________________').split('\n').map(x=>para(x,false)).join('')).join('')+'</w:body></w:document>';
 zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 zip.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 zip.file('word/document.xml',xml);
 return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
if(typeof module!=='undefined'&&module.exports){module.exports={readRows,weekFor,route,draft,word};return}
const el=id=>document.getElementById(id);
const host=el('paiPanel'),choice=el('paiChoice'),out=el('paiDraft'),info=el('paiInfo'),run=el('paiGenerate');
if(!host)return;
let key='',serial=0,slot;
function reset(){
 key='';serial++;out.replaceChildren();host.hidden=true;run.disabled=false;
}
function refresh(){
 const cid=el('rphClass').value,sid=el('rphSubject').value,date=el('rphDate').value;
 if(!state.user||!cid||!sid||!date||!isIslamicEducationSubject(sid))return reset();
 const day=new Date(date+'T12:00:00').getDay()||7;
 const hits=[...state.timetable,...(state.paiTasmik||[])].filter(x=>x.class_id===cid&&x.subject_id===sid&&
   (!x.teacher_id||x.teacher_id===state.user.id)&&(!x.academic_year||Number(x.academic_year)===Number(date.slice(0,4)))&&Number(x.day_of_week)===day);
 slot=hits.find(x=>String(x.id)===el('rphSchedule').value)||(hits.length===1?hits[0]:null);
 const next=[state.user.id,cid,sid,date,slot?.id,slot?.subject_code,slot?.start_time,slot?.end_time].join('|');
 if(next===key)return;
 reset();key=next;host.hidden=false;
 choice.value=route(slot);
 info.textContent=slot?scheduleTimeLabel(slot)+' · '+(slot.subject_code||'Semak bidang')+' · Cadangan boleh diubah.':'Pilih bidang mengikut jadual kelas.';
}
function clearDraft(){out.replaceChildren();serial++;run.disabled=false}
for(const id of ['rphDate','rphSubject','rphClass','rphSchedule'])el(id).addEventListener('change',()=>queueMicrotask(refresh));
for(const id of ['paiGroup','paiChoice','rphWeek'])el(id).addEventListener('change',clearDraft);
function put(tag,text,parent=out){
 const node=document.createElement(tag);node.textContent=text;parent.appendChild(node);return node;
}
function editor(row,type,context,token){
 const parts=draft(row,type);
 if(type==='khatam'){
  const ranges=s=>digits(s).match(/\d+\s*[-–]\s*\d+/g)?.join(',').replace(/\s/g,'');
  if(ranges(row.objective)&&ranges(row.objective)!==ranges(row.sp)){
   put('p','Julat ayat RPT berbeza daripada objektif asal. Semak kedua-duanya sebelum menggunakan draf.');
   put('p',row.objective).dir='rtl';
  }
 }
 const fields=[...context,...parts].map(([title,value])=>{
  const label=put('label',title);label.dir='rtl';
  const box=put('textarea','',label);box.value=value;box.dir='rtl';box.lang='ms-Arab';box.rows=Math.min(10,Math.max(2,Math.ceil(value.length/36)));
  return [title,box];
 });
 const download=put('button','Muat turun Word · Jawi');download.type='button';download.className='primary';
 download.onclick=async()=>{
  try{
   const values=fields.map(([k,n])=>[k,n.value.trim()]);
   if(values.slice(0,-1).some(x=>!x[1]))throw Error('Lengkapkan butiran draf sebelum memuat turun.');
   const blob=await word(values);
   if(token!==serial)return;
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='RPH-PAI-'+type+'-'+el('rphDate').value+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }catch(e){toast(e.message)}
 };
}
run.onclick=async()=>{
 if(!requireAuth())return;
 refresh();if(host.hidden)return;
 clearDraft();const token=serial,type=choice.value,group=el('paiGroup').value;
 const date=el('rphDate').value,ay=Number(date.slice(0,4)),cls=getClass(el('rphClass').value),sid=el('rphSubject').value;
 if(!labels[type])return put('p','Pilih bidang dahulu.');
 run.disabled=true;
 try{
  const docs=state.sources.filter(d=>d.subject_id===sid&&Number(d.year)===Number(cls.year)&&Number(d.academic_year)===ay&&d.source_type==='rpt'&&(!d.class_id||d.class_id===cls.id));
  const exact=docs.filter(d=>d.class_id===cls.id),matches=exact.length?exact:docs;
  if(matches.length!==1)throw Error('Perlu satu RPT Word untuk kelas dan tahun sesi ini. Semak Sumber.');
  const doc=matches[0];
  if(doc.storage_bucket!=='r2'||!doc.storage_path||doc.metadata?.method!=='docx'||!window.JSZip)throw Error('Pembaca RPT memerlukan fail Word DOCX di R2 dan JSZip.');
  out.textContent='Membaca jadual RPT…';
  const rows=readRows(await readPaiWordTables(doc));
  if(token!==serial)return;
  if(!state.sources.includes(doc))throw Error('Sumber berubah. Cuba semula.');
  out.replaceChildren();
  const auto=weekFor(rows,date,group),week=auto||Number(el('rphWeek').value);
  const options=rows.filter(r=>r.week===week&&r.type===(type==='tas'?'khatam':type));
  put('p','Minggu '+week+' · Kumpulan '+group+(auto?' · Mengikut tarikh RPT':' · Minggu manual, semak tarikh')+' · '+doc.file_name);
  if(!options.length)throw Error('Tiada baris sepadan. Semak minggu, bidang atau cuti dalam RPT.');
  const context=[['رنچڠن ڤڠاجرن هارين · ڤنديديقن اسلام',cls.name+' · '+date+' · ميڠݢو '+week+(slot?' · '+scheduleTimeLabel(slot):' · ______')],['نام ݢورو',delimaTeacherDisplayName()||'______']];
  if(options.length===1)editor(options[0],type,context,token);
  else for(const row of options){
   const btn=put('button',row.sk+' · '+row.sp);btn.type='button';
   btn.onclick=()=>{out.querySelectorAll('button').forEach(n=>n.remove());try{editor(row,type,context,token)}catch(e){put('p',e.message)}};
  }
 }catch(e){if(token===serial)out.textContent=e.message}
 finally{if(token===serial)run.disabled=false}
};
window.paiDesk={reset,refresh,isTasmik(){refresh();return !host.hidden&&choice.value==='tas'}};
refresh();
})();
