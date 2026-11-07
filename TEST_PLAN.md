# Rencana Uji PilahGizi v0.5.0

## Otomatis
- `node --test tests/*.test.js`: 144 unit test, juga dijalankan CI di Node 20 & 22. Rinciannya:
  - nutrition 17, recognition 13;
  - catalog-schema 36, ingredient-parser 36, pembekuan 1;
  - consistency-check 11, ingredient-dictionary 14, catalog-migrate 10;
  - ui-asap 6 (app.js di DOM tiruan; bukan uji browser).
- `node tools/cek_konsistensi.js`: data web v2 → 2 galat · 3 peringatan (temuan sumber yang sudah diketahui).
- `node tools/evaluasi_pemecah.js`: skor pemecah. Laporan SET PENGEMBANGAN bukan angka gate. Gate pemecah (akurasi persis ≥ 90% dan diam_diam ≤ 2%) hanya diukur sekali pada set tertahan label fisik, setelah tag `pemecah-beku-v1` (§10.7 `docs/data_dictionary.md`).
- `node tools/validasi_katalog.js data/contoh_label_asli/contoh_label_asli.v2.json tests/fixtures/katalog_fiktif.json`: harus 0 galat. Per 2026-11-07: contoh v2 16 produk · 0 galat · 22 peringatan · 6 info; FIKTIF 1 produk · 0 · 0.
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


## Manual v0.5.0 (Playwright belum tersedia; cek di 390 px dan 1280 px)
Jalankan `python3 serve.py`, buka http://localhost:8000. Untuk 390 px pakai mode perangkat DevTools (iPhone 12/13).

| # | Langkah | Hasil yang diharapkan | 390 | 1280 |
|---:|---|---|:-:|:-:|
| 26 | Buka aplikasi dengan data v0.4 lama di browser yang sama | Produk, keranjang, catatan, tema tetap. DevTools → Application → localStorage `pilahgizi_v3` berisi `katalog_v2` dan `skema_katalog: 2` | ☐ | ☐ |
| 27 | Teh Lemon, porsi 1 kemasan | Di bawah angka besar: "Cara hitung: 16 g per sajian (175 ml) × 2 sajian = 32 g" | ☐ | ☐ |
| 28 | Porsi "Atur" → 87,5 | Jejak "… × 0,5 sajian = 8 g" | ☐ | ☐ |
| 29 | Kotak "Jenis gula yang ditemukan" Teh Lemon | "gula · urutan 2"; gula total 16 g per sajian · 32 g; catatan "kamus belum ditinjau" | ☐ | ☐ |
| 30 | Air Mineral | Kotak menulis "Tidak ada nama gula yang dikenali… tidak berarti produk tanpa gula" | ☐ | ☐ |
| 31 | Pengaturan → Tambah produk → ketik komposisi `Gula, maltodekstrin, susu bubuk min. 5% (mengandung laktosa), garam, monosodium, glutamat.` | Pratinjau: pohon bahan, `KURUNG_MENGANDUNG`, kamus "Karbohidrat cepat cerna: maltodekstrin", peringatan "mungkin satu bahan: monosodium glutamat" | ☐ | ☐ |
| 32 | Isi lemak "<" 1, protein "<" 1, takaran 30 g, isi 300 g, 10 sajian, kondisi "Setelah disajikan" tanpa cara penyajian → Simpan | Ditolak; "Pemeriksaan data" menyebut `penyajian_tercetak` | ☐ | ☐ |
| 33 | Lengkapi cara penyajian, centang konfirmasi → Simpan | Produk baru "Belum diverifikasi"; tile Protein "< 10 g"; jejak gula "… × 10 sajian = …" | ☐ | ☐ |
| 34 | Lebar 390 px di form & halaman produk | Tidak ada scroll horizontal; pratinjau dan jejak hitung terbungkus rapi; teks ≥ 13 px | ☐ | — |
| 35 | Tema gelap | Kotak jenis gula, jejak, pratinjau terbaca (kontras cukup) | ☐ | ☐ |
| 36 | Ekspor JSON lalu impor kembali | `katalog_v2` ikut diekspor; setelah impor, halaman produk tetap menampilkan kotak & jejak | ☐ | ☐ |
| 37 | Pengaturan → Mode peneliti → "Muat contoh label asli (belum diverifikasi)" | 16 produk tampil dengan badge "Contoh dari web · belum diverifikasi"; katalog utama, keranjang, dan catatan tidak berubah | ☐ | ☐ |
| 38 | Buka contoh Koala March (gizi null) dan NU Green Tea (per 100 ml) | Angka "—", tidak ada tombol Catat/Keranjang/Bandingkan; tabel "seperti tercatat di sumber"; catatan kualitas data tampil | ☐ | ☐ |
| 39 | Muat ulang halaman, lalu "Hapus katalog contoh" | Contoh tetap ada setelah muat ulang; setelah dihapus, tautan produk contoh kembali ke Scan; katalog utama utuh | ☐ | ☐ |
