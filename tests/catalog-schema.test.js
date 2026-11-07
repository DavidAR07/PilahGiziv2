/* Unit test validator skema katalog v2 (catalog-schema.js).
   Jalankan: node --test tests/catalog-schema.test.js
   Kasus dasar memakai tests/fixtures/katalog_fiktif.json — DATA FIKTIF, bukan produk nyata.
   Varian rusak dibuat dengan menyalin kasus FIKTIF lalu mengubah satu field. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const S = require('../catalog-schema.js');

const FIKTIF = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/katalog_fiktif.json'), 'utf8'));
const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/contoh_label_asli/contoh_label_asli.v2.json'), 'utf8'));

/** Salinan produk FIKTIF yang boleh diubah oleh satu test. */
const fiktif = () => structuredClone(FIKTIF.produk[0]);
const galatDi = (r, field) => r.galat.filter(x => x.field === field);
const peringatanDi = (r, field) => r.peringatan.filter(x => x.field === field);

test('FIKTIF: produk dasar sah tanpa galat dan tanpa peringatan', () => {
  const r = S.validateProduct(fiktif());
  assert.deepEqual(r.galat, []);
  assert.deepEqual(r.peringatan, []);
});

test('FIKTIF: berkas katalog sah', () => {
  const h = S.validateCatalog(FIKTIF);
  assert.equal(h.total.galat, 0);
  assert.equal(h.total.peringatan, 0);
  assert.equal(h.total.info, 0);
});

test('contoh label asli v2: ke-16 entri tanpa galat', () => {
  const h = S.validateCatalog(V2);
  assert.equal(h.produk.length, 16);
  assert.deepEqual(h.produk.filter(p => p.galat.length).map(p => p.id), []);
  assert.equal(h.total.galat, 0);
});

test('contoh label asli v2: setiap kode alergen hasil konversi ditandai usulan_kurator', () => {
  const tanpaTanda = [];
  const jelajah = (arr, id) => (arr || []).forEach(n => {
    if (n.alergen && !(n.usulan_kurator || []).includes('alergen')) tanpaTanda.push(`${id}: ${n.tercetak}`);
    jelajah(n.isi, id);
  });
  for (const p of V2.produk) {
    if (!p.lapis2) continue;
    jelajah(p.lapis2.komposisi, p.id);
    const a = p.lapis2.alergen;
    if (a) for (const k of ['mengandung', 'dapat_mengandung']) {
      if (a[k] !== null && !(a.usulan_kurator || []).includes(k)) tanpaTanda.push(`${p.id}: lapis2.alergen.${k}`);
    }
  }
  assert.deepEqual(tanpaTanda, []);
});

test('contoh label asli v2: belum ada yang terverifikasi, peringatan_tercetak masih null', () => {
  for (const p of V2.produk) {
    assert.equal(p.verifikasi.status, 'belum_diverifikasi', p.id);
    assert.equal(p.lapis1.peringatan_tercetak, null, p.id);
  }
});

test('data kosong: string kosong ditolak, null diterima', () => {
  const p = fiktif(); p.lapis1.komposisi_tercetak = ''; p.lapis2.komposisi = null;
  assert.equal(galatDi(S.validateProduct(p), 'lapis1.komposisi_tercetak').length, 1);
  const q = fiktif(); q.lapis1.pernyataan_alergen = null; q.lapis2.alergen.mengandung = null;
  assert.deepEqual(S.validateProduct(q).galat, []);
});

test('nilai gizi null diterima; 0 tercetak tetap sah', () => {
  const p = fiktif(); p.gizi[0].nilai.fiber = null;
  const r = S.validateProduct(p);
  assert.deepEqual(r.galat, []);
  assert.equal(p.gizi[0].nilai.satFat.nilai, 0);
});

test('kualifier "<": "<1 g" sah, "<0" galat, kualifier lain galat', () => {
  const p = fiktif(); p.gizi[0].nilai.fat.nilai = 0;
  assert.equal(galatDi(S.validateProduct(p), 'gizi[0].nilai.fat.kualifier').length, 1);
  const q = fiktif(); q.gizi[0].nilai.sugar.kualifier = '≈';
  assert.equal(galatDi(S.validateProduct(q), 'gizi[0].nilai.sugar.kualifier').length, 1);
});

