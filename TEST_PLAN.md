# Rencana Uji PilahGizi v0.5.0

## Akun Supabase (opsional)

- [ ] Jalankan `supabase/schema.sql` di proyek yang disetujui dan izinkan URL aplikasi di pengaturan Auth. Daftar dengan email sendiri, konfirmasi, masuk, pilih **Isi nanti**, lalu buka kembali pengisian awal dari **Profil**. Muat ulang dan pastikan data tersimpan; kosongkan kolom opsional dan pastikan kembali kosong.
- [ ] Uji dua akun: tidak boleh membaca/mengubah profil akun lain atau mengubah perannya sendiri. Jalankan SQL promosi admin; hanya profil Peneliti dapat membuka alat galeri lewat aplikasi.
- [ ] Minta tautan pemulihan email, simpan kata sandi baru, lalu masuk lagi. Pastikan tautan kedaluwarsa menampilkan pesan Indonesia.
- [ ] Coba Scan sebagai tamu dan reset Demo; data asli tidak berubah. Respons dari Auth/REST tidak tersimpan di cache service worker.
- `npm test` menguji validasi, izin akses antarmuka, onboarding, dan permintaan layanan tiruan; `npm run test:browser` menguji alur akun tiruan di 390 dan 1280 px. Ini bukan uji email/RLS proyek nyata.
- Uji browser mencakup penolakan callback tanpa verifikator, pemuatan ulang form kata sandi, serta membuka/memuat ulang Demo dari cache aplikasi saat jaringan diputus.
## Otomatis
- Regresi nama bermerek: cari “ABC Minuman Buah Mangga” di Katalog dan Scan, cek judul serta tombol konfirmasi; “Buavita Mangga” tidak mengulang merek. Gambar perbandingan dan catatan lama juga menampilkan merek.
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

## Katalog fisik: cek rilis 7 Desember 2026

- Pada profil baru, Katalog memuat delapan produk dan tidak menampilkan produk simulasi. Halaman produk menampilkan sumber foto, transkripsi komposisi, %AKG yang tercetak, serta `—` untuk nilai yang hilang.
- Di Scan dengan galeri bawaan dan tanpa galeri lokal, unggah foto kemasan. Model dimuat, kandidat tampil, dan konfirmasi tetap dibutuhkan. Bila galeri kosong, model tidak dimuat dan konfirmasi manual tetap dapat dilakukan.
- Di Mode Peneliti, daftarkan foto bagian depan salah satu produk. Dengan galeri lokal aktif, Scan memuat model dan menampilkan kandidat. Matikan galeri lokal, ulangi Scan, lalu pastikan pilihan manual tetap tersedia.
- Buka data demo lama: produk simulasi diganti dengan katalog fisik; produk tambahan dan snapshot belanja/harian tetap. Foto lokal dengan ID yang sudah tidak ada tidak dipakai untuk Scan.
- Uji otomatis: `npm test` (termasuk cakupan ID galeri bawaan) dan `npm run test:browser` (Chromium, 390/1280 px: galeri kosong, galeri lokal, serta kandidat dari thumbnail ABC, Buavita, dan Wafello).

## Manual (skenario historis v0.4)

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
| 11 | Catat yang kumakan → Simpan | Pindah ke Harian, gula bertambah sesuai porsi, catatan belanja tidak berubah |
| 12 | Bandingkan Biskuit Gandum vs Oat | 24 g vs 12 g per kemasan, peringatan ukuran sajian berbeda |
| 13 | Ganti Produk A ke produk bersatuan lain | Produk B menyesuaikan satuan, label satuan di dropdown benar |
| 14 | ＋ Keranjang: 2× Biskuit Gandum + 1× Air Mineral (tanggal hari ini) | Keranjang tanggal hari ini: gula 48 g, lemak jenuh "Tidak lengkap · Tanpa data: Air Mineral" (diganti alur per tanggal v0.5.1) |
| 15 | Tombol kembali browser | Kembali ke halaman sebelumnya |
| 16 | Tema gelap → muat ulang | Tema tetap gelap |
| 17 | Buka dengan data v0.2.2 di browser yang sama | Produk buatan sendiri, keranjang, dan catatan dipertahankan; profil hipertensi → sorot Natrium |
| 18 | Lebar 390 px | Tidak ada scroll horizontal, tab bawah tidak menutupi konten |
| 19 | Scan foto produk dengan referensi terdaftar di galeri lokal | Kandidat, gambar referensi, dan skor kemiripan tampil |
| 20 | Scan foto produk lain (bukan dari katalog) | "Kurang mirip…", tidak ada produk terpilih otomatis |
| 21 | Pilih produk manual sebelum model selesai | Pilihan manual tidak ditimpa |
| 22 | Mode Peneliti: tambah 2 foto untuk 2 produk → Jalankan evaluasi | Tabel jumlah foto/kemasan/sesi bertambah, statistik tampil |
| 23 | Ekspor lalu impor `gallery.json` | Jumlah foto & ambang sama |
| 24 | Buka lewat `file://` | Scan otomatis "belum aktif", fungsi lain tetap jalan |
| 25 | Buka di ponsel lewat HTTPS | Tombol foto membuka kamera belakang; latensi dicatat di Mode Peneliti |

