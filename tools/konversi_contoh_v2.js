#!/usr/bin/env node
/* Konversi data/contoh_label_asli/contoh_label_asli.json (skema lama, v0.1)
   → data/contoh_label_asli/contoh_label_asli.v2.json (skema katalog v2, docs/data_dictionary.md).
   File lama TIDAK diubah (masih dipakai cek_konsistensi.js).
   Deterministik: menjalankan ulang menghasilkan file yang sama.

   Pemakaian (dari folder utama repo):
     node tools/konversi_contoh_v2.js
     node tools/konversi_contoh_v2.js <masukan.json> <keluaran.json>

   Kode alergen hasil konversi otomatis (dari alergen: true dan dari teks pernyataan alergen)
   ditandai "usulan_kurator" agar diperiksa David. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MASUKAN = process.argv[2] || path.join(ROOT, 'data/contoh_label_asli/contoh_label_asli.json');
const KELUARAN = process.argv[3] || path.join(ROOT, 'data/contoh_label_asli/contoh_label_asli.v2.json');
/* Salinan yang dimuat aplikasi ("Muat contoh label asli"). data/contoh_label_asli/ tidak ikut dideploy
   (.vercelignore), jadi aplikasi membaca salinan ini. Harus identik (dicek tests/akses-deploy.test.js). */
const SALINAN_APP = path.join(ROOT, 'data/contoh/contoh_label_asli.v2.json');

/* Kata kunci → kode alergen. Hanya untuk MENGUSULKAN; hasilnya selalu ditandai usulan_kurator. */
const POLA_ALERGEN = [
  [/gluten|wheat|gandum|terigu|jelai|barley|\brye\b|\boats?\b|spelt/i, 'gluten'],
  [/\begg|telur/i, 'telur'],
  [/dairy|milk|susu|laktosa|lactose|caseinate|kasein|whey/i, 'susu'],
  [/\bsoy|kedelai/i, 'kedelai'],
  [/sulphite|sulfite|sulfit/i, 'sulfit'],
  [/celery|seledri/i, 'seledri'],
  [/sesame|wijen/i, 'wijen'],
  [/peanut|kacang tanah/i, 'kacang_tanah'],
  [/crustacean|krustase|udang/i, 'krustase'],
  [/\bfish\b|\bikan\b/i, 'ikan'],
  [/tree nut|kacang pohon/i, 'kacang_pohon'],
  [/mustard|moster/i, 'mustard']
];
/** Kode alergen yang disebut dalam teks, urut menurut posisi kemunculan pertama. */
function kodeAlergenDari(teks) {
  const hits = [];
  for (const [re, kode] of POLA_ALERGEN) {
    const m = re.exec(teks);
    if (m && !hits.some(h => h.kode === kode)) hits.push({ kode, pos: m.index });
  }
  return hits.sort((a, b) => a.pos - b.pos).map(h => h.kode);
}

const JENIS_SUMBER = [
  [/^openfoodfacts/i, 'openfoodfacts'],
  [/^toko daring/i, 'toko_daring'],
  [/^artikel/i, 'artikel']
];
function konversiSumber(s) {
  const cocok = JENIS_SUMBER.find(([re]) => re.test(s.jenis));
  const jenis = cocok ? cocok[1] : 'lainnya';
  const ket = s.jenis.match(/\((.*)\)/);
  return { jenis, url: s.url || null, diakses: s.diakses, keterangan: ket ? ket[1] : s.jenis };
}

function parseKadar(teks) {
  const m = String(teks).match(/^\s*([\d.,]+)\s*(mg|g|µg|%)\s*(?:\/\s*(.+))?$/);
  if (!m) throw new Error(`kadar tidak terbaca: ${teks}`);
  return { nilai: Number(m[1].replace(',', '.')), satuan: m[2], per: m[3] ? m[3].trim() : null };
}

