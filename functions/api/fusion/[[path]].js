/**
 * RPH Hub -> FUSION bridge (Cloudflare Pages Function)
 * Runtime bindings refresh: 2026-10-22 (deployment-only, no logic change)
 * Re-deploy after Cloudflare FUSION_SERVICE_TOKEN_V2 was configured.
 *
 * Route:  POST /api/fusion/edit   { blocks:[{kind,text}], instruction, session? }
 *         GET  /api/fusion/health
 *
 * WHY A BRIDGE (not a direct browser call)
 * RPH Hub and FUSION are two different Supabase projects, so a teacher's RPH Hub
 * token is not valid on FUSION's user pool. The browser therefore never sees a
 * FUSION credential: this function verifies the RPH Hub teacher, then forwards to
 * FUSION with a server-side secret.
 *
 * ENV
 *   SUPABASE_URL / SUPABASE_ANON_KEY   RPH Hub project (already used by source-files)
 *   FUSION_API_URL                     e.g. https://fusion-api.<account>.workers.dev  (dev: http://localhost:8787)
 *   FUSION_SERVICE_TOKEN               required shared secret for the FUSION Worker
 *   FUSION_SERVICE_TOKEN_V2            optional rotated replacement (preferred when set)
 *   FUSION_DEV_BYPASS                  '1' ONLY for local PoC; requires x-fusion-dev header
 */

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

// These are public, publishable frontend settings (also shipped in
// app-v03334-original.js), NOT server/service-role credentials. Prefer
// Cloudflare bindings when present. Binding fallback preserves existing RPH
// Hub login validation without requiring the admin to copy a public key.
const RPH_PUBLIC_SUPABASE_URL = 'https://syqhegxtwsjnkoutlwno.supabase.co';
const RPH_PUBLIC_SUPABASE_KEY = 'sb_publishable_OeKcLCfDnw7FlWrSjUXGfg_t1YAD-zP';

async function teacherFromBearer(request, env) {
  const auth = request.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const supabaseUrl = String(env.SUPABASE_URL || RPH_PUBLIC_SUPABASE_URL).replace(/\/$/, '');
  const publishableKey = String(env.SUPABASE_ANON_KEY || RPH_PUBLIC_SUPABASE_KEY);
  const headers = { authorization: auth, apikey: publishableKey };
  try {
    const r = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers, signal: AbortSignal.timeout(12_000),
    });
    if (!r.ok) {
      if(r.status===401||r.status===403)return null;
      throw Error('AUTH_SERVICE');
    }
    const user = await r.json();
    if (!user?.id || !user?.email) return null;
    const email = String(user.email).trim().toLowerCase();
    const a = await fetch(
      `${supabaseUrl}/rest/v1/authorized_users?select=status&email=eq.${encodeURIComponent(email)}`,
      { headers, signal: AbortSignal.timeout(12_000) },
    );
    if (!a.ok)throw Error('AUTH_SERVICE');
    const rows = await a.json();
    // RPH Hub checks status 'allowed', not 'active'.
    if (!Array.isArray(rows))throw Error('AUTH_SERVICE');
    if (rows[0]?.status !== 'allowed')return {denied:true};
    return user;
  } catch {
    return {unavailable:true};
  }
}

