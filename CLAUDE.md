# CLAUDE.md — konteks proyek PilahGizi

File ini dibaca otomatis oleh Claude Code di awal setiap sesi. Isinya ringkasan keadaan proyek, aturan yang tidak boleh dilanggar, dan keputusan yang sudah diambil. **Perbarui bagian "Status saat ini" setiap kali satu versi selesai.**

Pemilik: David Akbar Ramadhan. Bahasa kerja: **Indonesia** (kode, komentar, UI, dan dokumen berbahasa Indonesia; nama variabel boleh Inggris).

## Apa ini
PilahGizi adalah web app (statis, tanpa build step) yang mengenali kemasan makanan/minuman dari foto, lalu menampilkan informasi gizi dari katalog yang dikurasi, dihitung berdasarkan porsi yang benar-benar dikonsumsi. Brief lengkap: `docs/PROJECT_BRIEF.md`. Roadmap: `docs/ROADMAP.md`. Keputusan: `docs/decision_log.md`.

## Aturan inti (dari brief §2 — jangan dilanggar)
1. ML **hanya** mengenali identitas visual kemasan. Tidak pernah menebak kandungan gizi.
2. Nilai gizi hanya dari katalog yang bersumber jelas. **Data kosong = `null`, tidak pernah 0.** Jangan mengarang angka.
3. Identitas produk **wajib dikonfirmasi pengguna**. Pilihan manual selalu menang atas model.
4. Perhitungan gizi deterministik (`nutrition.js`). Tidak memakai LLM untuk menghitung.
5. Keranjang (yang dibeli) ≠ catatan harian (yang dikonsumsi). Penyimpanan dan logikanya terpisah.
6. Bukan diagnosis. Tidak ada klaim "sehat/aman/berbahaya", tidak ada skor buatan sendiri. Nutri-Level hanya ditampilkan bila tercetak di label.
7. Privasi: foto diproses di perangkat, tidak dikirim ke server. Profil kondisi kesehatan sudah dihapus (v0.3.0).
8. Evaluasi ML memakai data uji terpisah. Ambang dipilih dari data validasi, bukan data uji. Hasil gagal tetap dilaporkan.
9. Bahasa netral terhadap merek (misalnya "bahan ini juga termasuk gula", bukan "menipu").

## Struktur
| Path | Isi |
|---|---|
| `index.html`, `styles.css`, `app.js` | UI (vanilla JS, satu file app ± 79 KB — rencana dipecah per halaman) |
| `nutrition.js` | Mesin hitung gizi murni (browser + Node). Hitung langsung dari basis per sajian |
| `recognition.js` | Logika pengenalan murni: kNN, aturan terima τ/margin, validasi silang tanpa kebocoran, saran ambang |
| `catalog-schema.js` | Validator skema katalog v2 (lapis 1/lapis 2, gizi multi-tabel). Murni, UMD. Acuan: `docs/data_dictionary.md` |
| `ingredient-parser.js` | Pemecah komposisi (struktur saja: kurung, pemisah, persen, INS, kadar, komponen). Murni, UMD. Acuan: §10 `docs/data_dictionary.md` |
| `vision.js` | Inferensi ONNX Runtime Web (WASM, 1 thread) |
| `models/embedder.onnx` | MobileNetV3-Small (timm, ImageNet, Apache-2.0) → embedding 1024-d, ternormalisasi L2 |
| `models/gallery.json` | Galeri referensi + ambang. **Saat ini DEMO SINTETIS** |
| `models/MODEL_CARD.md` | Hasil & batasan model |
| `vendor/ort/` | onnxruntime-web 1.22.0 (disimpan lokal; jangan ganti ke CDN — CSP melarang) |
| `vercel.json` | Header keamanan (CSP, dll.). Ubah CSP dengan hati-hati: butuh `'wasm-unsafe-eval'` |
| `sw.js` | Service worker. **Naikkan `CACHE` setiap kali model/runtime berubah** |
| `serve.py` | Server lokal dengan MIME & header seperti Vercel. Jangan pakai `python -m http.server` |
| `tools/` | `export_embedder.py` (ekspor ONNX), `make_demo_images.py` (kemasan demo sintetis), `konversi_contoh_v2.js` (data contoh → skema v2), `validasi_katalog.js` (ringkasan galat/peringatan per produk), `evaluasi_pemecah.js` (skor pemecah vs kunci jawaban) |
| `data/pilahgizi_katalog_uji_8_produk.json` | Katalog fiktif (format impor) |
| `data/contoh_label_asli/` | 16 contoh label produk asli dari web + kunci jawaban pemecah + `cek_konsistensi.js`. `contoh_label_asli.v2.json` = versi skema v2 (dibuat `tools/konversi_contoh_v2.js`; file lama jangan diubah). **Belum diverifikasi ke kemasan** |
| `tests/` | Unit test Node (`node:test`). `tests/fixtures/katalog_fiktif.json` = kasus uji **FIKTIF** |
| `docs/` | Brief, roadmap, decision log |