test('nutrien: kunci tidak dikenal dan satuan salah adalah galat', () => {
  const p = fiktif();
  p.gizi[0].nilai.vitaminC = { nilai: 10, satuan: 'mg', kualifier: '=' };
  p.gizi[0].nilai.sodium.satuan = 'g';
  const r = S.validateProduct(p);
  assert.equal(galatDi(r, 'gizi[0].nilai.vitaminC').length, 1);
  assert.equal(galatDi(r, 'gizi[0].nilai.sodium.satuan').length, 1);
});

test('kondisi setelah_disajikan wajib penyajian_tercetak', () => {
  const p = fiktif(); delete p.gizi[0].penyajian_tercetak;
  assert.equal(galatDi(S.validateProduct(p), 'gizi[0].penyajian_tercetak').length, 1);
});

test('basis per_sajian wajib takaran saji', () => {
  const p = fiktif(); p.gizi[0].takaran_saji = null;
  assert.equal(galatDi(S.validateProduct(p), 'gizi[0].takaran_saji').length, 1);
});

test('basis tidak_jelas → peringatan; kondisi tidak_disebut → info (non-kemasan) atau peringatan (foto kemasan)', () => {
  const p = fiktif(); p.gizi[1].basis = 'tidak_jelas'; p.gizi[1].kondisi = 'tidak_disebut';
  const r = S.validateProduct(p);
  assert.deepEqual(r.galat, []);
  assert.equal(peringatanDi(r, 'gizi[1].basis').length, 1);
  assert.equal(peringatanDi(r, 'gizi[1].kondisi').length, 0);
  assert.equal(r.info.filter(x => x.field === 'gizi[1].kondisi').length, 1);
  const q = fiktif(); q.gizi[1].kondisi = 'tidak_disebut';
  q.sumber = [{ jenis: 'foto_kemasan', url: null, berkas: 'data/raw/x.jpg', diakses: '2026-11-20' }];
  q.verifikasi = { status: 'belum_diverifikasi', oleh: null, tanggal: null, metode: null };
  const rq = S.validateProduct(q);
  assert.equal(peringatanDi(rq, 'gizi[1].kondisi').length, 1);
  assert.equal(rq.info.length, 0);
});

test('dua kolom gizi: gizi kosong galat, basis+kondisi ganda galat', () => {
  const p = fiktif(); p.gizi = [];
  assert.equal(galatDi(S.validateProduct(p), 'gizi').length, 1);
  const q = fiktif(); q.gizi[1].basis = 'per_sajian'; q.gizi[1].kondisi = 'setelah_disajikan';
  q.gizi[1].takaran_saji = { nilai: 30, satuan: 'g' }; q.gizi[1].penyajian_tercetak = 'x';
  assert.equal(galatDi(S.validateProduct(q), 'gizi[1]').length, 1);
  const lama = fiktif(); lama.gizi = lama.gizi[0];
  assert.equal(galatDi(S.validateProduct(lama), 'gizi').length, 1, 'objek tunggal (skema lama) ditolak');
});

test('basis per_100ml pada produk berisi g → peringatan', () => {
  const p = fiktif(); p.gizi[1].basis = 'per_100ml';
  assert.equal(peringatanDi(S.validateProduct(p), 'gizi[1].basis').length, 1);
});

test('sajian per kemasan: selisih tanpa "sekitar" → peringatan; dengan "sekitar" → tidak', () => {
  const p = fiktif(); p.gizi[0].sajian_per_kemasan = { nilai: 12, kira_kira: false };
  assert.equal(peringatanDi(S.validateProduct(p), 'gizi[0].sajian_per_kemasan').length, 1);
  const q = fiktif(); q.gizi[0].sajian_per_kemasan = { nilai: 12, kira_kira: true };
  assert.equal(peringatanDi(S.validateProduct(q), 'gizi[0].sajian_per_kemasan').length, 0);
});

