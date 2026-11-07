#!/usr/bin/env node
/* Evaluasi pemecah komposisi terhadap kunci jawaban (docs/data_dictionary.md §10.5).
   Pemakaian (dari folder utama repo):
     node tools/evaluasi_pemecah.js                       # set pengembangan (v2) + FIKTIF
     node tools/evaluasi_pemecah.js <berkas.json> [...]   # berkas lain (mis. set tertahan nanti)
   Opsi: --judul "…" untuk mengganti judul laporan pada berkas pertama.

   Kategori simpul kunci: benar, salah_ditandai, salah_diam_diam, hilang_ditandai, hilang_tanpa_peringatan.
   diam_diam = salah_diam_diam + hilang_tanpa_peringatan.
   Simpul tambahan (ada di pemecah, tidak di kunci): tambahan_ditandai, tambahan_diam_diam. */
'use strict';
const fs = require('fs');
const path = require('path');
const { parse } = require('../ingredient-parser.js');

const norm = s => String(s).replace(/\s+/g, ' ').trim();
const kelas = j => (j === 'komponen' ? 'komponen' : (j === 'majemuk' || j === 'BTP_kelompok') ? 'berisi' : 'tunggal');
const kunciJalur = j => (j ? j.join('.') : '');

/** Pasangan indeks LCS antara dua daftar berdasarkan tercetak (spasi dinormalkan, peka huruf besar). */
function lcs(A, B) {
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i][j] = norm(A[i].tercetak) === norm(B[j].tercetak) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const out = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (norm(A[i].tercetak) === norm(B[j].tercetak)) { out.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return out;
}

const samaPersen = (a, b) => (!a && !b) || (a && b && Math.abs(a.nilai - b.nilai) < 1e-9 && a.kualifier === b.kualifier);
const samaIns = (a, b) => (a || null) === (b || null);
const samaKadar = (a, b) => (!a && !b) || (a && b && a.tercetak === b.tercetak && a.nilai === b.nilai && a.satuan === b.satuan && (a.per || null) === (b.per || null));
function bedaField(k, p) {
  const beda = [];
  if (kelas(k.jenis) !== kelas(p.jenis)) beda.push({ field: 'kelas', kunci: kelas(k.jenis), pemecah: kelas(p.jenis) });
  if (!samaPersen(k.persen, p.persen)) beda.push({ field: 'persen', kunci: k.persen || null, pemecah: p.persen || null });
  if (!samaIns(k.ins, p.ins)) beda.push({ field: 'ins', kunci: k.ins || null, pemecah: p.ins || null });
  if (!samaKadar(k.kadar, p.kadar)) beda.push({ field: 'kadar', kunci: k.kadar || null, pemecah: p.kadar || null });
  return beda;
}

