const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../profil.js'), A = require('../acuan-gizi.js'), H = require('../ringkasan-harian.js'), PK = require('../paket.js');
const K = require('../ingredient-dictionary.js');
const { produk } = require('../katalog-bawaan.js');

function storage(entries = {}, quota = false) {
  const map = new Map(Object.entries(entries));
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => {
    if (quota) throw new Error('QuotaExceededError');
    assert.equal(key, P.DATA, 'v3 harus tetap utuh');
    map.set(key, value);
  } };
}

test('preferensi membedakan pernyataan label dan istilah terkait, tanpa duplikat atau fragmen skim', () => {
  const profil = { kategoriHindari: ['susu', 'pemanis_buatan', 'fenilalanin'], preferensi: 'susu, Garam' };
  const cocok = P.kecocokan({ komposisi_tercetak: 'Susu Bubuk Skim, susu, garam, aspartam',
    pernyataan_alergen: 'Lihat bahan tebal', dapat_mengandung: 'Susu',
    peringatan_tercetak: ['Mengandung fenilalanin.'] }, profil, K.cocokkanTeks);
  assert.deepEqual(cocok, { mengandung: [], mungkin: ['susu'], terkait: ['susu', 'garam', 'aspartam', 'fenilalanin'] });
  assert.deepEqual(P.kecocokan({ komposisi_tercetak: 'susu kedelai' }, { kategoriHindari: ['susu'] }, K.cocokkanTeks).terkait, []);
  assert.deepEqual(P.kecocokan({ peringatan_tercetak: ['Tanpa Pemanis Buatan.'] }, profil, K.cocokkanTeks).terkait, []);
  assert.ok(Math.abs(P.imt(160, 64) - 25) < 1e-10);
  assert.equal(P.imt(null, 64), null);
});

test('preferensi kacang pohon membaca Kacang Hazel dari peringatan Nabati Richeese', () => {
  const label = produk.find(p => p.id === 'nabati-wafer-richeese-keju-35g').lapis1;
  const profil = { kategoriHindari: ['kacang_pohon'] };
  assert.deepEqual(P.kecocokan(label, profil, K.cocokkanTeks), {
    mengandung: [], mungkin: ['Kacang Hazel'], terkait: []
  });
  const nama = ['Kacang mede', 'Almon', 'Pistasio', 'Pekan', 'Makadamia'];
  const tambahan = { pernyataan_alergen: [...nama, 'Kacang Tanah', 'Kemiri'].join(', ') };
  assert.deepEqual(P.kecocokan(tambahan, profil, K.cocokkanTeks).mengandung, nama);
});

test('v3 tetap persis sama; v4 dibaca tanpa migrasi ulang atau membuat profil otomatis', () => {
  const v3 = '{"products":[{"id":"fiktif"}], "consumption":[{"id":"catatan-fiktif"}]}';
  const s = storage({ [P.LAMA]: v3 });
  const awal = P.baca(s);
  assert.equal(awal.sumber.products[0].id, 'fiktif');
  awal.data.tamu.consumption = awal.sumber.consumption;
  const { raw } = P.tulis(s, awal.raw, awal.data);
  assert.deepEqual(P.baca(s), { data: awal.data, raw });
  assert.deepEqual(P.baca(s).data.profil, {});
  assert.equal(s.getItem(P.LAMA), v3);
  assert.equal(P.tulis(s, null, awal.data).konflik, true);
});

test('storage bersih, JSON rusak, dan kegagalan kuota', () => {
  const tamu = P.baca(storage());
  assert.deepEqual(tamu.data.tamu.consumption, []);
  assert.equal(tamu.sumber, null);
  for (const key of [P.LAMA, P.DATA]) {
    const rusak = storage({ [key]: '{' });
    assert.equal(P.baca(rusak).gagal, true);
    assert.equal(rusak.getItem(key), '{');
  }
  const penuh = storage({ [P.LAMA]: '{}' }, true);
  const awal = P.baca(penuh);
  assert.deepEqual(P.tulis(penuh, awal.raw, awal.data), { gagal: true });
  assert.equal(penuh.getItem(P.DATA), null);
  assert.equal(penuh.getItem(P.LAMA), '{}');
});

