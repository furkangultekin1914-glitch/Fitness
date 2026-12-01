'use strict';
/* Yazıdan kalori hesaplama. Değerler 100 g için yaklaşık: [isimler, kcal, protein, karb, yağ, {birim: gram}] (ilk birim varsayılan) */
const FOODS = [
  ['yumurta|sahanda', 155, 13, 1.1, 11, { adet: 50 }],
  ['omlet', 154, 10.6, 0.6, 11.7, { porsiyon: 200, yumurta: 80 }],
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
  ['tam bugday ekmeg|kepek ekmeg|tam bugday ekmek|kepekli ekmek', 247, 13, 41, 3.4, { adet: 250, dilim: 30 }],
  ['ekmek|ekmeg', 265, 9, 49, 3.2, { adet: 250, dilim: 30 }],
  ['simit', 300, 9, 55, 5, { adet: 120 }],
  ['pogaca', 360, 8, 40, 19, { adet: 70 }],
  ['borek', 300, 9, 30, 16, { dilim: 100, porsiyon: 150 }],
  ['tost', 280, 13, 28, 13, { adet: 130 }],
  ['menemen', 110, 6, 5, 7, { porsiyon: 200, tabak: 250, yumurta: 170 }],
  ['sucuk', 450, 20, 2, 40, { dilim: 10 }],
  ['sosis', 300, 12, 3, 27, { adet: 40 }],
  ['yulaf', 370, 13, 60, 7, { kase: 50, porsiyon: 50, kasik: 10 }],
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
  ['pilav', 165, 3, 30, 3, { porsiyon: 200, tabak: 200, kase: 150, kasik: 20 }],
  ['makarna', 160, 5.5, 30, 2, { porsiyon: 200, tabak: 250 }],
  ['bulgur', 120, 4, 22, 2, { porsiyon: 200 }],
  ['tavuk gogus|tavuk gogsu', 165, 31, 0, 3.6, { porsiyon: 150 }],
  ['tavuk but|tavuk baget', 210, 26, 0, 11, { adet: 150 }],
  ['tavuk', 190, 27, 0, 8, { porsiyon: 150 }],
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
  ['mercimek corba|corba', 60, 3, 8, 2, { kase: 250 }],
  ['kuru fasulye|fasulye', 125, 7, 17, 3.5, { porsiyon: 250 }],
  ['nohut', 140, 8, 22, 3, { porsiyon: 200 }],
  ['dolma|sarma', 170, 3, 22, 8, { adet: 30, porsiyon: 150 }],
  ['karniyarik|musakka', 120, 5, 8, 8, { porsiyon: 250 }],
  ['manti', 190, 8, 25, 6, { porsiyon: 200 }],
  ['cacik', 50, 3, 4, 2.5, { kase: 150 }],
  ['salata', 45, 1, 4, 3, { porsiyon: 150, kase: 150, tabak: 200 }],
  ['sebze', 40, 2, 7, 0.5, { porsiyon: 150 }],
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
].map(([names, kcal, p, c, f, u]) => ({ names: names.split('|'), kcal, p, c, f, u }));

const GENERIC = { adet: null, dilim: 30, kase: 200, tabak: 250, bardak: 200, porsiyon: 150, kasik: 15, kupa: 250, avuc: 30, fincan: 60, kutu: 330, paket: 50, kare: 5, top: 60, olcek: 30 };
const UNIT_STEMS = [['adet', 'adet'], ['tane', 'adet'], ['dilim', 'dilim'], ['kase', 'kase'], ['tabak', 'tabak'], ['bardak', 'bardak'], ['porsiyon', 'porsiyon'],
  ['kasik', 'kasik'], ['kupa', 'kupa'], ['avuc', 'avuc'], ['fincan', 'fincan'], ['kutu', 'kutu'], ['paket', 'paket'], ['kare', 'kare'], ['top', 'top'], ['olcek', 'olcek']];
const WORDNUM = { yarim: .5, ceyrek: .25, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };

const norm = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .replace(/[^a-z0-9.,/\s]/g, ' ').replace(/\s+/g, ' ').trim();
const FOOD_INDEX = FOODS.flatMap(f => f.names.flatMap(n => (n.endsWith('k') ? [n, n.slice(0, -1) + 'g'] : [n])).map(n => ({ f, n, re: new RegExp('(^|\\s)' + n + (n.length <= 2 ? '(?=\\s|$)' : n.length <= 3 ? '(?:lar|ler|i|u|e|a|in|un|yi|yu|la|le)?(?=\\s|$)' : '')) }))).sort((a, b) => b.n.length - a.n.length);

