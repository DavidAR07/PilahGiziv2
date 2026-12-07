/* Unit test migrasi v0.4.0 → skema katalog v2 (catalog-migrate.js).
   Jalankan: node --test tests/catalog-migrate.test.js
   Data: fixture katalog FIKTIF v0.4 + produk rekaan di file ini. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const M = require('../catalog-migrate.js');
const S = require('../catalog-schema.js');
const N = require('../nutrition.js');

const V04 = require('./fixtures/katalog-v04-fiktif.json');
const TGL = '2026-11-07';

test('cadangan bawaan lolos round-trip tanpa mewariskan klaim verifikasi', () => {
  const data = require('../katalog-bawaan.js').produk;
  const katalog = Object.fromEntries(data.map(p => [p.id, p]));
  const products = data.map(p => M.keTampilanV04(p).produk);
  const salinan = M.periksaCadangan(products, katalog, S.validateProduct);
  assert.equal(salinan[data[0].id].verifikasi.status, 'belum_diverifikasi');
  assert.equal(katalog[data[0].id].verifikasi.status, 'terverifikasi');
  assert.deepEqual(M.periksaCadangan(products, salinan, S.validateProduct), salinan);
});

test('cadangan dengan angka nol menggantikan null atau ID rekaman salah ditolak', () => {
  const p = structuredClone(require('../katalog-bawaan.js').produk[4]);
  const v = M.keTampilanV04(p).produk;
  p.gizi[0].nilai.sugar.nilai = 9;
  assert.throws(() => M.periksaCadangan([v], { [p.id]: p }, S.validateProduct), /tidak konsisten/);
  p.gizi[0].nilai.sugar.nilai = v.nutrients.sugar;
  assert.throws(() => M.periksaCadangan([{ ...v, nutrients: { ...v.nutrients, sugar: null } }], { [p.id]: p }, S.validateProduct), /tidak konsisten/);
  assert.throws(() => M.periksaCadangan([v], { [p.id]: { ...p, id: 'id-lain' } }, S.validateProduct), /tidak konsisten/);
});

test('cadangan v0.4 tanpa jumlah sajian tidak harus memuat padanan hasil hitung', () => {
  const p = { ...V04.products[0], servingsPerPackage: null };
  const v2 = M.migrasiProdukV04(p, TGL);
  const katalog = { [p.id]: v2 };
  assert.deepEqual(M.periksaCadangan([p], katalog, S.validateProduct), katalog);
  assert.throws(() => M.periksaCadangan([{ ...p, servingsPerPackage: 3 }], katalog, S.validateProduct), /tidak konsisten/);
});

test('cadangan hasil migrasi mempertahankan ID v0.4 tanpa melonggarkan skema v2 lain', () => {
  const p = { ...V04.products[0], id: 'SKU_123' };
  const v2 = M.migrasiProdukV04(p, TGL);
  const katalog = { [p.id]: v2 };
  assert.deepEqual(M.periksaCadangan([p], katalog, S.validateProduct), katalog);
  assert.throws(() => M.periksaCadangan([p], { [p.id]: { ...v2, asal_v04: undefined } }, S.validateProduct), /tidak sah/);
  assert.throws(() => M.periksaCadangan([p], { [p.id]: { ...v2, merek: null } }, S.validateProduct), /tidak sah/);
});

test('cadangan v0.4 dengan basis tidak jelas mencocokkan angka mentah tanpa memakainya untuk hitungan', () => {
  const p = { ...V04.products[0], servingSize: null, servingUnit: null };
  const v2 = M.migrasiProdukV04(p, TGL);
  const katalog = { [p.id]: v2 };
  assert.equal(v2.gizi[0].basis, 'tidak_jelas');
  assert.equal(M.keTampilanV04(v2).produk.nutrients.sugar, null);
  assert.equal(N.perPackage(p, 'sugar'), null);
  assert.deepEqual(M.periksaCadangan([p], katalog, S.validateProduct), katalog);
  v2.gizi[0].nilai.sugar.nilai++;
  assert.throws(() => M.periksaCadangan([p], katalog, S.validateProduct), /tidak konsisten/);
});

test('8 produk v0.4: hasil migrasi sah menurut validator v2 (tanpa galat)', () => {
  for (const p of V04.products) {
    const r = S.validateProduct(M.migrasiProdukV04(p, TGL));
    assert.deepEqual(r.galat, [], p.id);
  }
});

test('data lama tidak dibuang: asal_v04 = salinan persis', () => {
  for (const p of V04.products) assert.deepEqual(M.migrasiProdukV04(p, TGL).asal_v04, p);
});

test('bolak-balik v0.4 → v2 → tampilan v0.4: angka hitung tidak berubah', () => {
  for (const p of V04.products) {
    const { produk: q } = M.keTampilanV04(M.migrasiProdukV04(p, TGL));
    for (const k of N.KEYS) {
      assert.equal(N.perServing(q, k), N.perServing(p, k), `${p.id} ${k} per sajian`);
      assert.equal(N.perPackage(q, k), N.perPackage(p, k), `${p.id} ${k} per kemasan`);
    }
    for (const f of ['id', 'brand', 'name', 'variant', 'category', 'packageSize', 'packageUnit', 'servingSize', 'servingUnit', 'servingsPerPackage', 'ingredients', 'nutriLevel', 'status']) {
      assert.deepEqual(q[f], p[f], `${p.id}.${f}`);
    }
  }
});

test('nilai null tetap null, bukan 0', () => {
  const air = V04.products.find(p => p.id === 'demo-air-mineral');
  const v2 = M.migrasiProdukV04(air, TGL);
  assert.equal(v2.gizi[0].nilai.satFat, undefined);
  assert.equal(v2.gizi[0].nilai.protein, undefined);
  assert.equal(M.keTampilanV04(v2).produk.nutrients.satFat, null);
});

test('status: demo → fiktif; verified → belum_diverifikasi + catatan; lainnya → belum_diverifikasi', () => {
  const demo = M.migrasiProdukV04(V04.products[0], TGL);
  assert.equal(demo.verifikasi.status, 'fiktif');
  assert.equal(demo.sumber[0].jenis, 'fiktif');
  const ver = M.migrasiProdukV04({ ...V04.products[0], id: 'user-1', status: 'verified' }, TGL);
  assert.equal(ver.verifikasi.status, 'belum_diverifikasi');
  assert.ok(ver.catatan_kualitas.some(c => c.includes('verified')));
  assert.deepEqual(S.validateProduct(ver).galat, []);
  assert.equal(M.migrasiProdukV04({ ...V04.products[0], id: 'user-2', status: 'unverified' }, TGL).verifikasi.status, 'belum_diverifikasi');
});

test('lapis 1 dari ketikan v0.4 ditandai usulan kurator; lapis 2 tidak ditebak', () => {
  const v2 = M.migrasiProdukV04(V04.products[0], TGL);
  assert.deepEqual(v2.usulan_kurator, ['lapis1']);
  assert.equal(v2.lapis2, null);
  assert.equal(v2.lapis1.komposisi_tercetak, V04.products[0].ingredients);
  assert.equal(v2.lapis1.peringatan_tercetak, null);
});

test('FIKTIF: data v0.4 rusak tidak dikarang', () => {
  const p = { id: 'user-rusak', brand: 'X', name: 'Y', variant: '', category: 'Minuman', packageSize: 0, packageUnit: 'liter', servingSize: 'a', servingUnit: 'ml', servingsPerPackage: null,
    nutrients: { sugar: '12', sodium: -3, energy: null }, ingredients: '', status: 'unverified' };
  const v2 = M.migrasiProdukV04(p, TGL);
  assert.equal(v2.varian, null);
  assert.equal(v2.isi_bersih, null);
  assert.equal(v2.lapis1.komposisi_tercetak, null);
  assert.equal(v2.gizi[0].basis, 'tidak_jelas');
  assert.deepEqual(v2.gizi[0].nilai, { sugar: { nilai: 12, satuan: 'g', kualifier: '=' } });
  assert.ok(v2.catatan_kualitas.some(c => c.includes('sodium')));
  assert.deepEqual(S.validateProduct(v2).galat, []);
  const kosong = M.migrasiProdukV04({ id: 'user-kosong', brand: 'X', name: 'Y', nutrients: {} }, TGL);
  assert.equal(kosong.gizi, null);
});

test('migrasiKatalog: hanya menambah yang belum ada; catatan v2 lama tidak ditimpa', () => {
  const lama = { 'demo-teh-lemon': { id: 'demo-teh-lemon', penanda: 'jangan-diubah' } };
  const r = M.migrasiKatalog(V04.products, lama, TGL);
  assert.equal(r.katalog['demo-teh-lemon'].penanda, 'jangan-diubah');
  assert.equal(r.ditambah.length, V04.products.length - 1);
  assert.equal(lama['demo-teh-lemon'].penanda, 'jangan-diubah');
  const lagi = M.migrasiKatalog(V04.products, r.katalog, TGL);
  assert.equal(lagi.ditambah.length, 0, 'idempoten');
});

test('deterministik dan tidak mengubah masukan', () => {
  const p = structuredClone(V04.products[0]), salinan = structuredClone(p);
  assert.deepEqual(M.migrasiProdukV04(p, TGL), M.migrasiProdukV04(p, TGL));
  assert.deepEqual(p, salinan);
  assert.throws(() => M.migrasiProdukV04(p, '7/11/2026'));
});

test('keTampilanV04: nilai "<" tidak menjadi angka; dilaporkan di kurangDari', () => {
  const FIKTIF = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/katalog_fiktif.json'), 'utf8')).produk[0];
  const t = M.keTampilanV04(FIKTIF);
  assert.equal(t.produk.nutrients.protein, null);
  assert.deepEqual(t.kurangDari, { protein: 1 });
  assert.equal(t.produk.nutrients.satFat, 0);
  assert.equal(t.produk.servingSize, 30);
  assert.equal(t.produk.status, 'demo');
  assert.equal(t.tabelDipakai.basis, 'per_sajian');
});
