'use strict';
/* Koç: günlük eksikleri söyler. Hatırlatıcılar: öğün saatlerinde bildirim. (S, totals, fmt vb. app.js'ten gelir) */

function eatenGroups(date) {
  const set = new Set();
  S.meals.filter(m => m.date === date).forEach(m => m.name.split(/[,;+&]| ve | ile /i).forEach(seg => {
    const hit = FOOD_INDEX.find(x => x.re.test(' ' + norm(seg) + ' '));
    const g = hit && GROUP_OF[hit.f.names[0]];
    if (g) set.add(g);
  }));
  return set;
}

function coach(date = today(), now = new Date()) {
  const g = S.goals, t = totals(date), hr = now.getHours() + now.getMinutes() / 60, tips = [];
  const pace = Math.min(1, Math.max(0, (hr - 7) / 15));
  const water = S.water[date] || 0, pLeft = g.protein - t.p, kLeft = g.kcal - t.kcal;
  const gain = (S.profile?.goal ?? 0) > 0, trained = S.workouts.some(w => w.date === date);
  const logged = S.meals.some(m => m.date === date);
  if (!logged) {
    if (hr >= 9) tips.push({ pri: 1, ic: '🍳', title: 'Henüz öğün girmedin', text: 'Yediklerini yaz, eksiklerini daha doğru söyleyeyim.' });
    if (hr >= 10 && water < g.water * pace * 0.75) tips.push({ pri: 3, ic: '💧', title: 'Su geride', text: `${(water / 1000).toFixed(1)} / ${(g.water / 1000).toFixed(1)} L. Şimdi 2 bardak su iç.` });
    return tips;
  }
  const gr = eatenGroups(date);
  if (t.kcal > g.kcal * 1.1) tips.push({ pri: 1, ic: '⚠️', title: 'Kalori hedefini aştın', text: `Hedefin ${fmt(g.kcal)} kcal, şu an ${fmt(t.kcal)}. Kalan öğünleri hafif tut.` });
  if (pLeft > 15 && (hr >= 18 || t.p < g.protein * pace * 0.8)) {
    const chick = Math.round(pLeft / 0.31 / 10) * 10, scoops = pLeft > 50 ? 2 : 1, rest = pLeft - 24 * scoops, mix = rest > 5 ? ` + ${Math.round(rest / 0.31 / 10) * 10} g tavuk` : '';
    tips.push({ pri: 2, ic: '💪', title: `${fmt(pLeft)} g protein açığın var`,
      text: (trained ? 'Antrenmanını yaptın, kasların protein bekliyor. ' : '') + (pLeft <= 30 ? '1 ölçek whey ya da 1 kase yoğurt + 2 yumurta yeter.' : `≈ ${chick} g tavuk göğsü ya da ${scoops} ölçek whey${mix}.`) });
  }
  if (kLeft > 500 && hr >= 19) tips.push({ pri: 3, ic: '🍽️', title: `Günü ${fmt(kLeft)} kcal eksik kapatıyorsun`,
    text: gain ? '1 avuç kuruyemiş (≈170 kcal) + 1 muz + 1 bardak süt yaklaşık 400 kcal ekler.' : 'Hafif bir ara öğün yeter: yoğurt + meyve.' });
  if (hr >= 10 && water < g.water * pace * 0.75) tips.push({ pri: 3, ic: '💧', title: 'Su geride', text: `${(water / 1000).toFixed(1)} / ${(g.water / 1000).toFixed(1)} L içtin. Şimdi 2 bardak su iç.` });
  if (hr >= 10 && !gr.has('nuts')) tips.push({ pri: 4, ic: '🥜', title: '1 avuç kuruyemiş ye', text: 'Bugün kuruyemiş yok: ≈170 kcal, 6 g protein ve sağlıklı yağ ekler.' });
  if (hr >= 13 && !gr.has('fruit')) tips.push({ pri: 4, ic: '🍌', title: '1 porsiyon meyve ye', text: 'Bugün meyve yok: vitamin, lif ve çabuk enerji için muz/elma ekle.' });
  if (hr >= 16 && !gr.has('dairy')) tips.push({ pri: 4, ic: '🥛', title: 'Yoğurt / ayran / süt', text: 'Bugün süt ürünü yok: kalsiyum ve ek protein için 1 kase yoğurt ya da 1 bardak ayran.' });
  if (hr >= 18 && !gr.has('veg')) tips.push({ pri: 4, ic: '🥗', title: 'Bugün sebze yok', text: 'Akşam yemeğine 1 kase salata ya da sebze ekle (lif, mineral).' });
  if (hr >= 12) {
    let fish = false;
    for (let i = 0; i < 7 && !fish; i++) fish = eatenGroups(addDays(date, -i)).has('fish');
    if (!fish) tips.push({ pri: 5, ic: '🐟', title: 'Bu hafta balık yemedin', text: 'Omega-3 için haftada 2 kez somon, sardalya ya da ton balığı ye.' });
  }
  return tips.sort((a, b) => a.pri - b.pri);
}