function parseSegment(raw) {
  let s = ' ' + norm(raw) + ' ';
  // doğrudan kalori yazılmışsa (ör. "pizza 450 kcal")
  const k = s.match(/(\d+(?:[.,]\d+)?)\s*(?:kcal|kalori|cal)\b/);
  if (k) {
    const name = s.replace(k[0], ' ').replace(/\s+/g, ' ').trim() || raw.trim();
    return { raw: raw.trim(), grams: null, kcal: parseFloat(k[1].replace(',', '.')), p: 0, c: 0, f: 0, direct: true, name };
  }
  // özel birim ifadeleri
  let special = null;
  s = s.replace(/\b(cay|yemek|tatli|su) (kasig\w*|bardag\w*)/g, (_, a, b) => { special = a + ' ' + b.slice(0, 4); return ' ' + (b.startsWith('kas') ? 'kasik' : 'bardak') + ' '; });
  const eggy = /\byumurtal/.test(s);   // "3 yumurtalı omlet": 3 = yumurta sayısı
  const hit = (eggy && FOOD_INDEX.find(x => x.re.test(s) && x.f.names[0] !== 'yumurta' && x.f.u.yumurta)) || FOOD_INDEX.find(x => x.re.test(s));
  if (!hit) return null;
  const food = hit.f;
  let grams = null;
  const g = s.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|gram|ml|cl|kg|l|lt|litre)\b/);
  if (g) {
    const v = parseFloat(g[1].replace(',', '.')), mult = { cl: 10, kg: 1000, l: 1000, lt: 1000, litre: 1000 }[g[2]] || 1;
    grams = v * mult;
  } else {
    let q = null, m;
    if ((m = s.match(/(\d+)\s*\/\s*(\d+)/))) q = m[1] / m[2];
    else if ((m = s.match(/(\d+(?:[.,]\d+)?)/))) q = parseFloat(m[1].replace(',', '.'));
    if (q === null) for (const w of s.trim().split(' ')) if (w in WORDNUM) { q = WORDNUM[w]; break; }
    if (/\bbucuk/.test(s)) q = (q ?? 1) + .5;
    q = q ?? 1;
    let unit = (eggy && food.u.yumurta) ? 'yumurta' : null;
    if (!unit) for (const w of s.trim().split(' ')) { const u = UNIT_STEMS.find(([st]) => w.startsWith(st)); if (u) { unit = u[1]; break; } }
    const def = Object.keys(food.u)[0];
    if (!unit || unit === 'adet') unit = (unit === 'adet' && food.u.adet) ? 'adet' : (food.u[unit || def] ? (unit || def) : def);
    let per = food.u[unit] ?? GENERIC[unit] ?? food.u[def];
    if (special === 'cay kasi') per = 5; else if (special === 'tatl kasi') per = 10; else if (special === 'yemek kasi' || special === 'su kasi') per = food.u.kasik ?? 15;
    else if (special === 'cay bard') per = 100; else if (special === 'su bard' || special === 'yemek bard') per = 200;
    grams = q * per;
  }
  const r = grams / 100;
  return { raw: raw.trim(), grams, kcal: food.kcal * r, p: food.p * r, c: food.c * r, f: food.f * r, name: raw.trim() };
}

function parseFood(text) {
  const items = [], missing = [];
  for (const seg of text.split(/[,;\n+]| ve | ile /i).map(x => x.trim()).filter(Boolean)) {
    const r = parseSegment(seg);
    r ? items.push(r) : missing.push(seg);
  }
  return { items, missing };
}

/* Eksik besin grupları için: yemeğin ilk ismi -> grup */
const GROUP_OF = {};
[['nuts', 'badem ceviz findik fistik|fistik ezme'], ['fruit', 'elma muz portakal mandalina cilek uzum karpuz seftali armut kiraz avokado hurma'],
 ['veg', 'salata sebze cacik'], ['dairy', 'sut yogurt ayran kefir lor labne|beyaz peynir'], ['fish', 'somon|ton bal|balik'],
 ['legume', 'nohut|kuru fasulye|mercimek corba|humus']].forEach(([g, names]) => names.split(/[ |]/).forEach(n => { GROUP_OF[n] = g; }));
GROUP_OF['beyaz peynir'] = 'dairy'; GROUP_OF['kuru fasulye'] = 'legume'; GROUP_OF['mercimek corba'] = 'legume'; GROUP_OF['ton bal'] = 'fish'; GROUP_OF['fistik ezme'] = 'nuts';
