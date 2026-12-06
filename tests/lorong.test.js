const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../lorong.js');
const M = require('../catalog-migrate.js');
const { produk } = require('../katalog-bawaan.js');
const daftar = produk.map(p => M.keTampilanV04(p).produk);
const abc = daftar.find(p => p.id === 'abc-minuman-buah-mangga-250ml');
const nabati = daftar.find(p => p.id === 'nabati-wafer-richeese-keju-35g');

test('pratinjau GGL memakai porsi dan tidak menyamakan nilai hilang dengan nol', () => {
  const gula = (jumlah, catatan) => L.pratinjau(abc, jumlah, catatan)[0];
  assert.deepEqual(gula(250, []), { key: 'sugar', acuan: 50, tercatat: 0, tambahan: 22.5, selisih: 27.5 });
  assert.equal(gula(200, [{ nutrients: { sugar: 40 } }]).selisih, -8);
  assert.equal(gula(200, [{ nutrients: { sugar: null } }]).selisih, null);
  assert.equal(gula(null, []).tambahan, null);
  assert.equal(L.pratinjau(abc, 250, [])[2].tambahan, null);
  const tic = daftar.find(p => p.id.startsWith('tictac-'));
  assert.equal(L.pratinjau(tic, tic.packageSize, [])[0].tambahan, 0);
});

test('pita memperkirakan isi bersih, bukan mengalikan jumlah sajian tercetak', () => {
  assert.deepEqual(L.bedaSajian(abc), { faktor: 1.25, key: 'sugar', nilai: 22.5, perSajian: 18 });
  assert.equal(L.bedaSajian(nabati).faktor, 35 / 15);
  assert.equal(L.bedaSajian(daftar.find(p => p.id.startsWith('buavita-'))), null);
  assert.equal(L.bedaSajian({ ...abc, packageUnit: 'g' }), null);
});

test('pilihan lebih rendah disaring menurut kategori, kondisi dan satuan sebelum diurutkan', () => {
  const calon = (id, sugar, lainnya = {}) => ({ ...abc, id, subkategori: 'minuman-buah', nutrients: { sugar }, kondisi: 'sebagaimana_dijual', ...lainnya });
  const dasar = calon('awal', 18);
  const kandidat = [calon('sedikit', 16), calon('beda-kategori', 0, { category: 'Makanan' }), calon('tanpa-gula', 0),
    calon('beda-kondisi', 5, { kondisi: 'setelah_disajikan' }), calon('kosong', null), calon('beda-satuan', 0, { packageUnit: 'g', servingUnit: 'g' })];
  assert.deepEqual(L.pilihan(dasar, kandidat, 'sugar', p => p.kondisi).map(({ p, beda }) => [p.id, beda.a, beda.b]), [['tanpa-gula', 9, 0], ['sedikit', 9, 8]]);
});

test('kuis memiliki lima produk fisik berbeda, mempertahankan 0 dan melewati null', () => {
  const ronde = L.kuis(daftar, () => 0.99);
  assert.equal(ronde.length, 5);
  assert.equal(new Set(ronde.map(r => r.p.id)).size, 5);
  assert.ok(ronde.some(r => r.gram === 0));
  assert.equal(ronde.filter(r => r.gram === 0).length, 1);
  assert.ok(ronde.every(r => r.gram !== null && r.p.status === 'verified'));
  assert.deepEqual(L.kuis(daftar.slice(0, 2)), []);
});

test('Buavita hanya dibandingkan dengan minuman buah; kategori yang terlalu umum tidak cukup', () => {
  const kondisi = p => M.keTampilanV04(produk.find(r => r.id === p.id) || {}).tabelDipakai?.kondisi;
  const buavita = daftar.find(p => p.id.startsWith('buavita-'));
  assert.deepEqual(L.pilihan(buavita, daftar, 'sodium', kondisi).map(x => x.p.id), [abc.id]);
  assert.deepEqual(L.pilihan(buavita, daftar.filter(p => p !== abc), 'sodium', kondisi), []);
  assert.deepEqual(L.pilihan({ ...buavita, id: 'fiktif-minuman', name: 'Buavita' }, daftar, 'sodium', kondisi), []);
});

