'use strict';
/* Yazıdan kalori hesaplama. Değerler 100 g için yaklaşık: [isimler, kcal, protein, karb, yağ, {birim: gram}] (ilk birim varsayılan) */
const FOODS = [
  ['yumurta|sahanda', 155, 13, 1.1, 11, { adet: 50 }],
  ['omlet', 154, 10.6, 0.6, 11.7, { porsiyon: 200, yumurta: 65 }],
  ['beyaz peynir|peynir', 264, 17, 1.5, 21, { dilim: 30 }],
  ['kasar', 330, 25, 1, 25, { dilim: 20 }],
  ['lor', 98, 11, 3.5, 4, { kasik: 25, kase: 150 }],
  ['labne', 200, 5, 4, 19, { kasik: 20 }],
  ['zeytinyag', 884, 0, 0, 100, { kasik: 14 }],
  ['zeytin', 145, 1, 4, 14, { adet: 4, avuc: 30 }],
  ['bal', 304, 0.3, 82, 0, { kasik: 20 }],
  ['recel', 250, 0.4, 65, 0, { kasik: 20 }],
  ['pekmez', 292, 1, 72, 0, { kasik: 20 }],
  ['tereyag', 717, 0.9, 0.1, 81, { kasik: 14 }],
  ['tam bugday ekmeg|kepek ekmeg|tam bugday ekmek|kepekli ekmek', 247, 13, 41, 3.4, { adet: 250, dilim: 30, bare: 60 }],
  ['ekmek|ekmeg', 265, 9, 49, 3.2, { adet: 250, dilim: 30, bare: 60 }],
  ['simit', 300, 9, 55, 5, { adet: 120 }],
  ['pogaca', 360, 8, 40, 19, { adet: 70 }],
  ['borek', 300, 9, 30, 16, { dilim: 100, porsiyon: 150 }],
  ['tost', 280, 13, 28, 13, { adet: 130, dilim: 65 }],
  ['menemen', 110, 6, 5, 7, { porsiyon: 200, tabak: 250, yumurta: 170 }],
  ['sucuk', 450, 20, 2, 40, { dilim: 10 }],
  ['sosis', 300, 12, 3, 27, { adet: 40 }],
  ['yulaf', 370, 13, 60, 7, { kase: 50, porsiyon: 50, kasik: 10, bardak: 80 }],
  ['granola', 450, 10, 64, 17, { kase: 50, kasik: 10 }],
  ['misir gevreg|gevrek|corn flakes', 380, 7, 84, 1, { kase: 40 }],
  ['sutlac', 120, 3.5, 20, 3, { kase: 200 }],
  ['sutlu kahve|latte|cappuccino|kapucino', 50, 3, 5, 2, { bardak: 250 }],
  ['sut', 61, 3.2, 4.8, 3.3, { bardak: 200 }],
  ['yogurt|yogurd', 61, 3.5, 4.7, 3.3, { kase: 150, kasik: 25 }],
  ['ayran', 38, 1.7, 2.8, 2, { bardak: 200 }],
  ['kefir', 50, 3.5, 4, 2, { bardak: 200 }],
  ['turk kahvesi|kahve', 2, 0.1, 0, 0, { fincan: 60, bardak: 200 }],
  ['cay', 2, 0, 0, 0, { bardak: 100 }],
  ['seker', 387, 0, 100, 0, { kasik: 5 }],
  ['meyve suyu', 46, 0.5, 11, 0, { bardak: 200 }],
  ['kola|gazli icecek|fanta|sprite', 42, 0, 10.6, 0, { kutu: 330, bardak: 200 }],
  ['pilav|pirinc', 165, 3, 30, 3, { porsiyon: 200, tabak: 200, kase: 150, kasik: 20 }],
  ['makarna|spagetti|penne|eriste', 160, 5.5, 30, 2, { porsiyon: 200, tabak: 250 }],
  ['bulgur', 120, 4, 22, 2, { porsiyon: 200 }],
  ['tavuk gogus|tavuk gogsu', 165, 31, 0, 3.6, { porsiyon: 150 }],
  ['tavuk but|tavuk baget', 210, 26, 0, 11, { adet: 150 }],
  ['tavuk|pilic', 190, 27, 0, 8, { porsiyon: 150 }],
  ['kofte', 250, 17, 6, 17, { adet: 30, porsiyon: 150 }],
  ['kiyma', 250, 17, 0, 20, { porsiyon: 150 }],
  ['biftek|kirmizi et|et|kuzu|dana', 250, 26, 0, 16, { porsiyon: 150 }],
  ['somon', 208, 20, 0, 13, { porsiyon: 150 }],
  ['ton bal', 130, 29, 0, 1, { kutu: 120, porsiyon: 100 }],
  ['balik|balig|levrek|cipura|hamsi', 140, 20, 0, 6, { porsiyon: 150 }],
  ['durum', 215, 12, 20, 9, { adet: 200 }],
  ['doner|iskender', 230, 19, 6, 14, { porsiyon: 150 }],
  ['lahmacun', 230, 11, 28, 8, { adet: 120 }],
  ['pizza', 270, 11, 33, 10, { dilim: 110 }],
  ['hamburger|burger', 250, 13, 24, 11, { adet: 200 }],
  ['patates kizart|cips patates|patates cips', 312, 3.4, 41, 15, { porsiyon: 150 }],
  ['patates', 87, 2, 20, 0.1, { adet: 150, porsiyon: 200 }],
  ['mercimek corba|corba|tarhana|ezogelin', 60, 3, 8, 2, { kase: 250 }],
  ['kuru fasulye|fasulye', 125, 7, 17, 3.5, { porsiyon: 250 }],
  ['nohut', 140, 8, 22, 3, { porsiyon: 200 }],
  ['dolma|sarma', 170, 3, 22, 8, { adet: 30, porsiyon: 150 }],
  ['karniyarik|musakka', 120, 5, 8, 8, { porsiyon: 250 }],
  ['manti', 190, 8, 25, 6, { porsiyon: 200 }],
  ['cacik', 50, 3, 4, 2.5, { kase: 150 }],
  ['salata', 45, 1, 4, 3, { porsiyon: 150, kase: 150, tabak: 200 }],
  ['sebze|yesillik|marul|roka|maydanoz|sogan|patlican|kabak|brokoli|karnabahar|ispanak|mantar|lahana|pirasa', 40, 2, 7, 0.5, { porsiyon: 150 }],
  ['humus', 177, 8, 14, 10, { kasik: 25 }],
  ['elma', 52, 0.3, 14, 0.2, { adet: 180 }],
  ['muz', 89, 1.1, 23, 0.3, { adet: 120 }],
  ['portakal', 47, 0.9, 12, 0.1, { adet: 180 }],
  ['mandalina', 53, 0.8, 13, 0.3, { adet: 80 }],
  ['cilek', 32, 0.7, 7.7, 0.3, { avuc: 80, kase: 150 }],
  ['uzum', 69, 0.7, 18, 0.2, { avuc: 80, kase: 150 }],
  ['karpuz', 30, 0.6, 7.6, 0.2, { dilim: 300, kase: 150 }],
  ['seftali', 39, 0.9, 10, 0.3, { adet: 150 }],
  ['armut', 57, 0.4, 15, 0.1, { adet: 170 }],
  ['kiraz', 63, 1, 16, 0.2, { avuc: 80 }],
  ['avokado', 160, 2, 9, 15, { adet: 150 }],
  ['hurma', 282, 2.5, 75, 0.4, { adet: 8 }],
  ['badem', 579, 21, 22, 50, { avuc: 30, adet: 1.2 }],
  ['ceviz', 654, 15, 14, 65, { avuc: 30, adet: 5 }],
  ['findik', 628, 15, 17, 61, { avuc: 30 }],
  ['fistik ezme', 588, 25, 20, 50, { kasik: 16 }],
  ['fistik', 567, 26, 16, 49, { avuc: 30 }],
  ['cikolata', 535, 7, 59, 30, { kare: 5, adet: 30 }],
  ['biskuvi', 450, 7, 70, 16, { adet: 10 }],
  ['dondurma', 207, 3.5, 24, 11, { top: 60 }],
  ['baklava', 430, 7, 50, 23, { dilim: 50 }],
  ['kek', 370, 5, 50, 17, { dilim: 60 }],
  ['cips', 536, 6, 53, 34, { paket: 50, avuc: 25 }],
  ['protein tozu|whey|protein shake', 400, 80, 8, 6, { olcek: 30, porsiyon: 30 }],
  ['protein bar', 380, 30, 35, 12, { adet: 60 }],
  ['su', 0, 0, 0, 0, { bardak: 200 }],
  ['sandvic|sosisli sandvic', 260, 10, 28, 12, { adet: 150 }],
  ['domates', 18, 0.9, 3.9, 0.2, { adet: 120 }],
  ['salatalik|hiyar', 15, 0.7, 3.6, 0.1, { adet: 100 }],
  ['havuc', 41, 0.9, 10, 0.2, { adet: 70 }],
  ['biber', 31, 1, 6, 0.3, { adet: 40 }],
  ['pide', 270, 11, 38, 8, { adet: 250 }],
  ['gozleme', 250, 7, 30, 11, { adet: 150 }],
  ['kumpir', 130, 3, 19, 5, { adet: 400 }],
  ['cig kofte', 150, 3, 28, 2, { porsiyon: 150 }],
  ['kebap|tavuk sis|et sis|adana', 220, 18, 2, 16, { porsiyon: 150 }],
  ['tavuk doner', 215, 17, 12, 11, { porsiyon: 150 }],
  ['tavuk durum', 190, 11, 22, 6, { adet: 200 }],
  ['hindi', 135, 29, 0, 2, { dilim: 15, porsiyon: 100 }],
  ['enerji icecegi|red bull|monster', 45, 0, 11, 0, { kutu: 250 }],
  ['bira', 43, 0.5, 3.6, 0, { kutu: 330 }],
  ['gofret', 500, 5, 60, 27, { adet: 30 }],
  ['kuru uzum', 299, 3, 79, 0.5, { avuc: 30 }],
  ['kuru kayisi', 241, 3.4, 63, 0.5, { adet: 10, avuc: 40 }],
  ['kuru incir', 249, 3.3, 64, 0.9, { adet: 20 }],
  ['incir', 74, 0.8, 19, 0.3, { adet: 50 }],
].map(([names, kcal, p, c, f, u]) => ({ names: names.split('|'), kcal, p, c, f, u }));

