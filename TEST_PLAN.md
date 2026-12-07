# Rencana Uji PilahGizi

## v0.7: Lorong Toko
- Putaran 4: konfirmasi Buavita; angka porsi dan basis label mendahului Pilihan serupa, yang hanya berisi ABC (natrium). Konfirmasi Ultra Milk; kartu tidak muncul jika tidak ada kandidat lebih rendah. Dari Produk, buka Bandingkan dengan produk lain, unggah foto atau pilih manual, lalu konfirmasi. Produk asal tetap A dan produk kedua menjadi B. Uji Kembali melalui Scan kedua dan Produk, serta cek tautan Tentang & Metodologi dari footer dan Pengaturan.
- Jenis opsional: Susu UHT Rasa Kopi berjenis Susu mendapat pembanding susu; Kopi Susu berjenis Kopi tidak menjadi pembandingnya. Tanpa jenis kartu tidak muncul. Ekspor dan impor kembali katalog bawaan: Buavita masih menawarkan ABC. Jenis impor yang tidak dikenal menjadi `null`.
- Snapshot rilis putaran 4 dengan galeri bawaan: 241 uji unit, 63 cek browser; audit axe WCAG A/AA untuk 17 rute × 2 lebar × 2 tema (68 kombinasi). Angka statis yang sama ditampilkan oleh `UJI_RILIS` di `app.js`.
- Putaran 3: pada skenario uji dengan galeri kosong, tutup sambutan, cek foto mendahului “Aktifkan saran otomatis”; buka Mode Peneliti, cek delapan progres, pilih produk dan cocokkan varian/ukuran sebelum merekam foto. Setelah konfirmasi Buavita di Scan, cek satu kartu Pilihan serupa dengan basis per 100 ml. Bagikan setelah mengisi 125,5 ml; buka tautan di tab baru dan muat ulang. Di perangkat fisik, uji kamera belakang dan dialog Bagikan native.
- Audit axe otomatis di Chromium: WCAG 2.0/2.1/2.2 A/AA pada 17 rute, terang/gelap, 390/1280 px. Tidak menggantikan audit keyboard dan pembaca layar di perangkat.
- Putaran 2: cek filter bersama pencarian dan reset, batas satu produk 0 g, sumber kuis sekali, ulasan lima tebakan, posisi toast, empat catatan demo dan langkah aktif, serta fokus pemilih tren. Tanggal tanpa angka dibedakan dari nilai nol; seri Kilas dibatasi.
- ABC 18 g per 200 ml menjadi 22,5 g per 250 ml. Nabati: 2,5 sajian tercetak, 35/15 untuk hitungan. Ubah porsi dan lihat panel GGL berubah; cek nilai nol, kosong, dan kondisi label yang tidak sebanding.
- Jalankan lima ronde kuis, periksa sumber dan PNG. Cek halaman Nutri-Level menjelaskan tanda yang sudah tercetak dan tidak menghitung tingkat.
- Demo Reviewer: pisahkan catatan, ikuti tiga langkah, unduh Kilas Mingguan, lalu reset tanpa mengubah profil asli. Uji kartu bahan, pencarian dengan keyboard, dan cetak tanggal terpilih dengan Plus.
- 390/1280 px: tema terang dan gelap, mode teks besar tanpa gulir horizontal. Tunggu “Siap offline”, putus jaringan pada konteks Playwright, lalu muat ulang dan buka Produk. Pemasangan OS, perangkat fisik, dan pembaca layar diverifikasi terpisah sebelum pilot.

## v0.6: profil perangkat, Harian, dan paket demo
- Cek polesan: sambutan di awal Scan dan tersimpan setelah ditutup, SVG navigasi/lipatan, satu toast (termasuk error dan Back), preferensi bahan di Scan dan Produk, harga contoh bulanan/tahunan, serta tren dengan kurang dari dua tanggal berangka.
- Unit: migrasi v3 termasuk data tamu, JSON rusak, kuota, dan penulisan ulang dari tab berbeda; seluruh 12 kelompok AKG; validasi tanggal/berat; tren dengan nol, subtotal dan celah; CSV; aturan sponsor dan hak akses.
- Chromium 390 & 1280: foto dahulu, panduan tiga langkah, tamu, profil tinggi/berat, dashboard setelah mencatat, QRIS tiruan dan fokus modal, Plus aktif/nonaktif, 2/4 produk dan CSV, kode institusi sah/tidak sah, sponsor dimatikan, dan filter lokasi sponsor.
- Sebelum pilot: uji peralihan dua profil dan pulihkan cadangan pribadi pada browser baru. Uji ponsel fisik dan pembaca layar, serta upgrade dengan service worker/tab lama; jangan gunakan data pribadi sungguhan untuk demo.

## Regresi hasil audit (390 dan 1280 px)
- Profil baru: tombol foto tampil tanpa menggulir dan mendahului panel pencarian. Galeri kosong tidak memuat model; dengan galeri lokal aktif, hasil foto menyarankan produk untuk dikonfirmasi.
- Bandingkan ABC Mangga dengan Buavita Mangga: centang hanya per 100 ml; per sajian 18 dan 20 g, per kemasan 22,5 dan 20 g, tanpa centang.
- ABC menampilkan 1 sajian tercetak dan 1,25 ekuivalen hitungan; Buavita menampilkan basis 1 kemasan. Garuda memisahkan dua jenis pernyataan alergen; Buavita tidak menyatakan bebas alergen bila data kosong.
- Cadangan yang diekspor dapat diimpor kembali, tetapi tampil “Data impor · belum diperiksa”. Bila ID atau angka gizi v0.4/v2 berbeda, berkas ditolak dan simpanan tidak berubah.
- Uji regresi tambahan: ID v0.4 seperti `SKU_123` dan angka dengan basis tidak jelas dapat dipulihkan dari cadangan migrasi. Bila tabel hitung memakai basis setelah disajikan, header menunjukkan kondisi itu dan selisih jumlah sajian.
- Dialog Catat: Tab dari Simpan kembali ke Tutup; Shift+Tab dari Tutup kembali ke Simpan; Esc dan Back mengembalikan fokus ke pemicu.

## Otomatis
- `npm test`: uji unit, juga dijalankan CI di Node 20 & 22. `ui-asap.test.js` memeriksa app.js di DOM tiruan; uji Chromium terpisah lewat `npm run test:browser`.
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
| 41 | **Setelah deploy**: Scan foto tanpa galeri lokal; Mode Peneliti → "Muat contoh label asli" | Galeri bawaan menyediakan kandidat bila foto dikenali; konfirmasi manual tetap wajib. 16 contoh termuat terpisah dari `data/contoh/` | ☐ | ☐ |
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
