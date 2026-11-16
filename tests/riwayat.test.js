/* Riwayat "Terakhir dilihat" (v0.5.1 langkah 2). ID produk FIKTIF. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RW = require('../riwayat.js');

const t0 = new Date('2026-11-16T08:00:00Z');
test('catat: produk terbaru di depan, tanpa duplikat', () => {
  let d = RW.catat([], 'a', 'scan', t0);
  d = RW.catat(d, 'b', 'katalog', t0);
  d = RW.catat(d, 'a', 'katalog', t0);
  assert.deepEqual(d.map(x => x.productId), ['a', 'b']);
  assert.equal(d[0].via, 'katalog');
  assert.equal(d[0].at, t0.toISOString());
});
test('catat: maksimal 10, yang paling lama terbuang', () => {
  let d = [];
  for (let i = 1; i <= 12; i++) d = RW.catat(d, `p${i}`, 'scan', t0);
  assert.equal(d.length, 10);
  assert.equal(d[0].productId, 'p12');
  assert.equal(d[9].productId, 'p3');
});
test('catat tidak mengubah masukan; ID kosong diabaikan', () => {
  const awal = [{ productId: 'a', at: 'x', via: 'scan' }];
  const d = RW.catat(awal, '', 'scan', t0);
  assert.deepEqual(d, awal);
  RW.catat(awal, 'b', 'scan', t0);
  assert.equal(awal.length, 1);
});
test('bersihkan: data rusak diabaikan, asal tak dikenal → scan', () => {
  assert.deepEqual(RW.bersihkan('rusak'), []);
  const d = RW.bersihkan([null, { productId: 5 }, { productId: 'a', via: 'aneh' }, { productId: 'a' }]);
  assert.deepEqual(d, [{ productId: 'a', at: '', via: 'scan' }]);
});
test('yangAda: produk yang sudah tidak di katalog disembunyikan', () => {
  const d = [{ productId: 'a' }, { productId: 'hilang' }, { productId: 'b' }];
  assert.deepEqual(RW.yangAda(d, id => id !== 'hilang').map(x => x.productId), ['a', 'b']);
});
