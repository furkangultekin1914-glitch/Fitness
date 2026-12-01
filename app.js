'use strict';
/* FitTrack – antrenman, beslenme, vücut takibi. Veriler yalnızca bu cihazda (localStorage). */

const KEY = 'fittrack.v1';
const DEFAULTS = { workouts: [], meals: [], water: {}, body: [], goals: { kcal: 2200, protein: 140, water: 2500 }, profile: null, program: null, custom: [], customSeeded: 0, reminders: null, fired: null, ntfy: null, draft: null };
const EXERCISES = ['Chest Press', 'Peck Fly Machine', 'Cable Lateral Raise', 'Dumbbell Front Raise', 'Shoulder Press Machine', 'Overhead Triceps Extension', 'Incline Biceps Curl', 'Seated Cable Row', 'Face Pull', 'Hammer Curl', 'Leg Extension', 'Seated Leg Curl', 'Hack Squat Machine', 'Hip Thrust Machine', 'Hip Abduction Machine', 'Standing Calf Raise Machine', 'Seated Calf Raise', 'Bench Press', 'Incline Dumbbell Press', 'Squat', 'Deadlift', 'Overhead Press', 'Barbell Row', 'Pull-up', 'Lat Pulldown',
  'Biceps Curl', 'Triceps Pushdown', 'Leg Press', 'Romanian Deadlift', 'Lunge', 'Lateral Raise', 'Plank', 'Hip Thrust', 'Dips', 'Push-up'];
const TEMPLATES = { Push: ['Bench Press', 'Overhead Press', 'Triceps Pushdown'], Pull: ['Deadlift', 'Pull-up', 'Barbell Row', 'Biceps Curl'],
  Bacak: ['Squat', 'Leg Press', 'Romanian Deadlift'], 'Full Body': ['Squat', 'Bench Press', 'Barbell Row'] };

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
/* Haftalık program: anahtar = getDay() (0 Pazar). Satır biçimi: "Hareket - 4x8-10" (hedef isteğe bağlı) */
const DEFAULT_PROGRAM = {
  1: { name: 'İtiş (Push)', ex: ['Chest Press - 4x8-10', 'Incline Dumbbell Press - 3x8-10', 'Peck Fly Machine - 3x12-15', 'Cable Lateral Raise - 4x12-15', 'Dumbbell Front Raise - 3x12', 'Shoulder Press Machine - 3x8-10', 'Triceps Pushdown - 3x10-12', 'Overhead Triceps Extension - 3x10-12'] },
  2: { name: 'Çekiş (Pull)', ex: ['Lat Pulldown - 4x8-10', 'Seated Cable Row - 4x8-10', 'Incline Biceps Curl - 3x10-12', 'Face Pull - 3x15', 'Hammer Curl - 3x10-12'] },
  3: { name: 'Dinlenme', ex: [] },
  4: { name: 'Bacak · Kalça · Kalf (makine)', ex: ['Leg Press - 4x10-12', 'Hack Squat Machine - 3x8-10', 'Leg Extension - 3x12-15', 'Seated Leg Curl - 3x10-12', 'Hip Thrust Machine - 3x10-12', 'Hip Abduction Machine - 3x15', 'Standing Calf Raise Machine - 4x12-15', 'Seated Calf Raise - 3x15-20'] },
  5: { name: 'Üst vücut', ex: ['Incline Dumbbell Press - 3x8-10', 'Lat Pulldown - 3x8-10', 'Shoulder Press Machine - 3x10', 'Seated Cable Row - 3x10', 'Cable Lateral Raise - 3x12-15', 'Peck Fly Machine - 2x12-15', 'Triceps Pushdown - 3x12', 'Hammer Curl - 3x12', 'Face Pull - 3x15'] },
  6: { name: 'Dinlenme', ex: [] },
  0: { name: 'Dinlenme', ex: [] },
};
const program = () => S.program || DEFAULT_PROGRAM;
function parseEx(line) {
  const m = line.trim().match(/^(.*?)\s*(?:[-–—:]\s*(\d+)\s*[x×]\s*(\d+)(?:\s*-\s*(\d+))?)?\s*$/i);
  return { name: m[1].trim(), sets: m[2] ? +m[2] : 0, lo: m[3] ? +m[3] : 0, hi: m[4] ? +m[4] : (m[3] ? +m[3] : 0) };
}
function lastSets(name) {
  const w = [...S.workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).find(x => x.exercises.some(e => e.name.toLowerCase() === name.toLowerCase()));
  return w ? w.exercises.find(e => e.name.toLowerCase() === name.toLowerCase()).sets : null;
}

const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const fmtDate = s => new Date(s + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'short' });
const fmt = n => Math.round(n).toLocaleString('tr-TR');

function load() {
  try { return { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return structuredClone(DEFAULTS); }
}
let S = load();
/* Kalıcılık: localStorage + IndexedDB yedeği. Depolama çalışmıyorsa (özel gezinme, gömülü önizleme vb.) uyarı gösterilir. */
function probeStorage() { try { localStorage.setItem('fittrack.probe', '1'); localStorage.removeItem('fittrack.probe'); return true; } catch { return false; } }
let storageOk = probeStorage();
let idbConn = null;
const idbOpen = () => (idbConn ||= new Promise((res, rej) => { const r = indexedDB.open('fittrack', 2); r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); if (!db.objectStoreNames.contains('media')) db.createObjectStore('media'); }; r.onsuccess = () => { r.result.onclose = () => { idbConn = null; }; res(r.result); }; r.onerror = () => { idbConn = null; rej(r.error); }; }));
async function idbSet(v) { try { const db = await idbOpen(); db.transaction('kv', 'readwrite').objectStore('kv').put(JSON.stringify(v), 'state'); } catch {} }
async function idbGet() { try { const db = await idbOpen(); return await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get('state'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch { return null; } }
function save() {
  S.savedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { if (storageOk) { storageOk = false; render(); } }
  idbSet(S);
  if (typeof cloudDirty === 'function') cloudDirty();
}
/* Hareket bilgisi: çalışan kaslar + form ipuçları */
const exKey = n => n.trim().toLowerCase();
function exSheet(name) {
  const info = EX_INFO[exKey(name)];
  openSheet(`<h3>${esc(name)}</h3>
    ${info ? `<div style="margin-top:8px">🎯 <b>${esc(info[0])}</b></div><ul class="muted" style="font-size:14px;padding-left:18px;margin:10px 0 0">${info.slice(1).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="muted" style="font-size:12px;margin-top:14px">Genel bilgidir; ağrı ya da sakatlığın varsa antrenörüne danış.</div>`
      : '<div class="empty">Bu hareket için bilgi yok.</div>'}`);
}
async function restoreFromIdb() {
  const raw = await idbGet(); if (!raw) return;
  let d; try { d = JSON.parse(raw); } catch { return; }
  if ((d.savedAt || 0) > (S.savedAt || 0)) { S = { ...structuredClone(DEFAULTS), ...d }; setCustomFoods(S.custom); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} render(); toast('Veriler geri yüklendi'); }
}
try { navigator.storage?.persist?.(); } catch {}

/* Hazır "Kendi yemeklerim" (ürün etiketlerinden; düzenlenebilir). Değerler porsiyon başınadır. */
const CUSTOM_PRESETS = [
  { name: 'Bahs Öğün Tozu Cookies Dream (60 g, suyla)', keys: 'bahs öğün tozu, bahs cookie, öğün tozu, bahs cookies dream', grams: 60, kcal: 248, p: 25, c: 15.5, f: 9.4,
    note: 'Kaynak: bahs. etiketi (internet): 60 g = 248 kcal, 15,45 g karb., 9,43 g yağ. Protein etiket özetinde yoktu, kaloriden türetildi (≈25 g); kutudan doğrula.' },
  { name: 'Bahs Öğün Tozu Cookies Dream + 250 ml süt', keys: 'sütlü öğün tozu, öğün tozu sütlü, öğün tozu süt, bahs sütlü, bahs öğün tozu sütlü, bahs öğün tozu süt, bahs cookie sütlü', grams: 310, kcal: 400, p: 33, c: 27.5, f: 17.7,
    note: '60 g toz + 250 ml tam yağlı süt (suyun yerine) varsayıldı: 248 + 152 kcal. Süt miktarın farklıysa düzenle.' },
  { name: 'BigJoy Big Whey Classic Çikolata (1 ölçek 33 g, suyla)', keys: 'bigjoy, big joy, bigjoy protein shake, bigjoy shake, bigjoy çikolata, protein shake, bigjoy whey, big whey', grams: 33, kcal: 126, p: 24.1, c: 3.4, f: 1.8,
    note: 'Kaynak: Decathlon/Aminocu ürün sayfaları: 33 g = 126 kcal, 24,1 g protein. Karbonhidrat ve yağ sayfalarda yoktu; kaloriden tahmin edildi (≈3,4 g / 1,8 g); kutudan doğrula.' },
];
if (!S.customSeeded) { S.custom = [...(S.custom || []), ...CUSTOM_PRESETS.map(p => ({ ...p, id: uid() }))]; S.customSeeded = 1; save(); }
setCustomFoods(S.custom);

let tab = 'home';
let foodDate = today();

/* ---------- UI yardımcıları ---------- */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 1800);
}
function openSheet(html) { $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; }
$('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });

const ring = (pct, label, color) => `<div class="ring" style="--p:${Math.min(100, pct)};--c:${color || 'var(--accent)'}"><span>${label}</span></div>`;
const bar = (val, max, color) => `<div class="bar"><i style="width:${max ? Math.min(100, val / max * 100) : 0}%;--c:${color || 'var(--accent)'}"></i></div>`;

/* ---------- Hesaplamalar ---------- */
const mealsOn = d => S.meals.filter(m => m.date === d);
const totals = d => mealsOn(d).reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { kcal: 0, p: 0, c: 0, f: 0 });
const volume = w => w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.reps * s.kg, 0), 0);
const setCount = w => w.exercises.reduce((a, e) => a + e.sets.length, 0);
function weekStart(s) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }

