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
| `index.html`, `styles.css`, `app.js` | UI (vanilla JS, satu file app ± 140 KB — rencana dipecah per halaman) |
| `nutrition.js` | Mesin hitung gizi murni (browser + Node). Hitung langsung dari basis per sajian |
| `recognition.js` | Logika pengenalan murni: kNN, aturan terima τ/margin, validasi silang tanpa kebocoran, saran ambang |
| `catalog-schema.js` | Validator skema katalog v2 (lapis 1/lapis 2, gizi multi-tabel). Murni, UMD. Acuan: `docs/data_dictionary.md` |
| `ingredient-parser.js` | Pemecah komposisi (struktur saja). **DIBEKUKAN** (commit bd04da9; hash dikunci `tests/pembekuan.test.js`). Jangan diubah sebelum set tertahan dijalankan |
| `ingredient-dictionary.js` | Kamus "nama lain" (gula, karbo cepat cerna, poliol, pemanis buatan, natrium, lemak trans, turunan alergen) + `jenisGula()`. Semua entri belum ditinjau |
| `consistency-check.js` | Cek konsistensi angka label (skema v2). CLI: `tools/cek_konsistensi.js` |
| `catalog-migrate.js` | Migrasi v0.4 → v2 (`katalog_v2` di samping `products`) + adaptor `keTampilanV04` |
| `riwayat.js` | Riwayat "Terakhir dilihat" (murni, UMD) |
| `navigasi.js` | Navigasi murni (v0.5.2): hash, subhalaman, induk, rantai link langsung, tujuan tombol Kembali. Keadaan per halaman disimpan di `history.state`, bukan localStorage |
| `ux-bantu.js` | Bantuan UX murni (v0.5.2): hapus + "Urungkan", teks progres unduhan model |
| `belanja.js` | Catatan belanja per tanggal: entri + snapshot, total tanggal/rentang, migrasi keranjang lama, sisa perkiraan "Dari keranjangku" (murni, UMD) |
| `bagikan.js` | Isi gambar "Bagikan perbandingan" + pembungkus teks (murni); penggambaran canvas di `app.js` |
| `gula-sendok.js` | Gula sebagai sendok teh (1 sdt ≈ 4 g, ½ sendok, "<"), varian A/B. Fitur penelitian, default mati |
| `vision.js` | Inferensi ONNX Runtime Web (WASM, 1 thread). Sejak v0.5.2 mengunduh model + `.wasm` sendiri (progres) lalu memberi buffer ke ORT (`wasmBinary`) |
| `models/embedder.onnx` | MobileNetV3-Small (timm, ImageNet, Apache-2.0) → embedding 1024-d, ternormalisasi L2 |
| `models/gallery.json` | Galeri bawaan: 88 referensi dari delapan produk dan ambang hasil validasi |
| `models/MODEL_CARD.md` | Hasil & batasan model |
| `vendor/ort/` | onnxruntime-web 1.22.0 (disimpan lokal; jangan ganti ke CDN — CSP melarang) |
| `vercel.json` | Header keamanan (CSP, dll.). Ubah CSP dengan hati-hati: butuh `'wasm-unsafe-eval'` |
| `.vercelignore` | **Daftar izin** file yang dideploy; yang lain 404 (CLAUDE.md, docs, tests, tools, *.py…). File baru yang dibutuhkan aplikasi → tambahkan `!/…` di sini. `serve.py` membaca file yang sama |
| `sw.js` | Service worker. **Naikkan `CACHE` setiap kali data bawaan atau model/runtime berubah** |
| `serve.py` | Server lokal dengan MIME, header, dan daftar izin (.vercelignore) seperti Vercel. Jangan pakai `python -m http.server` |
| `tools/` | `export_embedder.py`, `make_demo_images.py`, `konversi_contoh_v2.js` (data contoh → skema v2), `validasi_katalog.js`, `evaluasi_pemecah.js` (skor pemecah), `cek_konsistensi.js` |
| `.github/workflows/test.yml` | CI: unit test Node 20 & 22, validator, sinkron data v2 (+ salinan `data/contoh/`), job `browser` (Playwright) |
| `katalog-bawaan.js` | Delapan label dari kemasan fisik (skema v2) |
| `data/contoh/contoh_label_asli.v2.json` | Salinan yang dimuat aplikasi ("Muat contoh label asli"); dibuat `tools/konversi_contoh_v2.js`, harus identik dengan versi di `data/contoh_label_asli/` (yang tidak dideploy) |
| `data/contoh_label_asli/` | 16 contoh label produk asli dari web + kunci jawaban pemecah + `cek_konsistensi.js`. `contoh_label_asli.v2.json` = versi skema v2 (dibuat `tools/konversi_contoh_v2.js`; file lama jangan diubah). **Belum diverifikasi ke kemasan** |
| `tests-browser/alur.mjs` | Uji browser Playwright (devDependency di `package.json`), 390 & 1280 px. Hasil di `tests-browser/hasil/` (tidak di-commit) |
| `tests/` | Unit test Node (`node:test`). `tests/fixtures/katalog_fiktif.json` = kasus uji **FIKTIF**. `ui-asap.test.js` = app.js di DOM tiruan (bukan uji browser) |
| `docs/` | Brief, roadmap, decision log, `data_dictionary.md` (skema v2, pemecah, kamus), `LAPORAN_v0.5.md`, `LAPORAN_v0.5.1.md`, `LAPORAN_v0.5.2.md` |

