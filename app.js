'use strict';
/* FitTrack – antrenman, beslenme, vücut takibi. Veriler yalnızca bu cihazda (localStorage). */

const KEY = 'fittrack.v1';
const DEFAULTS = { workouts: [], meals: [], water: {}, body: [], goals: { kcal: 2200, protein: 140, water: 2500 }, draft: null };
const EXERCISES = ['Bench Press', 'Incline Dumbbell Press', 'Squat', 'Deadlift', 'Overhead Press', 'Barbell Row', 'Pull-up', 'Lat Pulldown',
  'Biceps Curl', 'Triceps Pushdown', 'Leg Press', 'Romanian Deadlift', 'Lunge', 'Lateral Raise', 'Plank', 'Hip Thrust', 'Dips', 'Push-up'];
const TEMPLATES = { Push: ['Bench Press', 'Overhead Press', 'Triceps Pushdown'], Pull: ['Deadlift', 'Pull-up', 'Barbell Row', 'Biceps Curl'],
  Bacak: ['Squat', 'Leg Press', 'Romanian Deadlift'], 'Full Body': ['Squat', 'Bench Press', 'Barbell Row'] };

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
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Kaydedilemedi (depolama dolu?)'); } }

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
      : `<p class="muted" style="margin-top:0">Bugün henüz antrenman yok.</p><button class="btn primary block" data-go="workout">Antrenmana başla</button>`}
    </section>`;
}

function viewWorkout() {
  if (S.draft) return viewDraft();
  const hist = [...S.workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return `
    <section class="card">
      <h2>Yeni antrenman</h2>
      <button class="btn primary block" data-act="start" data-name="Antrenman">Boş antrenman başlat</button>
      <div class="chips">${Object.keys(TEMPLATES).map(n => `<button class="chip" data-act="start" data-name="${esc(n)}">${esc(n)}</button>`).join('')}</div>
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
    </section>
    ${d.exercises.map((e, i) => `
      <section class="card">
        <div class="exhead"><b>${esc(e.name)}</b><button class="iconbtn" data-act="rmEx" data-i="${i}" aria-label="Egzersizi sil">✕</button></div>
        <div class="setrow muted" style="font-size:12px;margin-top:10px"><span></span><span style="text-align:center">TEKRAR</span><span style="text-align:center">KG</span><span></span></div>
        ${e.sets.map((s, j) => `
          <div class="setrow">
            <span class="n">${j + 1}</span>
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
      <div class="grid2"><button class="btn" data-act="goals">Hedefler</button><button class="btn" data-act="export">Verileri indir</button></div>
      <label class="btn block" style="margin-top:12px;color:var(--text);font-size:16px">Yedekten yükle<input id="importFile" type="file" accept="application/json" hidden></label>
    </section>`;
}

/* ---------- Render ---------- */
const TITLES = { home: 'Bugün', workout: 'Antrenman', food: 'Beslenme', progress: 'İlerleme' };
function render() {
  $('#title').textContent = TITLES[tab];
  $('#dateLabel').textContent = tab === 'home' ? fmtDate(today()) : '';
  $('#view').innerHTML = { home: viewHome, workout: viewWorkout, food: viewFood, progress: viewProgress }[tab]();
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
  const recent = [...new Map([...S.meals].reverse().map(m => [m.name.toLowerCase(), m])).values()].slice(0, 8);
  openSheet(`<h3>Öğün ekle</h3>
    ${recent.length ? `<div class="chips">${recent.map(m => `<button class="chip" data-act="mealFill" data-id="${m.id}">${esc(m.name)}</button>`).join('')}</div>` : ''}
    <label>Ad</label><input id="mName" maxlength="40" placeholder="örn. Tavuk pilav">
    <label>Kalori (kcal)</label><input id="mKcal" inputmode="numeric" placeholder="0">
    <div class="fields">
      <div><label>Protein g</label><input id="mP" inputmode="decimal" placeholder="0"></div>
      <div><label>Karb. g</label><input id="mC" inputmode="decimal" placeholder="0"></div>
      <div><label>Yağ g</label><input id="mF" inputmode="decimal" placeholder="0"></div>
    </div>
    <button class="btn primary block" style="margin-top:18px" data-act="mealOk">Kaydet</button>`);
}

const actions = {
  water: el => { const d = today(); S.water[d] = Math.max(0, (S.water[d] || 0) + num(el.dataset.ml)); save(); render(); },
  start: el => {
    const name = el.dataset.name;
    S.draft = { name, date: today(), exercises: (TEMPLATES[name] || []).map(n => ({ name: n, sets: [{ reps: 0, kg: 0 }] })) };
    save(); render();
  },
  addEx: exerciseSheet,
  exPick: el => { $('#exName').value = el.dataset.n; actions.exOk(); },
  exOk: () => {
    const n = $('#exName').value.trim(); if (!n) return;
    const prev = [...S.workouts].reverse().flatMap(w => w.exercises).find(e => e.name.toLowerCase() === n.toLowerCase());
    const last = prev?.sets.at(-1);
    S.draft.exercises.push({ name: n, sets: [{ reps: last?.reps || 0, kg: last?.kg || 0 }] });
    save(); closeSheet(); render();
  },
  rmEx: el => { S.draft.exercises.splice(+el.dataset.i, 1); save(); render(); },
  addSet: el => { const e = S.draft.exercises[+el.dataset.i]; const l = e.sets.at(-1) || { reps: 0, kg: 0 }; e.sets.push({ reps: l.reps, kg: l.kg }); save(); render(); },
  rmSet: el => { const e = S.draft.exercises[+el.dataset.i]; e.sets.splice(+el.dataset.j, 1); if (!e.sets.length) e.sets.push({ reps: 0, kg: 0 }); save(); render(); },
  cancelW: () => { if (confirm('Antrenman silinsin mi?')) { S.draft = null; save(); render(); } },
  finishW: () => {
    const d = S.draft;
    d.exercises = d.exercises.map(e => ({ ...e, sets: e.sets.filter(s => s.reps > 0) })).filter(e => e.sets.length);
    if (!d.exercises.length) { toast('En az bir set gir'); return; }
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
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = `fittrack-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

document.addEventListener('click', e => {
  const tabBtn = e.target.closest('.tabbar button'); if (tabBtn) return go(tabBtn.dataset.tab);
  const goBtn = e.target.closest('[data-go]'); if (goBtn) return go(goBtn.dataset.go);
  const el = e.target.closest('[data-act]'); if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'dName' && S.draft) { S.draft.name = t.value; save(); }
  else if (t.dataset.f && S.draft) { S.draft.exercises[+t.dataset.i].sets[+t.dataset.j][t.dataset.f] = num(t.value); save(); }
});

document.addEventListener('change', e => {
  if (e.target.id !== 'importFile') return;
  const f = e.target.files[0]; if (!f) return;
  f.text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.workouts) || !Array.isArray(d.meals)) throw new Error('bad');
    if (!confirm('Mevcut veriler yedekle değiştirilsin mi?')) return;
    S = { ...structuredClone(DEFAULTS), ...d }; save(); render(); toast('Yedek yüklendi');
  }).catch(() => toast('Geçersiz yedek dosyası'));
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