test('pilihan susu UHT mengikuti klasifikasi, bukan nama atau rasa', () => {
  const susu = daftar.find(p => p.id.startsWith('diamond-milk'));
  const ultra = daftar.find(p => p.id.startsWith('ultra-milk'));
  const minumanLain = [['Kopi Susu', 'kopi'], ['Teh Susu', 'teh'], ['Minuman Cokelat dengan Susu', 'minuman-cokelat'], ['Susu UHT', undefined]]
    .map(([name, subkategori], i) => ({ ...susu, id: `fiktif-${i}`, status: 'imported', name, subkategori, nutrients: { sugar: 0 } }));
  const susuKopi = { ...susu, id: 'fiktif-susu-kopi', status: 'imported', name: 'Susu UHT Rasa Kopi', subkategori: 'susu' };
  assert.deepEqual(L.pilihan(susu, [...minumanLain, ultra], 'sugar', () => 'sebagaimana_dijual').map(x => x.p.id), [ultra.id]);
  assert.deepEqual(L.pilihan(susuKopi, [...minumanLain, ultra], 'sugar', () => 'sebagaimana_dijual').map(x => x.p.id), [ultra.id]);
  assert.deepEqual(L.pilihan({ ...susuKopi, subkategori: undefined }, [ultra], 'sugar', () => 'sebagaimana_dijual'), []);
  assert.deepEqual(L.pilihan({ ...susu, status: 'imported' }, [ultra], 'sugar', () => 'sebagaimana_dijual'), []);
});

test('banyak produk nol tidak bisa mengisi lima ronde; sumber foto dibaca satu kali', () => {
  const nol = Array.from({ length: 6 }, (_, i) => ({ ...abc, id: `fiktif-${i}`, nutrients: { sugar: 0 } }));
  assert.deepEqual(L.kuis([...nol, abc]), []);
  assert.equal(L.sumberKuis(produk.find(p => p.id === abc.id)), 'Foto label pada kemasan fisik');
});

test('kilas mingguan membatasi tanggal dan memisahkan data tak diketahui dari nol', () => {
  const e = (date, sugar, productName = 'ABC') => ({ date, nutrients: { sugar }, productName });
  const ringkas = catatan => L.rekap(catatan, '2026-12-01', '2026-12-07');
  assert.deepEqual(ringkas([]), { gula: null, tidakDiketahui: 0, hari: 0, teratas: [] });
  assert.deepEqual(ringkas([e('2026-11-30', 9), e('2026-12-01', 0), e('2026-12-07', null), e('2026-12-08', 9)]),
    { gula: 0, tidakDiketahui: 1, hari: 2, teratas: [{ nama: 'ABC', jumlah: 2 }] });
});

test('sorotan memakai teks peringatan tercetak, bukan klaim pemanis atau tebakan dari komposisi', () => {
  const label = produk.find(p => p.id.startsWith('tictac-')).lapis1;
  assert.equal(L.peringatan(label).length, 2);
  assert.ok(L.peringatan(label).every(teks => label.peringatan_tercetak.includes(teks)));
  assert.deepEqual(L.peringatan({ komposisi_tercetak: 'mengandung fenilalanin' }), []);
});

test('catatan demo memakai takaran dan angka katalog; hari ini empat produk berbeda', () => {
  const [sajian] = L.mingguDemo([abc], ['2026-12-07']);
  assert.equal(sajian.nutrients.sugar, 18);
  assert.equal(sajian.date, '2026-12-07');
  const catatan = L.mingguDemo(daftar, ['2026-12-06', '2026-12-07']);
  assert.equal(catatan.filter(e => e.date === '2026-12-06').length, 1);
  const hariIni = catatan.filter(e => e.date === '2026-12-07');
  assert.equal(new Set(hariIni.map(e => e.productId)).size, 4);
  assert.equal(hariIni.find(e => e.productId === abc.id).nutrients.sugar, 18);
  assert.equal(hariIni.find(e => e.productId === abc.id).nutrients.fat, null);
  assert.deepEqual(L.mingguDemo([], ['2026-12-07']), []);
});

test('cari cepat menerima kata dalam urutan berbeda dan mengabaikan aksen', () => {
  const data = [{ nama: 'Susu Cokelat', cari: 'ABC Susu Cokélat' }, { nama: 'Wafer Keju' }];
  assert.deepEqual(L.cari(data, 'cokelat abc'), [data[0]]);
  assert.deepEqual(L.cari(data, 'susu keju'), []);
});