/* ---------- Görünümler ---------- */
function viewHome() {
  const t = totals(today()), g = S.goals, water = S.water[today()] || 0;
  const todays = S.workouts.filter(w => w.date === today());
  const ws = weekStart(today());
  const weekDays = new Set(S.workouts.filter(w => w.date >= ws).map(w => w.date)).size;
  const lastW = [...S.body].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  return `
    ${S.profile ? '' : `<section class="card" style="border-color:var(--accent)"><h2>Başlayalım</h2><p style="margin:0 0 12px">Boy, kilo ve hedefine göre günlük kalori ihtiyacını hesaplayalım.</p><button class="btn primary block" data-act="profile">Kalori hedefimi hesapla</button></section>`}
    ${coachCard()}
    <section class="card">
      <h2>Kalori</h2>
      <div class="row">
        ${ring(g.kcal ? t.kcal / g.kcal * 100 : 0, fmt(Math.max(0, g.kcal - t.kcal)) + '<small style="display:block;font-size:10px;font-weight:500;color:var(--muted);text-align:center">kalan</small>')}
        <div style="flex:1">
          <div class="big">${fmt(t.kcal)}<span class="unit">/ ${fmt(g.kcal)} kcal</span></div>
          <div class="muted" style="font-size:13px;margin:6px 0 4px">Protein ${fmt(t.p)} / ${fmt(g.protein)} g</div>
          ${bar(t.p, g.protein, 'var(--blue)')}
        </div>
      </div>
    </section>
    <div class="grid2">
      <section class="card">
        <h2>Su</h2>
        <div class="big">${(water / 1000).toFixed(2).replace('.', ',')}<span class="unit">L</span></div>
        <div style="margin:8px 0 12px">${bar(water, g.water, 'var(--blue)')}</div>
        <div class="row"><button class="btn sm" data-act="water" data-ml="250">+250 ml</button><button class="btn sm" data-act="water" data-ml="-250">−</button></div>
      </section>
      <section class="card">
        <h2>Bu hafta</h2>
        <div class="big">${weekDays}<span class="unit">gün antrenman</span></div>
        <div class="muted" style="margin-top:8px;font-size:13px">${lastW ? `Son kilo: <b style="color:var(--text)">${String(lastW.kg).replace('.', ',')} kg</b>` : 'Kilo kaydı yok'}</div>
      </section>
    </div>
    <section class="card">
      <h2>Bugünkü antrenman</h2>
      ${S.draft ? `<p class="muted" style="margin-top:0">Devam eden bir antrenmanın var: <b style="color:var(--text)">${esc(S.draft.name)}</b></p>
          <button class="btn primary block" data-go="workout">Devam et</button>`
      : todays.length ? `<ul class="list">${todays.map(w => `<li><div><b>${esc(w.name)}</b><div class="sub">${w.exercises.length} egzersiz · ${setCount(w)} set · ${fmt(volume(w))} kg hacim</div></div></li>`).join('')}</ul>`
      : (() => { const d = new Date().getDay(), pl = program()[d];
          return pl.ex.length ? `<p style="margin-top:0">Bugün: <b>${esc(pl.name)}</b> <span class="muted">· ${pl.ex.length} hareket</span></p><button class="btn primary block" data-act="start" data-day="${d}">Antrenmana başla</button>`
            : `<p class="muted" style="margin-top:0">Bugün dinlenme günü 😴</p><button class="btn block" data-go="workout">Yine de antrenman gir</button>`; })()}
    </section>`;
}

