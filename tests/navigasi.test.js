/* Navigasi murni (v0.5.2): hash, subhalaman, induk, rantai link langsung, tombol Kembali. ID produk FIKTIF. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const NAV = require('../navigasi.js');

test('bacaHash/hashDari: bolak-balik, ID dengan karakter khusus, hash tak dikenal → scan', () => {
  assert.deepEqual(NAV.bacaHash('#product/demo-teh'), { page: 'product', productId: 'demo-teh' });
  assert.deepEqual(NAV.bacaHash('#product/a%2Fb%20c'), { page: 'product', productId: 'a/b c' });
  assert.equal(NAV.hashDari({ page: 'product', productId: 'a/b c' }), '#product/a%2Fb%20c');
  assert.deepEqual(NAV.bacaHash(NAV.hashDari({ page: 'product', productId: 'x y' })), { page: 'product', productId: 'x y' });
  assert.deepEqual(NAV.bacaHash('#compare'), { page: 'compare' });
  assert.deepEqual(NAV.bacaHash('#research'), { page: 'research' });
  assert.deepEqual(NAV.bacaHash(''), { page: 'scan' });
  assert.deepEqual(NAV.bacaHash('#tidak-ada'), { page: 'scan' });
  assert.deepEqual(NAV.bacaHash('#product/'), { page: 'scan' }, 'produk tanpa ID → scan');
  assert.deepEqual(NAV.bacaHash('#product/%E0%A4%A'), { page: 'scan' }, 'percent-encoding rusak → scan, tidak melempar');
  assert.deepEqual(NAV.bacaHash(undefined), { page: 'scan' });
});

test('adalahSubhalaman: produk, mode peneliti, pengaturan, dan Bandingkan dari produk; tab utama bukan', () => {
  for (const page of ['scan', 'catalog', 'compare', 'basket', 'daily']) assert.equal(NAV.adalahSubhalaman({ page }), false, page);
  assert.equal(NAV.adalahSubhalaman({ page: 'product', productId: 'p' }), true);
  assert.equal(NAV.adalahSubhalaman({ page: 'research' }), true);
  assert.equal(NAV.adalahSubhalaman({ page: 'settings' }), true);
  assert.equal(NAV.adalahSubhalaman({ page: 'compare', dari: 'p' }), true, 'Bandingkan dari produk');
});

test('tautan produk memulihkan porsi tanpa merusak ID atau menerima angka tidak sah', () => {
  const lok = { page: 'product', productId: 'a/b ?porsi=', portion: { mode: 'custom', custom: '125.5' } };
  assert.deepEqual(NAV.bacaHash(NAV.hashDari(lok)), lok);
  assert.deepEqual(NAV.rencanaAwal(null, lok).isi.at(-1).portion, lok.portion);
  assert.deepEqual(NAV.bacaHash('#product/abc?porsi=half').portion, { mode: 'half', custom: '' });
  for (const v of ['custom:Infinity', 'custom:0', 'custom:-1', 'tidak-ada']) {
    assert.deepEqual(NAV.bacaHash(`#product/abc?porsi=${v}`), { page: 'product', productId: 'abc' });
  }
});

test('pemindai pembanding menyimpan produk asal; Metodologi berada di bawah Pengaturan', () => {
  const lok = { page: 'scan-bandingkan', dari: 'demo/a' };
  assert.deepEqual(NAV.bacaHash(NAV.hashDari(lok)), lok);
  assert.equal(NAV.sah(NAV.entri(lok, 3)), true);
  assert.deepEqual(NAV.induk(lok), { page: 'product', productId: 'demo/a' });
  assert.deepEqual(NAV.bacaHash('#scan-bandingkan'), { page: 'scan' });
  assert.equal(NAV.adalahSubhalaman(lok), true);
  assert.deepEqual(NAV.induk({ page: 'metodologi' }), { page: 'settings' });
});

test('induk & rantaiInduk: link langsung tidak membawa keluar situs', () => {
  assert.equal(NAV.induk({ page: 'scan' }), null);
  assert.deepEqual(NAV.induk({ page: 'product', productId: 'p' }), { page: 'catalog' });
  assert.deepEqual(NAV.induk({ page: 'research' }), { page: 'settings' });
  assert.deepEqual(NAV.induk({ page: 'compare', dari: 'p' }), { page: 'product', productId: 'p' });
  assert.deepEqual(NAV.induk({ page: 'compare' }), { page: 'scan' });
  assert.deepEqual(NAV.rantaiInduk({ page: 'product', productId: 'p' }), [{ page: 'scan' }, { page: 'catalog' }]);
  assert.deepEqual(NAV.rantaiInduk({ page: 'research' }), [{ page: 'scan' }, { page: 'settings' }]);
  assert.deepEqual(NAV.rantaiInduk({ page: 'compare', dari: 'p' }), [{ page: 'scan' }, { page: 'catalog' }, { page: 'product', productId: 'p' }]);
  assert.deepEqual(NAV.rantaiInduk({ page: 'daily' }), [{ page: 'scan' }]);
  assert.deepEqual(NAV.rantaiInduk({ page: 'scan' }), []);
});

test('entri & sah: field kosong tidak ikut; entri rusak ditolak', () => {
  const e = NAV.entri({ page: 'product', productId: 'p' }, 3, { portion: { mode: 'custom', custom: '120' }, scroll: 480, lembar: false, lipat: undefined });
  assert.deepEqual(e, { pg: 1, idx: 3, page: 'product', productId: 'p', portion: { mode: 'custom', custom: '120' }, scroll: 480 });
  assert.equal(NAV.sah(e), true);
  assert.deepEqual(NAV.entri({ page: 'compare', dari: 'p' }, 1), { pg: 1, idx: 1, page: 'compare', dari: 'p' });
  assert.equal(NAV.entri({ page: 'scan' }, -2).idx, 0);
  for (const rusak of [null, undefined, 'x', {}, { pg: 2, idx: 0, page: 'scan' }, { pg: 1, idx: -1, page: 'scan' }, { pg: 1, idx: 0.5, page: 'scan' },
    { pg: 1, idx: 0, page: 'lain' }, { pg: 1, idx: 0, page: 'product' }, { pg: 1, idx: 0, page: 'product', productId: '' }]) assert.equal(NAV.sah(rusak), false, JSON.stringify(rusak));
});

test('tujuanKembali: mundur bila masih di situs (idx > 0), selain itu ganti ke induk', () => {
  const lok = { page: 'product', productId: 'p' };
  assert.deepEqual(NAV.tujuanKembali(NAV.entri(lok, 2), lok), { jenis: 'mundur' });
  assert.deepEqual(NAV.tujuanKembali(NAV.entri(lok, 0), lok), { jenis: 'ganti', ke: { page: 'catalog' } });
  assert.deepEqual(NAV.tujuanKembali(null, lok), { jenis: 'ganti', ke: { page: 'catalog' } }, 'tanpa state (browser lama) → induk');
  assert.deepEqual(NAV.tujuanKembali(null, { page: 'compare', dari: 'p' }), { jenis: 'ganti', ke: { page: 'product', productId: 'p' } });
  assert.deepEqual(NAV.tujuanKembali(NAV.entri({ page: 'scan' }, 0), { page: 'scan' }), { jenis: 'diam' });
});

test('rencanaAwal: muat ulang memulihkan entri; link langsung mengisi rantai induk dengan idx berurutan', () => {
  const lok = { page: 'product', productId: 'p' };
  const lama = NAV.entri(lok, 4, { portion: { mode: 'half', custom: '' }, scroll: 900 });
  assert.deepEqual(NAV.rencanaAwal(lama, lok), { pulihkan: lama });
  const r = NAV.rencanaAwal(null, lok);
  assert.deepEqual(r.isi.map(e => [e.idx, e.page, e.productId]), [[0, 'scan', undefined], [1, 'catalog', undefined], [2, 'product', 'p']]);
  assert.ok(r.isi.every(NAV.sah));
  // State milik halaman lain (hash diubah manual sebelum muat ulang) tidak dipakai.
  assert.ok(NAV.rencanaAwal(NAV.entri({ page: 'daily' }, 2), lok).isi);
  // Scan langsung: satu entri saja.
  assert.deepEqual(NAV.rencanaAwal(null, { page: 'scan' }).isi, [NAV.entri({ page: 'scan' }, 0)]);
  // Muat ulang saat lembar terbuka: lembar tidak ikut dipulihkan.
  const p = NAV.rencanaAwal({ ...NAV.entri({ page: 'daily' }, 3), lembar: true }, { page: 'daily' }).pulihkan;
  assert.equal(p.lembar, undefined); assert.equal(p.idx, 3);
});

test('samaLokasi: produk & asal Bandingkan dibedakan', () => {
  assert.equal(NAV.samaLokasi({ page: 'product', productId: 'a' }, { page: 'product', productId: 'a' }), true);
  assert.equal(NAV.samaLokasi({ page: 'product', productId: 'a' }, { page: 'product', productId: 'b' }), false);
  assert.equal(NAV.samaLokasi({ page: 'compare', dari: 'a' }, { page: 'compare' }), false);
  assert.equal(NAV.samaLokasi({ page: 'catalog' }, { page: 'catalog' }), true);
  assert.equal(NAV.samaLokasi(null, { page: 'scan' }), false);
});
