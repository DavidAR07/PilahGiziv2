// Jalankan: node --test tests/
// Nilai harapan dihitung manual dari fixture simulasi v0.4.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const N = require(path.join(__dirname, '..', 'nutrition.js'));
const { products } = require('./fixtures/katalog-v04-fiktif.json');
const P = id => products.find(p => p.id === id);
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test('per 100 ml dan per kemasan: Teh Lemon 16 g/175 ml, isi 350 ml', () => {
  close(N.per100(P('demo-teh-lemon'), 'sugar'), 16 / 175 * 100);
  assert.equal(N.perPackage(P('demo-teh-lemon'), 'sugar'), 32);
});

test('ukuran sajian berbeda tetap dinormalisasi: biskuit 120 g', () => {
  assert.equal(N.perPackage(P('demo-biskuit-gandum'), 'sugar'), 24); // 6 g × 120/30
  assert.equal(N.perPackage(P('demo-biskuit-oat'), 'sugar'), 12);    // 4 g × 120/40
  close(N.per100(P('demo-biskuit-gandum'), 'sugar'), 20);
  close(N.per100(P('demo-biskuit-oat'), 'sugar'), 10);
});

test('konsumsi setengah sajian: 87,5 ml Teh Lemon = 8 g gula', () => {
  assert.equal(N.forAmount(P('demo-teh-lemon'), 'sugar', 87.5), 8);
});

test('null tetap null di semua basis', () => {
  const air = P('demo-air-mineral');
  for (const fn of ['perServing', 'per100', 'perPackage']) assert.equal(N[fn](air, 'satFat'), null);
  assert.equal(N.forAmount(air, 'protein', 300), null);
  assert.equal(N.perPackage(air, 'sugar'), 0); // 0 tercatat tetap 0, bukan null
});

test('satuan sajian ≠ satuan kemasan → tidak dihitung', () => {
  const bad = { ...P('demo-teh-lemon'), servingUnit: 'g' };
  assert.equal(N.per100(bad, 'sugar'), null);
  assert.equal(N.perPackage(bad, 'sugar'), null);
  assert.equal(N.servingsInPackage(bad), null);
});

test('alternatif gula untuk Teh Lemon adalah Teh Hijau', () => {
  const r = N.alternatives(P('demo-teh-lemon'), products, 'sugar');
  assert.deepEqual(r.lower.map(x => x.product.id), ['demo-teh-hijau']);
  assert.equal(r.lower[0].cmp.pct, 100);
});

test('selisih di bawah ambang dianggap setara (natrium teh 11,4 vs 8,6 mg/100 ml)', () => {
  const c = N.compare(P('demo-teh-lemon'), P('demo-teh-hijau'), 'sodium');
  assert.equal(c.status, 'similar');
  assert.equal(c.pct, null);
  assert.equal(N.alternatives(P('demo-teh-lemon'), products, 'sodium').lower.length, 0);
});

test('trade-off keripik: natrium lebih rendah, karbohidrat lebih tinggi', () => {
  const base = P('demo-keripik-kentang'), cand = P('demo-keripik-panggang');
  assert.equal(N.compare(base, cand, 'sodium').status, 'lower');
  close(N.compare(base, cand, 'sodium').pct, (800 - 450) / 800 * 100);
  assert.equal(N.compare(base, cand, 'carbs').status, 'higher');
});

test('nilai acuan 0 tidak menghasilkan persentase', () => {
  const c = N.compare(P('demo-teh-hijau'), P('demo-teh-lemon'), 'sugar');
  assert.equal(c.status, 'higher');
  assert.equal(c.pct, null);
});

test('mi instan tidak punya pembanding seukuran', () => {
  assert.equal(N.comparableProducts(P('demo-mi-instan'), products).length, 0);
});

