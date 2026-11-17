/* Bantuan UX murni (v0.5.2): hapus + urungkan, teks progres unduhan. Data FIKTIF. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const UX = require('../ux-bantu.js');

const daftar = [{ id: 'a', n: 1 }, { id: 'b', n: 2 }, { id: 'c', n: 3 }];

test('hapus: entri hilang dari salinan, daftar asli tidak berubah; id tidak ada → null', () => {
  const r = UX.hapus(daftar, 'b');
  assert.deepEqual(r.daftar.map(x => x.id), ['a', 'c']);
  assert.deepEqual(r.terhapus, { index: 1, item: { id: 'b', n: 2 } });
  assert.equal(daftar.length, 3, 'tidak memutasi');
  assert.equal(UX.hapus(daftar, 'x'), null);
  assert.equal(UX.hapus(null, 'a'), null);
  assert.deepEqual(UX.hapus([null, { id: 'a' }], 'a').daftar, [null], 'entri rusak dibiarkan');
});

test('urungkan: kembali ke posisi semula; dua kali tidak menggandakan; posisi dibatasi panjang daftar', () => {
  const r = UX.hapus(daftar, 'b');
  const balik = UX.urungkan(r.daftar, r.terhapus);
  assert.deepEqual(balik, daftar);
  assert.equal(UX.urungkan(balik, r.terhapus), balik, 'sudah ada → tidak diubah');
  // Setelah entri lain juga dihapus, posisi lama melebihi panjang → ditaruh di akhir.
  const r2 = UX.hapus(daftar, 'c');
  const sisa = UX.hapus(r2.daftar, 'b').daftar;
  assert.deepEqual(UX.urungkan(sisa, r2.terhapus).map(x => x.id), ['a', 'c']);
  // Entri baru ditambahkan setelah penghapusan tetap ada.
  assert.deepEqual(UX.urungkan([...r.daftar, { id: 'd' }], r.terhapus).map(x => x.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(UX.urungkan(r.daftar, null), r.daftar);
  assert.deepEqual(UX.urungkan(undefined, r.terhapus).map(x => x.id), ['b']);
});

test('persen & teksProgres: tidak 100% sebelum selesai, tidak melebihi total, format id-ID', () => {
  assert.equal(UX.persen(0, 100), 0);
  assert.equal(UX.persen(50, 100), 50);
  assert.equal(UX.persen(100, 100), 99, 'selesai ditandai terpisah');
  assert.equal(UX.persen(150, 100), 99, 'unduhan terkompresi bisa melebihi perkiraan');
  assert.equal(UX.persen(100, 100, true), 100);
  assert.equal(UX.persen(10, 0), 0);
  assert.equal(UX.persen(-5, 100), 0);
  const MB = 1024 * 1024;
  assert.equal(UX.teksProgres(6.2 * MB, 17.3 * MB), '6,2 dari 17,3 MB · 35%');
  assert.equal(UX.teksProgres(20 * MB, 17.3 * MB), '17,3 dari 17,3 MB · 99%');
  assert.equal(UX.teksProgres(3 * MB, 0), '3,0 MB diunduh');
  assert.equal(UX.teksProgres(undefined, 10 * MB), '0,0 dari 10,0 MB · 0%');
});