Untuk skenario historis yang menyebut produk simulasi, gunakan fixture `tests/fixtures/katalog-v04-fiktif.json` di profil pengujian terpisah dan ubah awalan ID `demo-` menjadi `fixture-` sebelum impor. Skenario ini bukan verifikasi nilai gizi nyata.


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


## v0.5.1 — otomatis
- `node --test tests/*.test.js`: 181 unit test, termasuk `tests/akses-deploy.test.js` (menjalankan `serve.py`: daftar blokir 404, daftar izin 200, tidak ada file repo lain yang lolos), `riwayat`, `belanja` (total per tanggal/rentang, migrasi, sisa), `bagikan`, `gula-sendok`, dan uji asap UI.
- `npm run test:browser` (Playwright Chromium, `tests-browser/alur.mjs`): alur langkah 2–6 di **390 px dan 1280 px**, cek tidak ada gulir horizontal, teks elemen baru ≥ 13 px, tidak ada galat JavaScript, migrasi keranjang lama, PNG 1080 px. Tangkapan layar di `tests-browser/hasil/` (tidak di-commit; di CI diunggah sebagai artefak).

## Manual v0.5.1 (cek di ponsel sungguhan & 390/1280 px)
Yang **tidak** bisa diuji Playwright: dialog bagikan asli di ponsel, tampilan gambar di WhatsApp, kamera, Vercel produksi.

| # | Langkah | Hasil yang diharapkan | 390 | 1280 |
|---:|---|---|:-:|:-:|
| 40 | **Setelah deploy**: buka `/CLAUDE.md`, `/docs/ROADMAP.md`, `/tests/ui-asap.test.js`, `/serve.py`, `/data/contoh_label_asli/contoh_label_asli.json` di situs Vercel | Semua 404 | ☐ | — |
| 41 | **Setelah deploy**: Scan foto tanpa galeri lokal; Mode Peneliti → "Muat contoh label asli" | Scan meminta pilihan manual; 16 contoh termuat terpisah dari `data/contoh/` | ☐ | ☐ |
| 42 | Katalog → buka 2 produk; Scan → konfirmasi 1 produk; kembali ke Scan | Baris "Terakhir dilihat" (terbaru di kiri), bisa digeser di ponsel | ☐ | ☐ |
| 43 | "Hapus riwayat" → muat ulang | Baris hilang dan tetap hilang | ☐ | ☐ |
| 44 | Produk → ＋ Keranjang → jumlah 2, tanggal kemarin → Simpan | Keranjang tanggal kemarin berisi 2 kemasan; lencana tab hanya menghitung hari ini | ☐ | ☐ |
| 45 | Keranjang: ubah "Tanggal beli" sebuah entri | Entri pindah ke tanggal baru; ringkasan 7 hari/bulan ini ikut berubah | ☐ | ☐ |
| 46 | Buka dengan data v0.5.0 yang punya isi keranjang | Entri bertanggal hari ini dengan catatan "dipindahkan dari keranjang lama, tanggal beli tidak diketahui"; localStorage `keranjang_lama` berisi data asli | ☐ | ☐ |
| 47 | Harian → ＋ Catat → "Dari keranjangku" → Pilih → 175 ml → Simpan | Catatan bertanda "dari keranjangku"; buka lagi: sisa berkurang; "Habis/tidak dipakai" menghilangkan barang | ☐ | ☐ |
| 48 | Catat dari keranjang melebihi isi (mis. 1.000 ml dari 350 ml) | Sisa "0 ml" + peringatan, bukan angka negatif | ☐ | ☐ |
| 49 | Bandingkan → "Bagikan gambar" di **ponsel** (Android Chrome / iOS Safari) | Lembar bagikan sistem muncul dengan file PNG; kirim ke WhatsApp → teks terbaca tanpa diperbesar | ☐ | — |
| 50 | "Bagikan gambar" di desktop | Berkas `pilahgizi-perbandingan-YYYY-MM-DD.png` terunduh (lebar 1080 px) | — | ☐ |
| 51 | Pengaturan → centang "Tampilkan gula juga sebagai sendok teh" | Produk/Bandingkan/Harian menampilkan ikon sendok + "≈ 8 sdt (1 sdt ≈ 4 g)" untuk Teh Lemon; matikan → hilang | ☐ | ☐ |
| 52 | Tema gelap pada Keranjang, lembar "Dari keranjangku", ikon sendok | Terbaca, kontras cukup | ☐ | ☐ |