// Never forward raw model or gateway errors, tokens or lesson content.
const failures = new Map([
  ['ROUTE_UNAVAILABLE','Pilihan model tidak tersedia. Semak pautan dan muat semula senarai model.'],
  ['REVIEW_FAILED','Semakan AI kedua gagal. Tiada draf diluluskan secara automatik.'],
  ['INVALID_BLOCKS','Bilangan bahagian RPH tidak sah.'],
  ['INVALID_BLOCK_FORMAT','Format bahagian RPH tidak sah.'],
  ['INVALID_JSON','Format permintaan Fusion tidak sah.'],
  ['INVALID_INSTRUCTION','Arahan kosong atau terlalu panjang. Had draf 6,000 aksara dan suntingan 2,000 aksara.'],
  ['BLOCKS_TOO_LARGE','Kandungan RPH terlalu panjang.'],
  ['UNAUTHORIZED','Sambungan pelayan RPH Hub ke Fusion tidak dibenarkan.'],
  ['FUSION_SERVICE_TOKEN_NOT_CONFIGURED','Sambungan pelayan Fusion belum dikonfigurasi.'],
  ['FUSION_MODEL_GATEWAY_NOT_CONFIGURED','Sambungan model Fusion belum dikonfigurasi.'],
  ['MODEL_UNREACHABLE','Fusion tidak menerima respons daripada penyedia.'],
  ['MODEL_TIMEOUT','Penyedia tidak melengkapkan jawapan dalam had masa.'],
  ['MODEL_CONFIGURATION','Worker tidak dapat menyediakan permintaan model. Semak URL dan konfigurasi provider.'],
  ['MODEL_REDIRECT','Provider mengarahkan permintaan ke URL lain. Semak Base URL. Kunci tidak diteruskan.'],
  ['MODEL_CONNECTION_FAILED','Sambungan ke penyedia gagal sebelum respons diterima.'],
  ['MODEL_STREAM_FAILED','Jawapan penyedia terputus atau tidak lengkap.'],
  ['MODEL_OUTPUT_LIMIT','Jawapan model melebihi had output.'],
  ['MODEL_REQUEST_FAILED','Penyedia model menolak atau gagal memproses permintaan.'],
  ['MODEL_BAD_ENVELOPE','Data sambungan daripada penyedia AI tidak dapat dibaca.'],
  ['MODEL_EMPTY_RESPONSE','Penyedia AI tidak mengembalikan sebarang teks.'],
  ['INVALID_MODEL_RESPONSE','Format jawapan model tidak dapat dibaca.'],
  ['INVALID_MODEL_BLOCKS','Bilangan atau format bahagian jawapan model tidak sepadan.'],
  ['FUSION_TIMEOUT','Masa menunggu pelayan Fusion tamat.'],
  ['FUSION_NETWORK','Pelayan Fusion tidak dapat dihubungi.'],
  ['FUSION_RESPONSE','Respons pelayan Fusion tidak sah.']
]);
function failure(status, payload) {
  const code = failures.has(payload?.error) ? payload.error : 'FUSION_RESPONSE';
  const provider = code === 'MODEL_REQUEST_FAILED' && Number.isInteger(payload.status)
    && payload.status >= 400 && payload.status <= 599 ? payload.status : null;
  const hint = new Map([
    [401,'Penyedia model menolak pengesahan pelayan.'],
    [403,'Penyedia tidak membenarkan akses kepada model.'],
    [404,'Semak alamat API dan model yang dipilih.'],
    [429,'Had permintaan atau kuota penyedia dicapai. Cuba kemudian.']
  ]).get(provider) || failures.get(code);
  const http = [400,413,422,429,503,504].includes(status) ? status : 502;
  const ms=Number.isInteger(payload?.ms)&&payload.ms>=0&&payload.ms<=300000?payload.ms:null;
  return json({ok:false,error:code,detail:ms===null?hint:hint+" ("+(ms<100?ms+" ms":(ms/1000).toFixed(1)+" s")+")",fusionStatus:status,providerStatus:provider},http);
}

