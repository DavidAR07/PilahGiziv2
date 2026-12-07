# PilahGizi Web

Prototipe web PilahGizi: kenali produk kemasan, lalu lihat **berapa gizi yang benar-benar kamu konsumsi**, bukan hanya angka per sajian.

Katalog bawaan berisi **8 produk dari label kemasan fisik**, difoto pada 7 Desember 2026. Galeri bawaan berisi 177 referensi untuk menyarankan kandidat setelah foto dipilih. Pengguna tetap wajib mengonfirmasi identitas, dan dapat memilih produk manual.

**Pemula? Mulai dari [`PANDUAN.md`](PANDUAN.md)**: coba di laptop, online di Vercel, dan daftarkan foto referensi.

## Menjalankan

```bash
cd PilahGizi_Web_MVP
python serve.py          # Mac/Linux: python3 serve.py
```

Buka `http://localhost:8000`. Pakai `serve.py`, bukan `python -m http.server`, karena tipe file `.mjs`/`.wasm` harus benar agar model bisa dimuat. Data disimpan di browser (localStorage). Untuk mencoba alur Scan, cari produk di daftar, pilih, lalu konfirmasi. Unggah foto bersifat opsional.

## Menguji mesin hitung

```bash
node --test tests/nutrition.test.js tests/recognition.test.js
```

28 unit test: 15 untuk mesin hitung gizi, 13 untuk logika pengenalan (kNN, aturan terima τ/margin, validasi silang tanpa kebocoran, saran ambang, serialisasi galeri).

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
- Email dan profil opsional (termasuk tinggi, berat terkini, dan bahan yang dihindari) disimpan di Supabase. Data profil bukan dasar diagnosis atau perhitungan gizi. Kosongkan kolom opsional lalu simpan untuk menghapus isinya. Foto dan catatan makan tidak dikirim ke Supabase; catatan tetap berbagi penyimpanan browser di luar Mode Demo.

## Menyiapkan akun Supabase

1. Buka [proyek Supabase](https://supabase.com/dashboard/project/uguoctnvtlwvstxjxxyp). Di **Connect** atau **Settings → API Keys**, ambil kunci **Publishable** (`sb_publishable_…`); pada tab **Legacy API Keys**, alternatifnya adalah kunci `anon` **public**. Jangan salin kunci **Secret** atau **service_role**. URL proyek adalah `https://uguoctnvtlwvstxjxxyp.supabase.co`, tanpa akhiran `/rest/v1/`.
2. Buka **SQL Editor → New query**, tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu **Run**. Ini membuat tabel profil, pemicu pendaftaran, dan izin yang hanya membolehkan pengguna membaca/mengubah profilnya sendiri; kolom peran tidak dapat diubah dari aplikasi.
3. Di **Authentication → Sign In / Providers → Email**, aktifkan email dan pertahankan konfirmasi email. Di **Authentication → URL Configuration**, isi **Site URL** dengan URL situs produksi dan izinkan URL tujuan yang sama persis (termasuk garis miring akhir). Tambahkan URL preview tertentu atau `http://localhost:8000/` bila akan diuji di sana. Tautan konfirmasi dan reset kembali ke URL situs asal; buka keduanya di browser dan profil browser yang sama dengan tempat meminta tautan (PKCE).
4. Cek `supabase-config.js`: URL proyek dan kunci publik untuk proyek ini sudah diisi. Untuk menonaktifkan akun sementara, kosongkan `publishableKey`. Scan, Katalog, dan Demo tetap bisa dipakai.
5. Buka situs lalu pilih **Masuk → Buat akun**. Daftarkan email milikmu, konfirmasi dari kotak masuk, dan masuk. Pilih **Isi nanti** untuk melewati pengisian awal; buka **Profil** untuk mengisinya kembali kapan saja. Gunakan **Lupa kata sandi?** untuk menguji tautan pemulihan.
6. Untuk memberi akses Peneliti, pengguna harus lebih dulu mendaftar dan mengonfirmasi email. Di SQL Editor, jalankan [`supabase/jadikan_peneliti.sql`](supabase/jadikan_peneliti.sql) setelah mengganti email contoh. Minta pengguna masuk ulang dan memilih **Peneliti**. Pemilihan mode tidak mengubah peran. Pembatasan ini hanya untuk antarmuka; galeri bawaan/ekspor bukan rahasia.
7. **Mode Demo** tidak perlu akun. Data contoh hanya ada di memori dan kembali ke keadaan awal saat di-reset atau dimuat ulang. Keluar dari demo untuk kembali ke data asli di browser.

## Batasan

- Galeri bawaan divalidasi memakai foto satu sesi. Kinerja pada foto pengguna baru dan produk di luar katalog belum diukur (lihat `models/MODEL_CARD.md`).
- Model belum di-fine-tune. Varian dengan desain hampir sama bisa tertukar atau ditolak.
- OCR dan barcode belum aktif. Upload foto dari pengguna uji belum dibuat.
- Supabase menyinkronkan profil saja, bukan katalog, riwayat, catatan konsumsi, atau belanja.
- Kamus bahan masih entri awal dan belum ditinjau ahli gizi.
