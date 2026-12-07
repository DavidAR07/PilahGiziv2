# PilahGizi Web

Prototipe web PilahGizi: kenali produk kemasan, lalu lihat **berapa gizi yang benar-benar kamu konsumsi**, bukan hanya angka per sajian.

Katalog bawaan berisi **8 produk dari label kemasan fisik**, difoto pada 7 Desember 2026. Galeri bawaan berisi 88 referensi untuk menyarankan kandidat setelah foto dipilih. Pengguna tetap wajib mengonfirmasi identitas, dan dapat memilih produk manual.

**Pemula? Mulai dari [`PANDUAN.md`](PANDUAN.md)**: coba di laptop, online di Vercel, dan daftarkan foto referensi.

**Baru di v0.6:** profil perangkat opsional, riwayat berat, Harian dengan acuan kelompok dan grafik, serta contoh paket Plus dan distribusi institusi. Scan, hitungan per porsi, dan semua peringatan label tetap gratis. Tidak ada akun cloud, pembayaran sungguhan, iklan jaringan, atau sinkronisasi.

## Menjalankan

```bash
# Dari folder utama repositori:
python serve.py          # Mac/Linux: python3 serve.py
```

Buka `http://localhost:8000`. Pakai `serve.py`, bukan `python -m http.server`, karena tipe file `.mjs`/`.wasm` harus benar agar model bisa dimuat. Data disimpan di browser (localStorage). Untuk mencoba alur Scan, cari produk di daftar, pilih, lalu konfirmasi. Unggah foto bersifat opsional.

## Uji 3 menit

1. Buka **Scan** dan pilih **Ambil atau unggah foto**. Tanpa galeri referensi, pilih produk secara manual: cari **ABC** di bawah panel foto, pilih Minuman Buah Mangga 250 ml, lalu konfirmasi.
2. Di Produk, ubah **1 sajian** ke **1 kemasan**: gula berubah dari **18 g per 200 ml** menjadi **estimasi 22,5 g per 250 ml**. Buka tabel gizi label dan **Sumber data** untuk melihat basis angkanya.
3. Catat konsumsi dan buka **Harian**. Jika ingin mencoba acuan kelompok, pilih **Masuk → Buat profil**, lalu buat satu catatan konsumsi di profil itu; catatan tamu tetap terpisah. Bandingkan dengan **Buavita Mangga**; centang hanya berlaku pada basis **Per 100 ml**.
4. Opsional: dari menu profil buka **Lihat paket → Coba Plus demo → Aktifkan Plus demo** untuk mencoba empat produk, tren 30 hari, dan ekspor CSV. Tutup simulasi untuk kembali ke Gratis. Kode institusi contoh: `KAMPUS-DEMO`.

**Data versi lama:** v0.6 membaca `pilahgizi_v3` sekali untuk ruang Tamu dan menyimpan perubahan berikutnya hanya di `pilahgizi_v4`. Beralih kembali ke versi lama membuka salinan v3 asli, bukan perubahan yang dibuat di v0.6. Ekspor cadangan v0.6 terlebih dahulu jika akan berganti versi/browser; berkas JSON tidak terenkripsi.

Daftarkan foto referensi di **Mode Peneliti** untuk mengaktifkan saran identitas produk di perangkat ini. Pengguna tetap perlu mengonfirmasi. Akurasi pada foto produk fisik belum diukur; aplikasi tidak menebak nilai gizi.

## Menjalankan pengujian

```bash
npm test
npm ci
npx playwright install chromium
npm run test:browser
```

Uji unit mencakup hitungan gizi, skema/migrasi data, dan keputusan pengenalan. Uji browser memakai Chromium pada lebar 390 dan 1280 px.

## Struktur

