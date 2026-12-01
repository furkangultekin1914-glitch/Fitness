'use strict';
/* Bulut senkron (Supabase): kullanıcı adı/e-posta + şifre ile giriş; veri tek bir JSON satırı olarak saklanır.
   Çakışma: iki cihaz da değiştiyse kayıtlar (öğün, antrenman, kendi yemekler, kilo) kimliğe göre BİRLEŞTİRİLİR. */
const CLOUD_CFG_KEY = 'fittrack.cloudcfg', SESS_KEY = 'fittrack.session', BASE_KEY = 'fittrack.cloudbase';
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
function cloudCfg() {
  const g = window.FITTRACK_CLOUD || {};
  if (g.url && g.anonKey) return g;
  try { return JSON.parse(lsGet(CLOUD_CFG_KEY) || '{}'); } catch { return {}; }
}
const cloudOn = () => { const c = cloudCfg(); return !!(c.url && c.anonKey); };
const getSess = () => { try { return JSON.parse(lsGet(SESS_KEY) || 'null'); } catch { return null; } };
const cloudState = { busy: false, at: 0, err: '' };

async function sbFetch(path, { method = 'GET', body, headers = {}, token } = {}) {
  const c = cloudCfg();
  return fetch(c.url.replace(/\/+$/, '') + path, {
    method, signal: AbortSignal.timeout(15000), body: body ? JSON.stringify(body) : undefined,
    headers: { apikey: c.anonKey, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers } });
}
async function errText(r) {
  let j = {}; try { j = await r.json(); } catch {}
  const m = j.msg || j.error_description || j.message || j.hint || '';
  if (r.status === 404 || /fittrack_data/.test(m) && /not find|does not exist|schema cache/i.test(m)) return 'tablo yok: kurulum SQL’ini çalıştır';
  if (/invalid login/i.test(m)) return 'kullanıcı adı veya şifre yanlış';
  if (/already registered/i.test(m)) return 'bu kullanıcı zaten var, giriş yap';
  return m || ('hata ' + r.status);
}
function saveSession(j, old) {
  lsSet(SESS_KEY, JSON.stringify({ access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000,
    uid: j.user?.id || old?.uid, email: j.user?.email || old?.email }));
}
async function accessToken() {
  const s = getSess(); if (!s) return null;
  if (s.exp - Date.now() > 60000) return s.access;
  const r = await sbFetch('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } });
  if (!r.ok) { if (r.status === 400 || r.status === 401) lsSet(SESS_KEY, null); return null; }
  const j = await r.json(); saveSession(j, s); return j.access_token;
}
async function cloudAuth(mode, id, pw) {
  id = (id || '').trim();
  const email = id.includes('@') ? id : id.toLowerCase().replace(/[^a-z0-9._-]/g, '') + '@fittrack.app';
  if (!email.split('@')[0]) throw new Error('Kullanıcı adı gerekli');
  if ((pw || '').length < 6) throw new Error('Şifre en az 6 karakter olmalı');
  const r = await sbFetch(mode === 'signup' ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: pw } });
  if (!r.ok) throw new Error(await errText(r));
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('E-posta onayı isteniyor: Supabase → Authentication → Providers → Email → “Confirm email”i kapat');
  saveSession(j);
}

/* ---- veri ---- */
const LOCAL_ONLY = ['ntfy', 'fired', 'draft'];   // cihaza özel: bildirim zamanlaması, devam eden antrenman
const cloudPayload = () => { const o = { ...S }; LOCAL_ONLY.forEach(k => delete o[k]); return o; };
async function cloudFetch() {
  const t = await accessToken(); if (!t) throw new Error('giriş gerekli');
  const r = await sbFetch('/rest/v1/fittrack_data?select=data,updated_at&limit=1', { token: t });
  if (!r.ok) throw new Error(await errText(r));
  const row = (await r.json())[0];
  return { data: row?.data || null, rev: row?.updated_at || null };
}
/* Eşzamanlı yazma koruması: satır varsa yalnızca GÖRDÜĞÜMÜZ sürüm (rev) hâlâ güncelse yazılır; değilse 'conflict' */
async function cloudPush(payload, rev) {
  const t = await accessToken(), s = getSess(); if (!t || !s) throw new Error('giriş gerekli');
  const now = new Date().toISOString();
  if (rev) {
    const r = await sbFetch(`/rest/v1/fittrack_data?user_id=eq.${encodeURIComponent(s.uid)}&updated_at=eq.${encodeURIComponent(rev)}`,
      { method: 'PATCH', token: t, headers: { Prefer: 'return=representation' }, body: { data: payload, updated_at: now } });
    if (!r.ok) throw new Error(await errText(r));
    if (!(await r.json()).length) throw new Error('conflict');
  } else {
    const r = await sbFetch('/rest/v1/fittrack_data', { method: 'POST', token: t, headers: { Prefer: 'return=minimal' }, body: { user_id: s.uid, data: payload, updated_at: now } });
    if (r.status === 409) throw new Error('conflict');
    if (!r.ok) throw new Error(await errText(r));
  }
}
const hasUserData = d => !!(d.meals?.length || d.workouts?.length || d.body?.length || d.profile || Object.keys(d.water || {}).length);
const unionBy = (arr, k) => [...new Map(arr.filter(Boolean).map(x => [x[k], x])).values()];   // sonraki kazanır
function mergeStates(l, r) {
  const custom = unionBy([...(r.custom || []), ...(l.custom || [])], 'name');
  if (!hasUserData(l)) return { ...r, custom };                 // bu cihaz boş: bulut aynen gelir
  if (!hasUserData(r)) return { ...r, ...l, custom };
  const base = (l.savedAt || 0) >= (r.savedAt || 0) ? { ...r, ...l } : { ...l, ...r };
  const water = { ...(r.water || {}) };
  for (const [d, v] of Object.entries(l.water || {})) water[d] = Math.max(water[d] || 0, v);
  return { ...base, custom, water,
    meals: unionBy([...(r.meals || []), ...(l.meals || [])], 'id'), workouts: unionBy([...(r.workouts || []), ...(l.workouts || [])], 'id'),
    body: unionBy([...(r.body || []), ...(l.body || [])], 'date') };
}
function applyState(d) {
  S = { ...structuredClone(DEFAULTS), ...d, ntfy: S.ntfy, fired: S.fired, draft: S.draft };
  setCustomFoods(S.custom);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  idbSet(S); render();
}
const uiBusy = () => !$('#sheet').hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

