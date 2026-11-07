# Rencana Uji PilahGizi v0.4.0

## Otomatis
- `node --test tests/`: 100 unit test (nutrition 15, recognition 13, catalog-schema 36, ingredient-parser 36).
- `node tools/evaluasi_pemecah.js`: skor pemecah. Laporan SET PENGEMBANGAN bukan angka gate. Gate pemecah (akurasi persis ≥ 90% dan diam_diam ≤ 2%) hanya diukur sekali pada set tertahan label fisik, setelah tag `pemecah-beku-v1` (§10.7 `docs/data_dictionary.md`).
- `node tools/validasi_katalog.js data/contoh_label_asli/contoh_label_asli.v2.json tests/fixtures/katalog_fiktif.json`: harus 0 galat. Per 2026-11-07: contoh v2 16 produk · 0 galat · 28 peringatan; FIKTIF 1 produk · 0 · 0.
- Skema v2 (catalog-schema) menguji:
  - data kosong (`""` ditolak, `null` diterima);
  - kualifier `<`;
  - kunci & satuan nutrien;
  - `setelah_disajikan` wajib teks penyajian;
  - gizi multi-tabel (kosong / ganda / bentuk lama ditolak);
  - persen `=`/`>=` dan jumlah ≤ 100;
  - isi bahan majemuk;
  - golongan BTP di dalam/luar kelompok;
  - format INS;
  - alergen/golongan tak dikenal = peringatan;
  - `kelompok_kamus`, kadar;
  - tag peringatan harus bersumber dari lapis 1;
  - `usulan_kurator`;
  - verifikasi wajib foto kemasan;
  - status fiktif;
  - id ganda, `visualGroup` tunggal;
  - masukan bukan objek.
- Uji browser (Chromium, 1280 px dan 390 px) untuk skenario 1–18: lolos saat paket dibuat.
- Uji ML end-to-end dengan CSP aktif: daftar 112 foto lewat UI → evaluasi → ekspor galeri → scan 48 foto uji + 30 produk asing di konteks browser baru. Hasil: 0 salah terima, 1/30 produk asing diterima.

## Manual

| # | Langkah | Hasil yang diharapkan |
|---:|---|---|
| 1 | Scan → unggah foto | Muncul chip cahaya/ketajaman |
| 2 | Cari "teh" → pilih Teh Lemon → konfirmasi | Halaman produk, angka besar **32 g** (1 kemasan), bilah ≈ 64% |
| 3 | Porsi "1 sajian" | 16 g |
| 4 | Porsi "Atur" → ketik 87,5 | 8 g |
| 5 | Lihat kotak "Perhatikan" | Menyebut 16 g per sajian, 2 sajian, total 32 g |
| 6 | Alternatif Teh Lemon (sorot Gula) | Teh Hijau, 32 g → 0 g, ↓ 100% |
| 7 | Sorot Natrium pada Teh Lemon | Tidak ada alternatif (selisih di bawah ambang) |
| 8 | Keripik Kentang, sorot Natrium | Keripik Panggang ↓ 44%, "Tapi lebih tinggi: karbohidrat, protein" |
| 9 | Mi Instan | "Tidak ada alternatif yang dipaksakan" |
| 10 | Air Mineral | Lemak jenuh dan protein tampil — |
| 11 | Catat yang kumakan → Simpan | Pindah ke Harian, gula bertambah sesuai porsi, keranjang tidak berubah |
| 12 | Bandingkan Biskuit Gandum vs Oat | 24 g vs 12 g per kemasan, peringatan ukuran sajian berbeda |
| 13 | Ganti Produk A ke produk bersatuan lain | Produk B menyesuaikan satuan, label satuan di dropdown benar |
| 14 | Keranjang: 2× Biskuit Gandum + 1× Air Mineral | Gula 48 g, lemak jenuh "Tidak lengkap · Tanpa data: Air Mineral" |
| 15 | Tombol kembali browser | Kembali ke halaman sebelumnya |
| 16 | Tema gelap → muat ulang | Tema tetap gelap |
| 17 | Buka dengan data v0.2.2 di browser yang sama | Produk buatan sendiri, keranjang, dan catatan dipertahankan; profil hipertensi → sorot Natrium |
| 18 | Lebar 390 px | Tidak ada scroll horizontal, tab bawah tidak menutupi konten |
| 19 | Scan `demo_kemasan/demo-teh-lemon.png` | "Paling mirip: Teh Lemon", kandidat terpilih, ada gambar referensi & skor kemiripan |
| 20 | Scan foto produk lain (bukan dari katalog) | "Kurang mirip…", tidak ada produk terpilih otomatis |
| 21 | Pilih produk manual sebelum model selesai | Pilihan manual tidak ditimpa |
| 22 | Mode Peneliti: tambah 2 foto untuk 2 produk → Jalankan evaluasi | Tabel jumlah foto/kemasan/sesi bertambah, statistik tampil |
| 23 | Ekspor lalu impor `gallery.json` | Jumlah foto & ambang sama |
| 24 | Buka lewat `file://` | Scan otomatis "belum aktif", fungsi lain tetap jalan |
| 25 | Buka di ponsel lewat HTTPS | Tombol foto membuka kamera belakang; latensi dicatat di Mode Peneliti |

Data uji fiktif. "Lolos" berarti perangkat lunak mengikuti data simulasi, bukan bahwa informasi tervalidasi secara gizi.
