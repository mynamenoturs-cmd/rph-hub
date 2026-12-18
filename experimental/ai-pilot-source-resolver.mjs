// Read-only pilot resolver. Uses the current user's bearer token and RLS, never a service key.
// This first route supports explicit, single-page RPT sessions with a single SK/SP pair.
// Ambiguous, unlinked, partial OCR, calendar-review, or inferred sessions fail closed.
import {createGroundedEngine} from "./ai-source-grounded.mjs";
import {validateCurriculumGoals} from "./ai-pilot-curriculum-review.mjs";
const fail=(ok,code)=>{if(!ok)throw Error(code)};
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const norm=x=>String(x??"").replace(/\s+/g," ").trim();
const esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const codePattern=x=>new RegExp("(?<![\\d.])"+esc(x)+"(?![\\d.])");
const dateKey=x=>{
  if(typeof x!=="string"||!/^20\d{2}-\d{2}-\d{2}$/.test(x))return null;
  const d=new Date(x+"T00:00:00Z");return Number.isFinite(+d)&&d.toISOString().slice(0,10)===x?x:null;
};
const rptDate=x=>{const m=/^(\d{1,2})[./-](\d{1,2})[./-](20\d{2})$/.exec(x);return m?dateKey(m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0")):null};
// Week numbers come only from an explicit RPT Group B date range, never ISO weeks.
const weekHeaders=text=>[...text.matchAll(/^\s*(?:MINGGU|WEEK)\s+(\d{1,2})\s*$/gmi)];
const groupB=/\b(?:Kump(?:ulan)?|Group)\s*B\s*:\s*(\d{1,2}[./-]\d{1,2}[./-]20\d{2})\s*[-–]\s*(\d{1,2}[./-]\d{1,2}[./-]20\d{2})/gi;
function verifiedRange(block,date){
  const hits=[...block.matchAll(groupB)];
  // Some murni RPTs repeat the identical date range in a weekly note.
  // Deduplicate only exactly equivalent dates; conflicting or malformed ranges still fail.
  const ranges=hits.map(h=>({start:rptDate(h[1]),end:rptDate(h[2])}));
  if(!ranges.length||ranges.some(r=>!r.start||!r.end))return null;
  const unique=new Map(ranges.map(r=>[r.start+"/"+r.end,r]));
  if(unique.size!==1)return null;
  const {start,end}=unique.values().next().value,y=date.slice(0,4);
  const holidays=[...block.matchAll(/\b(\d{1,2}[./-]\d{1,2}[./-]20\d{2})\s*(?:\([^\n)]{1,35}\)\s*)?(?:Cuti\b|Public Holiday\b|School Holiday\b)/gi)];
  if(holidays.some(h=>rptDate(h[1])===date))return null;
  if(!start||!end||!start.startsWith(y)||!end.startsWith(y)||!(start<=date&&date<=end)||(Date.parse(end)-Date.parse(start))>6*86400000)return null;
  return {start,end};
}
export function matchRptCalendar(text,date){
  if(typeof text!=="string"||!dateKey(date))return [];
  const headers=weekHeaders(text),matches=[];
  for(let i=0;i<headers.length;i++){
    const h=headers[i],week=+h[1];if(week<1||week>53)continue;
    const block=text.slice(h.index+h[0].length,headers[i+1]?.index??text.length);
    // Date range must be in the header before an explicit session row.
    const firstSession=block.search(/^(?:[A-Za-z0-9-]*[MW]\d{1,2}-S\d{1,2})(?=Sesi\s|Lesson\s|Session\s|\s|$)/mi);
    const range=verifiedRange(firstSession>=0?block.slice(0,firstSession):block.slice(0,900),date);
    if(range)matches.push({week,...range});
  }
  return matches;
}
function dateSearchPatterns(date){
  const base=Date.parse(date+"T00:00:00Z"),patterns=new Set();
  // Range can begin up to six days earlier, including across month boundaries.
  for(let i=0;i<=6;i++){
    const [y,m,d]=new Date(base-i*86400000).toISOString().slice(0,10).split("-");
    for(const sep of [".","/","-"])for(const dd of new Set([d,String(+d)]))for(const mm of new Set([m,String(+m)]))patterns.add("content.like.*"+dd+sep+mm+sep+y+"*");
  }
  return "("+[...patterns].join(",")+")";
}
const minutes=t=>{const m=/^(\d{2}):(\d{2})(?::00)?$/.exec(t??"");return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:NaN};
const one=(rows,code)=>{fail(rows.length===1,code);return rows[0]};
const bySlot=(a,b)=>Number(a.day_of_week)-Number(b.day_of_week)||minutes(a.start_time)-minutes(b.start_time);
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(v))))).map(b=>b.toString(16).padStart(2,"0")).join("");
export const generationErrors=new Set(["INVALID_SELECTION","RPT_WEEK_NOT_FOUND","RPT_WEEK_AMBIGUOUS","TIMETABLE_MISSING","TIMETABLE_AMBIGUOUS","LESSON_MAP_MISSING","LESSON_MAP_AMBIGUOUS","MAP_REVIEW_REQUIRED","SOURCE_LINK_MISSING","SOURCE_NOT_INDEXED","RPT_SESSION_UNPROVEN","RPT_DATE_UNPROVEN","DSKP_UNPROVEN","TEXTBOOK_UNPROVEN","SOURCE_TASK_UNPROVEN","SOURCE_SCOPE_UNSUPPORTED","SOURCE_READ_FAILED","SOURCE_RESULT_TOO_LARGE","TEACHING_PREFERENCES_INVALID","CURRICULUM_REVIEW_UNSUPPORTED","CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS","CURRICULUM_GOALS_INVALID","CURRICULUM_APPROVAL_REQUIRED"]);
export function createPilotSourceResolver({env,request,actor,fetcher=(...a)=>globalThis.fetch(...a)}){
  fail(actor?.authorized&&actor.role==="admin"&&uuid(actor.id),"ADMIN_REQUIRED");
  const token=request.headers.get("authorization");
  const base=env.SUPABASE_URL;
  fail(/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)&&/^Bearer [A-Za-z0-9._-]{20,16000}$/.test(token??""),"SOURCE_READ_FAILED");
  async function read(table,params,max=50){
    const u=new URL(base+"/rest/v1/"+table);
    for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
    u.searchParams.set("limit",String(max+1));
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
      const r=await fetcher(u.toString(),{headers:{authorization:token,apikey:env.SUPABASE_ANON_KEY,accept:"application/json"},redirect:"manual",signal:controller.signal});
      fail(r.ok,"SOURCE_READ_FAILED");
      const raw=await r.text();fail(raw.length<=600000,"SOURCE_RESULT_TOO_LARGE");
      const rows=JSON.parse(raw);fail(Array.isArray(rows)&&rows.length<=max,"SOURCE_RESULT_TOO_LARGE");
      return rows;
    }catch(e){throw Error(generationErrors.has(e.message)?e.message:"SOURCE_READ_FAILED")}finally{clearTimeout(timer)}
  }
  const own={teacher_id:"eq."+actor.id};
  async function slots(date){
    fail(dateKey(date),"INVALID_SELECTION");
    const academicYear=+date.slice(0,4),day=new Date(date+"T00:00:00Z").getUTCDay()||7;
    const rows=await read("timetable_entries",{...own,academic_year:"eq."+academicYear,select:"id,class_id,subject_id,day_of_week,start_time,end_time",order:"day_of_week,start_time"},250);
    if(!rows.length)return [];
    const subjectIds=[...new Set(rows.map(t=>t.subject_id))];
    fail(subjectIds.every(uuid),"SOURCE_READ_FAILED");
    const [classes,subjects]=await Promise.all([
      read("classes",{...own,academic_year:"eq."+academicYear,select:"id,year,name"},100),
      // Subject labels are reference metadata; a shared/admin-created subject may
      // have a different owner. Fetch only IDs already linked by this user's timetable.
      read("subjects",{id:"in.("+subjectIds.join(",")+")",select:"id,name"},250)
    ]);
    return rows.filter(t=>Number(t.day_of_week)===day).flatMap(t=>{
      const c=classes.find(x=>x.id===t.class_id),s=subjects.find(x=>x.id===t.subject_id);
      const weekly=rows.filter(x=>x.class_id===t.class_id&&x.subject_id===t.subject_id).sort(bySlot);
      const duration=minutes(t.end_time)-minutes(t.start_time);
      if(!c||!s||!Number.isInteger(+c.year)||!Number.isInteger(duration)||duration<5||duration>180||weekly.some((x,i)=>!Number.isFinite(minutes(x.start_time))||(i>0&&bySlot(weekly[i-1],x)===0)))return [];
      return [{id:t.id,classId:c.id,classLabel:c.name,year:+c.year,subjectId:s.id,subjectLabel:s.name,duration,session:weekly.findIndex(x=>x.id===t.id)+1,weeklyCount:weekly.length,weeklyDays:weekly.map(x=>Number(x.day_of_week)),start:t.start_time,end:t.end_time}];
    });
  }
  async function matchWeek({date,slotId}){
    fail(dateKey(date)&&uuid(slotId),"INVALID_SELECTION");
    const slot=one((await slots(date)).filter(t=>t.id===slotId),"TIMETABLE_MISSING");
    // Only the teacher's own, indexed RPTs of the exact subject, year and session.
    const docs=await read("source_documents",{...own,subject_id:"eq."+slot.subjectId,year:"eq."+slot.year,academic_year:"eq."+date.slice(0,4),source_type:"eq.rpt",extraction_status:"eq.indexed",select:"id,source_type,extraction_status"},8);
    fail(docs.length>0&&docs.every(d=>uuid(d.id)&&d.source_type==="rpt"&&d.extraction_status==="indexed"),"RPT_WEEK_NOT_FOUND");
    const matches=[];
    for(const d of docs){
      const rows=await read("source_pages",{document_id:"eq."+d.id,select:"page_no,content",or:dateSearchPatterns(date)},20);
      for(const p of rows)for(const m of matchRptCalendar(p.content,date))matches.push({...m,doc:d.id});
    }
    const distinct=new Map(matches.map(m=>[JSON.stringify(m),m]));
    fail(distinct.size>0,"RPT_WEEK_NOT_FOUND");
    const result=one([...distinct.values()],"RPT_WEEK_AMBIGUOUS");
    return {week:result.week,start:result.start,end:result.end,session:slot.session};
  }
  async function resolve({date,slotId,week,language,teachingPreferences},reviewMode=false){
    fail(dateKey(date)&&uuid(slotId)&&Number.isInteger(week)&&week>=1&&week<=53&&["ms","en"].includes(language),"INVALID_SELECTION");
    const slot=one((await slots(date)).filter(t=>t.id===slotId),"TIMETABLE_MISSING");
    const academicYear=+date.slice(0,4),year=slot.year,session=slot.session;
    const maps=await read("lesson_maps",{...own,subject_id:"eq."+slot.subjectId,year:"eq."+year,academic_year:"eq."+academicYear,week_no:"eq."+week,session_no:"eq."+session,select:"id,title,sk,sp,objective,success_criteria,source_document_ids,source_evidence,source_activities,textbook_page_start,textbook_page_end,confidence_score,week_exact,sp_crosscheck,verification_status,updated_at"},4);
    fail(maps.length>0,"LESSON_MAP_MISSING");
    const m=one(maps,"LESSON_MAP_AMBIGUOUS"),e=m.source_evidence??{},meta=e.meta??{};
    // Explain every failed readiness check without changing the verification threshold.
    const issues=[];
    if(m.verification_status!=="verified")issues.push("MAP_NOT_VERIFIED");
    const confidence=Number(m.confidence_score);
    if(!Number.isFinite(confidence)||confidence<95||confidence>100)issues.push("CONFIDENCE_BELOW_THRESHOLD");
    if(m.week_exact!==true||m.sp_crosscheck!==true||meta.session_exact!==true||meta.rpt_session_authoritative!==true||meta.session_inferred===true)issues.push("SESSION_NOT_PROVEN");
    if(meta.week_source_complete!==true||meta.week_expected_sessions!==slot.weeklyCount||meta.week_source_complete_count!==slot.weeklyCount)issues.push("WEEK_COVERAGE_NOT_PROVEN");
    if(meta.page_route_verified!==true||Number(meta.textbook_mapping_confidence)!==100)issues.push("TEXTBOOK_ROUTE_NOT_PROVEN");
    if(meta.revalidation_status)issues.push("SOURCE_REVIEW_PENDING");
    if(norm(m.objective).length<20||norm(m.objective).length>450)issues.push("OBJECTIVE_MISSING_OR_INVALID");
    if(norm(m.success_criteria).length<15||norm(m.success_criteria).length>450)issues.push("CRITERIA_MISSING_OR_INVALID");
    if(issues.length&&!reviewMode){
      const err=Error("MAP_REVIEW_REQUIRED");
      err.readiness={confidence:Number.isFinite(confidence)&&confidence>=0&&confidence<=100?confidence:null,verified:m.verification_status==="verified",issues};
      throw err;
    }
    // Independent, narrowly scoped teacher-review lane. A bulk draft stays unverified;
    // only the original, explicit RPT session can become a pilot approval after proof.
    if(reviewMode&&teachingPreferences!==undefined){
      const p=teachingPreferences;
      fail(p&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).sort().join(",")==="activities,length,mode"&&["balanced","strict","creative"].includes(p.mode)&&["compact","standard"].includes(p.length)&&Array.isArray(p.activities)&&new Set(p.activities).size===p.activities.length&&p.activities.includes("diff")&&p.activities.every(x=>["pak21","diff","game","hands"].includes(x)),"TEACHING_PREFERENCES_INVALID");
    }
    if(reviewMode)fail(Number.isFinite(confidence)&&confidence>=85&&confidence<=100&&m.verification_status==="needs_review"&&meta.mapping_status==="bulk-draft-needs-teacher-review"&&meta.revalidation_status==="source_consistent_2026_rpt"&&m.week_exact===true&&m.sp_crosscheck===true&&meta.session_exact===true&&meta.rpt_session_authoritative===true&&meta.session_inferred!==true&&meta.page_route_verified===true&&Number(meta.textbook_mapping_confidence)===100,"CURRICULUM_REVIEW_UNSUPPORTED");
    const stable=meta.stable_session_id;
    const sk=norm(m.sk),sp=norm(m.sp),title=norm(m.title);
    const page=Number(m.textbook_page_start),pdf=Number(meta.textbook_pdf_page);
    const declared=Array.isArray(meta.declared_bt_pages)?meta.declared_bt_pages.map(Number):[];
    const codeMeta=Array.isArray(meta.rpt_sp_codes)&&meta.rpt_sp_codes.length===1&&meta.rpt_sp_codes[0]===sp&&Array.isArray(meta.dskp_codes_matched)&&meta.dskp_codes_matched.includes(sp)&&Array.isArray(meta.dskp_codes_missing)&&meta.dskp_codes_missing.length===0;
    fail(/^[A-Za-z0-9-]{3,64}$/.test(stable??"")&&/^\d+\.\d+$/.test(sk)&&/^\d+\.\d+\.\d+$/.test(sp)&&sp.startsWith(sk+".")&&meta.main_sp===sp&&(reviewMode||codeMeta)&&Number.isInteger(page)&&page>0&&Number(m.textbook_page_end??page)===page&&Number.isInteger(pdf)&&pdf>0&&Number(meta.textbook_printed_page)===page&&declared.length>0&&declared.every(n=>n===page)&&(reviewMode||declared.length===1)&&title.length>=3&&title.length<=200,"SOURCE_SCOPE_UNSUPPORTED");
    const ids=m.source_document_ids;
    fail(Array.isArray(ids)&&ids.length>=3&&ids.length<=12&&ids.every(uuid),"SOURCE_LINK_MISSING");
    const docs=await read("source_documents",{...own,id:"in.("+ids.join(",")+")",subject_id:"eq."+slot.subjectId,year:"eq."+year,academic_year:"eq."+academicYear,select:"id,source_type,extraction_status,updated_at"},12);
    const doc=kind=>one(docs.filter(d=>d.source_type===kind),"SOURCE_LINK_MISSING");
    const rpt=doc("rpt"),dskp=doc("dskp"),book=doc("textbook");
    fail([rpt,dskp,book].every(d=>d.extraction_status==="indexed"&&typeof d.updated_at==="string"),"SOURCE_NOT_INDEXED");
    // Parent documents were fetched through the authenticated owner's filters. Page reads
    // are restricted to those exact IDs and to the relevant row/page, never a whole library.
    const pageQuery=(d,filters,max)=>read("source_pages",{document_id:"eq."+d.id,select:"page_no,content",...filters},max);
    const [rptRows,dskpRows,bookRows]=await Promise.all([
      pageQuery(rpt,{content:"like.*"+stable+"*"},2),
      pageQuery(dskp,{content:"like.*"+sp+"*"},40),
      pageQuery(book,{page_no:"eq."+pdf},2)
    ]);
    const rt=one(rptRows,"RPT_SESSION_UNPROVEN").content;
    const stableMarker=new RegExp("^"+esc(stable)+"(?=Sesi\\s|Lesson\\s|Session\\s|\\s|$)","m");
    const rowStart=rt.search(stableMarker);
    fail(rowStart>=0&&(!reviewMode||[...rt.matchAll(new RegExp(stableMarker.source,"gm"))].length===1),"RPT_SESSION_UNPROVEN");
    const preceding=rt.slice(0,rowStart);
    const headers=weekHeaders(preceding);
    const header=headers.at(-1);
    fail(header&&+header[1]===week,"RPT_SESSION_UNPROVEN");
    const range=verifiedRange(preceding.slice(header.index),date);
    fail(range,"RPT_DATE_UNPROVEN");
    const after=rt.slice(rowStart+stable.length);
    const rowEnd=after.search(/^(?:[A-Za-z0-9-]*M\d{1,2}-S\d{1,2}|[A-Za-z0-9-]*W\d{1,2}-S\d{1,2}|MINGGU\s+\d{1,2}|WEEK\s+\d{1,2})/mi);
    const rawRow=stable+after.slice(0,rowEnd<0?1600:rowEnd);
    const row=norm(rawRow);
    fail(row.length<=2500&&!/pengesahan guru diperlukan|semakan guru diperlukan|teacher review required/i.test(row)&&new RegExp("^(?:Sesi|Session|Lesson)\\s*"+session+"(?!\\d)","i").test(after.trim())&&row.includes(title)&&codePattern(sk).test(row)&&codePattern(sp).test(row)&&new RegExp("(?:BT\\d*\\s*(?:m/s|ms|p\\.)?|Student.s Book\\s*p\\.)\\s*"+page+"(?!\\d)","i").test(row),"RPT_SESSION_UNPROVEN");
    let reviewInfo=null,focus=meta.rpt_sp_focus;
    if(reviewMode){
      // Do not rely on legacy missing code/focus metadata. Prove the one SP and its
      // explicit substandard directly from the indexed RPT row.
      const codes=[...new Set(row.match(/(?<![\d.])\d+\.\d+\.\d+(?![\d.])/g)??[])];
      const standardLine=rawRow.split(/\r?\n/).find(line=>codePattern(sk).test(line)&&codePattern(sp).test(line));
      const declaredFocus=standardLine?.match(/\((?:[ivxlcdm]+|[a-z])\)\s*[^\n]+$/i)?.[0];
      fail(codes.length===1&&codes[0]===sp&&declaredFocus&&declaredFocus.length<=150,"RPT_SESSION_UNPROVEN");
      focus=norm(declaredFocus);
      const bookRefs=[...row.matchAll(/(?:BT\d*\s*(?:m\/s|ms|p\.)?|Student.s Book\s*p\.)\s*(\d+)(?:\s*[-–,]\s*(\d+))?/gi)];
      fail(bookRefs.length>0&&bookRefs.every(r=>Number(r[1])===page&&!r[2]),"TEXTBOOK_UNPROVEN");
      const nextHeader=weekHeaders(rt).find(h=>h.index>rowStart);
      // Without a following header, a truncated/out-of-page week cannot be proven.
      fail(nextHeader,"CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS");
      const weekBlock=rt.slice(header.index,nextHeader.index);
      const sessions=[...weekBlock.matchAll(/^([A-Za-z0-9-]*[MW](\d{1,2})-S(\d{1,2}))(?=Sesi\s|Lesson\s|Session\s|\s|$)/gmi)];
      fail(sessions.length>0&&sessions.length<=slot.weeklyCount&&sessions.every((x,i)=>+x[2]===week&&+x[3]===i+1)&&sessions[session-1]?.[1]===stable,"CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS");
      const headerBlock=weekBlock.slice(0,sessions[0].index);
      const holidays=[...headerBlock.matchAll(/\b(\d{1,2}[./-]\d{1,2}[./-]20\d{2})\s*(?:\([^\n)]{1,35}\)\s*)?(?:Cuti\b|Public Holiday\b|School Holiday\b)/gi)].map(h=>rptDate(h[1]));
      const daysInRange=Math.round((Date.parse(range.end)-Date.parse(range.start))/86400000)+1;
      const full=sessions.length===slot.weeklyCount&&holidays.length===0&&new Date(range.start+"T00:00:00Z").getUTCDay()===1&&slot.weeklyDays.every(d=>d<=daysInRange);
      // An incomplete/different week is never auto-remapped. Only its first explicit
      // session on the actual first day is reviewable; no later ordinal guessing.
      fail(full||(session===1&&date===range.start),"CURRICULUM_REVIEW_SCHEDULE_AMBIGUOUS");
      reviewInfo={focus,rptSessions:sessions.length,timetableSessions:slot.weeklyCount,firstSessionOnly:!full,range,originalConfidence:confidence};
    }
    // Exact DSKP heading pair, not a mention in a performance-level table.
    const dskpMatches=dskpRows.flatMap(p=>{
      const t=norm(p.content),spMatch=codePattern(sp).exec(t);
      if(!spMatch)return [];
      const before=t.slice(0,spMatch.index),skMatches=[...before.matchAll(new RegExp(codePattern(sk).source,"g"))];const skMatch=skMatches.at(-1);
      if(!skMatch||spMatch.index-skMatch.index>500)return [];
      const after=t.slice(spMatch.index+sp.length);
      const next=after.search(/(?<![\d.])\d+\.\d+\.\d+(?![\d.])/);
      const block=t.slice(skMatch.index,spMatch.index+sp.length+(next<0?Math.min(after.length,450):next)).trim();
      if(block.length<40||block.length>1000||!/[\p{L}]{3}/u.test(after))return [];
      // Explicitly require the focus subcode when recorded.
      if(focus&&!(reviewMode?block.toLowerCase().includes(norm(focus).toLowerCase()):block.includes(norm(focus))))return [];
      return [{page:p.page_no,block}];
    });
    const ds=one(dskpMatches,"DSKP_UNPROVEN");
    const bookText=norm(one(bookRows,"TEXTBOOK_UNPROVEN").content);
    fail(bookText.length>=30&&bookText.length<=4000&&bookText.includes(title)&&norm(e.textbook?.text).length>=30&&bookText.includes(norm(e.textbook.text)),"TEXTBOOK_UNPROVEN");
    if(reviewMode)fail(bookText.toLowerCase().includes(norm(focus.replace(/^\([^)]*\)\s*/,"")).toLowerCase()),"TEXTBOOK_UNPROVEN");
    // Core task is a literal, complete sentence appearing in both RPT and textbook.
    const action=norm(meta.rpt_activity).split(/(?<=[.!?])\s+/)[0];
    fail(action.length>=24&&action.length<=350&&/[.!?]$/.test(action)&&row.includes(action)&&bookText.includes(action),"SOURCE_TASK_UNPROVEN");
    const objective=norm(m.objective),criteria=norm(m.success_criteria);
    if(!reviewMode)fail(objective.length>=20&&criteria.length>=15&&objective.length<=450&&criteria.length<=450,"MAP_REVIEW_REQUIRED");
    // No document identifiers, paths, names of accounts/classes, dates, or whole RPT/DSKP
    // documents reach the external provider. Only verified curriculum excerpts, reviewed by teacher.
    const common={verified:true,subjectId:"curriculum-subject",year,academicYear,week,session};
    const scope={...common,classId:slot.classId,date,language,duration:slot.duration,teaching:true,scheduleMatched:true,mapVerified:!reviewMode,exactSession:true,gate:{score:reviewMode?0:100,checks:[{ok:true,name:"Jadual & tarikh RPT"},{ok:true,name:"Sesi RPT tepat"},{ok:true,name:"SK/SP DSKP"},{ok:true,name:"Halaman & tugasan buku teks"},{ok:true,name:"Sumber berindeks lengkap"}]},curriculum:{title,sk,sp,objective,criteria,rptRef:"rpt",dskpRef:"dskp",textbookRefs:["bt"]},sources:[
      {...common,id:"rpt",kind:"rpt",revision:"verified-rpt",excerpt:row},
      {...common,id:"dskp",kind:"dskp",revision:"verified-dskp",excerpt:ds.block},
      {...common,id:"bt",kind:"textbook",revision:"verified-textbook",page,excerpt:bookText}
    ],coreTasks:[{id:"task-1",sourceId:"bt",text:action}],teachingPreferences,...(reviewMode?{reviewInfo}:{})};
    // Verify every locked field with the same engine used after provider inference.
    if(!reviewMode)await createGroundedEngine().verifyScope(scope);
    const fingerprint=await digest({scope,slotId,mapId:m.id,mapRevision:m.updated_at,docRevisions:[rpt,dskp,book].map(d=>[d.id,d.updated_at]),rptPage:rptRows[0].page_no,dsPage:ds.page,pdf});
    return {scope,fingerprint,preview:{subject:slot.subjectLabel,year,week,session,date,rptRange:range,duration:slot.duration,checks:scope.gate.checks,curriculum:scope.curriculum,sources:scope.sources.map(({kind,page,excerpt})=>({kind,page,excerpt})),coreTask:action,...(reviewMode?{reviewInfo}:{})}};
  }
  async function finalizeReview(input,approval){
    const candidate=await resolve(input,true);
    fail(approval&&approval.fingerprint===candidate.fingerprint,"SOURCE_CHANGED");
    const goals=validateCurriculumGoals(candidate.scope,{objective:approval.objective,criteria:approval.criteria});
    const scope={...candidate.scope,mapVerified:true,gate:{score:100,checks:[...candidate.scope.gate.checks,{ok:true,name:"Objektif, kriteria dan sesi disahkan guru (pilot sahaja)"}]},curriculum:{...candidate.scope.curriculum,...goals}};
    await createGroundedEngine().verifyScope(scope);
    const fingerprint=await digest({candidate:candidate.fingerprint,approval:approval.id,goals});
    return {scope,fingerprint,preview:{...candidate.preview,curriculum:scope.curriculum,checks:scope.gate.checks,reviewedInPilot:true}};
  }
  return {slots,matchWeek,prepare:input=>resolve(input,false),inspectReview:input=>resolve(input,true),finalizeReview};
}