test('profil opsional dan berat bertanggal, urut, angka positif', () => {
  const hari = '2026-12-07';
  assert.equal(P.isian({ nama: ' ', tinggiCm: null }), null);
  assert.equal(P.isian({ nama: 'Ayu', tinggiCm: 0 }), null);
  assert.equal(P.inisial('  Ayu Putri '), 'AP');
  assert.equal(P.isian({ nama: ' Ayu ', tinggiCm: 160.5 }).nama, 'Ayu');
  assert.equal(P.catatBerat([], '2026-11-31', 55, hari), null);
  assert.equal(P.catatBerat([], '2026-12-08', 55, hari), null);
  const satu = P.catatBerat([], hari, 55, hari);
  const dua = P.catatBerat(satu, '2026-12-02', 56, hari);
  assert.deepEqual(dua.map(e => e.kg), [56, 55]);
  assert.deepEqual(P.catatBerat(dua, hari, 55.5, hari).map(e => e.kg), [56, 55.5]);
});

test('seluruh acuan AKG Lampiran I Tabel 1 tepat per kelompok', () => {
  assert.deepEqual(A.pilihan.map(p => Object.values(p.nilai)), [
    [2650,75,85,400,37],[2650,65,75,430,37],[2550,65,70,415,36],[2150,65,60,340,30],
    [1800,64,50,275,25],[1600,64,45,235,22],[2100,65,70,300,29],[2250,60,65,360,32],
    [2150,60,60,340,30],[1800,60,50,280,25],[1550,58,45,230,22],[1400,58,40,200,20]
  ]);
  assert.equal(A.cari('1-4').label, 'Perempuan, 65–80 tahun');
  assert.equal(A.cari('1-5').label, 'Perempuan, di atas 80 tahun');
  assert.equal(A.cari(''), null);
});

test('tren menandai celah, nol tercetak, subtotal, dan pergantian bulan', () => {
  const data = [{ date: '2026-12-31', nutrients: { sugar: 0 } }, { date: '2027-01-01', nutrients: { sugar: 7 } }, { date: '2027-01-01', nutrients: {} }];
  assert.deepEqual(H.tren(data, '2027-01-02', 3, 'sugar'), [
    { tanggal: '2026-12-31', nilai: 0, lengkap: true, ada: true },
    { tanggal: '2027-01-01', nilai: 7, lengkap: false, ada: true },
    { tanggal: '2027-01-02', nilai: null, lengkap: false, ada: false }
  ]);
  assert.equal(H.beruntun(data, '2027-01-02'), 2);
  assert.equal(H.csv([['"u"', ' =1', null, 0]]), '"""u""","\' =1","",0');
});

test('paket demo dan aturan sponsor: rute, kategori, tanggal, dan gabungan hak akses', () => {
  assert.equal(PK.kode(' kampus-demo '), true);
  assert.equal(PK.kode('FIKTIF'), false);
  assert.equal(PK.akses().banding, 2);
  assert.equal(PK.akses({ institusi: PK.KODE }).laporan, false);
  assert.deepEqual(PK.akses({ plus: true, institusi: PK.KODE }), { plus: true, institusi: true, banding: 4, hari: 30, laporan: true, bebasIklan: true });
  const tanggal = '2026-12-07';
  for (const rute of ['catalog', 'daily', 'product']) assert.equal(PK.tampil(rute, false, {}, tanggal), true);
  for (const rute of ['scan', 'modal', 'compare', 'paket']) assert.equal(PK.tampil(rute, false, {}, tanggal), false);
  assert.equal(PK.tampil('daily', true, {}, tanggal), false);
  assert.equal(PK.tampil('daily', false, { [PK.SPONSOR.id]: tanggal }, tanggal), false);
  assert.equal(PK.tampil('daily', false, {}, tanggal, { ...PK.SPONSOR, kategori: 'pangan' }), false);
});