function konversiBahan(n, teksKomposisi) {
  const out = { tercetak: n.tercetak, jenis: n.jenis };
  if (n.persen !== undefined && n.persen !== null) out.persen = { nilai: n.persen, kualifier: '=' };
  if (n.golongan) out.golongan = n.golongan.toLowerCase();
  if (n.nama_jenis) out.nama_jenis = n.nama_jenis.toLowerCase();
  if (n.ins) out.ins = n.ins;
  if (n.kadar) {
    // Teks kadar persis seperti di label (mis. "42mg/sachet"), bukan versi rapi di kunci jawaban lama.
    const p = parseKadar(n.kadar);
    const rapat = n.kadar.replace(/\s+/g, '');
    const tercetak = teksKomposisi && teksKomposisi.includes(rapat) ? rapat : n.kadar;
    out.kadar = { tercetak, ...p };
  }
  const usulan = [];
  if (n.alergen === true) {
    out.alergen = kodeAlergenDari(`${n.tercetak} ${n.catatan || ''}`);
    usulan.push('alergen');
  }
  if (n.kelompok_kamus) out.kelompok_kamus = [].concat(n.kelompok_kamus);
  if (n.catatan) out.catatan = n.catatan;
  if (n.isi) out.isi = n.isi.map(x => konversiBahan(x, teksKomposisi));
  if (usulan.length) out.usulan_kurator = usulan;
  return out;
}

function konversiBasis(teks) {
  const t = String(teks || '').toLowerCase();
  if (t.includes('tidak jelas')) return 'tidak_jelas';
  if (t.startsWith('per sajian')) return 'per_sajian';
  if (t.startsWith('per 100 ml')) return 'per_100ml';
  if (t.startsWith('per 100 g')) return 'per_100g';
  throw new Error(`basis tidak dikenal: ${teks}`);
}

const NAMA_TAMBAHAN = {
  vitA: 'Vitamin A', vitC: 'Vitamin C', vitB1: 'Vitamin B1', vitB2: 'Vitamin B2', vitB6: 'Vitamin B6',
  folat: 'Folat', vitB12: 'Vitamin B12', vitD: 'Vitamin D', vitE: 'Vitamin E', kalsium: 'Kalsium'
};
const GANTI_KUNCI = { salt_off: 'salt', addedSugar_off: 'addedSugar' };

function konversiGizi(g) {
  if (!g) return null;
  const nilai = {};
  for (const [k, v] of Object.entries(g.nilai || {})) {
    nilai[GANTI_KUNCI[k] || k] = v === null ? null : { nilai: v.nilai, satuan: v.satuan, kualifier: v.kualifier };
  }
  const tabel = {
    basis: konversiBasis(g.basis),
    // Label (versi sumber) tidak menyebut kondisi; tidak ditebak.
    kondisi: 'tidak_disebut',
    takaran_saji: g.takaran_saji ? { nilai: g.takaran_saji.nilai, satuan: g.takaran_saji.satuan } : null,
    sajian_per_kemasan: g.sajian_per_kemasan ? { nilai: g.sajian_per_kemasan.nilai, kira_kira: !!g.sajian_per_kemasan.kira_kira } : null,
    nilai
  };
  const tambahan = [];
  for (const [k, persen] of Object.entries(g.akg_tercetak || {})) {
    const akg = { nilai: persen, kualifier: '=' };
    if (nilai[k]) nilai[k].akg = akg;
    else if (NAMA_TAMBAHAN[k]) tambahan.push({ nama_tercetak: NAMA_TAMBAHAN[k], nilai: null, satuan: null, kualifier: null, akg });
    else throw new Error(`kunci AKG tidak dikenal: ${k}`);
  }
  if (tambahan.length) {
    tabel.nutrien_tambahan = tambahan;
    tabel.usulan_kurator = ['nutrien_tambahan'];
  }
  if (g.catatan_akg) {
    tabel.acuan_akg_tercetak = g.catatan_akg;
    const m = g.catatan_akg.match(/(\d[\d.]*)\s*kkal/);
    tabel.acuan_akg_kkal = m ? Number(m[1].replace('.', '')) : null;
  }
  return [tabel];
}

