/* Gula dalam sendok teh (v0.5.1 langkah 6, fitur penelitian). */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../gula-sendok.js');

test('asumsi tertulis 1 sdt ≈ 4 g; varian A/B; bawaan gram', () => {
  assert.equal(S.GRAM_PER_SDT, 4);
  assert.equal(S.ASUMSI, '1 sdt ≈ 4 g');
  assert.deepEqual(S.VARIAN, ['gram', 'gram+sendok']);
  assert.equal(S.varianSah('aneh'), 'gram');
  assert.equal(S.varianSah(undefined), 'gram');
  assert.equal(S.varianSah('gram+sendok'), 'gram+sendok');
});
test('dibulatkan ke ½ sendok terdekat; tanpa pecahan lain', () => {
  const kasus = [[32, '≈ 8 sdt', 8], [16, '≈ 4 sdt', 4], [6, '≈ 1½ sdt', 1.5], [5, '≈ 1½ sdt', 1.5], [4.5, '≈ 1 sdt', 1], [7, '≈ 2 sdt', 2], [2, '≈ ½ sdt', 0.5], [1, '≈ ½ sdt', 0.5], [4.9, '≈ 1 sdt', 1], [13.1, '≈ 3½ sdt', 3.5]];
  for (const [g, teks, sdt] of kasus) {
    const r = S.hitung(g);
    assert.equal(r.teks, teks, `${g} g`); assert.equal(r.sdt, sdt, `${g} g`);
    assert.ok(Number.isInteger(r.sdt * 2), 'kelipatan ½');
  }
});
test('nilai kecil > 0 → "< ½ sdt", bukan 0; nol → 0 sdt; kosong → null', () => {
  assert.equal(S.hitung(0.5).teks, '< ½ sdt');
  assert.equal(S.hitung(0.9).teks, '< ½ sdt');
  assert.equal(S.hitung(0).teks, '0 sdt');
  assert.equal(S.hitung(0).penuh, 0);
  for (const v of [null, undefined, '', 'x', -1]) assert.equal(S.hitung(v), null);
});
test('nilai bertanda "<": "< … sdt", dibulatkan ke atas agar tetap batas atas', () => {
  assert.equal(S.hitung(1, { kurangDari: true }).teks, '< ½ sdt');
  assert.equal(S.hitung(2, { kurangDari: true }).teks, '< ½ sdt');
  assert.equal(S.hitung(2.2, { kurangDari: true }).teks, '< 1 sdt');
  assert.equal(S.hitung(5, { kurangDari: true }).teks, '< 1½ sdt');
  assert.equal(S.hitung(8, { kurangDari: true }).teks, '< 2 sdt');
  assert.ok(S.hitung(5, { kurangDari: true }).sdt * 4 >= 5, 'batas atas tidak mengecil');
});
test('ikon: penuh + setengah; dibatasi 20 ikon', () => {
  const r = S.hitung(6);
  assert.equal(r.penuh, 1); assert.equal(r.setengah, 1); assert.equal(r.lebih, 0);
  const besar = S.hitung(120); // 30 sdt
  assert.equal(besar.penuh, 20); assert.equal(besar.lebih, 10);
  assert.equal(S.teksSetengah(0.5), '½'); assert.equal(S.teksSetengah(12), '12');
});
