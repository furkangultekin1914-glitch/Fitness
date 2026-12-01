'use strict';
/* Çevrimiçi yedek: yerel listede bulunamayan yemekler için Open Food Facts, sonra Claude tahmini. */
const KEY_NAME = 'fittrack.key';
const getKey = () => { try { return localStorage.getItem(KEY_NAME) || ''; } catch { return ''; } };
const setKey = v => { try { v ? localStorage.setItem(KEY_NAME, v) : localStorage.removeItem(KEY_NAME); } catch {} };

const SKIP_WORDS = new Set(['g', 'gr', 'gram', 'ml', 'cl', 'kg', 'l', 'lt', 'litre', 'kcal', 'kalori', 'bucuk', 'yemek', 'cay', 'tatli', 'su', ...Object.keys(WORDNUM)]);
function foodWords(seg) {
  return norm(seg).split(' ').filter(w => w && !/^[\d.,/]+$/.test(w) && !SKIP_WORDS.has(w) && !UNIT_STEMS.some(([st]) => w.startsWith(st))).join(' ');
}
function gramsOf(seg, fallbackPer) {
  const s = norm(seg);
  const g = s.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|gram|ml|cl|kg|l|lt|litre)\b/);
  if (g) return parseFloat(g[1].replace(',', '.')) * ({ cl: 10, kg: 1000, l: 1000, lt: 1000, litre: 1000 }[g[2]] || 1);
  let q = null, m;
  if ((m = s.match(/(\d+)\s*\/\s*(\d+)/))) q = m[1] / m[2];
  else if ((m = s.match(/(\d+(?:[.,]\d+)?)/))) q = parseFloat(m[1].replace(',', '.'));
  if (q === null) for (const w of s.split(' ')) if (w in WORDNUM) { q = WORDNUM[w]; break; }
  if (/\bbucuk/.test(s)) q = (q ?? 1) + .5;
  return (q ?? 1) * fallbackPer;
}

async function offLookup(seg) {
  const q = foodWords(seg);
  if (!q) return null;
  const url = 'https://world.openfoodfacts.org/cgi/search.pl?' + new URLSearchParams({
    search_terms: q, search_simple: 1, action: 'process', json: 1, page_size: 10, lc: 'tr', cc: 'tr',
    fields: 'product_name,nutriments,serving_quantity' });
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('http ' + r.status);
  const d = await r.json();
  const head = q.split(' ')[0].slice(0, 4);
  const p = (d.products || []).find(x => x.product_name && norm(x.product_name).includes(head) && Number.isFinite(+x.nutriments?.['energy-kcal_100g']));
  if (!p) return null;
  const n = p.nutriments, grams = gramsOf(seg, +p.serving_quantity > 0 ? +p.serving_quantity : 100), r100 = grams / 100;
  return { raw: seg.trim(), grams, kcal: n['energy-kcal_100g'] * r100, p: (+n.proteins_100g || 0) * r100, c: (+n.carbohydrates_100g || 0) * r100, f: (+n.fat_100g || 0) * r100,
    src: 'Open Food Facts: ' + p.product_name };
}

async function claudeLookup(seg) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json', 'x-api-key': getKey(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({
      model: 'claude-haiku-5-5', max_tokens: 300,
      system: 'Sen bir beslenme uzmanısın. Kullanıcının yazdığı TEK yemek/içecek ifadesi için, yazılan miktarı da hesaba katarak toplam besin değerini tahmin et. Miktar yoksa tipik bir Türk porsiyonu varsay. YALNIZCA şu JSON nesnesini döndür, başka hiçbir şey yazma: {"grams":sayı,"kcal":sayı,"protein":sayı,"carbs":sayı,"fat":sayı}',
      messages: [{ role: 'user', content: seg }] }) });
  if (r.status === 401) throw new Error('Claude anahtarı geçersiz');
  if (!r.ok) throw new Error('Claude hatası (' + r.status + ')');
  const d = await r.json();
  const m = (d.content?.find(b => b.type === 'text')?.text || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  const j = JSON.parse(m[0]), kcal = +j.kcal;
  if (!Number.isFinite(kcal) || kcal < 0 || kcal > 5000) return null;
  return { raw: seg.trim(), grams: +j.grams || null, kcal, p: +j.protein || 0, c: +j.carbs || 0, f: +j.fat || 0, src: 'Claude tahmini' };
}

async function resolveOnline(seg) {
  const errs = [];
  try { const r = await offLookup(seg); if (r) return { item: r }; errs.push('Open Food Facts’te yok'); }
  catch { errs.push('Open Food Facts’e ulaşılamadı'); }
  if (getKey()) {
    try { const r = await claudeLookup(seg); if (r) return { item: r }; errs.push('Claude tahmin edemedi'); }
    catch (e) { errs.push(e.message === 'Failed to fetch' ? 'Claude’a ulaşılamadı' : e.message); }
  } else errs.push('Claude anahtarı eklenmemiş');
  return { err: errs.join(' · ') };
}

/* Tüm öğün metnini Claude'a gönderir; yemek başına toplam besin değeri döner. */
async function claudeParse(text) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: AbortSignal.timeout(25000),
    headers: { 'content-type': 'application/json', 'x-api-key': getKey(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({
      model: 'claude-haiku-5-5', max_tokens: 900,
      system: 'Sen deneyimli bir diyetisyensin. Kullanıcı bir öğünde yediklerini Türkçe serbest metinle yazdı. Her ayrı yemek/içecek için TOPLAM besin değerini tahmin et. Pişirme yöntemini ve ekleri dikkate al (ör. omlet yağ ve süt ile, menemen domates-biber-yağ ile pişer; "3 yumurtalı" ifadesi 3 yumurta demektir). Miktar yoksa tipik bir Türk porsiyonu varsay. YALNIZCA bir JSON dizisi döndür, başka metin yazma: [{"name":"kullanıcının yazdığı ifade","grams":sayı,"kcal":sayı,"protein":sayı,"carbs":sayı,"fat":sayı,"note":"kısa varsayım, en fazla 8 kelime"}]',
      messages: [{ role: 'user', content: text }] }) });
  if (r.status === 401) throw new Error('anahtar geçersiz');
  if (!r.ok) throw new Error('hata ' + r.status);
  const d = await r.json();
  const m = (d.content?.find(b => b.type === 'text')?.text || '').match(/\[[\s\S]*\]/);
  if (!m) return [];
  return JSON.parse(m[0]).filter(j => Number.isFinite(+j.kcal) && +j.kcal >= 0 && +j.kcal <= 5000).map(j => ({
    raw: String(j.name || 'Yemek').slice(0, 60), grams: +j.grams || null, kcal: +j.kcal, p: +j.protein || 0, c: +j.carbs || 0, f: +j.fat || 0,
    src: 'Claude tahmini', note: String(j.note || '').slice(0, 80) }));
}