test('%AKG tanpa acuan energi → peringatan', () => {
  const p = fiktif(); delete p.gizi[0].acuan_akg_kkal;
  assert.equal(peringatanDi(S.validateProduct(p), 'gizi[0].acuan_akg_kkal').length, 1);
});

test('persen: ">=" sah, "<" galat, jumlah > 100 galat', () => {
  const p = fiktif(); p.lapis2.komposisi[3].persen.kualifier = '<';
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi[3].persen.kualifier').length, 1);
  const q = fiktif(); q.lapis2.komposisi[2].persen.nilai = 96;
  assert.equal(galatDi(S.validateProduct(q), 'lapis2.komposisi').length, 1);
  const lama = fiktif(); lama.lapis2.komposisi[2].persen = 8;
  assert.equal(galatDi(S.validateProduct(lama), 'lapis2.komposisi[2].persen').length, 1, 'angka polos (skema lama) ditolak');
});

test('isi: majemuk tanpa isi galat, bahan dengan isi galat', () => {
  const p = fiktif(); p.lapis2.komposisi[3].isi = [];
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi[3].isi').length, 1);
  const q = fiktif(); q.lapis2.komposisi[0].isi = [{ tercetak: 'Gula', jenis: 'bahan' }];
  assert.equal(galatDi(S.validateProduct(q), 'lapis2.komposisi[0].isi').length, 1);
});

test('BTP: golongan wajib kecuali di dalam BTP_kelompok', () => {
  const p = fiktif(); delete p.lapis2.komposisi[6].golongan;
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi[6].golongan').length, 1);
  const q = fiktif();
  q.lapis1.komposisi_tercetak = q.lapis1.komposisi_tercetak.replace('pengemulsi lesitin kedelai', 'pengemulsi (lesitin kedelai, 471)');
  q.lapis2.komposisi[5] = { tercetak: 'pengemulsi', jenis: 'BTP_kelompok', golongan: 'pengemulsi', isi: [
    { tercetak: 'lesitin kedelai', jenis: 'BTP', nama_jenis: 'lesitin kedelai', alergen: ['kedelai'] },
    { tercetak: '471', jenis: 'BTP', ins: '471' }] };
  assert.deepEqual(S.validateProduct(q).galat, []);
});

test('INS: format sah dan tidak sah', () => {
  const p = fiktif();
  for (const ins of ['319', '500(i)', '150d', '1422']) {
    p.lapis2.komposisi[5].ins = ins;
    assert.deepEqual(galatDi(S.validateProduct(p), 'lapis2.komposisi[5].ins'), [], ins);
  }
  for (const ins of ['E322', 'ins322', '32', '500(vii)']) {
    p.lapis2.komposisi[5].ins = ins;
    assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi[5].ins').length, 1, ins);
  }
});

test('alergen dan golongan BTP tak dikenal → PERINGATAN, bukan galat (daftar belum final)', () => {
  const p = fiktif();
  p.lapis2.komposisi[3].alergen = ['kacang_mete'];
  p.lapis2.komposisi[6].golongan = 'penyedap ajaib';
  const r = S.validateProduct(p);
  assert.deepEqual(r.galat, []);
  assert.equal(peringatanDi(r, 'lapis2.komposisi[3].alergen[0]').length, 1);
  assert.equal(peringatanDi(r, 'lapis2.komposisi[6].golongan').length, 1);
});

test('kelompok_kamus: harus array dengan kode dikenal', () => {
  const p = fiktif(); p.lapis2.komposisi[0].kelompok_kamus = 'gula';
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi[0].kelompok_kamus').length, 1);
  const q = fiktif(); q.lapis2.komposisi[0].kelompok_kamus = ['manis'];
  assert.equal(galatDi(S.validateProduct(q), 'lapis2.komposisi[0].kelompok_kamus[0]').length, 1);
});