/** Nilai satu teks. Mengembalikan { simpul: [...], tambahan: [...], posisi: {valid, total}, peringatan }. */
function nilai(teks, kunci, hasil) {
  const pw = hasil.peringatan.filter(w => w.jalur);
  const perJalur = new Map();
  for (const w of pw) { const k = kunciJalur(w.jalur); perJalur.set(k, (perJalur.get(k) || []).concat(w)); }
  const ditandaiDi = j => (j && perJalur.has(kunciJalur(j))) ? perJalur.get(kunciJalur(j)) : [];
  const induk = j => (j && j.length > 1 ? j.slice(0, -1) : null);
  const tumpang = r => pw.filter(w => w.posisi.awal < r.akhir && r.awal < w.posisi.akhir);

  const simpul = [], tambahan = [];
  let posValid = 0, posTotal = 0;

  // Validitas posisi untuk semua simpul pemecah.
  (function cekPos(arr) {
    for (const p of arr || []) {
      posTotal++;
      if (p.posisi && teks.slice(p.posisi.awal, p.posisi.akhir) === p.tercetak) posValid++;
      cekPos(p.isi);
    }
  })(hasil.komposisi);

  function hilang(k, jalurKunci, leluhur) {
    const rentangCari = leluhur ? leluhur.segmen : { awal: 0, akhir: teks.length };
    const idx = teks.indexOf(k.tercetak, rentangCari.awal);
    const letak = idx >= 0 && idx + k.tercetak.length <= rentangCari.akhir ? { awal: idx, akhir: idx + k.tercetak.length } : null;
    const w = [...(leluhur ? ditandaiDi(leluhur.jalur) : []), ...(letak ? tumpang(letak) : [])];
    simpul.push({ jalur: jalurKunci, tercetak: k.tercetak, kategori: w.length ? 'hilang_ditandai' : 'hilang_tanpa_peringatan',
      alasan: [{ field: 'tidak ditemukan' }], teks_asli: letak ? teks.slice(Math.max(0, letak.awal - 15), Math.min(teks.length, letak.akhir + 15)) : null,
      peringatan: [...new Set(w.map(x => x.kode))] });
    (k.isi || []).forEach(a => hilang(a, jalurKunci.concat(a.tercetak), leluhur));
  }
  function ekstra(p, jalurP) {
    const w = [...ditandaiDi(jalurP), ...ditandaiDi(induk(jalurP))];
    tambahan.push({ jalur: jalurP, tercetak: p.tercetak, kategori: w.length ? 'tambahan_ditandai' : 'tambahan_diam_diam',
      teks_asli: p.segmen ? teks.slice(p.segmen.awal, p.segmen.akhir) : p.tercetak, peringatan: [...new Set(w.map(x => x.kode))] });
    (p.isi || []).forEach((a, i) => ekstra(a, jalurP.concat(i)));
  }
  function telusur(K, P, jalurKunci, jalurInduk, leluhur) {
    const pasangan = lcs(K, P);
    const kCocok = new Map(pasangan.map(([i, j]) => [i, j]));
    const pCocok = new Set(pasangan.map(([, j]) => j));
    K.forEach((k, i) => {
      const jk = jalurKunci.concat(k.tercetak);
      if (!kCocok.has(i)) { hilang(k, jk, leluhur); return; }
      const j = kCocok.get(i), p = P[j], jp = jalurInduk.concat(j);
      const beda = bedaField(k, p);
      if (!beda.length) simpul.push({ jalur: jk, tercetak: k.tercetak, kategori: 'benar' });
      else {
        const w = [...ditandaiDi(jp), ...ditandaiDi(induk(jp))];
        simpul.push({ jalur: jk, tercetak: k.tercetak, kategori: w.length ? 'salah_ditandai' : 'salah_diam_diam', alasan: beda,
          teks_asli: teks.slice(p.segmen.awal, p.segmen.akhir), peringatan: [...new Set(w.map(x => x.kode))] });
      }
      telusur(k.isi || [], p.isi || [], jk, jp, { jalur: jp, segmen: p.segmen });
    });
    P.forEach((p, j) => { if (!pCocok.has(j)) ekstra(p, jalurInduk.concat(j)); });
  }
  telusur(kunci, hasil.komposisi || [], [], [], null);
  return { simpul, tambahan, posisi: { valid: posValid, total: posTotal }, peringatan: hasil.peringatan };
}

const KATEGORI = ['benar', 'salah_ditandai', 'salah_diam_diam', 'hilang_ditandai', 'hilang_tanpa_peringatan'];
function hitung(h) {
  const c = Object.fromEntries(KATEGORI.map(k => [k, 0]));
  for (const s of h.simpul) c[s.kategori]++;
  c.total = h.simpul.length;
  c.diam_diam = c.salah_diam_diam + c.hilang_tanpa_peringatan;
  c.tambahan_ditandai = h.tambahan.filter(t => t.kategori === 'tambahan_ditandai').length;
  c.tambahan_diam_diam = h.tambahan.filter(t => t.kategori === 'tambahan_diam_diam').length;
  c.simpul_pemecah = h.posisi.total;
  c.posisi_valid = h.posisi.valid;
  return c;
}