## Perintah
```bash
python serve.py                     # http://localhost:8000  (Mac: python3)
node --test tests/*.test.js        # uji unit, juga dijalankan CI (butuh python3 untuk tests/akses-deploy)
npm i && npx playwright install chromium && npm run test:browser   # uji browser 390/1280 px
node tools/evaluasi_pemecah.js     # SET PENGEMBANGAN (bukan angka gate) + FIKTIF
node tools/validasi_katalog.js data/contoh_label_asli/contoh_label_asli.v2.json tests/fixtures/katalog_fiktif.json [--rinci]
node tools/konversi_contoh_v2.js    # buat ulang contoh_label_asli.v2.json
node tools/cek_konsistensi.js       # cek konsistensi data v2 (2 galat · 3 peringatan pada data web)
node data/contoh_label_asli/cek_konsistensi.js data/contoh_label_asli/contoh_label_asli.json   # skrip lama v0.1
```
Deploy: push ke GitHub → Vercel men-deploy otomatis (paket Hobby, non-komersial).

## Konvensi
- Tanpa framework dan tanpa build step. Script dimuat lewat `<script>` biasa; modul murni memakai pola UMD (`module.exports` + `window.X`) agar bisa diuji di Node.
- Tidak memuat skrip dari CDN (CSP `script-src 'self'`). Library baru → simpan di `vendor/`.
- localStorage: `pilahgizi_v3` (data app: `products` v0.4 + `katalog_v2` skema v2, `skema_katalog: 2`; `belanja` + `skema_belanja: 1` + `keranjang_lama`; `consumption`; `varian_tampilan`), `pilahgizi_riwayat_v1` (Terakhir dilihat, tidak ikut ekspor), `pilahgizi_contoh_v1` (katalog contoh label web, terpisah; hanya dari Mode Peneliti), `pilahgizi_gallery_local_v1` (galeri Mode Peneliti). Ubah skema → tulis migrasi, jangan buang data lama.
- Angka tampil dengan `Intl.NumberFormat('id-ID')`; pembulatan hanya saat tampil.
- Setiap fitur baru: tambah unit test untuk logika murni, perbarui `CHANGELOG.md`, `TEST_PLAN.md`, dan bagian Status di file ini.
- Teks UI singkat dan netral, minimal 13 px, ramah ponsel (tab bawah di ≤ 760 px).
- Jangan commit foto mentah, foto pengguna, atau bobot `.pth`/`.pt` (lihat `.gitignore`). **Foto mentah disimpan di `data/raw/` dan tidak pernah di-commit**; foto peserta di `data/foto_pengguna/`, dataset di `data/dataset_*/`.

## Status saat ini — v0.7.0
- Putaran 4: Pilihan serupa tampil setelah angka porsi dan memakai klasifikasi eksplisit (ID bawaan atau jenis opsional dari form katalog), bukan data label. Bandingkan dari Produk memakai Scan kedua dengan konfirmasi. Tentang & Metodologi memuat sumber dan batasan serta snapshot 241 uji unit, 63 cek browser, dan 68 kombinasi audit axe.
- Putaran 3: panduan referensi menampilkan progres delapan label fisik. Tautan Bagikan produk memuat ID dan porsi, bukan catatan pribadi. Axe hanya dependensi uji browser; CSP dan daftar izin deploy tidak berubah.
- Putaran 2 menambah filter multi-sajian, ulasan akhir Tebak Gula, dan pemilih nutrien tren. Demo memakai empat catatan label untuk hari ini; pastikan indikator offline menunggu pemeriksaan cache.
- Lorong Toko: basis sajian, pratinjau GGL, pilihan sebanding, Tebak Gula, Kilas Mingguan, dan halaman edukasi Nutri-Level. Logika murni di `lorong.js`; lihat `docs/RENCANA_v0.7.md`.
- Shell bekerja offline setelah cache diverifikasi; model foto tidak diunduh otomatis. Teks besar, pencarian cepat, mode demo terpisah, kartu bahan, dan laporan cetak Plus tersedia tanpa backend.

