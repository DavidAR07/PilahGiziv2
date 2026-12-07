/* Isi gambar "Bagikan perbandingan" (v0.5.1 langkah 5). Produk FIKTIF. Penggambaran canvas diuji di browser. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../nutrition.js');
const S = require('../bagikan.js');

const a = { id: 'a', brand: 'FIKTIF', name: 'Teh A', variant: 'Manis', packageSize: 350, packageUnit: 'ml', servingSize: 175, servingUnit: 'ml', nutrients: { energy: 70, sugar: 16, sodium: 20, satFat: 0, carbs: 17, protein: 0 }, status: 'demo' };
const b = { id: 'b', brand: 'FIKTIF', name: 'Teh B', variant: 'Tawar', packageSize: 500, packageUnit: 'ml', servingSize: 250, servingUnit: 'ml', nutrients: { energy: 2, sugar: 0, sodium: 15, satFat: null, carbs: 0.5, protein: 0 }, status: 'verified' };
const teksNilai = (v, k) => (v === null ? '—' : `${v} ${N.NUTRIENTS[k].unit}`);

test('isi: nama dua produk, nilai sorot & nutrien lain per kemasan, catatan wajib, tanggal', () => {
  const isi = S.isiPerbandingan(a, b, 'sugar', N, teksNilai, '16 November 2026');
  assert.deepEqual(isi.produk.map(p => p.nama), ['FIKTIF Teh A Manis', 'FIKTIF Teh B Tawar']);
  assert.equal(isi.sorot.label, 'Gula total');
  assert.equal(isi.sorot.a, '32 g'); assert.equal(isi.sorot.b, '0 g');
  assert.equal(isi.lain.length, N.KEYS.length - 1);
  assert.ok(!isi.lain.some(r => r.key === 'sugar'));
  assert.equal(isi.lain.find(r => r.key === 'satFat').b, '—', 'kosong tetap —, bukan 0');
  assert.equal(isi.catatan, 'Data dari label kemasan · bukan penilaian kesehatan');
  assert.equal(isi.tanggal, '16 November 2026');
  assert.ok(isi.catatanLain.includes('— = tidak tercantum di label, bukan nol.'));
  assert.ok(isi.catatanLain.some(c => /Isi kemasan berbeda/.test(c)));
  assert.match(isi.status, /simulasi/);
});
test('isi tidak memuat data pribadi; tanpa produk → null', () => {
  const isi = S.isiPerbandingan(a, b, 'sodium', N, teksNilai, 'x');
  assert.ok(!/consumption|belanja|riwayat/.test(JSON.stringify(isi)));
  assert.equal(S.isiPerbandingan(a, null, 'sugar', N, teksNilai, 'x'), null);
});
test('status: semua terverifikasi → tanpa peringatan; ada yang belum → peringatan', () => {
  assert.equal(S.isiPerbandingan({ ...a, status: 'verified' }, b, 'sugar', N, teksNilai, 'x').status, '');
  assert.match(S.isiPerbandingan({ ...a, status: 'unverified' }, b, 'sugar', N, teksNilai, 'x').status, /belum diverifikasi/);
});
test('bungkus: tiap baris ≤ lebar maks; kata kepanjangan dipotong', () => {
  const ukur = s => s.length * 10;
  const r = S.bungkus('Data dari label kemasan bukan penilaian kesehatan', 120, ukur);
  assert.ok(r.every(l => ukur(l) <= 120)); assert.equal(r.join(' '), 'Data dari label kemasan bukan penilaian kesehatan');
  const p = S.bungkus('Supercalifragilistik', 50, ukur);
  assert.ok(p.every(l => ukur(l) <= 50)); assert.equal(p.join(''), 'Supercalifragilistik');
  assert.deepEqual(S.bungkus('', 50, ukur), ['']);
});
test('nama berkas & lebar gambar', () => {
  assert.equal(S.namaBerkas('2026-11-16'), 'pilahgizi-perbandingan-2026-11-16.png');
  assert.equal(S.LEBAR, 1080);
});
