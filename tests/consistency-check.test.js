/* Unit test cek konsistensi (consistency-check.js).
   Jalankan: node --test tests/consistency-check.test.js
   Kasus dasar = tests/fixtures/katalog_fiktif.json (FIKTIF). Angka di test ini rekaan. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const C = require('../consistency-check.js');

const FIKTIF = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/katalog_fiktif.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/contoh_label_asli/contoh_label_asli.v2.json'), 'utf8'));
const fiktif = () => structuredClone(FIKTIF.produk[0]);
const kode = (p, tingkat) => C.cekProduk(p).hasil.filter(x => x.tingkat === tingkat).map(x => x.kode);
const nilai = (n, satuan, kualifier = '=') => ({ nilai: n, satuan, kualifier });

test('FIKTIF dasar: tidak ada galat atau peringatan', () => {
  assert.deepEqual(kode(fiktif(), 'galat'), []);
  assert.deepEqual(kode(fiktif(), 'peringatan'), []);
});

test('gizi null → info, bukan galat', () => {
  const p = fiktif(); p.gizi = null;
  assert.deepEqual(C.cekProduk(p).hasil.map(x => [x.tingkat, x.kode]), [['info', 'TANPA_GIZI']]);
});

test('energi vs makro: selisih > 15% → peringatan; ≤ 15% → ok', () => {
  const p = fiktif(); const t = p.gizi[0];
  t.nilai.fat = nilai(2, 'g'); t.nilai.protein = nilai(2, 'g'); t.nilai.carbs = nilai(25, 'g'); t.nilai.energy = nilai(126, 'kkal');
  assert.ok(C.cekProduk(p).hasil.some(x => x.kode === 'ENERGI_MAKRO' && x.tingkat === 'ok'));
  t.nilai.energy = nilai(200, 'kkal');
  assert.ok(kode(p, 'peringatan').includes('ENERGI_MAKRO'));
});

test('nilai "<" tidak dibandingkan sebagai angka pasti → info', () => {
  const p = fiktif();   // FIKTIF punya lemak "<1 g" dan protein "<1 g"
  const r = C.cekProduk(p).hasil.filter(x => x.tabel === 'gizi[0]');
  assert.ok(r.some(x => x.kode === 'ENERGI_MAKRO' && x.tingkat === 'info'));
  assert.ok(!r.some(x => x.kode === 'ENERGI_MAKRO' && x.tingkat !== 'info'));
});

test('bagian > keseluruhan → galat (gula > karbohidrat, lemak jenuh > lemak, gula tambahan > gula)', () => {
  const p = fiktif(); const t = p.gizi[0];
  t.nilai.sugar = nilai(30, 'g');
  t.nilai.fat = nilai(2, 'g'); t.nilai.satFat = nilai(3, 'g');
  t.nilai.addedSugar = nilai(31, 'g');
  const g = C.cekProduk(p).hasil.filter(x => x.tingkat === 'galat').map(x => x.pesan);
  assert.equal(g.length, 3, g.join(' | '));
});

test('natrium vs garam × 400: selisih > 20% → galat', () => {
  const p = fiktif(); p.gizi[0].nilai.salt = nilai(0.25, 'g');   // harap 100 mg, tercatat 95 → ok
  assert.ok(C.cekProduk(p).hasil.some(x => x.kode === 'NATRIUM_GARAM' && x.tingkat === 'ok'));
  p.gizi[0].nilai.salt = nilai(1, 'g');                            // harap 400 mg → galat
  assert.ok(kode(p, 'galat').includes('NATRIUM_GARAM'));
});

test('gula tambahan 0 g padahal ada bahan kelompok gula → galat', () => {
  const p = fiktif(); p.gizi[0].nilai.addedSugar = nilai(0, 'g');
  assert.ok(kode(p, 'galat').includes('GULA_TAMBAHAN_NOL'));
  const q = fiktif(); q.gizi[0].nilai.addedSugar = nilai(0, 'g'); q.lapis2 = null;
  assert.ok(!kode(q, 'galat').includes('GULA_TAMBAHAN_NOL'), 'tanpa lapis 2 tidak menebak');
});

test('basis tidak_jelas → peringatan; takaran g untuk minuman ml → peringatan', () => {
  const p = fiktif(); p.gizi[1].basis = 'tidak_jelas';
  assert.ok(kode(p, 'peringatan').includes('BASIS_TIDAK_JELAS'));
  const q = fiktif(); q.isi_bersih = { nilai: 300, satuan: 'ml' };
  assert.ok(kode(q, 'peringatan').includes('TAKARAN_MINUMAN'));
});

test('%AKG: cocok → ok; selisih > 2 poin → peringatan; acuan lain → info', () => {
  const p = fiktif();   // natrium 95 mg → 6,3% (tercetak 6) ; karbo 28 g → 8,6% (tercetak 9)
  const akg = C.cekProduk(p).hasil.filter(x => x.kode === 'AKG');
  assert.ok(akg.length >= 2 && akg.every(x => x.tingkat === 'ok'));
  p.gizi[0].nilai.sodium.akg.nilai = 20;
  assert.ok(kode(p, 'peringatan').includes('AKG'));
  p.gizi[0].acuan_akg_kkal = 2000;
  assert.ok(kode(p, 'info').includes('AKG_ACUAN'));
});

test('tidak mengubah data masukan', () => {
  const p = fiktif(); const salinan = structuredClone(p);
  C.cekProduk(p);
  assert.deepEqual(p, salinan);
});

test('contoh label v2: temuan sama dengan rancangan lama (2 galat) dan tercatat per produk', () => {
  const galat = [], peringatan = [];
  for (const p of V2.produk) for (const x of C.cekProduk(p).hasil) {
    if (x.tingkat === 'galat') galat.push(`${p.id}:${x.kode}`);
    if (x.tingkat === 'peringatan') peringatan.push(`${p.id}:${x.kode}`);
  }
  assert.deepEqual(galat.sort(), ['real-indomie-mi-goreng-85g:NATRIUM_GARAM', 'real-oreo-123g:GULA_TAMBAHAN_NOL']);
  assert.deepEqual(peringatan.sort(), ['real-nu-green-tea-madu-450ml:TAKARAN_MINUMAN', 'real-white-koffie-luwak-20g:BASIS_TIDAK_JELAS', 'real-white-koffie-luwak-20g:ENERGI_MAKRO']);
});
