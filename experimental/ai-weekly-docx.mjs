// Preview-only OOXML exporter. Call prepareWeekly afresh before each export.
export function buildWeeklyDocx(bundle){
  const fail=(ok,c)=>{if(!ok)throw Error(c)};
  fail(bundle?.schema==="rph-weekly-approved-preview-v1"&&bundle.status==="READY_FOR_EXPORT_ADAPTER"&&bundle.canSubmit===false&&Array.isArray(bundle.lessons)&&bundle.lessons.length>0&&bundle.lessons.length<=60,"EXPORT_NOT_READY");
  const seen=new Set();
  for(const l of bundle.lessons){
    const d=l?.draft;
    fail(l?.approval?.teacherId===bundle.teacherId&&l.approval.confirmed===true&&l.approval.revision===l.revision&&Number.isInteger(l.revision)&&!seen.has(l.lessonId)&&d?.status==="DRAFT_REVIEW_REQUIRED"&&d.referencePolicy==="SOURCE_ONLY"&&d.scope.week===bundle.week&&d.scope.academicYear===bundle.academicYear,"INVALID_EXPORT_APPROVAL");
    seen.add(l.lessonId);
  }
  const xml=x=>String(x??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
  const p=(v,style="Normal")=>'<w:p><w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>'+String(v??"").split(/\r?\n/).map((line,i)=>(i?'<w:r><w:br/></w:r>':'')+'<w:r><w:t xml:space="preserve">'+xml(line)+'</w:t></w:r>').join("")+'</w:p>';
  const title="RPH MINGGUAN — MINGGU "+bundle.week+" / "+bundle.academicYear;
  const parts=[p("SIMULASI — BUKAN DOKUMEN KURIKULUM RASMI","Notice"),p(title,"Title"),p(bundle.lessons.length+" sesi PdP · "+(bundle.skipped?.length??0)+" sesi bukan PdP")];
  for(const [i,l] of bundle.lessons.entries()){
    const d=l.draft,s=d.scope,c=d.curriculum,en=s.language==="en";
    if(i)parts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    parts.push(p(en?"DAILY LESSON PLAN":"RANCANGAN PENGAJARAN HARIAN","Title"),p((en?"Lesson ":"Sesi ")+s.session+" · "+s.date+" · "+s.duration+(en?" minutes":" minit"),"Heading1"),p(s.subjectId+" · "+s.classId),p(c.title,"Heading1"),p("SK: "+c.sk),p("SP: "+c.sp),p((en?"Objective: ":"Objektif: ")+c.objective),p((en?"Success criteria: ":"Kriteria kejayaan: ")+c.criteria),p((en?"Textbook page(s): ":"Halaman buku teks: ")+d.sourceEvidence.filter(x=>x.kind==="textbook").map(x=>x.page).join(", ")),p(en?"Teaching and learning":"Aktiviti PdP","Heading1"));
    for(const phase of d.phases){
      parts.push(p(phase.name+" — "+phase.minutes+(en?" min":" minit"),"Heading2"));
      for(const t of phase.coreTasks)parts.push(p((en?"Source task: ":"Tugasan sumber: ")+t.text));
      parts.push(p((en?"Teacher: ":"Guru: ")+phase.teacher),p((en?"Pupils: ":"Murid: ")+phase.pupils),p((en?"Check: ":"Semakan: ")+phase.assessment));
    }
    if(d.suggestions.length){
      parts.push(p(en?"Optional activities (within allotted time)":"Cadangan pilihan (dalam masa PdP)","Heading1"));
      for(const a of d.suggestions)parts.push(p(a.title+" — "+a.minutes+" min: "+a.steps),p((en?"Materials: ":"Bahan: ")+a.materials),p((en?"Check: ":"Semakan: ")+a.assessment));
    }
    parts.push(p(en?"Differentiation":"PdP Terbeza","Heading1"),p("Peneroka: "+d.differentiation.support),p("Pembina: "+d.differentiation.core),p("Pencabar: "+d.differentiation.challenge),p("PBD","Heading1"),p(d.pbd.method+" · "+d.pbd.evidence),p(d.pbd.criterion),p(en?"Reflection: ____________________":"Refleksi: ____________________"),p(en?"Reviewed in preview only":"Diluluskan dalam simulasi sahaja","Notice"));
  }
  const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main",rel="http://schemas.openxmlformats.org/package/2006/relationships",office="http://schemas.openxmlformats.org/officeDocument/2006/relationships",decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const styles=decl+'<w:styles xmlns:w="'+ns+'"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="21"/></w:rPr></w:rPrDefault></w:docDefaults>'+[["Normal","Normal",21,"252A36",false],["Title","Title",30,"0F5F58",true],["Heading1","heading 1",24,"0F5F58",true],["Heading2","heading 2",22,"374151",true],["Notice","Notice",18,"9C3412",true]].map(([id,name,size,color,bold])=>'<w:style w:type="paragraph" w:styleId="'+id+'"'+(id==="Normal"?' w:default="1"':'')+'><w:name w:val="'+name+'"/><w:pPr>'+(id!=="Normal"&&id!=="Notice"?'<w:keepNext/>':'')+'<w:spacing w:after="90" w:line="260" w:lineRule="auto"/></w:pPr><w:rPr>'+(bold?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr></w:style>').join("")+'</w:styles>';
  const files={
    "[Content_Types].xml":decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    "_rels/.rels":decl+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="word/document.xml"/></Relationships>',
    "word/_rels/document.xml.rels":decl+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/styles" Target="styles.xml"/></Relationships>',
    "word/styles.xml":styles,
    "word/document.xml":decl+'<w:document xmlns:w="'+ns+'"><w:body>'+parts.join("")+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>'
  };
  // Small ZIP writer (stored entries, CRC32, no CDN or external dependencies).
  const utf8=s=>{const a=[];for(const ch of s){let c=ch.codePointAt(0);if(c>=0xD800&&c<=0xDFFF)c=0xFFFD;if(c<128)a.push(c);else if(c<2048)a.push(192|c>>6,128|c&63);else if(c<65536)a.push(224|c>>12,128|c>>6&63,128|c&63);else a.push(240|c>>18,128|c>>12&63,128|c>>6&63,128|c&63)}return Uint8Array.from(a)};
  const crc32=bytes=>{let c=0xFFFFFFFF;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xEDB88320:0)}return(c^0xFFFFFFFF)>>>0};
  const local=[],central=[];let offset=0,centralSize=0;
  const block=(n,fn)=>{const a=new Uint8Array(n),v=new DataView(a.buffer);fn((p,x)=>v.setUint16(p,x,true),(p,x)=>v.setUint32(p,x,true));return a};
  for(const [name,content] of Object.entries(files)){
    const n=utf8(name),b=utf8(content),crc=crc32(b);
    const h=block(30,(s,u)=>{u(0,0x04034b50);s(4,20);s(6,2048);s(12,33);u(14,crc);u(18,b.length);u(22,b.length);s(26,n.length)});
    const c=block(46,(s,u)=>{u(0,0x02014b50);s(4,20);s(6,20);s(8,2048);s(14,33);u(16,crc);u(20,b.length);u(24,b.length);s(28,n.length);u(42,offset)});
    local.push(h,n,b);central.push(c,n);offset+=h.length+n.length+b.length;centralSize+=c.length+n.length;
  }
  const end=block(22,(s,u)=>{u(0,0x06054b50);s(8,central.length/2);s(10,central.length/2);u(12,centralSize);u(16,offset)});
  const bytes=new Uint8Array(offset+centralSize+22);let pos=0;for(const a of [...local,...central,end]){bytes.set(a,pos);pos+=a.length}
  return {filename:"SIMULASI-RPH-Minggu-"+bundle.week+"-"+bundle.academicYear+".docx",mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",bytes};
}