async function cloudSync(opts = {}, attempt = 0) {
  if (!cloudOn() || !getSess() || cloudState.busy) return;
  cloudState.busy = true; cloudUi();
  try {
    const { data: remote, rev } = await cloudFetch(), base = +lsGet(BASE_KEY) || 0, rS = remote?.savedAt || 0, lS = S.savedAt || 0;
    const localCh = lS > base, remoteCh = !!remote && rS > base;
    if (!remote) { await cloudPush(cloudPayload(), null); lsSet(BASE_KEY, lS); }
    else if (remoteCh) {
      if (!opts.force && uiBusy()) { cloudState.busy = false; setTimeout(() => cloudSync(opts), 5000); return; }
      if (localCh) { const m = mergeStates(cloudPayload(), remote); m.savedAt = Date.now(); applyState(m); await cloudPush(cloudPayload(), rev); lsSet(BASE_KEY, S.savedAt); toast('Veriler birleştirildi'); }
      else { applyState(remote); lsSet(BASE_KEY, rS); }
    } else if (localCh) { await cloudPush(cloudPayload(), rev); lsSet(BASE_KEY, lS); }
    cloudState.at = Date.now(); cloudState.err = '';
  } catch (e) {
    if (e.message === 'conflict' && attempt < 3) { cloudState.busy = false; return cloudSync(opts, attempt + 1); }   // başka cihaz araya girdi: yeniden çek-birleştir-yaz
    cloudState.err = e.message === 'conflict' ? 'çakışma, tekrar dene' : e.message === 'Failed to fetch' ? 'ulaşılamadı (internet?)' : e.message;
  } finally { cloudState.busy = false; cloudUi(); }
}
let cloudTimer;
function cloudDirty() { if (cloudOn() && getSess()) { clearTimeout(cloudTimer); cloudTimer = setTimeout(() => cloudSync(), 2500); } }

/* ---- arayüz ---- */
function cloudStatusText() {
  if (cloudState.busy) return '⏳ Senkronlanıyor…';
  if (cloudState.err) return `⚠️ Senkron hatası: ${cloudState.err}`;
  return cloudState.at ? `✅ Son senkron: ${new Date(cloudState.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : 'Henüz senkronlanmadı';
}
function cloudUi() { const el = document.getElementById('cloudStatus'); if (el) el.textContent = cloudStatusText(); }
function cloudSheetHtml() {
  const s = getSess();
  if (!cloudOn()) return `<h3>☁️ Bulut hesabı</h3>
    <div class="muted" style="font-size:13px">Verilerin her cihazda ve her linkte aynı olması için ücretsiz bir <b>Supabase</b> projesi gerekir (bir kez kurulur). Adımlar README’de; proje adresini ve <b>anon/public</b> anahtarı aşağıya gir.</div>
    <label>Proje adresi</label><input id="cUrl" inputmode="url" placeholder="https://xxxx.supabase.co">
    <label>anon / public anahtar</label><input id="cKey" autocomplete="off" placeholder="eyJ…">
    <div class="muted" style="font-size:12px;margin-top:6px">service_role anahtarını girme.</div>
    <button class="btn primary block" style="margin-top:14px" data-act="cloudCfgSave">Kaydet</button>`;
  if (!s) return `<h3>☁️ Giriş yap</h3><div class="muted" style="font-size:13px">Aynı kullanıcı adı ve şifreyle her cihazdan girersin; veriler eşitlenir.</div>
    <label>Kullanıcı adı veya e-posta</label><input id="cId" autocomplete="username" autocapitalize="none">
    <label>Şifre (en az 6 karakter)</label><input id="cPw" type="password" autocomplete="current-password">
    <div id="cErr" class="warn"></div>
    <div class="grid2" style="margin-top:14px"><button class="btn primary" data-act="cloudLogin">Giriş yap</button><button class="btn" data-act="cloudSignup">Hesap oluştur</button></div>
    <button class="btn sm" style="margin-top:12px" data-act="cloudCfgReset">Proje ayarını değiştir</button>`;
  return `<h3>☁️ Bulut hesabı</h3><div style="margin-top:6px">Giriş yapıldı: <b>${esc((s.email || '').replace('@fittrack.app', ''))}</b></div>
    <div id="cloudStatus" class="muted" style="margin:10px 0">${esc(cloudStatusText())}</div>
    <div class="grid2"><button class="btn primary" data-act="cloudNow">Şimdi senkronla</button><button class="btn danger" data-act="cloudLogout">Çıkış yap</button></div>
    <div class="muted" style="font-size:12px;margin-top:12px">Yaptığın her değişiklik birkaç saniye içinde buluta gider; uygulamayı açınca en güncel veri çekilir. İki cihaz aynı anda değiştirirse kayıtlar birleştirilir. Bildirim (ntfy) ayarı cihaza özeldir, senkronlanmaz.</div>`;
}
