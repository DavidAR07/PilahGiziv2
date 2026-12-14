'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../tiers.js');
const S = require('../sync.js');
const RW = require('../riwayat.js');
const BG = require('../bagikan.js');
const N = require('../nutrition.js');

test('resolveTier mengembalikan free jika flag mati, profil null, atau kedaluwarsa', () => {
  const now = new Date('2026-12-14T10:00:00Z');
  const aktif = { id: 'u1', tier: 'premium', tier_expires_at: '2026-12-20T10:00:00Z' };
  const lewat = { id: 'u1', tier: 'premium', tier_expires_at: '2026-12-10T10:00:00Z' };

  assert.equal(T.resolveTier(aktif, now, false), 'free');
  assert.equal(T.resolveTier(null, now, true), 'free');
  assert.equal(T.resolveTier({ id: 'u1', tier: 'free' }, now, true), 'free');
  assert.equal(T.resolveTier(lewat, now, true), 'free');
  assert.equal(T.resolveTier(aktif, now, true), 'premium');
  assert.equal(T.resolveTier({ id: 'u1', tier: 'premium', tier_expires_at: null }, now, true), 'premium');
});

test('store menegakkan matriks fitur, batas kuantitatif, dan status kedaluwarsa', () => {
  const store = T.createStore(true);
  assert.equal(store.getTier(), 'free');
  assert.equal(store.can('local_scan'), true);
  assert.equal(store.can('basic_nutrition'), true);
  assert.equal(store.can('cloud_sync'), false);
  assert.equal(store.can('barcode_ocr'), false);
  assert.equal(store.limitOf('recent_history'), 10);
  assert.equal(store.limitOf('compare_products'), 2);
  assert.equal(store.limitOf('category_alternatives'), 2);

  const soon = new Date(Date.now() + 2 * 86400000).toISOString();
  store.setSession('u1', { id: 'u1', tier: 'premium', tier_expires_at: soon });
  assert.equal(store.getTier(), 'premium');
  assert.equal(store.can('cloud_sync'), true);
  assert.equal(store.can('multi_compare'), true);
  assert.equal(store.can('barcode_ocr'), false); // masih comingSoon
  assert.equal(store.limitOf('compare_products'), 4);
  assert.equal(store.getStatus().expiringSoon, true);
});

test('batas data Free: retensi 14 hari, riwayat 10 produk, dan watermark gambar', () => {
  const entries = [
    { id: '1', date: '2026-12-14' },
    { id: '2', date: '2026-12-01' },
    { id: '3', date: '2026-11-20' }
  ];
  const rFree = T.enforceRetention(entries, 'free', '2026-12-14', 14);
  assert.equal(rFree.visible.length, 2);
  assert.equal(rFree.hiddenCount, 1);

  const rPrem = T.enforceRetention(entries, 'premium', '2026-12-14', 14);
  assert.equal(rPrem.visible.length, 3);
  assert.equal(rPrem.hiddenCount, 0);

  let hist = [];
  for (let i = 1; i <= 15; i++) hist = RW.catat(hist, `p-${i}`, 'scan', new Date(), 10);
  assert.equal(hist.length, 10);

  const pA = { id: 'a', brand: 'Merek', name: 'Teh', packageSize: 250, packageUnit: 'ml', servingSize: 250, servingUnit: 'ml', status: 'verified', nutrients: { sugar: 10 } };
  const pB = { ...pA, id: 'b', name: 'Teh 2' };
  assert.equal(BG.isiPerbandingan(pA, pB, 'sugar', N, v => `${v} g`, '14 Des 2026', { watermark: true }).watermark, true);
  assert.equal(BG.isiPerbandingan(pA, pB, 'sugar', N, v => `${v} g`, '14 Des 2026', { watermark: false }).watermark, false);
});

test('sinkronisasi LWW, tren bulanan, dan ekspor CSV bekerja deterministik', () => {
  const local = [
    { id: 'e1', date: '2026-12-14', productId: 'p1', productName: 'Teh', amount: 250, unit: 'ml', updatedAt: '2026-12-14T10:00:00Z', nutrients: { energy: 100, sugar: 15, sodium: 20 } },
    { id: 'e2', date: '2026-12-13', productId: 'p1', productName: 'Teh', amount: 250, unit: 'ml', updatedAt: '2026-12-13T08:00:00Z', nutrients: { energy: 100, sugar: 15, sodium: 20 } }
  ];
  const cloud = [
    { entry_id: 'e2', updated_at: '2026-12-14T09:00:00Z', deleted: false, payload: { ...local[1], amount: 500, updatedAt: '2026-12-14T09:00:00Z' } },
    { entry_id: 'e3', updated_at: '2026-12-12T09:00:00Z', deleted: false, payload: { id: 'e3', date: '2026-12-12', productId: 'p1', amount: 250, unit: 'ml', nutrients: { energy: 80, sugar: 10, sodium: 15 } } }
  ];
  const res = S.mergeLWW(local, cloud, 'id', 'date');
  assert.equal(res.merged.length, 3);
  assert.equal(res.toPush.length, 1);
  assert.equal(res.toPush[0].key, 'e1');
  assert.equal(res.merged.find(x => x.id === 'e2').amount, 500);

  const tr = S.monthlyTrends(res.merged, '2026-12-14');
  assert.equal(tr.activeDays, 3);
  assert.equal(tr.totals.sugar, 40);

  const csv = S.buildCsvExport({ consumption: local, belanja: [] });
  assert.ok(csv.startsWith('\uFEFFJenis,Tanggal'));
  assert.match(csv, /Konsumsi,2026-12-14,e1/);
});
