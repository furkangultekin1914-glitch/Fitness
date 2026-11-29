'use strict';
/* iPhone'da uygulama kapalıyken bildirim: ntfy.sh'a ZAMANLANMIŞ mesajlar gönderir (ntfy iOS uygulaması APNs ile iletir).
   Her bildirim yalnızca bir kez zamanlanır (iptal gerekmez). İçerik, zamanlama anındaki hedeflerin + son günlerdeki alışkanlıklarından üretilir. */
const NTFY_URL = 'https://ntfy.sh/';
const MAX_AHEAD_S = 70 * 3600; // ntfy en fazla 3 gün; güvenli pay bırak

function ntfyState() { return (S.ntfy ||= { on: false, topic: '', sent: {} }); }
function ntfyTopic() {
  const n = ntfyState();
  if (!n.topic) { const a = new Uint8Array(14); crypto.getRandomValues(a); n.topic = 'fittrack-' + [...a].map(x => (x % 36).toString(36)).join(''); save(); }
  return n.topic;
}

function habitTips() {
  const g = S.goals, gain = (S.profile?.goal ?? 0) > 0, tips = [];
  const days = [1, 2, 3].map(i => addDays(today(), -i)).filter(d => S.meals.some(m => m.date === d));
  if (!days.length) return tips;
  const avgP = days.reduce((a, d) => a + totals(d).p, 0) / days.length, avgK = days.reduce((a, d) => a + totals(d).kcal, 0) / days.length;
  if (avgP < g.protein * 0.9) tips.push(`Son günlerde protein ortalaman ${fmt(avgP)} g, hedefin ${fmt(g.protein)} g. Bu öğüne ≈${Math.max(25, Math.round((g.protein - avgP) / 10) * 10)} g protein ekle (tavuk, yumurta, yoğurt, whey).`);
  if (avgK < g.kcal * 0.9) tips.push(`Son günlerde ortalama ${fmt(avgK)} kcal yedin, hedefin ${fmt(g.kcal)}. ${gain ? '1 avuç kuruyemiş + 1 muz ekle.' : 'Hafif bir ara öğün ekle.'}`);
  if (days.length >= 2) {
    const sets = days.map(eatenGroups);
    [['nuts', '1 avuç kuruyemiş ye (≈170 kcal, 6 g protein)'], ['fruit', '1 porsiyon meyve ye'], ['veg', 'Salata ya da sebze ekle'], ['dairy', 'Yoğurt ya da ayran ekle']]
      .forEach(([k, t]) => { if (!sets.some(s => s.has(k))) tips.push(`${t} — son günlerde hiç yemedin.`); });
  }
  return tips;
}

function ntfyMessage(it, idx) {
  const g = S.goals, tips = habitTips(), tip = tips.length ? tips[idx % tips.length] : 'Her öğünde ≈30 g protein hedefle.';
  if (it.kind === 'water') return { title: '💧 Su vakti', message: `Günlük hedefin ${(g.water / 1000).toFixed(1).replace('.', ',')} L. Şimdi 2 bardak su iç.` };
  if (it.kind === 'check') return { title: '📋 Gün sonu kontrolü', message: `Bugün yediklerini FitTrack’e gir, eksiklerini söyleyeyim. Hedefin ${fmt(g.kcal)} kcal · ${fmt(g.protein)} g protein.\n${tip}` };
  return { title: `🍽️ ${it.label} vakti`, message: `Hedefin: ${fmt(g.kcal)} kcal · ${fmt(g.protein)} g protein.\n${tip}` };
}

async function ntfyPublish(msg, delaySec) {
  const body = { topic: ntfyTopic(), title: msg.title, message: msg.message, priority: 3 };
  if (delaySec) body.delay = Math.max(10, Math.round(delaySec)) + 's';
  // Content-Type verilmez: "basit" istek olur, tarayıcıda CORS ön-kontrolü gerekmez.
  const r = await fetch(NTFY_URL, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('ntfy ' + r.status);
}

let ntfyBusy = false;
async function syncNtfy() {
  const n = S.ntfy;
  if (!n?.on || !S.reminders?.enabled || ntfyBusy) return;
  ntfyBusy = true;
  try {
    const now = new Date(), d0 = today();
    Object.keys(n.sent).forEach(k => { if (k.slice(0, 10) < d0) delete n.sent[k]; });
    let idx = 0;
    for (const off of [0, 1, 2]) {
      const date = addDays(d0, off);
      for (const it of S.reminders.items) {
        if (!it.on) continue;
        idx++;
        const key = `${date}|${it.id}|${it.t}`;
        const [h, m] = it.t.split(':').map(Number), due = new Date(date + 'T00:00:00'); due.setHours(h, m, 0, 0);
        const secs = (due - now) / 1000;
        if (n.sent[key] || secs < 60 || secs > MAX_AHEAD_S) continue;
        await ntfyPublish(ntfyMessage(it, idx), secs);
        n.sent[key] = 1; n.err = ''; save();
      }
    }
  } catch (e) { n.err = e.message || 'hata'; save(); }
  finally { ntfyBusy = false; }
}

function ntfyHtml() {
  const n = ntfyState(), topic = ntfyTopic();
  return `<div style="border-top:1px solid var(--line);margin-top:16px;padding-top:14px">
    <b>📱 iPhone kapalıyken de bildirim (ntfy)</b>
    <ol class="muted" style="font-size:13px;padding-left:18px;margin:8px 0">
      <li>App Store’dan ücretsiz <b style="color:var(--text)">ntfy</b> uygulamasını kur, bildirim iznini ver.</li>
      <li>ntfy’da <b style="color:var(--text)">+</b> → kanal adı olarak aşağıdakini yaz, sunucu <b style="color:var(--text)">ntfy.sh</b> kalsın.</li>
      <li>Aşağıyı aç ve <b style="color:var(--text)">Test gönder</b>’e bas.</li>
    </ol>
    <div class="row"><input readonly value="${esc(topic)}" id="ntfyTopic" style="font-size:13px"><button class="btn sm" data-act="ntfyCopy">Kopyala</button></div>
    <label class="row" style="color:var(--text);font-size:16px;margin:12px 0 6px"><input type="checkbox" data-ntfy="on" ${n.on ? 'checked' : ''}> ntfy ile gönder (uygulama kapalıyken)</label>
    <button class="btn block" data-act="ntfyTest">ntfy test (hemen + 30 sn sonra)</button>
    ${n.err ? `<div class="warn">Son hata: ${esc(n.err)}</div>` : ''}
    <div class="muted" style="font-size:12px;margin-top:8px">Kanal adı gizli kalmalı (bilen herkes okuyabilir). Bildirimler en fazla 2 gün önceden zamanlanır; içerik zamanlama anındaki hedeflerinden ve son 3 günlük alışkanlıklarından üretilir. Saati sonradan değiştirirsen o günkü eski saat bir kez daha çalabilir.</div></div>`;
}