/** Evaluasi semua produk berkunci dalam satu berkas katalog. */
function evaluasiBerkas(doc) {
  const produk = [], tanpaKunci = [];
  for (const p of doc.produk || []) {
    const teks = p.lapis1 && p.lapis1.komposisi_tercetak;
    if (!teks) continue;
    const hasil = parse(teks);
    const kunci = p.lapis2 && p.lapis2.komposisi;
    if (!kunci) { tanpaKunci.push({ id: p.id, teks, hasil }); continue; }
    const h = nilai(teks, kunci, hasil);
    produk.push({ id: p.id, teks, hasil, h, c: hitung(h) });
  }
  const total = Object.fromEntries([...KATEGORI, 'total', 'diam_diam', 'tambahan_ditandai', 'tambahan_diam_diam', 'simpul_pemecah', 'posisi_valid'].map(k => [k, 0]));
  for (const x of produk) for (const k of Object.keys(total)) total[k] += x.c[k];
  const persen = (a, b) => (b ? (100 * a / b) : 0);
  const ringkas = {
    produk: produk.length,
    akurasi_micro: persen(total.benar, total.total),
    akurasi_macro: produk.length ? produk.reduce((s, x) => s + persen(x.c.benar, x.c.total), 0) / produk.length : 0,
    presisi: persen(total.benar, total.simpul_pemecah),
    diam_diam_persen: persen(total.diam_diam, total.total),
    validitas_posisi: persen(total.posisi_valid, total.simpul_pemecah)
  };
  return { produk, tanpaKunci, total, ringkas };
}