**Checkpoint v0.6:**
- Sambutan pertama di atas Scan (tombol utama langsung membuka kamera/pemilih foto); setelah ditutup, foto kembali menjadi tindakan teratas. Profil menampilkan IMT numerik tanpa kategori kesehatan; harga tahunan hanya contoh simulasi.
- Profil opsional per perangkat, Harian dengan AKG kelompok dan tren, riwayat berat, dan preferensi bahan berbasis label/kamus. Masuk lokal bukan autentikasi.
- Simulasi Plus/Institusi dan sponsor non-pangan lokal; tidak ada transaksi, telemetri, atau pengiriman catatan. Peringatan label tetap gratis. Lihat `docs/RENCANA_v0.6.md`.
- Penyimpanan aktif `pilahgizi_v4`; `pilahgizi_v3` tidak ditulis/dihapus oleh v0.6. Modul murni baru: `profil.js`, `acuan-gizi.js`, `ringkasan-harian.js`, `paket.js`. Status prototipe; gate data/model tetap terbuka.

**Checkpoint katalog (7 Des 2026):**
- Perbaikan audit: centang Bandingkan hanya per 100 g/ml; basis label dan pernyataan alergen terpisah di Produk. Scan tetap mendahulukan panel foto.
- Cadangan v0.4/v2 yang tidak konsisten ditolak sebelum mengganti katalog. Impor ditandai belum diperiksa. Dialog Catat menahan dan memulihkan fokus.
- Cadangan hasil migrasi v0.4 tetap bisa dipulihkan bila ID mengikuti format lama atau angka disimpan tanpa takaran saji.
- Katalog bawaan: delapan produk dari kemasan fisik. Perbedaan isi bersih dan jumlah sajian untuk Nabati Richeese dan ABC Mangga dicatat tanpa mengubah angka label.
- Scan memakai galeri bawaan berisi 88 referensi jika tidak ada galeri lokal aktif yang cocok dengan ID katalog. Model dimuat saat foto dipilih. Konfirmasi dan pilihan manual tetap tersedia; hasil validasi satu sesi bukan akurasi lapangan.
- Katalog dan gambar fiktif sebelumnya dipakai hanya sebagai fixture uji. Gate penilaian pemecah belum lulus; delapan label ini tidak digunakan untuk mengukur gate.

**Checkpoint sebelumnya (17 Nov 2026, v0.5.2 — kenyamanan pengguna):**
- (A) Navigasi: "← Kembali" di Produk, Bandingkan-dari-produk, Pengaturan, Mode Peneliti. Kembali (layar & browser) memulihkan:
  - porsi dan pasangan Bandingkan;
  - gulir dan lipatan;
  - foto/kandidat/kata kunci.

  Link langsung mengisi rantai induk. Back menutup lembar. Ada tombol "Scan produk lain".
- (B) Perbaikan kecil:
  - catat tetap di produk + "Lihat Harian";
  - hapus + "Urungkan";
  - lembar konfirmasi pengganti `confirm()`;
  - gulir ke kandidat di ponsel;
  - kolom "Atur" tanpa render ulang;
  - tukar A ↔ B dan "Hari ini";
  - target sentuh 44 px;
  - progres unduhan model ± 17 MB;
  - tombol di halaman kosong.
- (C) Audit 390/1280 px:
  - tabel gizi/Bandingkan muat di ponsel;
  - tombol "Ya, ini …" menempel;
  - notifikasi di atas lembar;
  - tab asal produk;
  - "habis" bisa diurungkan.

  Temuan desain hanya didaftar di `docs/LAPORAN_v0.5.2.md`.
- Test: **197/197 unit lolos**; uji browser Playwright **38/38 lolos** (390 & 1280 px).
- Sebelumnya (v0.5.1, sudah di-push): `.vercelignore` daftar izin, riwayat, belanja per tanggal, "Dari keranjangku", bagikan gambar, sendok teh.

