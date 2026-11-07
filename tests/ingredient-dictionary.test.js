/* Unit test kamus "nama lain" (ingredient-dictionary.js).
   Jalankan: node --test tests/ingredient-dictionary.test.js
   Teks komposisi yang ditulis langsung di file ini FIKTIF. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const K = require('../ingredient-dictionary.js');
const S = require('../catalog-schema.js');
const { parse } = require('../ingredient-parser.js');

const V2 = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/contoh_label_asli/contoh_label_asli.v2.json'), 'utf8'));
const FIKTIF = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/katalog_fiktif.json'), 'utf8'));
const entri = teks => K.cocokkanTeks(teks).map(m => m.entri.id);

test('semua entri berstatus belum_ditinjau, tanpa sumber karangan, kode sesuai skema', () => {
  for (const e of K.ENTRI) {
    assert.equal(e.status, 'belum_ditinjau', e.id);
    assert.equal(e.sumber, null, e.id);
    if (e.kelompok) assert.ok(S.KELOMPOK_KAMUS.includes(e.kelompok), e.id);
    if (e.alergen) assert.ok(S.ALERGEN.includes(e.alergen), e.id);
    if (!e.penghalang) assert.ok(e.kelompok || e.alergen, `${e.id} tanpa kelompok/alergen`);
  }
  for (const v of Object.values(K.INS)) {
    if (v.kelompok) assert.ok(S.KELOMPOK_KAMUS.includes(v.kelompok));
    if (v.alergen) assert.ok(S.ALERGEN.includes(v.alergen));
  }
});

test('setiap kelompok yang diminta punya entri', () => {
  for (const k of ['gula', 'karbohidrat_cepat_cerna', 'poliol', 'pemanis_buatan', 'natrium', 'lemak_trans']) {
    assert.ok(K.ENTRI.some(e => e.kelompok === k), k);
  }
  assert.ok(K.ENTRI.some(e => e.alergen), 'turunan alergen');
});

test('frasa tidak ganda antar-entri', () => {
  const lihat = new Map();
  for (const e of K.ENTRI) for (const f of e.frasa) {
    const k = K.token(f).map(t => t.k).join(' ');
    assert.ok(!lihat.has(k), `frasa "${f}" ada di ${lihat.get(k)} dan ${e.id}`);
    lihat.set(k, e.id);
  }
});

test('penjelasan netral: tanpa kata penilaian', () => {
  const dilarang = /\b(sehat|tidak sehat|berbahaya|bahaya|aman|menipu|buruk|racun|jahat|hindari)\b/i;
  for (const e of K.ENTRI) assert.ok(!dilarang.test(e.penjelasan), `${e.id}: ${e.penjelasan}`);
});

test('FIKTIF: pencocokan frasa terpanjang', () => {
  assert.deepEqual(entri('Sirup jagung tinggi fruktosa'), ['hfcs']);
  assert.deepEqual(entri('gula inversi'), ['gula-inversi']);
  assert.deepEqual(entri('sirup glukosa, gula'), ['sirup-glukosa', 'gula']);
  assert.deepEqual(entri('Monosodium glutamate'), ['msg']);
  assert.deepEqual(entri('Tepung terigu'), ['gluten']);
});

test('FIKTIF: frasa penghalang mencegah salah cocok', () => {
  assert.deepEqual(entri('non-hydrogenated vegetable oil (palm)'), []);
  assert.deepEqual(entri('minyak nabati terhidrogenasi sebagian'), ['hidrogenasi-sebagian']);
  assert.deepEqual(entri('susu kedelai'), ['kedelai']);
  assert.deepEqual(entri('krimer nabati'), []);
  assert.deepEqual(entri('santan (susu kelapa)'), []);
});

test('FIKTIF: kelompok utama dikenali (ID & EN)', () => {
  const kel = t => K.cocokkanTeks(t).map(m => m.entri.kelompok);
  assert.deepEqual(kel('maltodekstrin'), ['karbohidrat_cepat_cerna']);
  assert.deepEqual(kel('Xylitol, maltitol, sorbitol'), ['poliol', 'poliol', 'poliol']);
  assert.deepEqual(kel('pemanis buatan sukralosa'), ['pemanis_buatan', 'pemanis_buatan']);
  assert.deepEqual(kel('natrium benzoat'), ['natrium']);
  assert.deepEqual(kel('sodium bicarbonate'), ['natrium']);
  assert.deepEqual(kel('Garam'), ['natrium']);
});

test('analisis memindai keterangan_tercetak (laktosa sebagai keterangan)', () => {
  const p = FIKTIF.produk[0];
  const a = K.analisis(p.lapis2.komposisi);
  const lak = a.temuan.find(t => t.entri_id === 'laktosa');
  assert.ok(lak);
  assert.equal(lak.sumber, 'keterangan');
  assert.equal(lak.urutan, '4');
  const jg = K.jenisGula(p.lapis2.komposisi, p);
  const item = jg.gula.find(x => x.teks === 'laktosa');
  assert.ok(item && item.keterangan === true, 'laktosa tampil dengan tanda "disebut sebagai keterangan"');
});

test('kode INS dikenali; sulfit selalu ragu', () => {
  const a = K.analisis([{ tercetak: 'pengawet', jenis: 'BTP_kelompok', isi: [{ tercetak: '211', jenis: 'BTP', ins: '211' }, { tercetak: '223', jenis: 'BTP', ins: '223' }] },
    { tercetak: '500(i)', jenis: 'BTP', ins: '500(i)' }]);
  const per = a.temuan.map(t => `${t.tercetak}:${t.kelompok || ''}:${t.alergen || ''}`);
  assert.ok(per.includes('211:natrium:'));
  assert.ok(per.includes('223:natrium:sulfit'));
  assert.ok(per.includes('500(i):natrium:'));
  assert.ok(a.peringatan.some(w => w.kode === 'KAMUS_RAGU' && w.pesan.includes('INS 223')));
});

test('FIKTIF: nama dalam perisa diberi tanda ragu, bukan dipastikan', () => {
  const a = K.analisis([{ tercetak: 'Perisa sintetik madu', jenis: 'bahan' }, { tercetak: 'madu', jenis: 'bahan' }]);
  const [perisa, madu] = a.temuan;
  assert.ok(perisa.ragu);
  assert.equal(madu.ragu, null);
  const jg = K.jenisGula([{ tercetak: 'Perisa sintetik madu', jenis: 'bahan' }], null);
  assert.equal(jg.gula.length, 0);
  assert.equal(jg.ragu.length, 1);
});

test('FIKTIF: kata terpecah terdeteksi (KATA_TERPECAH)', () => {
  const k = parse('gula, monosodium, glutamate, garam').komposisi;
  const a = K.analisis(k);
  assert.ok(a.peringatan.some(w => w.kode === 'KATA_TERPECAH' && w.jalur.join() === '1'));
});

test('contoh v2: setiap kelompok & alergen hasil kurasi juga ditemukan kamus (recall kunci)', () => {
  const hilang = [];
  for (const p of V2.produk) {
    if (!p.lapis2 || !p.lapis2.komposisi) continue;
    const per = new Map();
    for (const t of K.analisis(p.lapis2.komposisi).temuan) {
      const k = t.jalur.join('.');
      if (!per.has(k)) per.set(k, new Set());
      if (t.kelompok) per.get(k).add(t.kelompok);
      if (t.alergen) per.get(k).add(`al:${t.alergen}`);
    }
    (function jelajah(arr, j) {
      (arr || []).forEach((n, i) => {
        const jj = j.concat(i), ada = per.get(jj.join('.')) || new Set();
        for (const k of n.kelompok_kamus || []) if (!ada.has(k)) hilang.push(`${p.id} ${n.tercetak} ${k}`);
        for (const k of n.alergen || []) if (!ada.has(`al:${k}`)) hilang.push(`${p.id} ${n.tercetak} al:${k}`);
        jelajah(n.isi, jj);
      });
    })(p.lapis2.komposisi, []);
  }
  assert.deepEqual(hilang, []);
});

test('jenisGula: item kurasi tidak digandakan oleh kamus; gula total dibaca dari tabel', () => {
  const p = V2.produk.find(x => x.id === 'real-koala-march-strawberry-37g');
  const jg = K.jenisGula(p.lapis2.komposisi, p);
  assert.deepEqual(jg.gula.map(x => `${x.urutan} ${x.teks}`), ['2.2 gula', '2.3 laktosa', '5 Gula', '6 Gula inversi']);
  assert.deepEqual(jg.gulaTotal, []);
  const f = FIKTIF.produk[0];
  assert.deepEqual(K.jenisGula(f.lapis2.komposisi, f).gulaTotal.map(x => [x.nilai, x.kualifier]), [[18, '='], [60, '=']]);
});

test('tidak mengubah data masukan', () => {
  const k = structuredClone(FIKTIF.produk[0].lapis2.komposisi), salinan = structuredClone(k);
  K.analisis(k); K.jenisGula(k, null);
  assert.deepEqual(k, salinan);
});