// ---------- laporan teks ----------
const f1 = x => x.toFixed(1).replace('.', ',');
function cetak(judul, ev) {
  const L = [];
  L.push('', '='.repeat(100), judul, '='.repeat(100));
  L.push(`${'produk'.padEnd(38)} ${'kunci'.padStart(5)} ${'benar'.padStart(5)} ${'s_dtd'.padStart(5)} ${'s_dd'.padStart(5)} ${'h_dtd'.padStart(5)} ${'h_tp'.padStart(5)} ${'diam'.padStart(5)} ${'t_dtd'.padStart(5)} ${'t_dd'.padStart(5)} ${'pos'.padStart(7)} ${'akurasi'.padStart(8)}`);
  for (const x of ev.produk) {
    const c = x.c;
    L.push(`${x.id.padEnd(38)} ${String(c.total).padStart(5)} ${String(c.benar).padStart(5)} ${String(c.salah_ditandai).padStart(5)} ${String(c.salah_diam_diam).padStart(5)} ${String(c.hilang_ditandai).padStart(5)} ${String(c.hilang_tanpa_peringatan).padStart(5)} ${String(c.diam_diam).padStart(5)} ${String(c.tambahan_ditandai).padStart(5)} ${String(c.tambahan_diam_diam).padStart(5)} ${(c.posisi_valid + '/' + c.simpul_pemecah).padStart(7)} ${(f1(c.total ? 100 * c.benar / c.total : 0) + '%').padStart(8)}`);
  }
  const t = ev.total, r = ev.ringkas;
  L.push('-'.repeat(100));
  L.push(`${'TOTAL'.padEnd(38)} ${String(t.total).padStart(5)} ${String(t.benar).padStart(5)} ${String(t.salah_ditandai).padStart(5)} ${String(t.salah_diam_diam).padStart(5)} ${String(t.hilang_ditandai).padStart(5)} ${String(t.hilang_tanpa_peringatan).padStart(5)} ${String(t.diam_diam).padStart(5)} ${String(t.tambahan_ditandai).padStart(5)} ${String(t.tambahan_diam_diam).padStart(5)} ${(t.posisi_valid + '/' + t.simpul_pemecah).padStart(7)}`);
  L.push('Keterangan kolom: s_dtd = salah_ditandai, s_dd = salah_diam_diam, h_dtd = hilang_ditandai, h_tp = hilang_tanpa_peringatan,');
  L.push('                  diam = s_dd + h_tp, t_dtd/t_dd = tambahan ditandai/diam-diam, pos = validitas posisi.');
  L.push('');
  L.push(`Akurasi persis (micro): ${f1(r.akurasi_micro)}% (${t.benar}/${t.total})   macro: ${f1(r.akurasi_macro)}%   presisi: ${f1(r.presisi)}% (${t.benar}/${t.simpul_pemecah})`);
  L.push(`diam_diam: ${f1(r.diam_diam_persen)}% (${t.diam_diam}/${t.total})   validitas posisi: ${f1(r.validitas_posisi)}%   tambahan: ${t.tambahan_ditandai} ditandai, ${t.tambahan_diam_diam} diam-diam`);

  const kode = {};
  for (const x of ev.produk) for (const w of x.hasil.peringatan) kode[w.kode] = (kode[w.kode] || 0) + 1;
  L.push(`Peringatan pemecah: ${Object.entries(kode).map(([k, v]) => `${k} ${v}`).join(', ') || '—'}`);

  L.push('', 'Daftar kesalahan:');
  let ada = false;
  for (const x of ev.produk) {
    for (const s of x.h.simpul.filter(s => s.kategori !== 'benar')) {
      ada = true;
      const alasan = s.alasan.map(a => a.field === 'tidak ditemukan' ? 'tidak ditemukan' : `${a.field}: kunci ${JSON.stringify(a.kunci)} vs pemecah ${JSON.stringify(a.pemecah)}`).join('; ');
      L.push(`  [${s.kategori}] ${x.id} › ${s.jalur.join(' › ')}`);
      L.push(`      alasan: ${alasan}`);
      L.push(`      teks asli: ${s.teks_asli === null ? '(tidak ditemukan di teks)' : JSON.stringify(s.teks_asli)}${s.peringatan.length ? `   peringatan: ${s.peringatan.join(', ')}` : ''}`);
    }
    for (const t of x.h.tambahan) {
      ada = true;
      L.push(`  [${t.kategori}] ${x.id} › jalur pemecah ${t.jalur.join('.')} "${t.tercetak}"`);
      L.push(`      teks asli: ${JSON.stringify(t.teks_asli)}${t.peringatan.length ? `   peringatan: ${t.peringatan.join(', ')}` : ''}`);
    }
  }
  if (!ada) L.push('  (tidak ada)');
  if (ev.tanpaKunci.length) {
    L.push('', 'Dipecah tetapi tidak dinilai (tidak ada kunci jawaban):');
    for (const x of ev.tanpaKunci) {
      const n = (function hit(a) { return (a || []).reduce((s, y) => s + 1 + hit(y.isi), 0); })(x.hasil.komposisi);
      L.push(`  ${x.id}: ${n} simpul, peringatan: ${x.hasil.peringatan.map(w => w.kode).join(', ') || '—'}`);
    }
  }
  return L.join('\n');
}

if (require.main === module) {
  const ROOT = path.join(__dirname, '..');
  const args = process.argv.slice(2);
  const iJudul = args.indexOf('--judul');
  const judulKhusus = iJudul >= 0 ? args.splice(iJudul, 2)[1] : null;
  const berkas = args.length ? args.map(a => ({ f: a, judul: null })) : [
    { f: path.join(ROOT, 'data/contoh_label_asli/contoh_label_asli.v2.json'), judul: 'SET PENGEMBANGAN — bukan angka gate (10 produk web, data belum diverifikasi)' },
    { f: path.join(ROOT, 'tests/fixtures/katalog_fiktif.json'), judul: 'FIKTIF — kasus uji sintetis (dilaporkan terpisah)' }
  ];
  berkas.forEach((b, i) => {
    const doc = JSON.parse(fs.readFileSync(b.f, 'utf8'));
    const judul = (i === 0 && judulKhusus) || b.judul || `EVALUASI ${path.basename(b.f)}`;
    console.log(cetak(judul, evaluasiBerkas(doc)));
  });
}

module.exports = { nilai, hitung, evaluasiBerkas, lcs, kelas };