test('keranjang: total, kuantitas, dan data hilang', () => {
  const r = N.basketTotals({ 'demo-biskuit-gandum': 2, 'demo-air-mineral': 1, 'tidak-ada': 3 }, products);
  assert.equal(r.count, 3);
  assert.equal(r.totals.sugar, 48);
  assert.equal(r.totals.satFat, null);
  assert.deepEqual(r.missing.satFat, ['Air Mineral']);
});

test('nama tampilan menyertakan merek tanpa menggandakan awalan merek', () => {
  assert.equal(N.productDisplayName({ brand: 'ABC', name: 'Minuman Buah', variant: 'Mangga' }), 'ABC Minuman Buah Mangga');
  assert.equal(N.productDisplayName({ brand: 'Buavita', name: 'Buavita', variant: 'Mangga' }), 'Buavita Mangga');
  assert.equal(N.productDisplayName({ brand: ' Diamond ', name: 'diamond Milk', variant: 'Cokelat' }), 'diamond Milk Cokelat');
  assert.equal(N.productDisplayName({ brand: 'ABC', name: 'ABCD', variant: '' }), 'ABC ABCD');
});

test('catatan konsumsi menyimpan snapshot yang tidak ikut berubah', () => {
  const p = JSON.parse(JSON.stringify(P('demo-teh-lemon')));
  const e = N.makeConsumptionEntry(p, 175, '2026-11-06');
  p.nutrients.sugar = 99;
  assert.equal(e.nutrients.sugar, 16);
  assert.equal(e.catalogSnapshot.nutrients.sugar, 16);
  assert.equal(N.makeConsumptionEntry(p, 0, '2026-11-06'), null);
  assert.equal(N.makeConsumptionEntry(p, 10, 'kemarin'), null);
});

test('total harian: kosong → 0, ada null → null', () => {
  assert.equal(N.dailyTotals([]).sugar, 0);
  const a = N.makeConsumptionEntry(P('demo-teh-lemon'), 350, '2026-11-06');
  const b = N.makeConsumptionEntry(P('demo-air-mineral'), 600, '2026-11-06');
  const t = N.dailyTotals([a, b]);
  assert.equal(t.sugar, 32);
  assert.equal(t.protein, null);
});

test('acuan harian Permenkes 30/2013: 32 g gula = 64% dari 50 g', () => {
  assert.equal(N.referenceShare('sugar', 32), 64);
  assert.equal(N.referenceShare('protein', 10), null);
  assert.equal(N.referenceShare('sugar', null), null);
});

test('jumlah sajian tidak konsisten terdeteksi', () => {
  assert.equal(N.servingsMismatch(P('demo-teh-lemon')), false);
  assert.equal(N.servingsMismatch({ ...P('demo-teh-lemon'), servingsPerPackage: 3 }), true);
});

test('jejak hitung: 16 g per sajian × 2 sajian = 32 g (Teh Lemon, 1 kemasan 350 ml)', () => {
  const t = N.trace(P('demo-teh-lemon'), 'sugar', 350);
  assert.equal(t.ok, true);
  assert.equal(t.perSajian, 16);
  assert.equal(t.ukuranSajian, 175);
  close(t.faktor, 2);
  close(t.hasil, 32);
  close(t.hasil, N.forAmount(P('demo-teh-lemon'), 'sugar', 350));
});

test('jejak hitung: nilai kosong tidak dihitung; nilai "<" tetap batas atas', () => {
  const air = P('demo-air-mineral');
  assert.deepEqual(N.trace(air, 'protein', 600), { ok: false, alasan: 'tidak_tercantum' });
  const t = N.trace(air, 'protein', 1200, 1);   // FIKTIF: label "<1 g" per 600 ml
  assert.equal(t.kurangDari, true);
  close(t.hasil, 2);
  assert.equal(N.trace({ ...air, servingSize: 0 }, 'sugar', 600).alasan, 'ukuran_tidak_sah');
  assert.equal(N.trace(air, 'sugar', null).alasan, 'jumlah_tidak_sah');
});