## Perintah
```bash
python serve.py                     # http://localhost:8000  (Mac: python3)
node --test tests/                 # 100 test (nutrition 15, recognition 13, skema 36, pemecah 36), harus lolos semua
node tools/evaluasi_pemecah.js     # SET PENGEMBANGAN (bukan angka gate) + FIKTIF
node tools/validasi_katalog.js data/contoh_label_asli/contoh_label_asli.v2.json tests/fixtures/katalog_fiktif.json [--rinci]
node tools/konversi_contoh_v2.js    # buat ulang contoh_label_asli.v2.json
node data/contoh_label_asli/cek_konsistensi.js data/contoh_label_asli/contoh_label_asli.json
```
Deploy: push ke GitHub → Vercel men-deploy otomatis (paket Hobby, non-komersial).

## Konvensi
- Tanpa framework dan tanpa build step. Script dimuat lewat `<script>` biasa; modul murni memakai pola UMD (`module.exports` + `window.X`) agar bisa diuji di Node.
- Tidak memuat skrip dari CDN (CSP `script-src 'self'`). Library baru → simpan di `vendor/`.
- localStorage: `pilahgizi_v3` (data app), `pilahgizi_gallery_local_v1` (galeri Mode Peneliti). Ubah skema → tulis migrasi, jangan buang data lama.
- Angka tampil dengan `Intl.NumberFormat('id-ID')`; pembulatan hanya saat tampil.
- Setiap fitur baru: tambah unit test untuk logika murni, perbarui `CHANGELOG.md`, `TEST_PLAN.md`, dan bagian Status di file ini.
- Teks UI singkat dan netral, minimal 13 px, ramah ponsel (tab bawah di ≤ 760 px).
- Jangan commit foto mentah, foto pengguna, atau bobot `.pth`/`.pt` (lihat `.gitignore`). **Foto mentah disimpan di `data/raw/` dan tidak pernah di-commit**; foto peserta di `data/foto_pengguna/`, dataset di `data/dataset_*/`.

## Status saat ini (2026-11-07)
- **v0.4.0 selesai**: scan ML di browser (embedding + kNN), Mode Peneliti (daftar foto referensi, evaluasi leave-one-kemasan-out, saran ambang dengan margin pengaman 0,03, ekspor `gallery.json`), siap Vercel, `PANDUAN.md` untuk pemula.
- Hasil uji (DATA SINTETIS): 48 foto uji dari kemasan yang tidak didaftarkan → top-1 46/48, 32 diterima otomatis, **0 salah terima**; 1/30 produk asing lolos. Kinerja pada produk asli **belum diketahui**.
- Data contoh label asli sudah dikumpulkan (`data/contoh_label_asli/`), dengan kesalahan sumber yang terdokumentasi.
- v0.5.0 **langkah (1) skema dua lapis selesai, menunggu konfirmasi David**: `docs/data_dictionary.md` (disetujui), `catalog-schema.js` + 34 unit test, `contoh_label_asli.v2.json` (16 entri: 0 galat, 28 peringatan — kebanyakan `usulan_kurator` alergen yang perlu diperiksa David), fixture FIKTIF (0/0). UI, `app.js`, `nutrition.js` belum diubah. Gate "10 label asli" **belum** lolos.
- Tugas terbuka skema: cek PerBPOM 6/2024 (alergen Pasal 49, peringatan Pasal 9); cocokkan golongan BTP ke peraturan BTP (PerBPOM 11/2019 atau penggantinya). Lihat Lampiran D `docs/data_dictionary.md`.
- `.gitignore` sudah dibuat; `.DS_Store` tidak lagi dilacak.
- Langkah (1) disetujui David. Validator punya tingkat **info** (kondisi `tidak_disebut` pada data non-kemasan); contoh v2: 0 galat · 22 peringatan · 6 info. Daftar alergen & tag peringatan sudah dicek David ke PerBPOM 20/2021; golongan BTP masih belum dicek.
- Langkah (2) pemecah komposisi: rancangan §10 `docs/data_dictionary.md` disetujui. B1 disetujui (KS1–KS13, koreksi K1–K8, `keterangan_tercetak`). **B2 selesai, menunggu konfirmasi David**: `ingredient-parser.js` + 36 test, field `posisi`/`segmen` di skema (golongan kosong pada usulan pemecah = peringatan, bukan galat), `tools/evaluasi_pemecah.js`. SET PENGEMBANGAN (bukan angka gate): 124/126 benar, diam_diam 0, 2 salah_ditandai (KS6/KS7b), posisi 100%. Pemecah **belum dibekukan**; tag `pemecah-beku-v1` dibuat David sebelum label fisik masuk. Gate pemecah **belum** diukur.