function konversiProduk(p, tanggal) {
  const l1 = p.lapis1;
  const bukanLabel = {};
  const catatan = [...(p.catatan_kualitas || [])];

  let alergen = l1.pernyataan_alergen, mungkin = l1.dapat_mengandung;
  // Teks alergen yang ditandai "(versi sumber)" bukan teks label → keluarkan dari lapis 1.
  if (/versi sumber/i.test(alergen || '') || /versi sumber/i.test(mungkin || '')) {
    bukanLabel.alergen = alergen; bukanLabel.dapat_mengandung = mungkin;
    alergen = null; mungkin = null;
  }
  if (l1.komposisi_versi_sumber) bukanLabel.komposisi = l1.komposisi_versi_sumber;
  if (l1.peringatan_versi_toko) bukanLabel.peringatan = l1.peringatan_versi_toko;

  let varian = p.varian;
  if (/^\s*(-|\(.*\))\s*$/.test(varian || '')) {
    catatan.push(`Varian di data lama tertulis "${varian}"; diganti null karena label (versi sumber) tidak menyebut varian.`);
    varian = null;
  }

  const lapis1 = {
    bahasa: l1.bahasa,
    komposisi_tercetak: l1.komposisi_tercetak,
    pernyataan_alergen: alergen,
    dapat_mengandung: mungkin,
    // Belum dicek ke kemasan: "tidak ada peringatan" belum diketahui.
    peringatan_tercetak: null
  };

  let lapis2 = null;
  if (p.lapis2_kunci_jawaban || alergen || mungkin) {
    const teks = l1.komposisi_tercetak;
    const al = {
      mengandung: alergen ? kodeAlergenDari(alergen) : null,
      dapat_mengandung: mungkin ? kodeAlergenDari(mungkin) : null
    };
    const usulanAl = ['mengandung', 'dapat_mengandung'].filter(k => al[k] !== null);
    if (usulanAl.length) al.usulan_kurator = usulanAl;
    lapis2 = {
      komposisi: p.lapis2_kunci_jawaban ? p.lapis2_kunci_jawaban.map(n => konversiBahan(n, teks)) : null,
      alergen: alergen || mungkin ? al : null,
      tag_peringatan: null
    };
  }

  const out = {
    id: p.id, merek: p.merek, nama: p.nama, varian, kategori: p.kategori,
    isi_bersih: p.isi_bersih ? { nilai: p.isi_bersih.nilai, satuan: p.isi_bersih.satuan } : null
  };
  if (p.visualGroup) out.visualGroup = p.visualGroup;
  if (p.barcode) out.barcode = p.barcode;
  if (p.nomor_bpom) out.nomor_bpom = p.nomor_bpom;
  out.lapis1 = lapis1;
  if (Object.keys(bukanLabel).length) {
    const asal = p.sumber.map(s => s.jenis).join('; ');
    out.teks_bukan_label = { ...bukanLabel, asal };
  }
  out.lapis2 = lapis2;
  out.gizi = konversiGizi(p.gizi);
  out.sumber = p.sumber.map(konversiSumber);
  out.verifikasi = { status: 'belum_diverifikasi', oleh: null, tanggal: null, metode: null };
  out.versi_label = { kode: `${tanggal.slice(0, 7)}-web`, diamati: tanggal, catatan: 'teks dari web, belum dicocokkan dengan kemasan fisik' };
  out.catatan_kualitas = catatan;
  out.situasi = p.situasi;
  return out;
}

/* ---------- Koreksi konvensi kunci jawaban (docs/data_dictionary.md §10.6) ----------
   Hanya koreksi yang punya dasar aturan KS. Ini koreksi DATA kunci, bukan aturan pemecah.
   jalur = daftar `tercetak` dari akar sampai simpul (lama), agar tidak bergantung pada indeks.
   Operasi:
   - "ins_keluar"          : "nama (319)" / "nama (ins500)" → tercetak "nama"; ins harus sudah sama.
   - "kurung_ke_isi"       : "nama (X)" → tercetak "nama", jenis induk baru, isi = [X] (awalan contain/mengandung dibuang).
                             `pindah` = field yang dipindah dari induk ke anak.
   - "kurung_ke_keterangan": "nama (X)" → tercetak "nama", keterangan_tercetak = X persis (termasuk kata contain/mengandung).
   - "tambah_keterangan"   : tercetak tetap; keterangan_tercetak = `teks` (harus ada persis di komposisi_tercetak). */
