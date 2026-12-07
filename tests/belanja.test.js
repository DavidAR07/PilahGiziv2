/* Catatan belanja per tanggal (v0.5.1 langkah 3–4). Semua produk di sini FIKTIF. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../belanja.js');

const teh = { id: 'f-teh', brand: 'FIKTIF', name: 'Teh', variant: 'Manis', category: 'Minuman', packageSize: 350, packageUnit: 'ml', servingSize: 175, servingUnit: 'ml', servingsPerPackage: 2, nutrients: { energy: 70, sugar: 16, sodium: 20, satFat: 0, carbs: 17, protein: 0 } };
const air = { id: 'f-air', brand: 'FIKTIF', name: 'Air', variant: 'Polos', category: 'Minuman', packageSize: 600, packageUnit: 'ml', servingSize: 600, servingUnit: 'ml', servingsPerPackage: 1, nutrients: { energy: 0, sugar: 0, sodium: 8, satFat: null, carbs: 0, protein: null } };
const rusak = { id: 'f-rusak', brand: 'FIKTIF', name: 'Tanpa isi', variant: '-', category: 'Makanan', packageSize: null, packageUnit: 'g', servingSize: 30, servingUnit: 'g', servingsPerPackage: null, nutrients: { sugar: 5 } };
const t0 = new Date('2026-11-16T03:00:00Z');

test('buatEntri: snapshot, jumlah kemasan, gizi per kemasan × jumlah', () => {
  const e = B.buatEntri(teh, 2, '2026-11-16', t0);
  assert.equal(e.qty, 2); assert.equal(e.date, '2026-11-16'); assert.equal(e.productId, 'f-teh');
  assert.equal(e.nutrients.sugar, 64); // 16 g/sajian × 2 sajian × 2 kemasan
  assert.equal(e.createdAt, t0.toISOString());
  assert.deepEqual(e.catalogSnapshot, teh);
  assert.notEqual(e.catalogSnapshot, teh, 'snapshot = salinan');
  assert.equal(e.habis, false); assert.equal(e.catatan, null);
});
test('buatEntri menolak jumlah/tanggal tidak sah', () => {
  for (const q of [0, -1, 1.5, 'x', 1000]) assert.equal(B.buatEntri(teh, q, '2026-11-16', t0), null, String(q));
  for (const d of ['', '2026-13-01', '2026-02-30', '16-11-2026']) assert.equal(B.buatEntri(teh, 1, d, t0), null, d);
});
test('nilai kosong tetap null; ukuran tidak sah → semua null (tidak dikarang)', () => {
  assert.equal(B.buatEntri(air, 1, '2026-11-16', t0).nutrients.satFat, null);
  const e = B.buatEntri(rusak, 1, '2026-11-16', t0);
  assert.ok(Object.values(e.nutrients).every(v => v === null));
  assert.equal(e.packageSize, null);
});
test('ubahJumlah menghitung dari snapshot entri, bukan katalog kini; ubahTanggal', () => {
  const e = B.buatEntri(teh, 1, '2026-11-16', t0);
  e.catalogSnapshot.nutrients.sugar = 10; // katalog berubah tidak relevan; snapshot entri yang dipakai
  assert.equal(B.ubahJumlah(e, 3).nutrients.sugar, 60);
  assert.equal(B.ubahJumlah(e, 0), null);
  const m = { ...e, tanggalTidakDiketahui: true };
  const u = B.ubahTanggal(m, '2026-11-10');
  assert.equal(u.date, '2026-11-10'); assert.equal(u.tanggalTidakDiketahui, false);
  assert.equal(B.ubahTanggal(e, 'kemarin'), null);
});
test('total: kosong → 0; nutrien hilang → null + nama; jumlah kemasan', () => {
  assert.equal(B.total([]).totals.sugar, 0);
  const r = B.total([B.buatEntri(teh, 2, '2026-11-16', t0), B.buatEntri(air, 1, '2026-11-16', t0)]);
  assert.equal(r.totals.sugar, 64); assert.equal(r.totals.sodium, 2 * 40 + 8);
  assert.equal(r.totals.satFat, null); assert.deepEqual(r.missing.satFat, ['FIKTIF Air Polos']);
  assert.equal(r.count, 3); assert.equal(r.entries, 2);
});
test('per tanggal dan rentang (7 hari terakhir, bulan ini)', () => {
  const d = [B.buatEntri(teh, 1, '2026-11-16', t0), B.buatEntri(teh, 1, '2026-11-10', t0), B.buatEntri(teh, 1, '2026-11-09', t0), B.buatEntri(teh, 1, '2026-10-31', t0)];
  assert.equal(B.diTanggal(d, '2026-11-16').length, 1);
  assert.deepEqual(B.rentang('7hari', '2026-11-16'), { awal: '2026-11-10', akhir: '2026-11-16' });
  assert.deepEqual(B.rentang('bulan', '2026-11-16'), { awal: '2026-11-01', akhir: '2026-11-16' });
  assert.equal(B.totalRentang(d, '7hari', '2026-11-16').count, 2);
  assert.equal(B.totalRentang(d, 'bulan', '2026-11-16').count, 3);
  assert.equal(B.totalRentang(d, 'bulan', '2026-11-16').totals.sugar, 96);
  assert.deepEqual(B.rentang('7hari', '2026-03-03'), { awal: '2026-02-25', akhir: '2026-03-03' }, 'lintas bulan');
});
test('migrasi keranjang lama: entri bertanggal hari migrasi + catatan; produk hilang dilaporkan', () => {
  const r = B.migrasiKeranjang({ 'f-teh': 2, 'f-air': 1, 'f-hilang': 3, 'f-teh-x': 0 }, [teh, air], '2026-11-16', t0);
  assert.equal(r.entri.length, 2);
  for (const e of r.entri) {
    assert.equal(e.date, '2026-11-16');
    assert.equal(e.catatan, 'dipindahkan dari keranjang lama, tanggal beli tidak diketahui');
    assert.equal(e.tanggalTidakDiketahui, true);
  }
  assert.equal(r.entri.find(e => e.productId === 'f-teh').qty, 2);
  assert.equal(new Set(r.entri.map(e => e.id)).size, 2, 'id unik');
  assert.deepEqual(r.tidakDipindah.map(x => [x.productId, x.alasan]), [['f-hilang', 'produk_tidak_ada'], ['f-teh-x', 'produk_tidak_ada']]);
  assert.deepEqual(B.migrasiKeranjang(null, [teh], '2026-11-16', t0), { entri: [], tidakDipindah: [] });
  const r2 = B.migrasiKeranjang({ 'f-teh': 1.5 }, [teh], '2026-11-16', t0);
  assert.equal(r2.tidakDipindah[0].alasan, 'jumlah_tidak_sah');
  assert.equal(B.total(r.entri).tanpaTanggal, 2);
});
test('bersihkan membuang entri rusak', () => {
  const ok = B.buatEntri(teh, 1, '2026-11-16', t0);
  assert.deepEqual(B.bersihkan([ok, null, { id: 'x' }, { ...ok, qty: 0 }, { ...ok, date: 'x' }]), [ok]);
  assert.deepEqual(B.bersihkan('rusak'), []);
});

/* ---------- langkah 4: sisa perkiraan ---------- */
const kons = (belanjaId, amount, unit = 'ml') => ({ id: `c-${Math.random()}`, belanjaId, amount, unit, date: '2026-11-16', nutrients: {} });
test('sisa = jumlah kemasan × isi bersih − yang sudah dicatat dari entri itu', () => {
  const e = B.buatEntri(teh, 2, '2026-11-16', t0); // 2 × 350 ml = 700 ml
  const r = B.sisa(e, [kons(e.id, 175), kons(e.id, 100), kons('lain', 500), { amount: 50 }]);
  assert.equal(r.ok, true); assert.equal(r.isi, 700); assert.equal(r.terpakai, 275); assert.equal(r.sisa, 425);
  assert.equal(r.lebih, false); assert.equal(r.satuan, 'ml'); assert.equal(r.jumlahCatatan, 2);
  assert.equal(B.sisa(e, []).sisa, 700);
});
test('konsumsi melebihi isi → sisa 0 + tanda lebih (bukan negatif)', () => {
  const e = B.buatEntri(teh, 1, '2026-11-16', t0);
  const r = B.sisa(e, [kons(e.id, 300), kons(e.id, 200)]);
  assert.equal(r.ok, true); assert.equal(r.sisa, 0); assert.equal(r.lebih, true); assert.equal(r.terpakai, 500);
  const pas = B.sisa(e, [kons(e.id, 350)]);
  assert.equal(pas.sisa, 0); assert.equal(pas.lebih, false);
});
test('data kurang → sisa null ("—"), bukan tebakan', () => {
  const e = B.buatEntri(rusak, 1, '2026-11-16', t0); // isi bersih kosong
  const r = B.sisa(e, [kons(e.id, 30, 'g')]);
  assert.equal(r.ok, false); assert.equal(r.sisa, null); assert.equal(r.alasan, 'isi_tidak_diketahui');
  const t = B.buatEntri(teh, 1, '2026-11-16', t0);
  const beda = B.sisa(t, [kons(t.id, 100, 'g')]);
  assert.equal(beda.ok, false); assert.equal(beda.sisa, null); assert.equal(beda.alasan, 'satuan_berbeda');
});
test('keranjangku: default 14 hari terakhir, tanpa yang habis, terbaru dulu, beserta sisa', () => {
  const a = B.buatEntri(teh, 1, '2026-11-16', t0);
  const b = B.buatEntri(air, 1, '2026-11-03', t0);   // hari ke-14 (batas, masih masuk)
  const c = B.buatEntri(teh, 1, '2026-11-02', t0);   // hari ke-15 → tidak
  const d = B.tandaiHabis(B.buatEntri(air, 1, '2026-11-15', t0));
  const nanti = B.buatEntri(teh, 1, '2026-11-20', t0); // tanggal depan → tidak
  const r = B.keranjangku([c, b, a, d, nanti], [kons(a.id, 175)], '2026-11-16');
  assert.deepEqual(r.map(x => x.entri.date), ['2026-11-16', '2026-11-03']);
  assert.equal(r[0].sisa.sisa, 175);
  assert.equal(B.keranjangku([c, b, a], [], '2026-11-16', 30).length, 3);
  assert.equal(B.tandaiHabis(d, false).habis, false);
});
