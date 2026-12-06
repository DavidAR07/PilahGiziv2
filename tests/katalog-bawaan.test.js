'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const SKEMA = require('../catalog-schema.js');
const R = require('../recognition.js');
const katalog = require('../katalog-bawaan.js');
const galeri = require('../models/gallery.json');

test('delapan label fisik lulus skema v2; perbedaan sajian tercatat', () => {
  const hasil = SKEMA.validateCatalog(katalog);
  assert.equal(katalog.produk.length, 8);
  assert.deepEqual(hasil.total, { galat: 0, peringatan: 2, info: 0 });
  assert.deepEqual(hasil.produk.filter(p => p.peringatan.length).map(p => p.id), ['nabati-wafer-richeese-keju-35g', 'abc-minuman-buah-mangga-250ml']);
  for (const p of katalog.produk) {
    assert.equal(p.verifikasi.status, 'terverifikasi');
    assert.ok(p.sumber.every(s => s.jenis === 'foto_kemasan' && s.keterangan === 'kemasan fisik, difoto 2026-12-07'));
    assert.equal(p.lapis1.nutri_level, null);
    assert.equal(p.gizi[0].acuan_akg_kkal, 2150);
  }
});

test('nol tercetak berbeda dari data kosong; rincian gula dan %AKG tersimpan terpisah', () => {
  const gizi = id => katalog.produk.find(p => p.id === id).gizi[0];
  const garuda = gizi('garuda-pilus-sapi-panggang-80g');
  assert.equal(garuda.nilai.sugar.nilai, 0);
  assert.equal(garuda.nilai.transFat, null);
  assert.equal(garuda.nilai.sodium.akg.nilai, 13);
  const diamond = gizi('diamond-milk-cokelat-125ml');
  assert.equal(diamond.nilai.sugar.nilai, 14);
  assert.equal(diamond.nutrien_tambahan.find(row => row.nama_tercetak === 'Laktosa').nilai, 6);
  assert.equal(diamond.nutrien_tambahan.find(row => row.nama_tercetak === 'Vitamin D').akg.nilai, 45);
});

test('galeri bawaan kosong dan tidak dapat menyarankan produk', () => {
  const g = R.parseGallery(galeri, { productIds: katalog.produk.map(p => p.id) });
  assert.deepEqual(g.missingProducts, []);
  assert.deepEqual(g.references, []);
  assert.deepEqual(g.unknowns, []);
  assert.deepEqual(R.decide(R.scoreProducts(new Float32Array(1024), g.references), g.thresholds), { accepted: false, reason: 'no_gallery', top: [] });
});