export async function bridge(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/(?:fusion|rph-ai)\/?/, '') || 'health';
  const fusionBase = String(env.FUSION_API_URL || '').replace(/\/$/, '');
  if (!fusionBase) return json({ ok: false, error: 'FUSION_API_URL belum diset' }, 503);
  // Prefer the replacement secret to allow safe rotation when the legacy
  // Pages secret cannot be updated or deleted from the Cloudflare dashboard.
  const serviceToken = String(env.FUSION_SERVICE_TOKEN_V2 || env.FUSION_SERVICE_TOKEN || '').trim();
  if (!serviceToken) return json({ ok: false, error: 'FUSION_SERVICE_TOKEN belum diset' }, 503);

  // kesediaan jambatan: tiada data guru, jadi tidak perlu sesi (UI guna ini untuk
  // tentukan sama ada butang "Sunting dengan Fusion" patut dipaparkan)
  if (path === 'health') {
    // Check the actual RPH edit capability, not just a generic /health 200.
    // This keeps the UI hidden until both the Worker and shared token work.
    const r = await fetch(`${fusionBase}/v1/skills/rph/edit/health`, {
      headers: { authorization: `Bearer ${serviceToken}` },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    const body = r?.ok ? await r.json().catch(() => ({})) : null;
    const ready = Boolean(r?.ok && body?.ready === true);
    return json({ ok: ready, fusion: body, bridge: 'rph-hub' }, ready ? 200 : 502);
  }

  if (path === 'edit' && request.method !== 'POST') return json({ ok: false, error: 'POST sahaja' }, 405);

  // auth: real teacher session, or explicit local-dev bypass
  let teacher = await teacherFromBearer(request, env);
  if(teacher?.unavailable){
    const response=json({ok:false,error:'AUTH_SERVICE'},503);
    response.headers.set('x-rph-auth','unavailable');
    return response;
  }
  if(teacher?.denied)return json({ok:false,error:'ACCESS_DENIED'},403);
  if (!teacher) {
    const devOk =
      env.FUSION_DEV_BYPASS === '1' && request.headers.get('x-fusion-dev') === '1';
    if (!devOk) return json({ ok: false, error: 'UNAUTHORIZED', detail: 'Sesi DELIMa tidak sah atau guru belum diluluskan. Log masuk semula jika perlu.' }, 401);
    teacher = { email: 'dev-bypass@localhost', id: 'dev' };
  }

  // The browser cannot choose another teacher's grant. Only send a pseudonymous identifier.
  const pairing=async()=>{
    const bytes=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',bytes.encode(serviceToken),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const digest=await crypto.subtle.sign('HMAC',key,bytes.encode('rph-link-v1:'+teacher.id));
    return 'RPH-'+Array.from(new Uint8Array(digest,0,16),v=>v.toString(16).padStart(2,'0')).join('');
  };
  if(path==='models'&&request.method==='GET'){
    const code=await pairing();
    const r=await fetch(fusionBase+'/v1/skills/rph/edit',{
      method:'POST',headers:{authorization:'Bearer '+serviceToken,'x-rph-link':code,'content-type':'application/json'},
      body:JSON.stringify({catalog:true}),signal:AbortSignal.timeout(20000)
    }).catch(()=>null);
    const data=r?.ok?await r.json().catch(()=>null):null;
    if(!Array.isArray(data?.sources))return failure(503,{error:'ROUTE_UNAVAILABLE'});
    return json({ok:true,code,sources:data.sources.map(({id,name,models,automatic})=>({id,name,models,automatic}))});
  }
  if (path === 'edit') {
    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.blocks) || !body.blocks.length) {
      return json({ ok: false, error: 'blocks diperlukan' }, 400);
    }
    if (typeof body.instruction !== 'string' || !body.instruction.trim()) {
      return json({ ok: false, error: 'instruction diperlukan' }, 400);
    }

    const headers = {
      'content-type': 'application/json',
      authorization: `Bearer ${serviceToken}`,
      'x-rph-link':await pairing(),
    };

    const r = await fetch(`${fusionBase}/v1/skills/rph/edit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        route:body.route,
        blocks: body.blocks,
        instruction: body.instruction,
        generation: body.generation === true && body.blocks.length === 12,
        workspace_id: body.workspace_id || null,
      }),
      signal: AbortSignal.timeout(300_000),
    }).catch(e => ({networkError:e?.name==='TimeoutError'?'FUSION_TIMEOUT':'FUSION_NETWORK'}));
    if(r.networkError)return failure(r.networkError==='FUSION_TIMEOUT'?504:502,{error:r.networkError});
    const out = await r.json().catch(() => null);
    if(!r.ok || out?.ok!==true)return failure(r.status,out);
    if(body.route&&(!out.provider||out.mode!==body.route.mode||out.format!==body.route.format))return failure(503,{error:'ROUTE_UNAVAILABLE'});
    return json({ ...out, teacher: teacher.email }, out.ok ? 200 : 422);
  }

  return json({ ok: false, error: 'laluan tidak dikenali', path }, 404);
}

export const onRequest = (ctx) => bridge(ctx.request, ctx.env);