const GENERIC = { adet: null, dilim: 30, kase: 200, tabak: 250, bardak: 200, porsiyon: 150, kasik: 15, kupa: 250, avuc: 30, fincan: 60, kutu: 330, paket: 50, kare: 5, top: 60, olcek: 30, litre: 1000 };
const UNIT_STEMS = [['adet', 'adet'], ['tane', 'adet'], ['dilim', 'dilim'], ['kase', 'kase'], ['tabak', 'tabak'], ['bardak', 'bardak'], ['porsiyon', 'porsiyon'],
  ['kasik', 'kasik'], ['kupa', 'kupa'], ['avuc', 'avuc'], ['fincan', 'fincan'], ['kutu', 'kutu'], ['paket', 'paket'], ['kare', 'kare'], ['top', 'top'], ['olcek', 'olcek'], ['litre', 'litre']];
const WORDNUM = { yarim: .5, ceyrek: .25, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
/* Bileşik yemeklerde ("tavuk çorbası", "et döner") diğer yemek adı çeşni sayılır, ayrı porsiyon eklenmez. */
const COMPOSITE = new Set(['mercimek corba', 'doner', 'durum', 'tavuk doner', 'tavuk durum', 'pide', 'tost', 'borek', 'lahmacun', 'pizza', 'hamburger', 'menemen', 'omlet', 'dolma', 'manti', 'kebap', 'gozleme', 'kumpir', 'karniyarik', 'cig kofte', 'sutlu kahve', 'patates kizart']);
/* "peynirli omlet" gibi -lı/-li ekli malzemeler: ana yemeğe eklenen yaklaşık gram */
const ADDON = { 'beyaz peynir': 30, kasar: 30, sucuk: 30, tavuk: 50, 'tavuk gogus': 50, biftek: 50, kiyma: 50, patates: 80, zeytin: 15, sut: 30 };
/* İçi zaten dolu yemeklere (peynirli börek, kıymalı pide) ek malzeme eklenmez */
const FILLED = new Set(['borek', 'pide', 'gozleme', 'tost', 'pizza', 'lahmacun', 'manti', 'dolma', 'kumpir', 'hamburger', 'durum', 'tavuk durum', 'kebap', 'sandvic']);

const norm = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .replace(/[^a-z0-9.,/\s]/g, ' ').replace(/\s+/g, ' ').trim();
const FOOD_INDEX = FOODS.flatMap(f => f.names.flatMap(n => (n.endsWith('k') ? [n, n.slice(0, -1) + 'g'] : [n])).map(n => ({
  f, n,
  re: new RegExp('(^|\\s)' + n + (n.length <= 2 ? '(?=\\s|$)' : n.length <= 3 ? '(?:lar|ler|i|u|e|a|in|un|yi|yu|la|le)?(?=\\s|$)' : '')),
  modRe: new RegExp('(^|\\s)' + n + 'l[iu](?=\\s|$)'),   // peynirli, sucuklu, etli ...
}))).sort((a, b) => b.n.length - a.n.length);

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/* Yazım hatası: tek kelimelik adlarda 1 (uzun adlarda 2) harf farkını kabul eder */
function fuzzyFood(s) {
  let best = null;
  for (const w of s.trim().split(' ')) {
    if (w.length < 5 || /^[\d.,/]+$/.test(w) || w in WORDNUM || UNIT_STEMS.some(([st]) => w.startsWith(st))) continue;
    for (const x of FOOD_INDEX) {
      if (x.n.includes(' ') || x.n.length < 5) continue;
      const d = Math.min(lev(w, x.n), lev(w.slice(0, x.n.length + 1), x.n));
      if (d <= (x.n.length >= 8 ? 2 : 1) && (!best || d < best.d || (d === best.d && x.n.length > best.n.length))) best = { d, f: x.f, n: x.n, w };
    }
  }
  return best;
}

/* Kendi yemeklerim (kullanıcı tanımlı): porsiyon başına değerler -> 100 g'a çevrilir, yerleşik listeden önceliklidir */
let CUSTOM_INDEX = [];
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\\/,]/g, m => '\\' + m);
function setCustomFoods(list) {
  CUSTOM_INDEX = (list || []).flatMap(c => {
    const g = +c.grams > 0 ? +c.grams : 100, r = 100 / g;
    const food = { names: ['custom:' + c.id], kcal: c.kcal * r, p: c.p * r, c: c.c * r, f: c.f * r, u: { porsiyon: g, adet: g, olcek: g }, custom: c.name };
    const keys = (c.keys && c.keys.trim() ? c.keys.split(',') : [c.name]).map(k => norm(k)).filter(k => k.length >= 3);
    return keys.map(n => ({ f: food, n, custom: true, re: new RegExp('(^|\\s)' + reEsc(n)), modRe: /(?!)/ }));
  });
}

