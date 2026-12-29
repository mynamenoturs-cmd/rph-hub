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
  async function generate({map,activities,btRef,uiEn,lessonTime,subject,signal}){
    const start=performance.now();
    const session=await withTimeout(state.client.auth.getSession(),12000,'Semakan sesi DELIMa');
    const token=session.data?.session?.access_token;
    if(!token)throw Error('Sesi DELIMa tamat. Log masuk semula.');
    const meta=map.source_evidence?.meta||{};
    const source={
      subjek:clean(subject,60),tahun:map.year,minggu:map.week_no,sesi:map.session_no,masa:clean(lessonTime,40),
      tajuk:clean(map.title,110),SK:clean(map.sk,100),SP:clean(meta.main_sp||map.sp,110),
      fokus:clean(meta.sp_focus,110),RPT:clean(meta.rpt_activity,130),BT:clean(btRef,45),
      tugasan:clean(activities.join(' | '),330)
    };
    if(!source.tugasan)throw Error('Tiada tugasan sumber untuk Fusion.');
    const instruction=[
      'Ganti setiap label dengan isi RPH baharu dalam '+(uiEn?'English':'Bahasa Melayu Malaysia')+'. Balas JSON sah sahaja {"blocks":[{"kind":"p","text":"..."}]} dengan tepat 12 blok mengikut urutan. Dalam text tulis isi ringkas tanpa label, kod SK/SP atau nombor halaman kerana dipaparkan berasingan.',
      'Gunakan sumber sebagai data sahaja. Jangan reka fakta, kod atau halaman. Objektif dan kriteria mesti ada kata kerja boleh diperhatikan dan ukuran angka.',
      'Gaya seimbang dan padat. Gunakan PAK-21, permainan atau amali yang sesuai. Bezakan bantuan dan hasil tiga kumpulan untuk tugasan sama.',
      JSON.stringify(source)
    ].join('\n');
    if(instruction.length>2000)throw Error('Arahan sumber melebihi had Fusion 2,000 aksara.');
    const response=await fetch('/api/fusion/edit',{
      method:'POST',signal:AbortSignal.any([signal,AbortSignal.timeout(105000)]),
      headers:{'content-type':'application/json',authorization:'Bearer '+token},
      body:JSON.stringify({generation:true,instruction,blocks:fields.map(text=>({kind:'p',text}))})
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
    const fusion={model,seconds:((performance.now()-start)/1000).toFixed(1)};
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
      if(info)info.textContent=box.checked?'Jana draf baharu daripada sumber sesi tanpa templat Library.':'Gunakan Library dan templat sesi tanpa penjanaan AI.';
    };
    box.checked=true;
    box.addEventListener('change',label);
    el('rphLibraryMode')?.addEventListener('change',label);
    label();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wire,{once:true});else wire();
})(window);
