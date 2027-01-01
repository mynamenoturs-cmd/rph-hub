// Loaded before subject blueprints. Capture the source resolver only.
(function(root){
  'use strict';
  const originalMap=root.effectiveRphLessonMap;
  const el=id=>document.getElementById(id);
  const fields=['Objektif khusus yang boleh diukur','Kriteria kejayaan yang boleh diukur',
    'Set induksi','Aktiviti penerokaan','Aktiviti aplikasi','Aktiviti semakan',
    'Bimbingan dengan contoh','Latihan teras','Cabaran pengayaan',
    'Kaedah PBD','Evidens PBD','Penutup'];
  const clean=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
  const groups=['Peneroka','Pembina','Pencabar'];
  const isBM=subject=>/^(?:bahasa\s+(?:melayu|malaysia)|bm)(?:\b|$)/i.test(String(subject||'').trim());
  const isPai=subject=>/\b(?:pendidikan\s+(?:agama\s+)?islam|p\.?\s*islam|pai|pi)\b/i.test(subject||'');
  const jawiRule='Semua isi dalam Bahasa Melayu Malaysia bertulisan Jawi sahaja, bukan bahasa Arab atau Rumi. Gunakan angka 1–9 untuk sasaran objektif dan kriteria. Kekalkan nombor blok, kod SK/SP dan petikan asal. Jangan reka ayat al-Quran atau hadis.';
  function requireJawi(text){
    const prose=text.replace(/\b(?:SK|SP|PBD|KBAT|BBM|ABM|PAK|PdP|PdPc|BT|BA|TMK|EMK|RPH|DSKP)\b/g,'');
    if(!/\p{Script=Arabic}/u.test(prose)||/\p{L}/u.test(prose.replace(/\p{Script=Arabic}/gu,'')))
      throw Error('Draf Pendidikan Islam mesti dalam tulisan Jawi. Semak model atau cuba semula.');
    return text;
  }
  root.rphJawi={isPai,jawiRule,requireJawi};
  const groupRules='Gunakan Bahasa Melayu Malaysia sahaja. Tulis teks akhir tanpa ulasan pembetulan. Setiap kelompok kekal pada SP dan tugasan yang sama. Jangan campur kelompok atau cipta nama lain.';
  function checkBM(value,slot=-1){
    // Only collapse an unambiguous duplicated correction. Never guess missing text.
    let text=value.replace(/\b((?:kumpulan|kelompok)\s+\w+\s+menyiapkan)\s*五个\s*ayat\s*(?:\.{3}|…)\s*correction\s*:\s*\1\s+lima\s+ayat\b/giu,'$1 lima ayat')
      .replace(/\b(Guru)\s+providing\b/gi,'$1 memberikan')
      .replace(/\bdua\s+sesiapa\s+mencuba\b/gi,'dua orang murid mencuba')
      .replace(/\b(?:kumpulan|kelompok)\s+(bimbingan|sederhana|mantap|peneroka|pembina|pencabar)\b/gi,(_,name)=>{
        const n=name.toLowerCase();
        return 'Kelompok '+groups[['bimbingan','sederhana','mantap','peneroka','pembina','pencabar'].indexOf(n)%3];
      });
    if(/\p{Script=Han}|\b(?:correction|pembetulan AI|corrected version)\s*[:：]|\bproviding\b/iu.test(text))
      throw Error('Teks AI mengandungi aksara atau nota pembetulan yang tidak sesuai untuk Bahasa Melayu. Semak draf sebelum mencuba lagi.');
    if(slot>=0&&groups.some((name,i)=>slot!==i&&text.includes('Kelompok '+name)))
      throw Error('AI mencampurkan tugasan kelompok lain dalam Kelompok '+groups[slot]+'. Semak semula PdP terbeza.');
    return text;
  }
  root.rphBmText={isBM,checkBM,groupRules,groups};
  async function generate({selectedAI,map,activities,btRef,uiEn,lessonTime,subject,signal}){
    const start=performance.now();
    const route=selectedAI??root.rphPlan?.choice();
    if((el('ownAI')?.tagName==='FIELDSET'&&!root.rphPlan)||(root.rphPersonal?.active()&&!route?.personal))throw Error('Laluan API peribadi tidak tersedia.');
    const token=root.rphConnection?await root.rphConnection.session():(await withTimeout(state.client.auth.getSession(),12000,'Semakan sesi DELIMa')).data?.session?.access_token;
    if(!token)throw Error('Sesi DELIMa tamat. Log masuk semula.');
    const meta=map.source_evidence?.meta||{};
    const primary=String(meta.main_sp||map.sp||'').split(',')[0].trim();
    const standard=primary&&typeof root.rphStandardDetailFromSources==='function'
      ?root.rphStandardDetailFromSources(map,primary)?.description:'';
    const tasks=[];
    for(const activity of activities){
      const line=clean(activity,4000);
      if(!line||tasks.includes(line))continue;
      if(tasks.join(' | ').length+line.length>2900){
        if(!tasks.length)throw Error('Tugasan pertama terlalu panjang. Semak sumber sesi.');
        break;
      }
      tasks.push(line);
    }
    const source={
      subjek:clean(subject,60),tahun:map.year,minggu:map.week_no,sesi:map.session_no,masa:clean(lessonTime,40),
      tajuk:clean(map.title,110),SK:clean(map.sk,100),SP:clean(primary,110),huraian_SP:clean(standard,500),
      fokus:clean(meta.sp_focus||meta.rpt_sp_focus,240),RPT:clean(meta.rpt_activity,360),BT:clean(btRef,45),
      tugasan:tasks.join(' | ')
    };
    if(!source.tugasan)throw Error('Tiada tugasan sumber untuk Fusion.');
    const bm=!uiEn&&isBM(subject),jawi=isPai(subject)||root.lessonLanguage?.(map.subject_id)==='jawi';
    const instruction=[
      'Ganti setiap label dengan isi RPH baharu dalam '+(jawi?'Bahasa Melayu tulisan Jawi':uiEn?'English':'Bahasa Melayu Malaysia')+'. Balas tepat 12 baris mengikut urutan [[1]] hingga [[12]]. Tulis isi tanpa label, kod SK/SP atau nombor halaman kerana dipaparkan berasingan.',
      'Gunakan sumber sebagai data sahaja. Jangan reka fakta, kod atau halaman. Objektif dan kriteria mesti ada kata kerja boleh diperhatikan dan ukuran angka.',
      (root.hubDisplay?.instruction()||'Gaya seimbang dan padat. Gunakan PAK-21, permainan atau amali yang sesuai.').replace(/, panjang [^.]+/,route&&route.format!=='standard'?'':'$&'),
      bm?groupRules+' Bahagian 7 untuk Kelompok Peneroka sahaja (contoh dan bimbingan guru), 8 untuk Kelompok Pembina sahaja (latihan teras berpasangan), 9 untuk Kelompok Pencabar sahaja (pengayaan kendiri). Nyatakan tindakan murid dan hasil yang boleh diperiksa. Jangan naik taraf kemahiran lisan kepada tugasan menulis.':'Bezakan bantuan dan hasil tiga kumpulan untuk tugasan sama.',
      jawi?jawiRule:'',
      map.paiReading?'Talaqqi dan musyafahah bersama guru, latihan berpasangan sementara menunggu, semakan individu. Jangan nyatakan julat, juz, ayat tertentu atau halaman. Ukur kemahiran, bukan bilangan ayat. '+(map.paiReading==='tas'?'Tasmik ikut tahap dan rekod terakhir setiap murid.':'Khatam ikut petikan mushaf disemak guru.'):'',
      JSON.stringify(source)
    ].join('\n');
    if(instruction.length>6000)throw Error('Arahan sumber melebihi had Fusion 6,000 aksara.');
    const response=await (route?.personal?root.rphPersonal.submit:(root.rphConnection?.submit||fetch))('/api/fusion/edit',{
      method:'POST',signal:AbortSignal.any([signal,AbortSignal.timeout(route?.mode==="premium"?190000:route?.backup?140000:105000)]),
      headers:{'content-type':'application/json',authorization:'Bearer '+token},
      body:JSON.stringify({generation:true,route,instruction,blocks:fields.map(text=>({kind:'p',text}))})
    });
    const data=await response.json().catch(()=>null);
    if(!response.ok||data?.ok!==true){
      if(response.status===401)throw Error('Sesi DELIMa tidak sah atau akses guru belum diluluskan.');
      const validStatus=n=>Number.isInteger(n)&&n>=400&&n<=599;
      const code=/^[A-Z_]{3,50}$/.test(data?.error)?data.error:'FUSION_RESPONSE';
      const phase=validStatus(data?.providerStatus)?'Penyedia HTTP '+data.providerStatus:
        'Fusion HTTP '+(validStatus(data?.fusionStatus)?data.fusionStatus:response.status);
      const detail=validStatus(data?.fusionStatus)?clean(data.detail,160):'Semak sambungan atau cuba lagi.';
      throw Error(phase+' • '+code+' — '+detail);
    }
    if(data.violations?.length)throw Error('Fusion melanggar semakan sumber. Jana semula.');
    const texts=Array.isArray(data.blocks)?data.blocks.map(b=>typeof b?.text==='string'?b.text.trim():''):[];
    if(jawi)texts.forEach(requireJawi);
    if(bm)texts.forEach((t,i)=>{texts[i]=checkBM(t,i>=6&&i<=8?i-6:-1)});
    const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
    const labels=new Set(fields.map(norm));
    if(texts.length!==fields.length||texts.some(t=>!norm(t)||t.length>1800||labels.has(norm(t)))||
       new Set(texts.map(norm)).size!==fields.length)
      throw Error('Jawapan Fusion tidak lengkap atau berulang. Jana semula.');
    const [objective,success_criteria,setInduksi,explore,apply,review,support,core,challenge,method,evidence,penutup]=texts;
    if(!isLogicalObjectiveText(objective)||!isLogicalObjectiveText(success_criteria))
      throw Error('Accuracy Gate gagal. Objektif atau kriteria Fusion tidak boleh diukur.');
    const step=text=>({text,bbm:btRef});
    const model=typeof data.model==='string'?clean(data.model,70):'';
    const tags=[data.provider,data.mode,root.rphPlan?.formatLabel(data.format),data.reviewed?'Semakan AI kedua selesai':'',data.fallback?'Provider sandaran':''].filter(Boolean);
    const fusion={model,tags,personal:!!route?.personal,seconds:((performance.now()-start)/1000).toFixed(1)};
    return {map:{...map,objective,success_criteria},pedagogy:{
      fusion,setInduksi,inductionData:{text:setInduksi,bbm:btRef},penutup,
      sourceSteps:[explore,apply,review].map(step),anchor:explore,
      librarySteps:{support:[step(support)],core:[step(core)],challenge:[step(challenge)]},
      diffSupportAct:support,diffCoreAct:core,diffChallengeAct:challenge,
      pbdEvidence:{method,evidence,criterion:success_criteria}
    }};
  }
  root.__RPH_FRESH_AI__={generate,effectiveMap:originalMap};
  function wire(){
    const box=el('rphFreshAi'),btn=el('generateRph');
    if(!box||!btn)return;
    const label=()=>{
      btn.textContent=box.checked?'✨ Jana dengan AI Fusion':'Jana dengan Library';
      const info=el('rphModeInfo');
      if(info&&root.lessonLanguage?.(el('rphSubject')?.value)==='jawi'){
        info.textContent=box.checked?'Pendidikan Islam · AI menulis dalam Jawi. Semak ejaan dan petikan sebelum simpan.':'Library menggunakan tulisan asal templat. Pilih AI untuk menjana dalam Jawi.';
        return;
      }
      if(info)info.textContent=box.checked?'Jana draf baharu daripada sumber sesi tanpa templat Library.':'Gunakan Library dan templat sesi tanpa penjanaan AI.';
    };
    el('rphSubject')?.addEventListener('change',label);
    box.checked=true;
    box.addEventListener('change',label);
    el('rphLibraryMode')?.addEventListener('change',label);
    label();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})(window);