function viewWorkout() {
  if (S.draft) return viewDraft();
  const hist = [...S.workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return `
    <section class="card">
      <h2>Yeni antrenman</h2>
      <button class="btn primary block" data-act="start" data-name="Antrenman">Boş antrenman başlat</button>
    </section>
    <section class="card">
      <h2>Haftalık program</h2>
      <ul class="list">${[1, 2, 3, 4, 5, 6, 0].map(d => { const pl = program()[d], isT = new Date().getDay() === d; return `<li>
        <div style="min-width:0"><b>${DAYS[d]}</b>${isT ? ' <span style="color:var(--accent);font-size:12px">· bugün</span>' : ''}<div class="sub">${esc(pl.name)}${pl.ex.length ? ` · ${pl.ex.length} hareket` : ''}</div></div>
        <div class="row">${pl.ex.length ? `<button class="btn sm primary" data-act="start" data-day="${d}">Başla</button>` : ''}<button class="iconbtn" data-act="editDay" data-day="${d}" aria-label="Düzenle">✎</button></div></li>`; }).join('')}</ul>
    </section>
    <section class="card">
      <h2>Geçmiş</h2>
      ${hist.length ? `<ul class="list">${hist.map(w => `<li data-act="viewW" data-id="${w.id}" style="cursor:pointer">
          <div><b>${esc(w.name)}</b><div class="sub">${fmtDate(w.date)} · ${w.exercises.length} egzersiz · ${setCount(w)} set</div></div>
          <div class="sub">${fmt(volume(w))} kg</div></li>`).join('')}</ul>` : '<div class="empty">Henüz kayıtlı antrenman yok.</div>'}
    </section>`;
}

function viewDraft() {
  const d = S.draft;
  return `
    <section class="card">
      <label style="margin-top:0">Antrenman adı</label>
      <input id="dName" value="${esc(d.name)}" maxlength="40">
      <label>Tarih</label>
      <input id="dDate" type="date" value="${d.date}" max="${today()}">
    </section>
    ${d.exercises.map((e, i) => `
      <section class="card">
        <div class="exhead"><b>${esc(e.name)}</b><div class="row"><button class="iconbtn" data-act="exInfo" data-i="${i}" aria-label="Hareket bilgisi">ℹ️</button><button class="iconbtn" data-act="rmEx" data-i="${i}" aria-label="Egzersizi sil">✕</button></div></div>
        ${(() => { const l = lastSets(e.name); return (e.target || l) ? `<div class="muted" style="font-size:12px;margin-top:2px">${e.target ? 'Hedef ' + esc(e.target) : ''}${e.target && l ? ' · ' : ''}${l ? 'Geçen: ' + l.slice(0, 5).map(x => `${x.reps}×${String(x.kg).replace('.', ',')}`).join(' · ') : ''}</div>` : ''; })()}
        <div class="setrow muted" style="font-size:12px;margin-top:10px"><span></span><span style="text-align:center">TEKRAR</span><span style="text-align:center">KG</span><span></span></div>
        ${e.sets.map((s, j) => `
          <div class="setrow">
            <button class="n${s.done ? ' on' : ''}" data-act="togSet" data-i="${i}" data-j="${j}" aria-label="Seti yapıldı işaretle">${j + 1}</button>
            <input inputmode="numeric" data-f="reps" data-i="${i}" data-j="${j}" value="${s.reps || ''}" placeholder="0">
            <input inputmode="decimal" data-f="kg" data-i="${i}" data-j="${j}" value="${s.kg || ''}" placeholder="0">
            <button class="iconbtn" data-act="rmSet" data-i="${i}" data-j="${j}" aria-label="Seti sil">−</button>
          </div>`).join('')}
        <button class="btn sm" style="margin-top:12px" data-act="addSet" data-i="${i}">+ Set ekle</button>
      </section>`).join('')}
    <button class="btn block" data-act="addEx">+ Egzersiz ekle</button>
    <div class="grid2" style="margin-top:12px">
      <button class="btn danger" data-act="cancelW">İptal</button>
      <button class="btn primary" data-act="finishW">Bitir</button>
    </div>`;
}

function viewFood() {
  const t = totals(foodDate), g = S.goals, ms = mealsOn(foodDate);
  const isToday = foodDate === today();
  return `
    <div class="row between" style="margin-bottom:12px">
      <button class="iconbtn" data-act="day" data-n="-1" aria-label="Önceki gün">‹</button>
      <b>${isToday ? 'Bugün' : fmtDate(foodDate)}</b>
      <button class="iconbtn" data-act="day" data-n="1" aria-label="Sonraki gün" ${isToday ? 'disabled style="opacity:.3"' : ''}>›</button>
    </div>
    <section class="card">
      <div class="row">
        ${ring(g.kcal ? t.kcal / g.kcal * 100 : 0, fmt(t.kcal), t.kcal > g.kcal ? 'var(--red)' : 'var(--accent)')}
        <div style="flex:1;display:grid;gap:10px">
          ${[['Protein', t.p, g.protein, 'var(--blue)'], ['Karbonhidrat', t.c, Math.round(g.kcal * .45 / 4), 'var(--orange)'], ['Yağ', t.f, Math.round(g.kcal * .25 / 9), 'var(--red)']]
            .map(([n, v, m, c]) => `<div><div class="row between muted" style="font-size:12px"><span>${n}</span><span>${fmt(v)} / ${fmt(m)} g</span></div>${bar(v, m, c)}</div>`).join('')}
        </div>
      </div>
    </section>
    <section class="card">
      <div class="row between" style="margin-bottom:6px"><h2 style="margin:0">Öğünler</h2><button class="btn sm primary" data-act="addMeal">+ Ekle</button></div>
      ${ms.length ? `<ul class="list">${ms.map(m => `<li><div><b>${esc(m.name)}</b><div class="sub">P ${fmt(m.p)} · K ${fmt(m.c)} · Y ${fmt(m.f)}</div></div>
          <div class="row"><b>${fmt(m.kcal)}</b><button class="iconbtn" data-act="rmMeal" data-id="${m.id}" aria-label="Sil">✕</button></div></li>`).join('')}</ul>`
        : '<div class="empty">Bu gün için öğün eklenmemiş.</div>'}
    </section>`;
}

function lineChart(points, unit) {
  if (points.length < 2) return '<div class="empty">Grafik için en az 2 kayıt gerekli.</div>';
  const W = 320, H = 150, P = 24;
  const vals = points.map(p => p.v), min = Math.min(...vals) - 1, max = Math.max(...vals) + 1;
  const x = i => P + i * (W - P * 2) / (points.length - 1), y = v => H - P - (v - min) / (max - min) * (H - P * 2);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kilo grafiği">
    <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="var(--line)"/>
    <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${points.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.5" fill="var(--accent)"/>`).join('')}
    <text x="${P}" y="12">${max.toFixed(1)} ${unit}</text><text x="${P}" y="${H - 6}">${min.toFixed(1)} ${unit}</text>
    <text x="${W - P}" y="${H - 6}" text-anchor="end">${points.at(-1).label}</text></svg>`;
}
function barChart(items, color) {
  const W = 320, H = 130, P = 22, max = Math.max(1, ...items.map(i => i.v)), bw = (W - P * 2) / items.length;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="var(--line)"/>
    ${items.map((it, i) => { const h = it.v / max * (H - P * 2 - 8); const bx = P + i * bw + bw * .18;
      return `<rect x="${bx.toFixed(1)}" y="${(H - P - h).toFixed(1)}" width="${(bw * .64).toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${color}"/>
        <text x="${(bx + bw * .32).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(it.label)}</text>
        ${it.v ? `<text x="${(bx + bw * .32).toFixed(1)}" y="${(H - P - h - 4).toFixed(1)}" text-anchor="middle">${esc(it.top ?? it.v)}</text>` : ''}`; }).join('')}</svg>`;
}

function viewProgress() {
  const body = [...S.body].sort((a, b) => a.date.localeCompare(b.date));
  const pts = body.slice(-30).map(b => ({ v: b.kg, label: fmtDate(b.date).split(' ').slice(0, 2).join(' ') }));
  const diff = body.length > 1 ? body.at(-1).kg - body[0].kg : 0;
  const weeks = []; let ws = weekStart(today());
  for (let i = 0; i < 8; i++) { weeks.unshift(ws); ws = addDays(ws, -7); }
  const wItems = weeks.map(w => ({ label: w.slice(8) + '/' + w.slice(5, 7), v: new Set(S.workouts.filter(x => x.date >= w && x.date < addDays(w, 7)).map(x => x.date)).size }));
  const days = [...Array(7)].map((_, i) => addDays(today(), i - 6));
  const kItems = days.map(d => ({ label: ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'][new Date(d + 'T12:00:00').getDay()], v: totals(d).kcal, top: fmt(totals(d).kcal) }));
  return `
    <section class="card">
      <div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Vücut kilosu</h2><button class="btn sm primary" data-act="addWeight">+ Kilo</button></div>
      ${body.length ? `<div class="big">${String(body.at(-1).kg).replace('.', ',')}<span class="unit">kg</span></div>
        <div class="muted" style="font-size:13px;margin-bottom:8px">${body.length > 1 ? `Başlangıca göre ${diff > 0 ? '+' : ''}${diff.toFixed(1).replace('.', ',')} kg` : ''}</div>` : ''}
      ${lineChart(pts, 'kg')}
    </section>
    <section class="card"><h2>Haftalık antrenman günü</h2>${barChart(wItems, 'var(--accent)')}</section>
    <section class="card"><h2>Son 7 gün kalori</h2>${barChart(kItems, 'var(--orange)')}
      <div class="legend"><span>Hedef: ${fmt(S.goals.kcal)} kcal</span></div></section>
    <section class="card">
      <h2>Ayarlar</h2>
      <button class="btn primary block" style="margin-bottom:12px" data-act="profile">Kalori hedefimi hesapla</button>
      <div class="grid2"><button class="btn" data-act="goals">Hedefleri elle düzenle</button><button class="btn" data-act="export">Verileri indir</button></div>
      <button class="btn primary block" style="margin-top:12px" data-act="cloud">☁️ Bulut hesabı (verileri eşitle)</button>
      <button class="btn block" style="margin-top:12px" data-act="custom">⭐ Kendi yemeklerim</button>
      <button class="btn block" style="margin-top:12px" data-act="reminders">🔔 Hatırlatıcılar</button>
      <button class="btn block" style="margin-top:12px" data-act="apikey">Claude anahtarı (online tahmin)</button>
      <label class="btn block" style="margin-top:12px;color:var(--text);font-size:16px">Yedekten yükle<input id="importFile" type="file" accept="application/json" hidden></label>
      <div class="muted" style="font-size:12px;margin-top:12px">Kayıtlı: ${S.meals.length} öğün · ${S.workouts.length} antrenman · ${S.body.length} kilo ölçümü${S.lastBackup ? ` · son yedek ${fmtDate(iso(new Date(S.lastBackup)))}` : ''}<br>Depolama: ${storageOk ? (navigator.storage?.persist ? 'kalıcı depolama istendi' : 'tarayıcı depolaması') : 'ÇALIŞMIYOR'}</div>
    </section>`;
}

function banner() {
  if (!storageOk) return `<section class="card" style="border-color:var(--red)"><h2 style="color:var(--red)">Veriler kaydedilemiyor</h2><p style="margin:0;font-size:14px">Bu pencerede tarayıcı depolaması kapalı; girdiklerin kapatınca kaybolur. Uygulamayı Safari’de kendi adresinden aç (özel gezinme kapalı olsun), sonra Ana Ekrana ekle.</p></section>`;
  const n = S.meals.length + S.workouts.length;
  if (tab === 'home' && !(typeof getSess === 'function' && getSess())) return `<section class="card" style="border-color:var(--accent)"><h2>☁️ Verilerini her yerde kullan</h2><p style="margin:0 0 10px;font-size:14px">Giriş yaparsan veriler her cihazda ve her linkte aynı olur; Safari ile ana ekran uygulaması artık ayrı kalmaz.</p><button class="btn sm primary" data-act="cloud">Bulut hesabı</button></section>`;
  if (tab === 'home' && n >= 5 && Date.now() - (S.lastBackup || 0) > 7 * 864e5) {
    const g = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / 864e5) + ' gün önce' : 'hiç yok';
    return `<section class="card"><h2>Yedek</h2><p style="margin:0 0 10px;font-size:14px">Son yedeğin: ${g}. Telefon değişse ya da Safari verisi silinse bile kaybetmemek için yedekle (Dosyalar/iCloud’a kaydedebilirsin).</p><button class="btn sm primary" data-act="export">Yedekle</button></section>`;
  }
  return '';
}

function dayStats(d) {
  const t = totals(d), ws = S.workouts.filter(w => w.date === d);
  return { t, ws, water: S.water[d] || 0, kg: S.body.find(b => b.date === d)?.kg };
}
/* Hedef durumu: kalori hedefin ±%10'unda, protein ve su hedefin ≥%90'ı ise "tuttu". Güncel hedefler kullanılır. */
let histMonth = today().slice(0, 7);
function dayStatus(d) {
  const t = totals(d), g = S.goals, water = S.water[d] || 0, hasMeals = S.meals.some(m => m.date === d);
  const has = hasMeals || water > 0 || S.workouts.some(w => w.date === d), isToday = d === today();
  const judge = ok => ok ? 'ok' : (isToday ? 'pend' : 'miss');
  return {
    has,
    kcal: hasMeals ? judge(t.kcal >= g.kcal * 0.9 && t.kcal <= g.kcal * 1.1) : null,
    prot: hasMeals ? judge(t.p >= g.protein * 0.9) : null,
    water: has ? judge(water >= g.water * 0.9) : null,
    train: S.workouts.some(w => w.date === d),
  };
}
const DOT = { ok: 'var(--accent)', miss: 'var(--red)', pend: 'var(--orange)', null: 'var(--line)' };
const MARK = { ok: '✓', miss: '✗', pend: '…', null: '–' };
function calendarHtml() {
  const [y, m] = histMonth.split('-').map(Number), first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate();
  const off = (first.getDay() + 6) % 7, cells = [];
  for (let i = 0; i < off; i++) cells.push('<div></div>');
  for (let day = 1; day <= n; day++) {
    const d = `${y}-${pad(m)}-${pad(day)}`, st = dayStatus(d), fut = d > today();
    cells.push(`<button class="cell${d === today() ? ' today' : ''}" ${fut ? 'disabled' : `data-act="openDay" data-d="${d}"`}><span>${day}</span>
      <i class="dots">${fut ? '' : ['kcal', 'prot', 'water'].map(k => `<b style="background:${DOT[st[k]]}"></b>`).join('')}</i></button>`);
  }
  const title = first.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  return `<div class="row between" style="margin-bottom:10px"><button class="iconbtn" data-act="histNav" data-n="-1" aria-label="Önceki ay">‹</button><b>${title}</b>
      <button class="iconbtn" data-act="histNav" data-n="1" aria-label="Sonraki ay" ${histMonth >= today().slice(0, 7) ? 'disabled style="opacity:.3"' : ''}>›</button></div>
    <div class="cal">${['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(x => `<small>${x}</small>`).join('')}${cells.join('')}</div>
    <div class="legend"><span><b class="lg" style="background:var(--accent)"></b>tuttu</span><span><b class="lg" style="background:var(--red)"></b>tutmadı</span><span><b class="lg" style="background:var(--line)"></b>kayıt yok</span></div>
    <div class="muted" style="font-size:12px;margin-top:6px">Her günde 3 nokta: 🍽️ kalori (±%10) · 💪 protein (≥%90) · 💧 su (≥%90)</div>`;
}
function goalSummary(days) {
  const c = { kcal: 0, prot: 0, water: 0, train: 0, logged: 0 };
  days.forEach(d => { const st = dayStatus(d); if (st.has) c.logged++; ['kcal', 'prot', 'water'].forEach(k => { if (st[k] === 'ok') c[k]++; }); if (st.train) c.train++; });
  return c;
}
function viewHistory() {
  const set = new Set([...S.meals.map(m => m.date), ...S.workouts.map(w => w.date), ...Object.keys(S.water).filter(k => S.water[k] > 0), ...S.body.map(b => b.date)]);
  const days = [...set].sort().reverse();
  const last7 = [...Array(7)].map((_, i) => addDays(today(), -i)).filter(d => set.has(d));
  const avg = last7.length ? last7.reduce((a, d) => a + totals(d).kcal, 0) / last7.length : 0;
  const avgP = last7.length ? last7.reduce((a, d) => a + totals(d).p, 0) / last7.length : 0;
  const w30 = new Set(S.workouts.filter(w => w.date >= addDays(today(), -29)).map(w => w.date)).size;
  const rec = {};
  S.workouts.forEach(w => w.exercises.forEach(e => e.sets.forEach(st => {
    const r = rec[e.name] ||= { n: e.name, kg: 0, reps: 0, last: '' };
    if (st.kg > r.kg || (st.kg === r.kg && st.reps > r.reps)) { r.kg = st.kg; r.reps = st.reps; }
    if (w.date > r.last) r.last = w.date;
  })));
  const recs = Object.values(rec).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 10);
  return `
    <section class="card"><h2>Özet</h2><div class="grid2">
      <div><div class="big" style="font-size:26px">${fmt(avg)}<span class="unit">kcal</span></div><div class="muted" style="font-size:13px">Son 7 gün ort. · ${fmt(avgP)} g protein</div></div>
      <div><div class="big" style="font-size:26px">${w30}<span class="unit">gün</span></div><div class="muted" style="font-size:13px">Son 30 günde antrenman</div></div></div></section>
    ${(() => { const days = [...Array(30)].map((_, i) => addDays(today(), -i)), c = goalSummary(days); return `<section class="card"><h2>Son 30 gün — hedefler</h2>
      <ul class="list">
        <li><span>🍽️ Kalori hedefini tutturduğun gün</span><b>${c.kcal}</b></li>
        <li><span>💪 Protein hedefini tutturduğun gün</span><b>${c.prot}</b></li>
        <li><span>💧 Su hedefini tutturduğun gün</span><b>${c.water}</b></li>
        <li><span>🏋️ Antrenman yaptığın gün</span><b>${c.train}</b></li>
        <li><span class="muted">Kayıt girdiğin gün</span><span class="muted">${c.logged} / 30</span></li></ul></section>`; })()}
    <section class="card"><h2>Takvim</h2>${calendarHtml()}</section>
    <section class="card"><h2>Günler</h2>
      ${days.length ? `<ul class="list">${days.map(d => { const x = dayStats(d); return `<li data-act="openDay" data-d="${d}" style="cursor:pointer;align-items:flex-start">
        <div style="flex:1;min-width:0"><b>${fmtDate(d)}</b>
          <div class="sub">${x.t.kcal ? `${fmt(x.t.kcal)} kcal · P ${fmt(x.t.p)} g` : 'Öğün yok'}${x.water ? ` · 💧 ${(x.water / 1000).toFixed(1).replace('.', ',')} L` : ' · 💧 su yok'}${x.kg ? ` · ⚖️ ${String(x.kg).replace('.', ',')} kg` : ''}</div>
          <div class="sub">${(() => { const st = dayStatus(d); return `<span style="color:${DOT[st.kcal]}">🍽️ ${MARK[st.kcal]}</span>  <span style="color:${DOT[st.prot]}">💪 ${MARK[st.prot]}</span>  <span style="color:${DOT[st.water]}">💧 ${MARK[st.water]}</span>`; })()}</div>
          ${x.ws.length ? `<div class="sub">🏋️ ${x.ws.map(w => esc(w.name)).join(', ')}</div>` : ''}
          <div style="margin-top:6px">${bar(x.t.kcal, S.goals.kcal, x.t.kcal > S.goals.kcal * 1.1 ? 'var(--red)' : 'var(--accent)')}</div></div><span class="muted">›</span></li>`; }).join('')}</ul>` : '<div class="empty">Henüz kayıt yok.</div>'}
    </section>
    <section class="card"><h2>Egzersiz rekorları</h2>
      ${recs.length ? `<ul class="list">${recs.map(r => `<li><div><b>${esc(r.n)}</b><div class="sub">En iyi set: ${r.reps}×${String(r.kg).replace('.', ',')} kg · son: ${fmtDate(r.last)}</div></div></li>`).join('')}</ul>` : '<div class="empty">Henüz antrenman yok.</div>'}
    </section>`;
}

/* ---------- Render ---------- */
const TITLES = { home: 'Bugün', workout: 'Antrenman', food: 'Beslenme', history: 'Geçmiş', progress: 'İlerleme' };
function render() {
  $('#title').textContent = TITLES[tab];
  $('#dateLabel').textContent = tab === 'home' ? fmtDate(today()) : '';
  $('#view').innerHTML = banner() + { home: viewHome, workout: viewWorkout, food: viewFood, history: viewHistory, progress: viewProgress }[tab]();
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
}
function go(t) { tab = t; render(); window.scrollTo(0, 0); }

/* ---------- Eylemler ---------- */
function exerciseSheet() {
  openSheet(`<h3>Egzersiz ekle</h3>
    <label>Ara veya yeni isim yaz</label><input id="exName" autocomplete="off" placeholder="örn. Bench Press">
    <div class="chips" id="exChips"></div>
    <button class="btn primary block" style="margin-top:16px" data-act="exOk">Ekle</button>`);
  const chips = () => {
    const q = $('#exName').value.trim().toLowerCase();
    $('#exChips').innerHTML = EXERCISES.filter(n => n.toLowerCase().includes(q)).map(n => `<button class="chip" data-act="exPick" data-n="${esc(n)}">${esc(n)}</button>`).join('');
  };
  $('#exName').addEventListener('input', chips); chips();
}
function mealSheet() {
  parsed = [];
  const recent = [...new Map([...S.meals].reverse().map(m => [m.name.toLowerCase(), m])).values()].slice(0, 8);
  openSheet(`<h3>Ne yedin?</h3>
    <div class="muted" style="font-size:13px">Serbest yaz: “2 yumurta, 1 tabak pilav, yarım ekmek, 200 g tavuk”. Bulamazsa “pizza 450 kcal” yaz.</div>
    ${S.custom?.length ? `<div class="muted" style="font-size:12px;margin-top:12px">⭐ Kendi yemeklerim</div><div class="chips" style="margin-top:6px">${S.custom.map(c => `<button class="chip" data-act="useCustom" data-id="${c.id}">${esc(c.name.split('(')[0].trim())}</button>`).join('')}</div>` : ''}
    <label>Yediklerin</label><textarea id="mText" placeholder="örn. 2 yumurta, 3 dilim ekmek, 1 bardak süt" autocomplete="off"></textarea>
    <div id="mPreview"></div>
    <button class="btn primary block" id="mAddAll" style="margin-top:14px" data-act="parseAdd" disabled>Günlüğe ekle</button>
    <details>
      <summary>Elle gir${recent.length ? ' / son yediklerim' : ''}</summary>
      ${recent.length ? `<div class="chips">${recent.map(m => `<button class="chip" data-act="mealFill" data-id="${m.id}">${esc(m.name)}</button>`).join('')}</div>` : ''}
      <label>Ad</label><input id="mName" maxlength="40" placeholder="örn. Tavuk pilav">
      <label>Kalori (kcal)</label><input id="mKcal" inputmode="numeric" placeholder="0">
      <div class="fields">
        <div><label>Protein g</label><input id="mP" inputmode="decimal" placeholder="0"></div>
        <div><label>Karb. g</label><input id="mC" inputmode="decimal" placeholder="0"></div>
        <div><label>Yağ g</label><input id="mF" inputmode="decimal" placeholder="0"></div>
      </div>
      <button class="btn block" style="margin-top:14px" data-act="mealOk">Elle kaydet</button>
    </details>`);
  setTimeout(() => $('#mText')?.focus(), 50);
}
let parsed = [];
const online = new Map();   // norm(segment) -> {pending} | {item} | {err}   (Claude anahtarı yoksa: Open Food Facts)
const removed = new Set();  // önizlemeden çıkarılan satırlar
const aiCache = new Map();  // tam metin -> {pending} | {items} | {err}
let onlineTimer, aiTimer;
const aiMode = () => !!getKey() && S.aiFirst !== false;
function previewFood() {
  const text = $('#mText').value.trim();
  const { items: local, missing } = parseFood(text);
  let items = [...local], pending = [], failed = [], aiLine = '';
  const ai = aiMode() && text ? aiCache.get(text) : null;
  if (aiMode() && text) {
    if (ai?.items) items = [...ai.items];
    else aiLine = ai?.err ? `<div class="warn">Claude hesaplayamadı (${esc(ai.err)}). Yerel tahmin gösteriliyor. <button class="btn sm" data-act="retryAi">Yeniden dene</button></div>`
      : '<div class="muted" style="font-size:13px;margin-top:8px">🤖 Claude hesaplıyor… (şimdilik yerel tahmin)</div>';
  } else {
    for (const seg of missing) {
      const o = online.get(norm(seg));
      if (o?.item) items.push(o.item); else if (o?.pending) pending.push(seg); else failed.push({ seg, err: o?.err });
    }
  }
  parsed = items.filter(i => !removed.has(i.raw));
  const sum = parsed.reduce((a, i) => ({ k: a.k + i.kcal, p: a.p + i.p, c: a.c + i.c, f: a.f + i.f }), { k: 0, p: 0, c: 0, f: 0 });
  $('#mPreview').innerHTML = (parsed.length ? `<ul class="list" style="margin-top:8px">${parsed.map(i => `<li><div><b>${esc(i.raw)}</b><div class="sub">${i.grams ? fmt(i.grams) + ' g · ' : ''}P ${fmt(i.p)} · K ${fmt(i.c)} · Y ${fmt(i.f)}${i.note ? ` · ${esc(i.note)}` : ''}${i.src ? `<br>${esc(i.src)}` : ''}</div></div>
      <div class="row"><b>${fmt(i.kcal)}</b><button class="iconbtn" data-act="pvRm" data-raw="${esc(i.raw)}" aria-label="Çıkar">✕</button></div></li>`).join('')}
      <li><b>Toplam</b><b style="color:var(--accent)">${fmt(sum.k)} kcal</b></li></ul>` : '')
    + aiLine
    + (pending.length ? `<div class="muted" style="font-size:13px;margin-top:8px">İnternette aranıyor: ${pending.map(esc).join(', ')}…</div>` : '')
    + failed.map(f => `<div class="warn">Bulunamadı: ${esc(f.seg)}${f.err ? ` (${esc(f.err)})` : ''}</div>`).join('')
    + (failed.length ? `<button class="btn sm" style="margin-top:8px" data-act="retryOnline">Yeniden ara</button><div class="muted" style="font-size:12px;margin-top:6px">Ya da “${esc(failed[0].seg)} 300 kcal” gibi kalorisini yaz. Daha doğru sonuç için İlerleme → Claude anahtarı ekle.</div>` : '');
  $('#mAddAll').disabled = !parsed.length;
  clearTimeout(onlineTimer); clearTimeout(aiTimer);
  if (aiMode()) { if (text && !ai) aiTimer = setTimeout(() => runAi(text), 1200); }
  else { const todo = missing.filter(m => !online.has(norm(m))); if (todo.length) onlineTimer = setTimeout(() => lookupMissing(todo), 700); }
}
async function runAi(text) {
  aiCache.set(text, { pending: true }); if ($('#mText')) previewFood();
  try { const items = await claudeParse(text); aiCache.set(text, items.length ? { items } : { err: 'sonuç boş' }); }
  catch (e) { aiCache.set(text, { err: e.message === 'Failed to fetch' ? 'ulaşılamadı' : e.message }); }
  if ($('#mText') && $('#mText').value.trim() === text) previewFood();
}
async function lookupMissing(segs) {
  segs.forEach(sg => online.set(norm(sg), { pending: true }));
  if ($('#mText')) previewFood();
  await Promise.all(segs.map(async sg => online.set(norm(sg), await resolveOnline(sg))));
  if ($('#mText')) previewFood();
}

function customSheet() {
  const list = S.custom || [], r1 = x => Math.round(x * 10) / 10;
  openSheet(`<h3>⭐ Kendi yemeklerim</h3><div class="muted" style="font-size:13px">Ürünün değerlerini bir kez gir; sonra “1 öğün tozu” yazman yeterli. Yerleşik listeden önce bunlara bakılır.</div>
    ${list.length ? `<ul class="list">${list.map(c => `<li style="align-items:flex-start"><div style="min-width:0"><b>${esc(c.name)}</b>
      <div class="sub">${r1(c.grams)} g · ${fmt(c.kcal)} kcal · P ${r1(c.p)} · K ${r1(c.c)} · Y ${r1(c.f)}</div>${c.note ? `<div class="sub">${esc(c.note)}</div>` : ''}</div>
      <div class="row"><button class="iconbtn" data-act="customEdit" data-id="${c.id}" aria-label="Düzenle">✎</button><button class="iconbtn" data-act="customDel" data-id="${c.id}" aria-label="Sil">✕</button></div></li>`).join('')}</ul>` : '<div class="empty">Henüz yok.</div>'}
    <button class="btn primary block" style="margin-top:14px" data-act="customEdit">+ Yeni yemek</button>`);
}

function profileCalc() {
  const v = id => num($('#' + id).value);
  const sex = $('#pSex').value, age = v('pAge'), h = v('pH'), w = v('pW');
  if (!(age > 10 && h > 100 && w > 20)) { $('#pResult').innerHTML = '<div class="muted">Bilgileri doldur…</div>'; return null; }
  const bmrM = v('pBmr'), bmr = bmrM > 800 ? bmrM : 10 * w + 6.25 * h - 5 * age + (sex === 'm' ? 5 : -161);
  const tdee = bmr * num($('#pAct').value);
  const kcal = Math.max(1200, Math.round((tdee + num($('#pGoal').value)) / 10) * 10);
  const protein = Math.round(w * (num($('#pGoal').value) > 0 ? 2.0 : 1.8)), water = Math.round(w * 35 / 50) * 50;
  $('#pResult').innerHTML = `<div class="grid2" style="margin-top:14px">
    <div class="card" style="margin:0"><h2>Bazal (BMR)</h2><div class="big" style="font-size:24px">${fmt(bmr)}</div></div>
    <div class="card" style="margin:0"><h2>Günlük harcama</h2><div class="big" style="font-size:24px">${fmt(tdee)}</div></div></div>
    <div class="card" style="margin:12px 0 0;border-color:var(--accent)"><h2>Günlük hedefin</h2>
      <div class="big">${fmt(kcal)}<span class="unit">kcal</span></div>
      <div class="muted" style="font-size:13px;margin-top:6px">Protein ${protein} g · Su ${(water / 1000).toFixed(2).replace('.', ',')} L${v('pFat') ? ` · Yağsız kütle ${(w * (1 - v('pFat') / 100)).toFixed(1).replace('.', ',')} kg` : ''}</div></div>`;
  return { kcal, protein, water, sex, age, h, w, fat: v('pFat') || null, mus: v('pMus') || null, bmr: bmrM || null };
}

const actions = {
  water: el => { const d = today(); S.water[d] = Math.max(0, (S.water[d] || 0) + num(el.dataset.ml)); save(); render(); },
  start: el => {
    if (S.draft && !confirm('Devam eden bir antrenman var. Üzerine yeni bir tane başlansın mı?')) { go('workout'); return; }
    if (el.dataset.day === undefined) { S.draft = { name: el.dataset.name || 'Antrenman', date: today(), exercises: [] }; save(); go('workout'); return; }
    const pl = program()[+el.dataset.day];
    S.draft = { name: pl.name, date: today(), exercises: pl.ex.map(parseEx).filter(e => e.name).map(e => {
      const last = lastSets(e.name), n = e.sets || last?.length || 3;
      return { name: e.name, target: e.sets ? `${e.sets}×${e.lo}${e.hi !== e.lo ? '-' + e.hi : ''}` : '',
        sets: Array.from({ length: n }, (_, i) => ({ reps: last?.[i]?.reps ?? last?.at(-1)?.reps ?? e.lo ?? 0, kg: last?.[i]?.kg ?? last?.at(-1)?.kg ?? 0 })) };
    }) };
    save(); go('workout');
  },
  editDay: el => {
    const d = +el.dataset.day, pl = program()[d];
    openSheet(`<h3>${DAYS[d]}</h3>
      <label>Gün adı</label><input id="eName" value="${esc(pl.name)}" maxlength="40">
      <label>Hareketler (her satıra bir tane)</label>
      <textarea id="eList" style="min-height:220px" autocapitalize="sentences" spellcheck="false">${esc(pl.ex.join('\n'))}</textarea>
      <div class="muted" style="font-size:12px;margin-top:6px">İstersen hedef yaz: <b>Chest Press - 4x8-10</b> (set × tekrar). Boş bırakırsan gün “dinlenme” olur.</div>
      <button class="btn primary block" style="margin-top:16px" data-act="editDayOk" data-day="${d}">Kaydet</button>
      <button class="btn block" style="margin-top:10px" data-act="editDayReset" data-day="${d}">Bu günü varsayılana döndür</button>`);
  },
  editDayOk: el => {
    const d = +el.dataset.day, ex = $('#eList').value.split('\n').map(x => x.trim()).filter(Boolean);
    S.program = { ...structuredClone(program()), [d]: { name: $('#eName').value.trim() || (ex.length ? 'Antrenman' : 'Dinlenme'), ex } };
    save(); closeSheet(); render(); toast('Program kaydedildi');
  },
  editDayReset: el => { const d = +el.dataset.day; S.program = { ...structuredClone(program()), [d]: structuredClone(DEFAULT_PROGRAM[d]) }; save(); closeSheet(); render(); },
  addEx: exerciseSheet,
  exPick: el => { $('#exName').value = el.dataset.n; actions.exOk(); },
  exOk: () => {
    const n = $('#exName').value.trim(); if (!n) return;
    const prev = [...S.workouts].reverse().flatMap(w => w.exercises).find(e => e.name.toLowerCase() === n.toLowerCase());
    const last = prev?.sets.at(-1);
    S.draft.exercises.push({ name: n, sets: [{ reps: last?.reps || 0, kg: last?.kg || 0 }] });
    save(); closeSheet(); render();
  },
  exInfo: el => { exSheet(S.draft.exercises[+el.dataset.i].name); },
  togSet: el => { const st = S.draft.exercises[+el.dataset.i].sets[+el.dataset.j]; st.done = !st.done; save(); render(); },
  rmEx: el => { S.draft.exercises.splice(+el.dataset.i, 1); save(); render(); },
  addSet: el => { const e = S.draft.exercises[+el.dataset.i]; const l = e.sets.at(-1) || { reps: 0, kg: 0 }; e.sets.push({ reps: l.reps, kg: l.kg }); save(); render(); },
  rmSet: el => { const e = S.draft.exercises[+el.dataset.i]; e.sets.splice(+el.dataset.j, 1); if (!e.sets.length) e.sets.push({ reps: 0, kg: 0 }); save(); render(); },
  cancelW: () => { if (confirm('Antrenman silinsin mi?')) { S.draft = null; save(); render(); } },
  finishW: () => {
    const d = S.draft;
    d.exercises = d.exercises.map(e => ({ name: e.name, sets: e.sets.filter(s => s.done && s.reps > 0).map(s => ({ reps: s.reps, kg: s.kg })) })).filter(e => e.sets.length);
    if (!d.exercises.length) { toast('En az bir seti işaretle ya da değer gir'); return; }
    S.workouts.push({ id: uid(), date: d.date, name: d.name.trim() || 'Antrenman', exercises: d.exercises });
    S.draft = null; save(); toast('Antrenman kaydedildi 💪'); render();
  },
  viewW: el => {
    const w = S.workouts.find(x => x.id === el.dataset.id); if (!w) return;
    openSheet(`<h3>${esc(w.name)}</h3><div class="muted">${fmtDate(w.date)} · ${fmt(volume(w))} kg hacim</div>
      ${w.exercises.map(e => `<div style="margin-top:14px"><b>${esc(e.name)}</b><div class="sub muted">${e.sets.map(s => `${s.reps}×${String(s.kg).replace('.', ',')}kg`).join(' · ')}</div></div>`).join('')}
      <button class="btn danger block" style="margin-top:20px" data-act="rmW" data-id="${w.id}">Antrenmanı sil</button>`);
  },
  rmW: el => { if (confirm('Silinsin mi?')) { S.workouts = S.workouts.filter(w => w.id !== el.dataset.id); save(); closeSheet(); render(); } },
  day: el => { const n = addDays(foodDate, +el.dataset.n); if (n <= today()) { foodDate = n; render(); } },
  addMeal: mealSheet,
  mealFill: el => {
    const m = S.meals.find(x => x.id === el.dataset.id); if (!m) return;
    $('#mName').value = m.name; $('#mKcal').value = m.kcal; $('#mP').value = m.p; $('#mC').value = m.c; $('#mF').value = m.f;
  },
  mealOk: () => {
    const kcal = num($('#mKcal').value), p = num($('#mP').value), c = num($('#mC').value), f = num($('#mF').value);
    const name = $('#mName').value.trim() || 'Öğün';
    if (!kcal && !p && !c && !f) { toast('Kalori veya makro gir'); return; }
    S.meals.push({ id: uid(), date: foodDate, name, kcal: kcal || Math.round(p * 4 + c * 4 + f * 9), p, c, f });
    save(); closeSheet(); render();
  },
  parseAdd: () => {
    if (!parsed.length) return;
    parsed.forEach(i => S.meals.push({ id: uid(), date: foodDate, name: i.raw, kcal: Math.round(i.kcal), p: Math.round(i.p * 10) / 10, c: Math.round(i.c * 10) / 10, f: Math.round(i.f * 10) / 10 }));
    save(); closeSheet(); render(); toast(`${parsed.length} öğe eklendi`);
  },
  profile: () => {
    const p = S.profile || {}, lastW = [...S.body].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    const opt = (v, l, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`;
    openSheet(`<h3>Günlük kalori hedefi</h3><div class="muted" style="font-size:13px">Mifflin-St Jeor formülü ile hesaplanır.</div>
      <label>Cinsiyet</label><select id="pSex">${opt('m', 'Erkek', p.sex)}${opt('f', 'Kadın', p.sex)}</select>
      <div class="fields">
        <div><label>Yaş</label><input id="pAge" inputmode="numeric" value="${p.age || ''}"></div>
        <div><label>Boy (cm)</label><input id="pH" inputmode="numeric" value="${p.h || ''}"></div>
        <div><label>Kilo (kg)</label><input id="pW" inputmode="decimal" value="${p.w || lastW?.kg || ''}"></div>
      </div>
      <div class="fields">
        <div><label>Yağ % (ops.)</label><input id="pFat" inputmode="decimal" value="${p.fat || ''}"></div>
        <div><label>Kas % (ops.)</label><input id="pMus" inputmode="decimal" value="${p.mus || ''}"></div>
        <div><label>BMR (ops.)</label><input id="pBmr" inputmode="decimal" value="${p.bmr || ''}" placeholder="cihaz"></div>
      </div>
      <label>Aktivite</label><select id="pAct">${opt(1.2, 'Hareketsiz (masa başı)', p.act)}${opt(1.375, 'Hafif (haftada 1-3 antrenman)', p.act ?? 1.375)}${opt(1.55, 'Orta (haftada 3-5)', p.act)}${opt(1.725, 'Yoğun (haftada 6-7)', p.act)}${opt(1.9, 'Çok yoğun (günde 2 antrenman / ağır iş)', p.act)}</select>
      <label>Hedef</label><select id="pGoal">${opt(-500, 'Kilo ver (−500 kcal)', p.goal)}${opt(0, 'Kilomu koru', p.goal ?? 0)}${opt(300, 'Kas yap / kilo al (+300 kcal)', p.goal)}</select>
      <div id="pResult"></div>
      <button class="btn primary block" style="margin-top:16px" data-act="profileOk">Hedef olarak kaydet</button>`);
    profileCalc();
  },
  profileOk: () => {
    const r = profileCalc(); if (!r) { toast('Bilgileri doldur'); return; }
    S.profile = { sex: r.sex, age: r.age, h: r.h, w: r.w, fat: r.fat, mus: r.mus, bmr: r.bmr, act: num($('#pAct').value), goal: num($('#pGoal').value) };
    S.goals = { kcal: r.kcal, protein: r.protein, water: r.water };
    save(); closeSheet(); render(); toast('Hedefin güncellendi');
  },
  reminders: () => { openSheet(remindersHtml()); },
  ntfyCopy: () => { const v = $('#ntfyTopic').value; (navigator.clipboard?.writeText(v) || Promise.reject()).then(() => toast('Kopyalandı')).catch(() => { $('#ntfyTopic').select(); toast('Seçildi, elle kopyala'); }); },
  ntfyTest: async () => {
    try {
      await ntfyPublish({ title: '🔔 FitTrack test', message: 'Bu mesaj hemen geldi.' });
      await ntfyPublish({ title: '⏱️ FitTrack zamanlı test', message: 'Bu mesaj 30 sn sonra geldiyse zamanlama çalışıyor.' }, 30);
      ntfyState().err = ''; save(); toast('Gönderildi, telefonuna bak');
    } catch (e) { ntfyState().err = e.message; save(); $('#sheetBody').innerHTML = remindersHtml(); toast('Gönderilemedi'); }
  },
  notifOn: async () => {
    if (!notifSupported()) { toast('Bu tarayıcı desteklemiyor'); return; }
    const r = await Notification.requestPermission();
    if (r === 'granted') { S.reminders ||= { enabled: true, items: REMINDER_DEFAULTS.map(x => ({ ...x })) }; S.reminders.enabled = true; save(); }
    $('#sheetBody').innerHTML = remindersHtml();
  },
  notifTest: () => { notify({ title: '🔔 Test', body: 'Bildirimler çalışıyor. İyi antrenmanlar!', tag: 'test' }); },
  useCustom: el => {
    const c = S.custom.find(x => x.id === el.dataset.id); if (!c) return;
    const key = (c.keys || '').split(',')[0].trim() || c.name, t = $('#mText');
    t.value = (t.value.trim() ? t.value.trim() + ', ' : '') + '1 ' + key; previewFood();
  },
  custom: () => customSheet(),
  cloud: () => openSheet(cloudSheetHtml()),
  cloudCfgSave: () => {
    const url = $('#cUrl').value.trim(), key = $('#cKey').value.trim();
    if (!/^https:\/\/.+/i.test(url) || key.length < 20) { toast('Adres https ile başlamalı, anahtar eksik'); return; }
    lsSet(CLOUD_CFG_KEY, JSON.stringify({ url, anonKey: key })); openSheet(cloudSheetHtml());
  },
  cloudCfgReset: () => { lsSet(CLOUD_CFG_KEY, null); openSheet(cloudSheetHtml()); },
  cloudLogin: async () => { try { await cloudAuth('login', $('#cId').value, $('#cPw').value); closeSheet(); render(); toast('Giriş yapıldı'); cloudSync({ force: true }); } catch (e) { $('#cErr').textContent = e.message; } },
  cloudSignup: async () => { try { await cloudAuth('signup', $('#cId').value, $('#cPw').value); closeSheet(); render(); toast('Hesap oluşturuldu'); cloudSync({ force: true }); } catch (e) { $('#cErr').textContent = e.message; } },
  cloudNow: () => { cloudSync({ force: true }); },
  cloudLogout: () => { if (!confirm('Çıkış yapılsın mı? Bu cihazdaki veriler silinmez.')) return; lsSet(SESS_KEY, null); lsSet(BASE_KEY, null); closeSheet(); render(); },
  customEdit: el => {
    const c = S.custom.find(x => x.id === el.dataset.id) || { name: '', keys: '', grams: '', kcal: '', p: '', c: '', f: '', note: '' };
    openSheet(`<h3>${c.id ? 'Yemeği düzenle' : 'Yeni yemek'}</h3><div class="muted" style="font-size:13px">Ürünün kutusundaki <b>porsiyon başına</b> değerleri gir.</div>
      <label>Ad</label><input id="cName" maxlength="60" value="${esc(c.name)}" placeholder="örn. Bahs öğün tozu">
      <label>Yazınca tanınacak kelimeler (virgülle)</label><input id="cKeys" value="${esc(c.keys)}" placeholder="örn. bahs, öğün tozu">
      <div class="fields"><div><label>Porsiyon (g/ml)</label><input id="cG" inputmode="decimal" value="${c.grams}"></div><div><label>Kalori</label><input id="cK" inputmode="decimal" value="${c.kcal}"></div><div><label>Protein g</label><input id="cP" inputmode="decimal" value="${c.p}"></div></div>
      <div class="fields"><div><label>Karb. g</label><input id="cC" inputmode="decimal" value="${c.c}"></div><div><label>Yağ g</label><input id="cF" inputmode="decimal" value="${c.f}"></div><div></div></div>
      <label>Not (ops.)</label><input id="cNote" maxlength="200" value="${esc(c.note || '')}">
      <button class="btn primary block" style="margin-top:16px" data-act="customSave" data-id="${c.id || ''}">Kaydet</button>
      <button class="btn block" style="margin-top:10px" data-act="custom">Geri</button>`);
  },
  customSave: el => {
    const v = id => num($('#' + id).value), name = $('#cName').value.trim(), grams = v('cG'), kcal = v('cK');
    if (!name || !(grams > 0) || !(kcal >= 0) || !$('#cK').value.trim()) { toast('Ad, porsiyon ve kalori gerekli'); return; }
    const item = { id: el.dataset.id || uid(), name, keys: $('#cKeys').value.trim(), grams, kcal, p: v('cP'), c: v('cC'), f: v('cF'), note: $('#cNote').value.trim() };
    S.custom = el.dataset.id ? S.custom.map(x => x.id === item.id ? item : x) : [...S.custom, item];
    setCustomFoods(S.custom); aiCache.clear(); save(); customSheet(); toast('Kaydedildi');
  },
  customDel: el => { if (!confirm('Bu yemek silinsin mi?')) return; S.custom = S.custom.filter(x => x.id !== el.dataset.id); setCustomFoods(S.custom); save(); customSheet(); },
  retryAi: () => { aiCache.delete($('#mText').value.trim()); previewFood(); },
  pvRm: el => { removed.add(el.dataset.raw); previewFood(); },
  retryOnline: () => {
    parseFood($('#mText').value).missing.forEach(m => { const o = online.get(norm(m)); if (o && !o.item) online.delete(norm(m)); });
    previewFood();
  },
  apikey: () => {
    openSheet(`<h3>Claude anahtarı</h3>
      <div class="muted" style="font-size:13px">Anahtar girilince yazdığın yemekleri (ör. “3 yumurtalı menemen”) Claude pişirme yöntemini de hesaba katarak tahmin eder; internet ya da anahtar yoksa yerel liste kullanılır. Anahtar yalnızca bu telefonda saklanır ve sadece api.anthropic.com’a gönderilir. Her sorgu çok az ücretlidir. Anahtarını console.anthropic.com adresinden alabilirsin.</div>
      <label>API anahtarı</label><input id="kKey" type="password" autocomplete="off" placeholder="sk-ant-..." value="${esc(getKey())}">
      <label class="row" style="color:var(--text);font-size:16px;margin:14px 0 0"><input type="checkbox" data-ai="on" ${S.aiFirst !== false ? 'checked' : ''}> Yemekleri önce Claude ile hesapla</label>
      <button class="btn primary block" style="margin-top:16px" data-act="apikeyOk">Kaydet</button>
      ${getKey() ? '<button class="btn danger block" style="margin-top:10px" data-act="apikeyDel">Anahtarı sil</button>' : ''}`);
  },
  apikeyOk: () => { setKey($('#kKey').value.trim()); online.clear(); aiCache.clear(); closeSheet(); toast('Kaydedildi'); },
  apikeyDel: () => { setKey(''); online.clear(); aiCache.clear(); closeSheet(); toast('Anahtar silindi'); },
  rmMeal: el => { S.meals = S.meals.filter(m => m.id !== el.dataset.id); save(); render(); },
  addWeight: () => {
    openSheet(`<h3>Kilo ekle</h3><label>Tarih</label><input id="wDate" type="date" value="${today()}" max="${today()}">
      <label>Kilo (kg)</label><input id="wKg" inputmode="decimal" placeholder="örn. 78,5">
      <button class="btn primary block" style="margin-top:18px" data-act="weightOk">Kaydet</button>`);
  },
  weightOk: () => {
    const kg = num($('#wKg').value), date = $('#wDate').value || today();
    if (kg < 20 || kg > 400) { toast('Geçerli bir kilo gir'); return; }
    S.body = S.body.filter(b => b.date !== date); S.body.push({ date, kg }); save(); closeSheet(); render();
  },
  goals: () => {
    const g = S.goals;
    openSheet(`<h3>Günlük hedefler</h3>
      <label>Kalori (kcal)</label><input id="gK" inputmode="numeric" value="${g.kcal}">
      <label>Protein (g)</label><input id="gP" inputmode="numeric" value="${g.protein}">
      <label>Su (ml)</label><input id="gW" inputmode="numeric" value="${g.water}">
      <button class="btn primary block" style="margin-top:18px" data-act="goalsOk">Kaydet</button>`);
  },
  goalsOk: () => { S.goals = { kcal: num($('#gK').value) || 2200, protein: num($('#gP').value) || 140, water: num($('#gW').value) || 2500 }; save(); closeSheet(); render(); },
  export: async () => {
    const text = JSON.stringify(S, null, 2), name = `fittrack-${today()}.json`;
    try {
      const f = new File([text], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'FitTrack yedek' }); S.lastBackup = Date.now(); save(); render(); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    S.lastBackup = Date.now(); save(); render();
  },
  histNav: el => { const [y, m] = histMonth.split('-').map(Number), d = new Date(y, m - 1 + +el.dataset.n, 1); const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; if (k <= today().slice(0, 7)) { histMonth = k; render(); } },
  openDay: el => {
    const d = el.dataset.d, x = dayStats(d), ms = mealsOn(d);
    openSheet(`<h3>${fmtDate(d)}</h3>
      <div class="muted">${fmt(x.t.kcal)} kcal · P ${fmt(x.t.p)} · K ${fmt(x.t.c)} · Y ${fmt(x.t.f)}</div>
      <h2 style="margin:16px 0 4px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Öğünler</h2>
      ${ms.length ? `<ul class="list">${ms.map(m => `<li><div><b>${esc(m.name)}</b><div class="sub">P ${fmt(m.p)} · K ${fmt(m.c)} · Y ${fmt(m.f)}</div></div><div class="row"><b>${fmt(m.kcal)}</b><button class="iconbtn" data-act="rmDayMeal" data-id="${m.id}" data-d="${d}" aria-label="Sil">✕</button></div></li>`).join('')}</ul>` : '<div class="empty" style="padding:8px 0">Öğün yok</div>'}
      <h2 style="margin:16px 0 4px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Su</h2>
      <div class="row between"><b>${(x.water / 1000).toFixed(2).replace('.', ',')} L</b><div class="row"><button class="btn sm" data-act="dayWater" data-d="${d}" data-ml="-250">−250</button><button class="btn sm" data-act="dayWater" data-d="${d}" data-ml="250">+250</button></div></div>
      ${x.ws.length ? `<h2 style="margin:16px 0 4px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Antrenman</h2><ul class="list">${x.ws.map(w => `<li data-act="viewW" data-id="${w.id}" style="cursor:pointer"><div><b>${esc(w.name)}</b><div class="sub">${w.exercises.length} egzersiz · ${setCount(w)} set</div></div><span class="muted">›</span></li>`).join('')}</ul>` : ''}
      <div class="grid2" style="margin-top:18px"><button class="btn primary" data-act="dayAddMeal" data-d="${d}">+ Öğün ekle</button><button class="btn" data-act="dayAddWorkout" data-d="${d}">+ Antrenman ekle</button></div>`);
  },
  rmDayMeal: el => { S.meals = S.meals.filter(m => m.id !== el.dataset.id); save(); actions.openDay(el); render(); },
  dayWater: el => { const d = el.dataset.d; S.water[d] = Math.max(0, (S.water[d] || 0) + num(el.dataset.ml)); save(); actions.openDay(el); render(); },
  dayAddMeal: el => { closeSheet(); foodDate = el.dataset.d; go('food'); },
  dayAddWorkout: el => { closeSheet(); S.draft = S.draft || { name: 'Antrenman', date: el.dataset.d, exercises: [] }; go('workout'); },
};

document.addEventListener('click', e => {
  const tabBtn = e.target.closest('.tabbar button'); if (tabBtn) return go(tabBtn.dataset.tab);
  const goBtn = e.target.closest('[data-go]'); if (goBtn) return go(goBtn.dataset.go);
  const el = e.target.closest('[data-act]'); if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'mText') previewFood();
  else if (t.closest('#sheetBody') && /^p(Sex|Age|H|W|Act|Goal|Bmr|Fat|Mus)$/.test(t.id)) profileCalc();
  else if (t.id === 'dName' && S.draft) { S.draft.name = t.value; save(); }
  else if (t.id === 'dDate' && S.draft) { S.draft.date = t.value || today(); save(); }
  else if (t.dataset.f && S.draft) { const st = S.draft.exercises[+t.dataset.i].sets[+t.dataset.j]; st[t.dataset.f] = num(t.value); st.done = true; t.closest('.setrow')?.querySelector('.n')?.classList.add('on'); save(); }
});

document.addEventListener('change', async e => {
  if (e.target.dataset.ai === 'on') { S.aiFirst = e.target.checked; save(); aiCache.clear(); return; }
  if (e.target.dataset.ntfy === 'on') { ntfyState().on = e.target.checked; save(); syncNtfy(); return; }
  const rm = e.target.dataset.rem;
  if (rm) {
    S.reminders ||= { enabled: false, items: REMINDER_DEFAULTS.map(x => ({ ...x })) };
    if (rm === 'enabled') S.reminders.enabled = e.target.checked;
    else S.reminders.items[+e.target.dataset.i][rm] = rm === 'on' ? e.target.checked : e.target.value;
    save(); syncNtfy(); return;
  }
  if (e.target.id !== 'importFile') return;
  const f = e.target.files[0]; if (!f) return;
  f.text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.workouts) || !Array.isArray(d.meals)) throw new Error('bad');
    if (!confirm('Mevcut veriler yedekle değiştirilsin mi?')) return;
    S = { ...structuredClone(DEFAULTS), ...d }; setCustomFoods(S.custom); save(); render(); toast('Yedek yüklendi');
  }).catch(() => toast('Geçersiz yedek dosyası'));
});

render(); restoreFromIdb(); cloudSync();
setInterval(() => { if (!document.hidden) cloudSync(); }, 90000);
addEventListener('online', () => cloudSync());
checkReminders(); syncNtfy(); setInterval(checkReminders, 30000); setInterval(syncNtfy, 600000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) cloudSync(); if (document.hidden) idbSet(S); if (!document.hidden) { checkReminders(); syncNtfy(); if (tab === 'home' && $('#sheet').hidden) render(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