function coachCard() {
  const tips = coach().slice(0, 3);
  return `<section class="card"><h2>Koç</h2>${tips.length
    ? `<ul class="list">${tips.map(t => `<li style="align-items:flex-start"><div><b>${t.ic} ${esc(t.title)}</b><div class="sub">${esc(t.text)}</div></div></li>`).join('')}</ul>`
    : '<div class="empty" style="padding:8px 0">Şu an eksiğin yok, harika gidiyorsun ✅</div>'}
    <button class="btn sm" style="margin-top:8px" data-act="reminders">🔔 Hatırlatıcılar</button></section>`;
}

/* ---- Hatırlatıcılar ---- */
const REMINDER_DEFAULTS = [
  { id: 'k', kind: 'meal', label: 'Kahvaltı', t: '08:30', on: true },
  { id: 's1', kind: 'water', label: 'Su', t: '11:00', on: true },
  { id: 'o', kind: 'meal', label: 'Öğle yemeği', t: '13:00', on: true },
  { id: 'a', kind: 'meal', label: 'Ara öğün', t: '16:30', on: true },
  { id: 's2', kind: 'water', label: 'Su', t: '15:00', on: true },
  { id: 'ak', kind: 'meal', label: 'Akşam yemeği', t: '20:00', on: true },
  { id: 'g', kind: 'check', label: 'Gün sonu kontrolü', t: '21:30', on: true },
];
const notifSupported = () => 'Notification' in window;

function reminderMessage(it) {
  const t = totals(today()), g = S.goals, tip = coach()[0];
  const head = `${fmt(t.kcal)}/${fmt(g.kcal)} kcal · ${fmt(t.p)}/${fmt(g.protein)} g protein`;
  const title = it.kind === 'water' ? '💧 Su vakti' : it.kind === 'check' ? '📋 Gün sonu kontrolü' : `🍽️ ${it.label} vakti`;
  return { title, body: head + (tip ? `\n${tip.ic} ${tip.title}. ${tip.text}` : ''), tag: it.id };
}

async function notify(m) {
  if (notifSupported() && Notification.permission === 'granted') {
    try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(m.title, { body: m.body, tag: m.tag, icon: 'icon.svg', badge: 'icon.svg' }); return; }
    catch { try { new Notification(m.title, { body: m.body }); return; } catch {} }
  }
  toast(m.title);
}

function checkReminders() {
  const r = S.reminders; if (!r?.enabled) return;
  const now = new Date(), d = today();
  if (S.fired?.date !== d) S.fired = { date: d, ids: [] };
  for (const it of r.items) {
    if (!it.on || S.fired.ids.includes(it.id)) continue;
    if (S.ntfy?.on) { /* ntfy gönderiyor; çift bildirim olmasın */ const [h0, m0] = it.t.split(':').map(Number), d0 = new Date(); d0.setHours(h0, m0, 0, 0); if (now >= d0) { S.fired.ids.push(it.id); save(); } continue; }
    const [h, m] = it.t.split(':').map(Number), due = new Date(); due.setHours(h, m, 0, 0);
    const late = (now - due) / 60000;
    if (late >= 0 && late <= 120) { S.fired.ids.push(it.id); save(); notify(reminderMessage(it)); }
  }
}

function remindersHtml() {
  const r = S.reminders || { enabled: false, items: REMINDER_DEFAULTS.map(x => ({ ...x })) };
  const perm = notifSupported() ? Notification.permission : 'unsupported';
  const state = { granted: '✅ Bildirim izni verildi', denied: '⛔ Bildirimler engelli — tarayıcı/telefon ayarlarından izin ver', default: 'Bildirim izni henüz istenmedi', unsupported: 'Bu tarayıcı bildirimleri desteklemiyor' }[perm];
  return `<h3>Hatırlatıcılar</h3>
    <div class="muted" style="font-size:13px">Öğün saatinde, o ana kadar yediklerine göre eksiğini söyleyen bildirim gelir.</div>
    <div style="margin:12px 0" class="muted">${state}</div>
    <label class="row" style="color:var(--text);font-size:16px;margin:0 0 6px"><input type="checkbox" data-rem="enabled" ${r.enabled ? 'checked' : ''}> Hatırlatıcılar açık</label>
    ${r.items.map((it, i) => `<div class="row between" style="padding:8px 0;border-top:1px solid var(--line)">
      <label class="row" style="margin:0;color:var(--text);font-size:16px"><input type="checkbox" data-rem="on" data-i="${i}" ${it.on ? 'checked' : ''}> ${esc(it.label)}</label>
      <input type="time" data-rem="t" data-i="${i}" value="${esc(it.t)}" style="width:120px"></div>`).join('')}
    <div class="grid2" style="margin-top:14px"><button class="btn primary" data-act="notifOn">İzin ver</button><button class="btn" data-act="notifTest">Test gönder</button></div>
    ${ntfyHtml()}
    <div class="muted" style="font-size:12px;margin-top:12px">Uygulama açıkken ya da arka planda canlıyken tam zamanında gelir. Telefon uygulamayı tamamen kapattıysa (özellikle iPhone’da) gecikebilir; uygulamayı açınca kaçırdıkların hemen gösterilir.</div>`;
}