**Masih berlaku dari v0.5.0:**
- **Gate v0.5.0 BELUM LOLOS.** Menunggu 10 label fisik dari David → kunci jawaban → pemecah dijalankan sekali (§10.7 `docs/data_dictionary.md`).
- Keputusan "OTOMATIS — perlu ditinjau David" di `docs/decision_log.md`: 14 dari v0.5.0 + 11 dari v0.5.1 + 8 dari v0.5.2 (bertanggal 2026-11-17).

**Langkah berikutnya yang paling konkret:** daftarkan foto referensi produk asli lewat Mode Peneliti, lalu di **ponsel sungguhan**:
- (a) jalankan TEST_PLAN #53–60, terutama tombol back fisik Android (#58: Chrome bisa melewati entri riwayat yang dibuat tanpa interaksi);
- (b) cek #63 dengan galeri lokal aktif, unduhan model pertama dengan progres. `wasmBinary` belum diuji di Safari iOS;
- (c) cek #40–41 dan #49 dari v0.5.1 yang belum dicentang;
- (d) lihat tab Actions (job `unit` dan `browser`).

## Untuk sesi berikutnya
**Perintah pertama yang dijalankan:**
```bash
git status -sb && git log --oneline -3 && node --test tests/*.test.js
```
Harus: tidak ada perubahan tak ter-commit, semua tes lolos. Bila `node_modules/` ada: `npm run test:browser`. Lalu baca `docs/RENCANA_v0.6.md` dan baris "OTOMATIS" di `docs/decision_log.md`.

**Belum selesai:**
- Gate v0.5.0 (10 label fisik, set tertahan pemecah; jangan tandai lolos sebelum David selesai mencocokkan).
- `.vercelignore` belum terbukti di Vercel produksi (dokumentasi Vercel menyebut file yang diabaikan "tidak dideploy dan tidak dilayani", tetapi perilaku untuk deploy lewat Git belum dicek langsung).
- Penjumlahan nilai "<" di keranjang/harian ("5 g + <1 g = <6 g") — belum diterapkan (`nutrition.js`/`belanja.js` memperlakukan "<" sebagai data kosong).
- Form katalog hanya satu tabel "per sajian"; impor berkas skema v2 ke katalog utama belum ada.
- Glosarium lama di "Komposisi & kamus bahan" (`ingredientsMarkup`) belum diganti pemecah + kamus baru.
- `app.js` makin besar (± 140 KB) — rencana dipecah per halaman (ROADMAP 0.6).
- Temuan UX yang hanya didaftar (v0.5.2):
  - lembar "＋ Catat" dari Harian tanpa pencarian produk;
  - tombol Kembali ikut tergulir;
  - total "0" di keranjang kosong;
  - tabel galeri peneliti bergulir samping;
  - progres unduhan model saat daftarkan foto;
  - "Hapus riwayat" terlalu mencolok.

  Lihat `docs/LAPORAN_v0.5.2.md`.

**Pertanyaan terbuka untuk David:**
1. Keputusan OTOMATIS mana yang disetujui/diubah/dibatalkan (v0.5.0, v0.5.1, v0.5.2)? Prioritas v0.5.2: induk link langsung (Produk → Katalog), Pengaturan punya Kembali, `CACHE` service worker tidak dinaikkan, unduhan model lewat `wasmBinary`, hapus langsung + Urungkan 5 detik. Prioritas v0.5.1: `.vercelignore` daftar izin (bukan vercel.json), riwayat tidak ikut ekspor, migrasi keranjang, sisa memakai snapshot belanja, isi tambahan di gambar bagikan, sendok teh default mati.
2. Apa nama F6–F12 (ditunda)? Daftarnya tidak ada di repo.
3. Kapan 10 label fisik siap, dan produk mana?
4. Tugas regulasi siapa: PerBPOM 6/2024 (Pasal 49 & 9), golongan BTP + kode INS kamus, acuan %AKG 2150 kkal?
5. Klaim "visual gula memperbaiki perkiraan" (Nutrients 2020) perlu dicek ke teks lengkap; abstrak hanya menyebut taksiran berlebihan.

## v0.5.0 "Komposisi jujur" — rencana & aturan (referensi; langkah 1–7 sudah dikerjakan)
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

Cara kerja: satu langkah per waktu → jalankan semua test → ringkas perubahan → berhenti menunggu konfirmasi David, kecuali David meminta beberapa langkah sekaligus. Commit lokal hanya bila David memintanya; **jangan pernah push** (David push sendiri lewat GitHub Desktop). Jangan ubah `ingredient-parser.js` (dibekukan). Keputusan ambigu: pilih yang paling hati-hati, catat di decision log sebagai "OTOMATIS — perlu ditinjau David".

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