function findCands(s) {
  const out = [];
  for (const x of FOOD_INDEX.concat(CUSTOM_INDEX)) {
    const mm = s.match(x.modRe);
    if (mm) { out.push({ f: x.f, len: x.n.length, pos: mm.index + mm[1].length, mod: true }); continue; }
    const m = s.match(x.re);
    if (m) out.push({ f: x.f, len: x.n.length + (x.custom ? 100 : 0), pos: m.index + m[1].length, mod: false });
  }
  return out;
}
const byBest = (a, b) => (b.len - a.len) || (b.pos - a.pos);   // uzun ad önce; eşitse sonra gelen (baş isim)

function gramsFor(s, food, special, eggUnit) {
  const g = s.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|gram|ml|cl|kg|l|lt|litre)\b/);
  if (g) return parseFloat(g[1].replace(',', '.')) * ({ cl: 10, kg: 1000, l: 1000, lt: 1000, litre: 1000 }[g[2]] || 1);
  let q = null, m;
  if ((m = s.match(/(\d+)\s*\/\s*(\d+)/))) q = m[1] / m[2];
  else if ((m = s.match(/(\d+(?:[.,]\d+)?)/))) q = parseFloat(m[1].replace(',', '.'));
  if (q === null) for (const w of s.trim().split(' ')) if (w in WORDNUM) { q = WORDNUM[w]; break; }
  const hasNum = q !== null;
  if (/\bbucuk/.test(s)) q = (q ?? 1) + .5;
  q = q ?? 1;
  let unit = eggUnit ? 'yumurta' : null;
  if (!unit) for (const w of s.trim().split(' ')) { const u = UNIT_STEMS.find(([st]) => w.startsWith(st)); if (u) { unit = u[1]; break; } }
  const def = Object.keys(food.u)[0];
  if (!unit && !hasNum && food.u.bare) return q * food.u.bare;
  if (!unit) unit = (hasNum && food.u.adet && def !== 'adet') ? 'adet' : def;       // "10 badem" = 10 adet
  else if (unit === 'adet' && !food.u.adet) unit = def;
  let per = food.u[unit] ?? GENERIC[unit] ?? food.u[def];
  if (special === 'cay kasi') per = 5; else if (special === 'tatl kasi') per = 10; else if (special === 'yemek kasi' || special === 'su kasi') per = food.u.kasik ?? 15;
  else if (special === 'cay bard') per = 100; else if (special === 'su bard' || special === 'yemek bard') per = food.u.bardak ?? 200;
  return q * per;
}
const mkItem = (raw, food, grams, extra = {}) => { const r = grams / 100; return { raw, grams, kcal: food.kcal * r, p: food.p * r, c: food.c * r, f: food.f * r, ...extra }; };