test('kadar: tercetak wajib, satuan dibatasi', () => {
  const p = fiktif(); p.lapis2.komposisi[2].kadar = { tercetak: '8%', nilai: 8, satuan: '%', per: null };
  assert.deepEqual(S.validateProduct(p).galat, []);
  p.lapis2.komposisi[2].kadar = { nilai: 8, satuan: 'sendok', per: null };
  const r = S.validateProduct(p);
  assert.equal(galatDi(r, 'lapis2.komposisi[2].kadar.tercetak').length, 1);
  assert.equal(galatDi(r, 'lapis2.komposisi[2].kadar.satuan').length, 1);
});

test('tag peringatan harus bersumber dari teks peringatan di lapis 1', () => {
  const p = fiktif(); p.lapis2.tag_peringatan = ['pemanis_buatan'];
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.tag_peringatan').length, 1);
  p.lapis1.peringatan_tercetak = ['Mengandung pemanis buatan.'];
  assert.deepEqual(S.validateProduct(p).galat, []);
  p.lapis2.tag_peringatan = ['seram'];
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.tag_peringatan[0]').length, 1);
});

test('struktur komposisi tanpa teks lapis 1 → galat; tercetak tak ditemukan → peringatan', () => {
  const p = fiktif(); p.lapis1.komposisi_tercetak = null;
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi').length, 1);
  const q = fiktif(); q.lapis2.komposisi[0].tercetak = 'Sukrosa';
  const r = S.validateProduct(q);
  assert.deepEqual(r.galat, []);
  assert.equal(peringatanDi(r, 'lapis2.komposisi[0].tercetak').length, 1);
});

test('kode alergen di lapis 2 tanpa pernyataan di lapis 1 → galat', () => {
  const p = fiktif(); p.lapis1.pernyataan_alergen = null;
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.alergen.mengandung').length, 1);
});

test('usulan_kurator: memberi peringatan; menunjuk field yang tidak ada → galat', () => {
  const p = fiktif(); p.lapis2.komposisi[3].usulan_kurator = ['alergen'];
  const r = S.validateProduct(p);
  assert.deepEqual(r.galat, []);
  assert.equal(peringatanDi(r, 'lapis2.komposisi[3].usulan_kurator').length, 1);
  p.lapis2.komposisi[3].usulan_kurator = ['ins'];
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi[3].usulan_kurator').length, 1);
});

test('verifikasi: terverifikasi wajib foto kemasan, pemeriksa, tanggal, metode', () => {
  const p = fiktif();
  p.sumber = [{ jenis: 'toko_daring', url: 'https://contoh.invalid/x', diakses: '2026-11-07' }];
  p.verifikasi = { status: 'terverifikasi', oleh: null, tanggal: null, metode: null };
  const r = S.validateProduct(p);
  for (const f of ['verifikasi.status', 'verifikasi.oleh', 'verifikasi.tanggal', 'verifikasi.metode']) assert.equal(galatDi(r, f).length, 1, f);
  p.sumber.push({ jenis: 'foto_kemasan', url: null, berkas: 'bukti/fiktif.jpg', diakses: '2026-11-20' });
  p.verifikasi = { status: 'terverifikasi', oleh: 'David', tanggal: '2026-11-20', metode: 'dicocokkan_foto_kemasan_fisik' };
  assert.deepEqual(S.validateProduct(p).galat, []);
});

test('verifikasi: status fiktif dan sumber fiktif harus sejalan', () => {
  const p = fiktif(); p.verifikasi.status = 'belum_diverifikasi';
  assert.equal(galatDi(S.validateProduct(p), 'verifikasi.status').length, 1);
  const q = fiktif(); q.sumber.push({ jenis: 'artikel', url: 'https://contoh.invalid', diakses: '2026-11-07' });
  assert.equal(galatDi(S.validateProduct(q), 'verifikasi.status').length, 1);
});