const KOREKSI_KUNCI = [
  { kode: 'K1', id: 'real-indomie-mi-goreng-85g', jalur: ['NOODLE', 'antioxidant (319)'], aturan: 'KS2', op: 'ins_keluar' },
  { kode: 'K1', id: 'real-indomie-mi-goreng-85g', jalur: ['FRIED ONION', 'antioxidant (319)'], aturan: 'KS2', op: 'ins_keluar' },
  { kode: 'K2', id: 'real-indomie-mi-goreng-85g', jalur: ['NOODLE', 'colouring (102)'], aturan: 'KS2', op: 'ins_keluar' },
  { kode: 'K3', id: 'real-indomie-mi-goreng-85g', jalur: ['SEASONING POWDER', 'flavor enhancer (621)'], aturan: 'KS2', op: 'ins_keluar' },
  { kode: 'K4', id: 'real-oreo-123g', jalur: ['sodium bicarbonate (ins500)'], aturan: 'KS2', op: 'ins_keluar' },
  { kode: 'K4', id: 'real-oreo-123g', jalur: ['ammonium bicarbonate (ins503)'], aturan: 'KS2', op: 'ins_keluar' },
  { kode: 'K4', id: 'real-oreo-123g', jalur: ['soy lecithin (ins322)'], aturan: 'KS2', op: 'ins_keluar' },
  { kode: 'K5', id: 'real-oreo-123g', jalur: ['non-hydrogenated vegetable oil (palm)'], aturan: 'KS6', op: 'kurung_ke_keterangan' },
  { kode: 'K6', id: 'real-nu-green-tea-madu-450ml', jalur: ['Antioksidan (Vitamin C)'], aturan: 'KS4', op: 'kurung_ke_isi',
    jenisInduk: 'BTP_kelompok', jenisAnak: 'BTP', pindah: ['nama_jenis'] },
  { kode: 'K7', id: 'real-white-koffie-luwak-20g', jalur: ['Krimer', 'Sodium Caseinate (contain milk protein)'], aturan: 'KS7b', op: 'kurung_ke_keterangan' },
  { kode: 'K8', id: 'real-tropicana-slim-classic-sachet', jalur: ['pemanis aspartam'], aturan: 'KS8', op: 'tambah_keterangan',
    teks: 'ADI: 50mg/kg berat badan/hari' }
];

function cariSimpul(komposisi, jalur) {
  let daftar = komposisi, simpul = null;
  for (const nama of jalur) {
    const cocok = (daftar || []).filter(n => n.tercetak === nama);
    if (cocok.length !== 1) throw new Error(`jalur kunci tidak ditemukan tepat satu kali: ${jalur.join(' > ')}`);
    simpul = cocok[0]; daftar = simpul.isi;
  }
  return simpul;
}

/** Urutan field simpul dibuat stabil supaya diff JSON mudah dibaca. */
const URUTAN_FIELD = ['tercetak', 'jenis', 'persen', 'golongan', 'nama_jenis', 'ins', 'kadar', 'keterangan_tercetak', 'alergen', 'kelompok_kamus', 'catatan', 'isi', 'usulan_kurator'];
function urutkan(n) {
  const out = {};
  for (const k of URUTAN_FIELD) if (n[k] !== undefined) out[k] = n[k];
  for (const k of Object.keys(n)) if (!(k in out)) out[k] = n[k];
  return out;
}