function parseSegment(raw) {
  let s = ' ' + norm(raw).replace(/(\d)([a-z])/g, '$1 $2') + ' ';
  // doğrudan kalori yazılmışsa (ör. "pizza 450 kcal")
  const k = s.match(/(\d+(?:[.,]\d+)?)\s*(?:kcal|kalori|cal)\b/);
  if (k) {
    const name = s.replace(k[0], ' ').replace(/\s+/g, ' ').trim() || raw.trim();
    return [{ raw: raw.trim(), grams: null, kcal: parseFloat(k[1].replace(',', '.')), p: 0, c: 0, f: 0, direct: true, name }];
  }
  let special = null;
  s = s.replace(/\b(cay|yemek|tatli|su) (kasig\w*|bardag\w*)/g, (_, a, b) => { special = a + ' ' + b.slice(0, 4); return ' ' + (b.startsWith('kas') ? 'kasik' : 'bardak') + ' '; });
  const eggy = /(^|\s)yumurtal[iu]/.test(s);
  const cands = findCands(s), normal = cands.filter(c => !c.mod).sort(byBest);
  let primary = normal[0] || cands.filter(c => c.mod).sort(byBest)[0], note = '';
  if (!primary) {
    const fz = fuzzyFood(s); if (!fz) return null;
    primary = { f: fz.f, pos: -1, len: 0, mod: false }; note = `“${fz.w}” → ${fz.n} olarak anlaşıldı`;
  }
  const food = primary.f, name0 = food.names[0];
  let grams = gramsFor(s, food, special, eggy && !!food.u.yumurta);
  if (food.custom) note = `⭐ ${food.custom}`;
  const main = mkItem(raw.trim(), food, grams, { note });
  // -lı/-li ekli malzemeler ana yemeğe eklenir
  const added = [];
  for (const c of cands) {
    const inside = c.pos < primary.pos + primary.len && primary.pos < c.pos + c.len;
    const ag = c.mod && c.f !== food && !food.custom && !inside && !FILLED.has(name0) && ADDON[c.f.names[0]];
    if (ag && !added.includes(c.f)) {
      added.push(c.f); const r = ag / 100;
      main.grams += ag; main.kcal += c.f.kcal * r; main.p += c.f.p * r; main.c += c.f.c * r; main.f += c.f.f * r;
      main.note = [main.note, `+ ${ag} g ${c.f.names[0].replace(/ gogus$/, '')}`].filter(Boolean).join(' · ');
    }
  }
  // şekersiz/diyet içecekler
  if (/(^|\s)(zero|light|diyet|sekersiz)(\s|$)/.test(s) && ['kola', 'cay', 'turk kahvesi'].includes(name0)) {
    const fct = name0 === 'kola' ? 0.04 : 1; main.kcal *= fct; main.p *= fct; main.c *= fct; main.f *= fct;
  }
  const out = [main];
  // düz yemekler yan yana yazılmışsa ("kuru fasulye pilav") ayrı öğe olur
  if (!COMPOSITE.has(name0) && !food.custom) {
    const seen = new Set([food]);
    for (const c of normal) {
      if (seen.has(c.f) || (c.pos < primary.pos + primary.len && primary.pos < c.pos + c.len)) continue;
      seen.add(c.f);
      out.push(mkItem(c.f.names[0].replace(/^./, x => x.toUpperCase()), c.f, gramsFor(' ', c.f, null, false), { note: 'varsayılan porsiyon' }));
    }
  }
  return out;
}