## v0.5.2 — otomatis
- `node --test tests/*.test.js`: 197 unit test. Baru:
  - `navigasi` (hash, subhalaman, induk, rantai link langsung, tujuan Kembali, riwayat awal);
  - `ux-bantu` (hapus/urungkan, teks progres unduhan);
  - uji asap UI (tombol Kembali, Scan produk lain, B1/B2/B3/B6/B7/B10).
- `npm run test:browser`: 38 cek di 390 px dan 1280 px. Bagian A:
  - scan → produk → bandingkan → Kembali (layar) → Kembali (browser), dengan porsi, kata kunci, dan pilihan pulih;
  - katalog → produk → alternatif → produk lain → Kembali dua kali, dengan porsi "Atur" dan posisi gulir pulih;
  - link langsung `#compare` / `#product/…`, lalu back tetap di situs;
  - lembar + back;
  - Mode Peneliti → Kembali;
  - Scan produk lain.

  Bagian B:
  - galeri lokal aktif → foto → bilah progres unduhan → kandidat, dan di 390 px digulir ke kandidat;
  - catat tetap di produk + Lihat Harian;
  - hapus + Urungkan;
  - kolom "Atur" tidak dirender ulang;
  - tukar A ↔ B, Hari ini, dan tombol halaman kosong;
  - target sentuh ≥ 44×44 px di 8 halaman + 2 lembar (390 px).

  Bagian C: tab asal, tabel muat, notifikasi di atas lembar, tombol konfirmasi Scan terlihat.

## Manual v0.5.2 (ponsel sungguhan + 390/1280 px)
Yang tidak bisa dibuktikan Playwright:
- tombol back **fisik Android** dan gestur geser iOS;
- intervensi riwayat Chrome (entri yang dibuat tanpa interaksi bisa dilewati tombol back browser);
- kamera asli;
- unduhan model lewat jaringan seluler.

| # | Langkah | Hasil yang diharapkan | 390 | 1280 |
|---:|---|---|:-:|:-:|
| 53 | Scan foto → pilih kandidat → konfirmasi → ⇄ Bandingkan → "← Kembali" → tombol back ponsel | Kembali ke produk dengan porsi yang sama; back lagi → Scan dengan foto, kandidat, dan kata kunci tetap ada | ☐ | ☐ |
| 54 | Scan → produk → "Catat yang kumakan" → Simpan → tombol back | Tetap di produk dengan notifikasi "Tercatat · Lihat Harian"; back → kembali ke Scan (bukan ke lembar/Harian) | ☐ | ☐ |
| 55 | Katalog (cari "keripik") → produk → gulir ke "Pilihan seukuran" → Lihat → back → back | Produk pertama di posisi gulir semula; lalu Katalog dengan kata kunci "keripik" | ☐ | ☐ |
| 56 | Produk → ＋ Keranjang → Simpan → Harian → ＋ Catat → "Dari keranjangku" → Pilih → Simpan | Catatan "dari keranjangku"; notifikasi tidak menutupi tombol lembar | ☐ | ☐ |
| 57 | Pengaturan → "Buka mode peneliti" → "← Kembali" | Kembali ke Pengaturan | ☐ | ☐ |
| 58 | Buka link langsung `…/#compare` di tab baru → tombol back ponsel/browser | Pindah ke Scan, tidak keluar situs. **Catat bila Chrome tetap keluar** (intervensi riwayat) | ☐ | ☐ |
| 59 | Buka lembar mana pun (Catat, Belanja, konfirmasi) → tombol back ponsel | Lembar tertutup; halaman tetap | ☐ | ☐ |
| 60 | Produk → "◎ Scan produk lain" | Foto lama hilang, kamera belakang langsung terbuka | ☐ | — |
| 61 | Harian/Keranjang → Hapus entri → "Urungkan" dalam 5 detik | Entri kembali; tanpa dialog | ☐ | ☐ |
| 62 | Reset/Impor/Hapus riwayat | Lembar konfirmasi bergaya aplikasi (bukan dialog browser); Batal tidak mengubah apa pun | ☐ | ☐ |
| 63 | Hapus data situs → Scan foto pertama kali di jaringan seluler | Bilah progres "x dari ± 17 MB" + "hanya sekali"; foto kedua tanpa unduhan | ☐ | ☐ |
| 64 | Produk → porsi "Atur" → ketik "250", pindahkan kursor ke tengah, ketik angka | Kursor tidak melompat; keyboard tidak tertutup | ☐ | ☐ |
| 65 | Bandingkan → "⇅ Tukar A ↔ B" | A dan B bertukar; tabel ikut | ☐ | ☐ |
| 66 | Harian/Keranjang → mundur 3 hari → "Hari ini" | Kembali ke hari ini; tombol nonaktif saat sudah hari ini | ☐ | ☐ |
| 67 | Tema gelap: lembar konfirmasi, notifikasi beraksi, bilah progres, tombol Kembali | Terbaca, kontras cukup | ☐ | ☐ |