| File | Isi |
|---|---|
| `index.html` | Kerangka halaman dan navigasi 5 menu |
| `nutrition.js` | Mesin hitung murni (tanpa UI), dipakai browser dan Node |
| `recognition.js` | Logika pengenalan murni: kNN, keputusan, evaluasi, galeri |
| `vision.js` | Inferensi model di browser (ONNX Runtime Web) |
| `app.js` | Antarmuka, penyimpanan, migrasi data, Mode Peneliti |
| `styles.css` | Tampilan mobile-first, terang/gelap |
| `models/embedder.onnx` | Model embedding MobileNetV3-Small (± 6 MB) |
| `models/gallery.json` | Galeri bawaan: vektor, thumbnail 96 px, dan ambang penerimaan |
| `models/MODEL_CARD.md` | Kartu model: cara kerja, hasil, batasan |
| `vendor/ort/` | ONNX Runtime Web 1.22 (disimpan lokal, tidak dari CDN) |
| `katalog-bawaan.js` | Delapan transkripsi label kemasan fisik (skema v2) |
| `sw.js` | Service worker: cache model & offline |
| `vercel.json` | Header keamanan (CSP dll.) untuk Vercel |
| `serve.py` | Server lokal dengan tipe file & header yang sama dengan Vercel |
| `tools/` | Skrip ekspor model dan alat uji katalog (Python/Node) |
| `tests/` | Unit test |
| `CLAUDE.md` | Konteks proyek untuk Claude Code (dibaca otomatis) |
| `docs/` | Brief, roadmap, decision log |
| `data/contoh_label_asli/` | 16 contoh label asli dari web (belum diverifikasi) + cek konsistensi |

## Alur utama

1. **Scan**: unggah foto kemasan untuk cek cahaya/ketajaman atau langsung cari produk manual. Bila ada galeri dengan referensi yang cocok dengan ID katalog, model mencari kandidat di browser. **Pengguna tetap mengonfirmasi pilihan.**
2. **Halaman produk**: pilih porsi (1 sajian · ½ kemasan · **1 kemasan** · jumlah bebas). Angka nutrien yang disorot tampil besar, dengan bilah terhadap batas harian dan peringatan bila satu kemasan berisi lebih dari satu sajian.
3. Dari sana: **Catat yang kumakan**, **+ Keranjang**, atau **Bandingkan**. Alternatif seukuran muncul di bawahnya.

Menu: Scan · Katalog · Bandingkan · Keranjang · Harian. Pengaturan (⚙) berisi nutrien yang disorot, tambah produk, impor/ekspor/reset, dan **Mode Peneliti** (daftarkan foto referensi, evaluasi, kalibrasi ambang, ekspor `gallery.json`).

## Aturan perhitungan

- Semua nilai dihitung langsung dari basis label per sajian: `nilai(q) = nilai_per_sajian × q / ukuran_sajian`. Per 100 g/ml dan per kemasan adalah kasus khusus dari rumus yang sama. Pembulatan hanya saat ditampilkan.
- g dan ml tidak disamakan. Bila satuan kemasan ≠ satuan sajian, perhitungan berhenti (`—`).
- Nilai kosong tetap `null` dan tampil `—`. Total keranjang/harian yang memuat `null` ditandai *tidak lengkap*, beserta nama produknya.
- **Alternatif**: kategori, satuan, dan isi kemasan sama; harus lebih rendah per 100 g/ml pada nutrien yang disorot. Selisih di bawah ambang (energi 5 kkal, natrium 5 mg, lainnya 0,5 g per 100) dianggap *setara*, karena angka label sudah dibulatkan.
- Persentase penurunan hanya dihitung bila nilai acuan > 0.
- **Bilah batas harian**: gula 50 g dan natrium 2.000 mg per orang per hari (Permenkes No. 30/2013 Pasal 4 ayat 2). Ini acuan umum dewasa, bukan target pribadi. Gula pada label adalah gula total.
- **Nutri-Level** hanya ditampilkan bila tercetak di label dan diisi di katalog (PerBPOM 10/2026). Aplikasi tidak menghitungnya sendiri.

## Keamanan & privasi

- Model dan foto diproses di perangkat. Tidak ada foto yang dikirim ke server.
- Foto referensi disimpan sebagai vektor + gambar kecil 96 px, bukan foto asli.
- Semua library dan model disimpan di proyek (tidak memuat skrip dari CDN). CSP membatasi skrip hanya dari domain sendiri.

## Batasan

- Galeri bawaan divalidasi memakai foto satu sesi. Kinerja pada foto pengguna baru dan produk di luar katalog belum diukur (lihat `models/MODEL_CARD.md`).
- Model belum di-fine-tune. Varian dengan desain hampir sama bisa tertukar atau ditolak.
- OCR dan barcode belum aktif. Upload foto dari pengguna uji belum dibuat.
- Tanpa backend, akun, atau sinkronisasi.
- Kamus bahan masih entri awal dan belum ditinjau ahli gizi.
- Profil kondisi kesehatan dihapus pada v0.3.0 (lihat CHANGELOG). Yang tersisa hanya pilihan nutrien yang disorot.
