/* Unit test pemecah komposisi (ingredient-parser.js), satu kelompok per aturan §10.3 dan per kode peringatan §10.4.
   Jalankan: node --test tests/ingredient-parser.test.js
   SEMUA teks komposisi yang ditulis langsung di file ini adalah FIKTIF (rekaan untuk menguji struktur),
   bukan label produk nyata. Teks nyata hanya dibaca dari data/contoh_label_asli/contoh_label_asli.v2.json. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { parse, KODE_PERINGATAN } = require('../ingredient-parser.js');
const S = require('../catalog-schema.js');
const E = require('../tools/evaluasi_pemecah.js');

const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/contoh_label_asli/contoh_label_asli.v2.json'), 'utf8'));
const FIKTIF = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/katalog_fiktif.json'), 'utf8'));

const kode = r => r.peringatan.map(w => w.kode);
const nama = arr => (arr || []).map(n => n.tercetak);
const dicakup = new Set();
const p = teks => { const r = parse(teks); r.peringatan.forEach(w => dicakup.add(w.kode)); return r; };

// ---------- C. pemisah ----------
test('FIKTIF C: koma, titik koma, & memisah elemen tanpa peringatan', () => {
  const r = p('Air, gula; garam & perisa');
  assert.deepEqual(nama(r.komposisi), ['Air', 'gula', 'garam', 'perisa']);
  assert.deepEqual(kode(r), []);
});

test('FIKTIF C: koma di antara digit adalah desimal', () => {
  const r = p('Gula 0,5%, garam');
  assert.deepEqual(nama(r.komposisi), ['Gula', 'garam']);
  assert.deepEqual(r.komposisi[0].persen, { nilai: 0.5, kualifier: '=' });
});

test('FIKTIF C: "dan" sebagai pemisah; satu-satunya pemisah → DAN_SATU_SATUNYA_PEMISAH', () => {
  assert.deepEqual(kode(p('Air, gula dan garam')), []);
  assert.deepEqual(nama(p('Air, gula dan garam').komposisi), ['Air', 'gula', 'garam']);
  const r = p('Minyak nabati dan bawang');
  assert.deepEqual(nama(r.komposisi), ['Minyak nabati', 'bawang']);
  assert.deepEqual(kode(r), ['DAN_SATU_SATUNYA_PEMISAH']);
  assert.deepEqual(r.peringatan[0].jalur, [1]);
});

test('FIKTIF C: titik penutup dibuang; titik desimal dan "min." bukan pemisah', () => {
  const r = p('Susu bubuk min. 5%, ekstrak 3.95%, gula.');
  assert.deepEqual(nama(r.komposisi), ['Susu bubuk', 'ekstrak', 'gula']);
  assert.deepEqual(kode(r), []);
});

test('FIKTIF C: TITIK_DI_TENGAH dan ELEMEN_KOSONG', () => {
  const r = p('Gula. Garam');
  assert.deepEqual(nama(r.komposisi), ['Gula', 'Garam']);
  assert.deepEqual(kode(r), ['TITIK_DI_TENGAH']);
  const q = p('Gula,, garam,');
  assert.deepEqual(nama(q.komposisi), ['Gula', 'garam']);
  assert.deepEqual(kode(q), ['ELEMEN_KOSONG', 'ELEMEN_KOSONG']);
});

// ---------- A. kurung ----------
test('FIKTIF A: ( ) dan [ ] bertingkat', () => {
  const r = p('Krimer [sirup glukosa, minyak (sawit, kelapa)], gula');
  assert.deepEqual(nama(r.komposisi), ['Krimer', 'gula']);
  const krimer = r.komposisi[0];
  assert.equal(krimer.jenis, 'majemuk');
  assert.deepEqual(nama(krimer.isi), ['sirup glukosa', 'minyak']);
  assert.deepEqual(nama(krimer.isi[1].isi), ['sawit', 'kelapa']);
  assert.deepEqual(kode(r), []);
});

test('FIKTIF A: kurung tidak seimbang → komposisi null + KURUNG_TIDAK_SEIMBANG (tidak menebak)', () => {
  for (const t of ['Gula (garam', 'Gula [garam)', 'Gula) garam']) {
    const r = p(t);
    assert.equal(r.komposisi, null, t);
    assert.deepEqual(kode(r), ['KURUNG_TIDAK_SEIMBANG'], t);
    assert.equal(r.peringatan[0].jalur, null);
  }
});

test('masukan kosong / bukan teks → null tanpa galat', () => {
  assert.equal(parse('').komposisi, null);
  assert.equal(parse('   ').komposisi, null);
  assert.equal(parse(null).komposisi, null);
});

// ---------- B. komponen ----------
test('FIKTIF B: judul KAPITAL: → komponen; judul bukan kapital → JUDUL_BUKAN_KAPITAL', () => {
  const r = p('MI: tepung terigu, garam. BUMBU MINYAK: minyak, bawang.');
  assert.deepEqual(nama(r.komposisi), ['MI', 'BUMBU MINYAK']);
  assert.ok(r.komposisi.every(n => n.jenis === 'komponen'));
  assert.deepEqual(nama(r.komposisi[1].isi), ['minyak', 'bawang']);
  assert.deepEqual(kode(r), []);
  const q = p('Mi: tepung. Bumbu: garam');
  assert.deepEqual(kode(q), ['JUDUL_BUKAN_KAPITAL', 'JUDUL_BUKAN_KAPITAL']);
});

test('FIKTIF B: elemen KAPITAL berkurung isi setelah titik di teks berkomponen → KOMPONEN_TANPA_TITIK_DUA', () => {
  const r = p('MI: tepung. BAWANG GORENG (minyak, bawang).');
  assert.equal(r.komposisi[1].jenis, 'komponen');
  assert.deepEqual(kode(r), ['KOMPONEN_TANPA_TITIK_DUA']);
  // Tanpa komponen lain: bukan komponen, tetapi titik di tengah ditandai.
  const q = p('Tepung. BAWANG GORENG (minyak, bawang)');
  assert.equal(q.komposisi[1].jenis, 'majemuk');
  assert.deepEqual(kode(q), ['TITIK_DI_TENGAH']);
});

test('FIKTIF B: titik dua di dalam kurung tidak dianggap judul', () => {
  const r = p('Pemanis (ADI: 5 mg), gula');
  assert.deepEqual(nama(r.komposisi), ['Pemanis', 'gula']);
  assert.equal(r.komposisi[0].jenis, 'bahan');
});

// ---------- D. pemisah hilang ----------
test('FIKTIF D: kata baru setelah kurung tanpa pemisah → dipisah + PEMISAH_HILANG', () => {
  const r = p('Madu (0.2%) Pengawet (natrium benzoat, kalium sorbat), garam');
  assert.deepEqual(nama(r.komposisi), ['Madu', 'Pengawet', 'garam']);
  assert.deepEqual(r.komposisi[0].persen, { nilai: 0.2, kualifier: '=' });
  assert.deepEqual(kode(r), ['PEMISAH_HILANG']);
  assert.deepEqual(r.peringatan[0].jalur, [1]);
  const w = r.peringatan[0].posisi;
  assert.ok(w.akhir > w.awal, 'posisi peringatan menunjuk celah');
});

// ---------- E. persen ----------
test('FIKTIF E: bentuk persen dikenal dan kualifier', () => {
  const kasus = [
    ['Kakao 8%', { nilai: 8, kualifier: '=' }], ['Kakao (3.95%)', { nilai: 3.95, kualifier: '=' }],
    ['Kakao 0,5%', { nilai: 0.5, kualifier: '=' }], ['Kakao min. 5%', { nilai: 5, kualifier: '>=' }],
    ['Kakao minimal 5%', { nilai: 5, kualifier: '>=' }], ['Kakao min 5%', { nilai: 5, kualifier: '>=' }],
    ['Kakao ≥ 5%', { nilai: 5, kualifier: '>=' }], ['Kakao (min. 5%)', { nilai: 5, kualifier: '>=' }]
  ];
  for (const [t, persen] of kasus) {
    const r = p(t);
    assert.equal(r.komposisi[0].tercetak, 'Kakao', t);
    assert.deepEqual(r.komposisi[0].persen, persen, t);
    assert.deepEqual(kode(r), [], t);
  }
});

test('FIKTIF E: persen campuran sebelum kurung isi', () => {
  const r = p('Campuran krim 60% (minyak, gula)');
  assert.equal(r.komposisi[0].tercetak, 'Campuran krim');
  assert.deepEqual(r.komposisi[0].persen, { nilai: 60, kualifier: '=' });
  assert.deepEqual(nama(r.komposisi[0].isi), ['minyak', 'gula']);
});

test('FIKTIF E: PERSEN_TIDAK_DIKENAL dan PERSEN_GANDA', () => {
  const r = p('Garam maks. 2%');
  assert.equal(r.komposisi[0].persen, undefined);
  assert.equal(r.komposisi[0].tercetak, 'Garam maks. 2%');
  assert.deepEqual(kode(r), ['PERSEN_TIDAK_DIKENAL']);
  const q = p('Kakao 8% (5%)');
  assert.deepEqual(q.komposisi[0].persen, { nilai: 8, kualifier: '=' });
  assert.deepEqual(kode(q), ['PERSEN_GANDA']);
});

// ---------- F. INS ----------
test('FIKTIF F: kurung satu INS → ins pada elemen (BTP); awalan ins dibuang', () => {
  for (const [t, ins] of [['antioksidan (319)', '319'], ['lesitin (ins322)', '322'], ['lesitin (INS 322)', '322'], ['pewarna (150d)', '150d']]) {
    const r = p(t);
    assert.equal(r.komposisi[0].jenis, 'BTP', t);
    assert.equal(r.komposisi[0].ins, ins, t);
    assert.equal(r.komposisi[0].isi, undefined, t);
  }
});

test('FIKTIF F: kurung beberapa INS → BTP_kelompok; akhiran romawi bagian dari kode', () => {
  const r = p('Pengatur keasaman (500(i), 501(i), 452(ii))');
  const n = r.komposisi[0];
  assert.equal(n.jenis, 'BTP_kelompok');
  assert.deepEqual(nama(n.isi), ['500(i)', '501(i)', '452(ii)']);
  assert.deepEqual(n.isi.map(x => x.ins), ['500(i)', '501(i)', '452(ii)']);
  assert.deepEqual(kode(r), []);
});

test('FIKTIF F: campuran nama + INS → majemuk (bukan semua BTP)', () => {
  const r = p('Pengemulsi (lesitin kedelai, 471)');
  assert.equal(r.komposisi[0].jenis, 'majemuk');
  assert.deepEqual(r.komposisi[0].isi.map(x => x.jenis), ['bahan', 'BTP']);
});

test('FIKTIF F: kode E tidak diubah menjadi INS → KODE_E', () => {
  const r = p('Pengemulsi (E322)');
  assert.equal(r.komposisi[0].ins, undefined);
  assert.equal(r.komposisi[0].isi[0].tercetak, 'E322');
  assert.ok(kode(r).includes('KODE_E'));
});

// ---------- G. kadar & keterangan ----------
test('FIKTIF G: kadar angka+satuan/per bukan bahan; kurung "Kata:" → keterangan', () => {
  const r = p('Sorbitol, pemanis sukralosa 12mg/sachet (ADI: 15mg/kg berat badan/hari), bubuk jagung');
  assert.deepEqual(nama(r.komposisi), ['Sorbitol', 'pemanis sukralosa', 'bubuk jagung']);
  const n = r.komposisi[1];
  assert.deepEqual(n.kadar, { tercetak: '12mg/sachet', nilai: 12, satuan: 'mg', per: 'sachet' });
  assert.equal(n.keterangan_tercetak, 'ADI: 15mg/kg berat badan/hari');
  assert.equal(n.isi, undefined);
  assert.deepEqual(kode(r), ['KETERANGAN_DALAM_KURUNG']);
});

test('FIKTIF G: angka tanpa "/" tetap bagian nama', () => {
  const r = p('Vitamin B12, mineral 2 mg');
  assert.deepEqual(nama(r.komposisi), ['Vitamin B12', 'mineral 2 mg']);
  assert.equal(r.komposisi[1].kadar, undefined);
});

// ---------- H. struktur golongan (nama jenis) ----------
test('FIKTIF H: kurung satu nama non-INS → isi + ISI_SATU_ELEMEN (pemecah tidak membedakan KS4/KS6)', () => {
  const r = p('minyak nabati (sawit), antioksidan (asam askorbat)');
  assert.ok(r.komposisi.every(n => n.isi && n.isi.length === 1));
  assert.deepEqual(kode(r), ['ISI_SATU_ELEMEN', 'ISI_SATU_ELEMEN']);
  assert.deepEqual(r.peringatan.map(w => w.jalur), [[0], [1]]);
});

test('FIKTIF H: kurung contain/mengandung → awalan dibuang, isi + KURUNG_MENGANDUNG', () => {
  for (const t of ['susu bubuk (mengandung laktosa)', 'flavour (contain enhancer (621, 627))', 'krimer (contains milk)']) {
    const r = p(t);
    assert.deepEqual(kode(r), ['KURUNG_MENGANDUNG'], t);
    assert.ok(!/^(mengandung|contain)/i.test(r.komposisi[0].isi[0].tercetak), t);
  }
});

test('FIKTIF H: dua kurung isi → digabung + KURUNG_GANDA', () => {
  const r = p('Perisa (vanila, karamel) (cokelat, kopi)');
  assert.deepEqual(nama(r.komposisi[0].isi), ['vanila', 'karamel', 'cokelat', 'kopi']);
  assert.deepEqual(kode(r), ['KURUNG_GANDA']);
});

test('FIKTIF: elemen diawali kurung → ELEMEN_TANPA_NAMA, tidak diurai', () => {
  const r = p('Gula, (5%)');
  assert.equal(r.komposisi[1].tercetak, '(5%)');
  assert.deepEqual(kode(r), ['ELEMEN_TANPA_NAMA']);
});

// ---------- I. teks kotor tidak diperbaiki ----------
test('FIKTIF I: kata terpecah tidak digabung; huruf & salah ketik dibiarkan', () => {
  const r = p('gula, monosodium, glutamat, GaRaM');
  assert.deepEqual(nama(r.komposisi), ['gula', 'monosodium', 'glutamat', 'GaRaM']);
  assert.deepEqual(kode(r), []);
});

// ---------- batas tugas ----------
test('pemecah tidak mengisi kelompok_kamus, golongan, nama_jenis, alergen, catatan', () => {
  const dilarang = ['kelompok_kamus', 'golongan', 'nama_jenis', 'alergen', 'catatan', 'usulan_kurator'];
  const semua = [FIKTIF.produk[0], ...V2.produk].map(x => x.lapis1.komposisi_tercetak).filter(Boolean);
  for (const t of semua) (function jelajah(arr) {
    for (const n of arr || []) { for (const k of dilarang) assert.equal(n[k], undefined, `${k} di "${n.tercetak}"`); jelajah(n.isi); }
  })(parse(t).komposisi);
});

test('kode sumber pemecah tidak memuat nama produk/merek dari data contoh', () => {
  const src = fs.readFileSync(path.join(__dirname, '../ingredient-parser.js'), 'utf8').toLowerCase();
  const merek = new Set(V2.produk.flatMap(x => [x.merek, x.nama]).map(s => s.toLowerCase()));
  for (const m of merek) if (m.length > 3) assert.ok(!src.includes(m), `nama "${m}" ada di kode pemecah`);
});

// ---------- invarian ----------
test('posisi dan segmen selalu menunjuk teks asli; jalur peringatan menunjuk simpul yang ada', () => {
  const teks = [FIKTIF.produk[0], ...V2.produk].map(x => x.lapis1.komposisi_tercetak).filter(Boolean)
    .concat(['Madu (0.2%) Pengawet (natrium benzoat)', 'MI: tepung. BAWANG GORENG (minyak, bawang).', 'Gula,, garam,', 'Perisa (a, b) (c)']);
  for (const t of teks) {
    const r = parse(t);
    const ada = new Set();
    (function jelajah(arr, j) {
      (arr || []).forEach((n, i) => {
        const jj = j.concat(i); ada.add(jj.join('.'));
        assert.equal(t.slice(n.posisi.awal, n.posisi.akhir), n.tercetak, t);
        assert.ok(n.segmen.awal <= n.posisi.awal && n.segmen.akhir >= n.posisi.akhir, `segmen ${n.tercetak}`);
        jelajah(n.isi, jj);
      });
    })(r.komposisi, []);
    for (const w of r.peringatan) if (w.jalur) assert.ok(ada.has(w.jalur.join('.')), `jalur ${w.jalur} pada "${t}"`);
  }
});

test('deterministik: hasil sama bila dijalankan dua kali', () => {
  for (const x of V2.produk) if (x.lapis1.komposisi_tercetak) assert.deepEqual(parse(x.lapis1.komposisi_tercetak), parse(x.lapis1.komposisi_tercetak));
});

test('keluaran pemecah sah menurut validator skema bila ditandai usulan_kurator "komposisi"', () => {
  let adaGolonganKosong = false;
  for (const x of [FIKTIF.produk[0], ...V2.produk.filter(y => y.lapis1.komposisi_tercetak)]) {
    const prod = structuredClone(x);
    prod.lapis2 = { komposisi: parse(prod.lapis1.komposisi_tercetak).komposisi, alergen: prod.lapis2 ? prod.lapis2.alergen : null, tag_peringatan: prod.lapis2 ? prod.lapis2.tag_peringatan : null, usulan_kurator: ['komposisi'] };
    const r = S.validateProduct(prod);
    assert.deepEqual(r.galat, [], x.id);
    // Tanpa tanda usulan: BTP tanpa golongan kembali menjadi galat.
    delete prod.lapis2.usulan_kurator;
    const g = S.validateProduct(prod).galat;
    assert.ok(g.every(e => e.field.endsWith('.golongan')), x.id);
    if (g.length) adaGolonganKosong = true;
  }
  assert.ok(adaGolonganKosong);
});

test('validator menolak posisi yang tidak cocok dengan teks', () => {
  const prod = structuredClone(FIKTIF.produk[0]);
  prod.lapis2.komposisi[0].posisi = { awal: 1, akhir: 4 };
  assert.ok(S.validateProduct(prod).galat.some(g => g.field === 'lapis2.komposisi[0].posisi'));
  prod.lapis2.komposisi[0].posisi = { awal: 0, akhir: 4 };
  prod.lapis2.komposisi[0].segmen = { awal: 1, akhir: 4 };
  assert.ok(S.validateProduct(prod).galat.some(g => g.field === 'lapis2.komposisi[0].segmen'));
});

// ---------- FIKTIF dari fixture ----------
test('FIKTIF fixture: maltodekstrin, min. 5%, kurung mengandung', () => {
  const r = p(FIKTIF.produk[0].lapis1.komposisi_tercetak);
  assert.deepEqual(nama(r.komposisi), ['Gula', 'maltodekstrin', 'bubuk kakao', 'susu bubuk', 'garam', 'pengemulsi lesitin kedelai', 'perisa identik alami vanila']);
  assert.deepEqual(r.komposisi[3].persen, { nilai: 5, kualifier: '>=' });
  assert.deepEqual(kode(r), ['KURUNG_MENGANDUNG']);
});

// ---------- evaluator (§10.5) ----------
test('evaluator: kategori benar / salah_ditandai / salah_diam_diam / hilang / tambahan', () => {
  const teks = 'Gula, minyak (sawit), garam 2%, air dan es';   // FIKTIF
  const hasil = parse(teks);
  const kunci = [
    { tercetak: 'Gula', jenis: 'bahan' },                                   // benar
    { tercetak: 'minyak', jenis: 'bahan', keterangan_tercetak: 'sawit' },   // salah_ditandai (ISI_SATU_ELEMEN), "sawit" tambahan_ditandai
    { tercetak: 'garam', jenis: 'bahan' },                                  // salah_diam_diam (persen beda)
    { tercetak: 'air dan es', jenis: 'bahan' }                              // hilang (pemecah memecah "dan"), tanpa koma? ada koma → tanpa peringatan
  ];
  const h = E.nilai(teks, kunci, hasil);
  const kat = Object.fromEntries(h.simpul.map(s => [s.tercetak, s.kategori]));
  assert.equal(kat['Gula'], 'benar');
  assert.equal(kat['minyak'], 'salah_ditandai');
  assert.equal(kat['garam'], 'salah_diam_diam');
  assert.equal(kat['air dan es'], 'hilang_tanpa_peringatan');
  const tamb = Object.fromEntries(h.tambahan.map(t => [t.tercetak, t.kategori]));
  assert.equal(tamb['sawit'], 'tambahan_ditandai');
  assert.equal(tamb['air'], 'tambahan_diam_diam');
  assert.equal(tamb['es'], 'tambahan_diam_diam');
  const c = E.hitung(h);
  assert.equal(c.diam_diam, 2);
});

test('evaluator: hilang_ditandai bila peringatan menimpa letak simpul kunci', () => {
  const teks = 'Minyak nabati dan bawang';   // FIKTIF; satu-satunya pemisah "dan" → peringatan
  const h = E.nilai(teks, [{ tercetak: 'Minyak nabati dan bawang', jenis: 'bahan' }], parse(teks));
  assert.equal(h.simpul[0].kategori, 'hilang_ditandai');
});

test('setiap kode peringatan diuji minimal sekali', () => {
  assert.deepEqual(KODE_PERINGATAN.filter(k => !dicakup.has(k)), []);
});