function parseFood(text) {
  const items = [], missing = [];
  const segs = text.replace(/\s(üstü|üstüne|ustu|ustune|arası|arasına|arasi|arasina)\s/gi, (_, w) => /^ar/i.test(w) ? ' @ARASI@ ' : ' , ').split(/[,;\n+]| ve | ile /i).map(x => x.trim()).filter(Boolean);
  for (let seg of segs) {
    if (seg.includes('@ARASI@')) {                       // "ekmek arası peynir": ekmek yarım somun sayılır
      const [a, b] = seg.split('@ARASI@').map(x => x.trim());
      seg = ''; for (const part of [/^ekmek/i.test(a) && !/\d|yarım|yarim/i.test(a) ? 'yarım ' + a : a, b]) { const r = part && parseSegment(part); r ? items.push(...r) : part && missing.push(part); }
      continue;
    }
    if ((seg.match(/\d+/g) || []).length >= 2) {         // birden çok miktar: "1 muz 1 elma", "tavuk 200 gr pilav 150 gr"
      const gramUnit = /^(?:g|gr|gram|ml)$/i;
      const nums = [...seg.matchAll(/(\d+(?:[.,]\d+)?)\s*([a-zA-ZçğıöşüÇĞİÖŞÜ]*)/g)];
      const foodFirst = !/^\s*\d/.test(seg) && nums.every(n => gramUnit.test(n[2]));
      const parts = foodFirst ? seg.split(/(?<=\b(?:g|gr|gram|ml))\s+(?=[^\d\s])/i) : seg.split(/(?<=[^\d\s.,/])\s+(?=\d)/);
      if (parts.length > 1) {
        const res = []; let carry = '';               // yemek içermeyen parça ("sabah") sonrakine katılır
        for (const part of parts) { const t = (carry + ' ' + part).trim(), rr = parseSegment(t); if (rr) { res.push(...rr); carry = ''; } else carry = t; }
        if (!carry && res.length) { items.push(...res); continue; }
      }
    }
    const r = parseSegment(seg);
    r ? items.push(...r) : missing.push(seg);
  }
  return { items, missing };
}

/* Eksik besin grupları için: yemeğin ilk ismi -> grup */
const GROUP_OF = {};
[['nuts', 'badem ceviz findik fistik|fistik ezme'], ['fruit', 'elma muz portakal mandalina cilek uzum karpuz seftali armut kiraz avokado hurma'],
 ['veg', 'salata sebze cacik'], ['dairy', 'sut yogurt ayran kefir lor labne|beyaz peynir'], ['fish', 'somon|ton bal|balik'],
 ['legume', 'nohut|kuru fasulye|mercimek corba|humus']].forEach(([g, names]) => names.split(/[ |]/).forEach(n => { GROUP_OF[n] = g; }));
GROUP_OF['beyaz peynir'] = 'dairy'; GROUP_OF['kuru fasulye'] = 'legume'; GROUP_OF['mercimek corba'] = 'legume'; GROUP_OF['ton bal'] = 'fish'; GROUP_OF['fistik ezme'] = 'nuts';
