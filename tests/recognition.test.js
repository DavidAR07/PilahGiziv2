// Jalankan: node --test tests/recognition.test.js
// Memakai vektor sintetis (bukan foto) untuk menguji logika kNN, keputusan, dan evaluasi.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const R = require(path.join(__dirname, '..', 'recognition.js'));

// Generator acak deterministik
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; }
const rand = rng(42);
const gauss = () => { const u = rand() || 1e-9, v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const randVec = () => R.normalize(Float32Array.from({ length: 1024 }, gauss));
const near = (c, noise) => R.normalize(Float32Array.from(c, x => x + noise * gauss()));

const centers = { A: randVec(), B: randVec(), C: randVec() };
const refs = [];
for (const [id, c] of Object.entries(centers)) for (const unitId of ['u1', 'u2']) for (let k = 0; k < 4; k++) refs.push({ productId: id, unitId, sessionId: 's1', vec: near(c, 0.025) });

test('encode/decode int8 menjaga arah vektor (cos > 0,999)', () => {
  const v = randVec(), back = R.decodeVector(R.encodeVector(v));
  assert.equal(back.length, 1024);
  assert.ok(R.dot(v, back) > 0.999);
});

test('skor produk = kemiripan tertinggi, urut menurun', () => {
  const ranked = R.scoreProducts(near(centers.B, 0.025), refs);
  assert.equal(ranked[0].productId, 'B');
  assert.equal(ranked.length, 3);
  assert.ok(ranked[0].score > ranked[1].score);
});

test('keputusan: diterima, skor rendah, ambigu, galeri kosong', () => {
  assert.equal(R.decide([{ productId: 'A', score: 0.9 }, { productId: 'B', score: 0.5 }], { tau: 0.7, margin: 0.05 }).accepted, true);
  assert.equal(R.decide([{ productId: 'A', score: 0.6 }, { productId: 'B', score: 0.2 }], { tau: 0.7, margin: 0.05 }).reason, 'low_score');
  assert.equal(R.decide([{ productId: 'A', score: 0.9 }, { productId: 'B', score: 0.88 }], { tau: 0.7, margin: 0.05 }).reason, 'ambiguous');
  assert.equal(R.decide([], { tau: 0.7, margin: 0.05 }).reason, 'no_gallery');
  // satu produk saja: margin otomatis terpenuhi, penolakan hanya lewat tau
  assert.equal(R.decide([{ productId: 'A', score: 0.9 }], { tau: 0.7, margin: 0.05 }).accepted, true);
});

test('produk asing (vektor acak) ditolak oleh tau yang wajar', () => {
  const ranked = R.scoreProducts(randVec(), refs);
  assert.ok(ranked[0].score < 0.3);
  assert.equal(R.decide(ranked, { tau: 0.6, margin: 0 }).accepted, false);
});

test('validasi silang memakai leave-one-unit-out (tanpa kebocoran)', () => {
  const cv = R.crossValidate(refs, [{ vec: randVec() }, { vec: randVec() }]);
  assert.deepEqual(cv.strategies, { A: 'unit', B: 'unit', C: 'unit' });
  assert.equal(cv.n, refs.length);
  assert.equal(cv.top1, 1);
  assert.equal(cv.nUnknown, 2);
});

test('strategi turun ke sesi lalu ke satu foto', () => {
  const r2 = [{ productId: 'X', unitId: 'u1', sessionId: 's1' }, { productId: 'X', unitId: 'u1', sessionId: 's2' }, { productId: 'Y', unitId: 'u1', sessionId: 's1' }];
  assert.equal(R.splitStrategy(r2, 'X'), 'session');
  assert.equal(R.splitStrategy(r2, 'Y'), 'image');
});

test('kebocoran dicegah: produk dengan satu kemasan fisik tidak bisa dicocokkan dengan dirinya sendiri', () => {
  // Produk D hanya punya 1 kemasan & 2 sesi → leave-one-session-out
  const d = randVec();
  const r = [...refs, { productId: 'D', unitId: 'u1', sessionId: 's1', vec: near(d, 0.02) }, { productId: 'D', unitId: 'u1', sessionId: 's2', vec: near(d, 0.02) }];
  const cv = R.crossValidate(r);
  assert.equal(cv.strategies.D, 'session');
  const dq = cv.known.filter(k => k.truth === 'D');
  assert.equal(dq.length, 2);
  assert.ok(dq.every(k => k.top1 === 'D')); // ditemukan lewat sesi lain, bukan dirinya
});

test('saran ambang memenuhi batas kesalahan dan salah terima produk asing', () => {
  const unknowns = Array.from({ length: 20 }, () => ({ vec: randVec() }));
  const cv = R.crossValidate(refs, unknowns);
  const s = R.suggestThresholds(cv, { maxError: 0.02, maxUnknownFA: 0.05 });
  assert.equal(s.ok, true);
  assert.ok(s.best.errorAmongAccepted <= 0.02);
  assert.ok(s.best.unknownFalseAccept <= 0.05);
  assert.equal(s.best.coverage, 1);
  assert.ok(s.warnings.some(w => w.includes('foto')));
});

test('margin pengaman: ambang menjauh dari skor produk asing tertinggi', () => {
  const cv = { n: 3, nUnknown: 1, strategies: { A: 'unit' }, known: [
    { truth: 'A', top1: 'A', s1: 0.9, s2: 0.1 }, { truth: 'A', top1: 'A', s1: 0.72, s2: 0.1 }, { truth: 'A', top1: 'A', s1: 0.66, s2: 0.1 }],
    unknown: [{ s1: 0.70, s2: 0.1 }] };
  const tight = R.suggestThresholds(cv, { maxUnknownFA: 0, unknownBuffer: 0 });
  const safe = R.suggestThresholds(cv, { maxUnknownFA: 0, unknownBuffer: 0.03 });
  // Tanpa pengaman: τ boleh tepat di atas 0,70 → 2 dari 3 foto diterima.
  assert.ok(tight.best.tau > 0.70 && tight.best.tau < 0.73);
  assert.equal(tight.best.accepted, 2);
  // Dengan pengaman 0,03: τ harus ≥ 0,74 → foto 0,72 ikut ditolak.
  assert.ok(safe.best.tau >= 0.74);
  assert.equal(safe.best.accepted, 1);
  // Untuk cakupan yang sama dipilih τ tertinggi (lebih aman).
  assert.equal(safe.best.tau, 0.9);
});

test('operatingPoint menghitung cakupan & kesalahan', () => {
  const cv = { n: 4, nUnknown: 2, known: [
    { truth: 'A', top1: 'A', s1: 0.9, s2: 0.3 }, { truth: 'A', top1: 'B', s1: 0.85, s2: 0.8 },
    { truth: 'B', top1: 'B', s1: 0.5, s2: 0.2 }, { truth: 'B', top1: 'A', s1: 0.95, s2: 0.1 }],
    unknown: [{ s1: 0.7, s2: 0.1 }, { s1: 0.3, s2: 0.2 }] };
  const p = R.operatingPoint(cv, 0.8, 0.1);
  assert.equal(p.accepted, 2);
  assert.equal(p.coverage, 0.5);
  assert.equal(p.errorAmongAccepted, 0.5);
  assert.equal(p.unknownFalseAccept, 0);
});

test('serialisasi galeri bolak-balik & validasi model', () => {
  const g = { ...R.emptyGallery('abc'), references: refs.slice(0, 2).map(r => ({ ...r })), unknowns: [{ vec: randVec() }] };
  const json = JSON.parse(JSON.stringify(R.serializeGallery(g)));
  assert.ok(!('vec' in json.references[0]));
  const back = R.parseGallery(json, { productIds: ['A'] });
  assert.equal(back.references.length, 2);
  assert.ok(R.dot(back.references[0].vec, refs[0].vec) > 0.999);
  assert.deepEqual(back.missingProducts, []);
  assert.throws(() => R.parseGallery({ ...json, modelId: 'lain' }), /model lain/);
  assert.throws(() => R.parseGallery({ foo: 1 }), /Bukan file galeri/);
  assert.deepEqual(R.parseGallery(json, { productIds: ['Z'] }).missingProducts, ['A']);
});

test('ringkasan galeri per produk', () => {
  const s = R.gallerySummary({ references: refs });
  assert.deepEqual(s.A, { count: 8, units: 2, sessions: 1 });
});

test('kurva risk–coverage berakhir di cakupan 100%', () => {
  const cv = R.crossValidate(refs);
  const rc = R.riskCoverage(cv);
  assert.equal(rc.at(-1).coverage, 1);
  assert.equal(rc.at(-1).risk, 0);
});