test('identitas: id, varian pengganti, isi bersih, field tak dikenal', () => {
  const p = fiktif(); p.id = 'Minuman Cokelat';
  assert.equal(galatDi(S.validateProduct(p), 'id').length, 1);
  const q = fiktif(); q.varian = '(tidak disebut)';
  assert.equal(peringatanDi(S.validateProduct(q), 'varian').length, 1);
  const r = fiktif(); r.isi_bersih = { nilai: 300, satuan: 'gram' };
  assert.equal(galatDi(S.validateProduct(r), 'isi_bersih.satuan').length, 1);
  const s = fiktif(); s.brand = 'x';
  assert.equal(peringatanDi(S.validateProduct(s), 'brand').length, 1);
});

test('takaran saji g vs isi bersih ml → peringatan (per kemasan tak bisa dihitung)', () => {
  const p = fiktif(); p.isi_bersih = { nilai: 300, satuan: 'ml' }; p.gizi.pop();
  p.gizi[0].sajian_per_kemasan = null;
  assert.equal(peringatanDi(S.validateProduct(p), 'gizi[0].takaran_saji.satuan').length, 1);
});

test('riwayat label: kode versi tidak boleh ganda', () => {
  const p = fiktif();
  p.riwayat_label = [{ versi_label: { kode: 'fiktif-1', diamati: '2026-01-01' }, lapis1: null, lapis2: null, gizi: null }];
  assert.equal(galatDi(S.validateProduct(p), 'riwayat_label[0].versi_label.kode').length, 1);
});

test('katalog: format, versi skema, id ganda, visualGroup tunggal', () => {
  const doc = structuredClone(FIKTIF);
  doc.format = 'lain'; doc.versi_skema = 1;
  const h1 = S.validateCatalog(doc);
  assert.ok(h1.galat.some(x => x.field === 'format'));
  assert.ok(h1.galat.some(x => x.field === 'versi_skema'));

  const doc2 = structuredClone(FIKTIF);
  doc2.produk.push(structuredClone(doc2.produk[0]));
  doc2.produk[0].visualGroup = 'grup-sendirian';
  const h2 = S.validateCatalog(doc2);
  assert.equal(h2.produk[1].galat.filter(x => x.field === 'id').length, 1);
  assert.equal(h2.produk[0].peringatan.filter(x => x.field === 'visualGroup').length, 1);

  const doc3 = structuredClone(FIKTIF); delete doc3.versi_katalog;
  assert.ok(S.validateCatalog(doc3).galat.some(x => x.field === 'versi_katalog'));
});

test('bukan objek tidak membuat validator macet', () => {
  assert.equal(S.validateProduct(null).galat.length, 1);
  assert.equal(S.validateCatalog('x').total.galat, 1);
  const p = fiktif(); p.gizi = [null, 5]; p.lapis2.komposisi.push(null);
  assert.ok(S.validateProduct(p).galat.length >= 3);
});

test('contoh label asli v2: kunci mengikuti konvensi KS1 (tercetak tanpa kurung/persen, kecuali kode INS)', () => {
  const pelanggaran = [];
  const jelajah = (arr, id) => (arr || []).forEach(n => {
    const hanyaIns = typeof n.ins === 'string' && n.tercetak === n.ins;
    if (!hanyaIns && /[()[\]%]/.test(n.tercetak)) pelanggaran.push(`${id}: ${n.tercetak}`);
    jelajah(n.isi, id);
  });
  for (const p of V2.produk) if (p.lapis2) jelajah(p.lapis2.komposisi, p.id);
  assert.deepEqual(pelanggaran, []);
});

test('keterangan_tercetak: teks opsional, harus ada di teks label', () => {
  const p = fiktif(); p.lapis2.komposisi[3].keterangan_tercetak = 'mengandung laktosa';
  let r = S.validateProduct(p);
  assert.deepEqual(r.galat, []);
  assert.equal(peringatanDi(r, 'lapis2.komposisi[3].keterangan_tercetak').length, 0);
  p.lapis2.komposisi[3].keterangan_tercetak = 'mengandung gula';
  assert.equal(peringatanDi(S.validateProduct(p), 'lapis2.komposisi[3].keterangan_tercetak').length, 1);
  p.lapis2.komposisi[3].keterangan_tercetak = '';
  assert.equal(galatDi(S.validateProduct(p), 'lapis2.komposisi[3].keterangan_tercetak').length, 1);
});