## Berikutnya: v0.5.0 "Komposisi jujur"
Acuan yang berlaku: `docs/ROADMAP.md`. Upload foto peserta **bukan** bagian v0.5.0 (direncanakan v0.6.0). Urutan kerja yang disepakati David:
1. Skema dua lapis: lapis 1 = teks persis label (sumber kebenaran); lapis 2 = struktur dikurasi (bahan berurutan, bahan majemuk bertingkat, BTP golongan + nama jenis + INS, persen bahan, tanda alergen, tag jenis peringatan). Teks peringatan persis disimpan di lapis 1 (`peringatan_tercetak`); lapis 2 hanya tag jenisnya (mis. `pemanis_buatan`, `fenilalanin`, `alkohol`, `laksatif_poliol`). Gizi dengan kualifier (`=`, `<`), basis (per sajian / per 100 / setelah disajikan), sajian "sekitar", %AKG tercetak, nutrien tambahan.
2. Pemecah komposisi yang memahami `( )` dan `[ ]` bertingkat, `&`, persen, INS, dan kadar ("42mg/sachet"). Uji terhadap `lapis2.komposisi` di `data/contoh_label_asli/contoh_label_asli.v2.json` (dulu `lapis2_kunci_jawaban`).
3. Cek konsistensi: pindahkan logika `cek_konsistensi.js` ke modul murni + unit test.
4. Kamus "nama lain" (gula, karbohidrat cepat cerna bukan gula, poliol, pemanis buatan, sumber natrium, lemak trans, turunan alergen) dengan pencocokan frasa terpanjang dan sumber. Belum ada peninjau gizi → **semua entri berstatus "belum ditinjau"**. **Kamus wajib memindai `keterangan_tercetak` juga.** Contohnya laktosa pada "susu bubuk (mengandung laktosa)" (KS7b): ia tetap muncul di kotak "Jenis gula" dengan label "disebut sebagai keterangan". Kamus juga memeriksa pasangan bahan bersebelahan untuk kata terpecah (§10.3 I).
5. Migrasi data v0.4.0 → skema baru.
6. UI: form katalog baru; kotak "Jenis gula yang ditemukan" di halaman produk (terhubung ke gula total); jejak hitung di bawah angka besar ("16 g × 2 sajian = 32 g").
7. CI GitHub Actions (unit + browser test).

Data uji: data web di `data/contoh_label_asli/` boleh dipakai sebagai kasus uji skema dan pemecah. Situasi yang belum punya contoh asli (maltodekstrin, nilai `<1 g`, sajian "sekitar", basis "setelah disajikan") → kasus uji sintetis di file test yang jelas ditandai **FIKTIF**, terpisah dari `data/contoh_label_asli/`.

Gate v0.5.0: 10 label asli tersimpan tanpa kehilangan informasi; pemecah benar ≥ 90% bahan; semua cek konsistensi lolos atau punya catatan. Bagian "10 label asli" **baru lolos setelah David mencocokkan 10 label dengan foto kemasan fisik** — jangan tandai lolos sebelum itu.

Prosedur set uji tertahan pemecah (gate, §10.7 `docs/data_dictionary.md`):
- 10 produk web = **set pengembangan**: dilaporkan dengan judul "SET PENGEMBANGAN — bukan angka gate".
- Sebelum label fisik dimasukkan, David commit lalu memberi tag `pemecah-beku-v1`.
- Kunci jawaban label fisik dibuat **sebelum** pemecah dijalankan.
- Pemecah dijalankan **sekali**, hasil dilaporkan apa adanya.
- Gate diukur pada set tertahan: akurasi persis ≥ 90% **dan** diam_diam (= salah_diam_diam + hilang_tanpa_peringatan) ≤ 2% simpul kunci (§10.5). Simpul tambahan (ditandai / diam-diam) dilaporkan terpisah, belum masuk gate.
- Jangan menyetel pemecah memakai label set tertahan.

Cara kerja: satu langkah per waktu → jalankan semua test → ringkas perubahan → berhenti menunggu konfirmasi David. Jangan commit/push (David commit sendiri lewat GitHub Desktop).

## Keputusan terbuka (tanyakan ke David sebelum diasumsikan)
- Tujuan utama: lomba/skripsi atau produk? (menentukan urutan fine-tuning vs uji pengguna)
- 3–4 kategori produk asli untuk katalog 20 produk.
- Barcode sebagai jalur cadangan: ya/tidak.
- Peninjau gizi untuk kamus.
- Uji pengguna dimoderasi atau mandiri lewat link.

## Hal yang pernah ditemukan (jangan diulang)
- `backdrop-filter` pada header membuat tab bawah `position: fixed` ikut menempel ke header di ponsel. Dimatikan di media query.
- `python -m http.server` versi lama mengirim `.mjs` dengan MIME salah → ONNX Runtime gagal. Pakai `serve.py`.
- Kuantisasi int8 dengan skala tetap terlalu kasar → pakai skala per vektor (maks abs → 127).
- Saran ambang tanpa margin pengaman lolos 2/15 produk asing di data uji → sekarang ada `unknownBuffer` 0,03.
- Gambar kemasan bersih tanpa latar tidak mirip foto → tambahkan gambar digital resmi sebagai referensi `kemasan-0`.
- Open Food Facts dan toko daring bisa salah (natrium ≠ garam/2,5; nilai per sachet ditulis per 100 g; "efek laktasi"). Data web selalu berstatus belum diverifikasi.