function terapkanKoreksi(produk) {
  const log = [];
  for (const k of KOREKSI_KUNCI) {
    const p = produk.find(x => x.id === k.id);
    if (!p || !p.lapis2 || !p.lapis2.komposisi) throw new Error(`produk/kunci tidak ada: ${k.id}`);
    const n = cariSimpul(p.lapis2.komposisi, k.jalur);
    const lama = n.tercetak;
    const teksLabel = p.lapis1.komposisi_tercetak;
    if (k.op === 'tambah_keterangan') {
      if (!teksLabel.includes(k.teks)) throw new Error(`${k.kode}: keterangan tidak ada di teks label: ${k.teks}`);
      n.keterangan_tercetak = k.teks;
      const rapi = urutkan(n);
      for (const key of Object.keys(n)) delete n[key];
      Object.assign(n, rapi);
      log.push({ kode: k.kode, id: k.id, aturan: k.aturan, lama, baru: n.tercetak, keterangan: k.teks });
      continue;
    }
    const m = lama.match(/^(.*\S)\s*\((.*)\)$/);
    if (!m) throw new Error(`${k.kode}: tercetak tidak berpola "nama (…)": ${lama}`);
    if (k.op === 'kurung_ke_keterangan') {
      n.tercetak = m[1];
      n.keterangan_tercetak = m[2];
      const rapi = urutkan(n);
      for (const key of Object.keys(n)) delete n[key];
      Object.assign(n, rapi);
    } else if (k.op === 'ins_keluar') {
      const kode = m[2].replace(/^ins\s*/i, '');
      if (n.ins !== kode) throw new Error(`${k.kode}: ins "${n.ins}" ≠ isi kurung "${kode}"`);
      n.tercetak = m[1];
    } else if (k.op === 'kurung_ke_isi') {
      const isiTeks = m[2].replace(/^(contains?|mengandung)\s+/i, '');
      const anak = { tercetak: isiTeks, jenis: k.jenisAnak };
      for (const f of k.pindah) if (n[f] !== undefined) { anak[f] = n[f]; delete n[f]; }
      n.tercetak = m[1];
      n.jenis = k.jenisInduk;
      n.isi = [urutkan(anak)];
      // Susun ulang field induk (tercetak, jenis, …, isi) agar urutannya seragam.
      const rapi = urutkan(n);
      for (const key of Object.keys(n)) delete n[key];
      Object.assign(n, rapi);
      if (k.jenisInduk === 'BTP_kelompok' && !n.golongan) throw new Error(`${k.kode}: BTP_kelompok tanpa golongan`);
    } else throw new Error(`operasi tidak dikenal: ${k.op}`);
    log.push({ kode: k.kode, id: k.id, aturan: k.aturan, lama, baru: n.tercetak,
      isi: k.op === 'kurung_ke_isi' ? n.isi.map(x => x.tercetak) : undefined,
      keterangan: k.op === 'kurung_ke_keterangan' ? n.keterangan_tercetak : undefined });
  }
  return log;
}

function konversi(lama) {
  if (lama.format !== 'pilahgizi-contoh-label-asli') throw new Error('format masukan tidak dikenal');
  const produk = lama.produk.map(p => konversiProduk(p, lama.dikumpulkan));
  const koreksi = terapkanKoreksi(produk);
  return {
    format: lama.format,
    versi: '0.2',
    versi_skema: 2,
    versi_katalog: `contoh-${lama.dikumpulkan}`,
    dikumpulkan: lama.dikumpulkan,
    dikonversi_dari: 'contoh_label_asli.json (v0.1) dengan tools/konversi_contoh_v2.js',
    status_semua: lama.status_semua,
    peringatan: lama.peringatan.concat([
      'Kode alergen dan nama nutrien tambahan bertanda "usulan_kurator" dibuat otomatis saat konversi dan belum diperiksa.'
    ]),
    kamus_situasi: lama.kamus_situasi,
    koreksi_kunci: koreksi.map(k => `${k.kode} ${k.id}: "${k.lama}" → "${k.baru}"${k.isi ? ` + isi [${k.isi.join(', ')}]` : ''}${k.keterangan ? ` + keterangan_tercetak "${k.keterangan}"` : ''} (${k.aturan})`),
    produk
  };
}

if (require.main === module) {
  const lama = JSON.parse(fs.readFileSync(MASUKAN, 'utf8'));
  const baru = konversi(lama);
  const isi = JSON.stringify(baru, null, 2) + '\n';
  fs.writeFileSync(KELUARAN, isi);
  console.log(`Ditulis: ${path.relative(ROOT, KELUARAN)} (${baru.produk.length} produk)`);
  if (!process.argv[3]) { fs.writeFileSync(SALINAN_APP, isi); console.log(`Disalin: ${path.relative(ROOT, SALINAN_APP)} (dimuat aplikasi)`); }
}

module.exports = { konversi, kodeAlergenDari, KOREKSI_KUNCI };
