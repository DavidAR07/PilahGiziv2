# Changelog

## v0.7.0 — Lorong Toko
- Putaran 4: Pilihan serupa memakai klasifikasi bawaan berdasarkan ID atau jenis opsional dari form katalog, bukan kata dalam nama. Kartu muncul setelah angka porsi hanya bila ada pembanding sejenis. Bandingkan dari Produk membuka Scan kedua dengan konfirmasi. Tentang & Metodologi menjelaskan sumber, formula, privasi, dan batasan.
- Putaran 3: setelah identitas dikonfirmasi di Scan, angka Pilihan serupa tampil di awal Produk. Galeri kosong menawarkan panduan delapan produk dengan progres foto; Bagikan produk membawa produk dan porsi pada tautan. Skrip lokal dimuat paralel tanpa memblokir parser; uji browser menambah audit axe.
- Putaran 2: filter kemasan multi-sajian, ulasan lima tebakan, dan pemilih nutrien Tren Harian. Kuis membandingkan sendok teh dan memakai sumber yang terbaca; demo menampilkan empat catatan hari ini dan tur bertahap. Tampilan status offline, Kilas Mingguan, pilihan porsi, dan notifikasi diperjelas.
- Produk menjelaskan beda sajian dan isi kemasan, mempratinjau porsi terhadap catatan dan acuan GGL, membandingkan angka serupa, serta menonjolkan peringatan tercetak.
- Katalog membuka Tebak Gula dan edukasi Nutri-Level tanpa menghitung nilai produk. Harian menambah Kilas Mingguan dan tonggak yang bisa disembunyikan.
- Katalog dan halaman inti tersedia offline setelah cache disiapkan. Pengaturan menambah mode teks besar; pencarian cepat mencakup produk, halaman, dan kamus.
- Demo Reviewer memakai profil data contoh terpisah. Kartu bahan dan Kilas Mingguan dapat dibagikan sebagai PNG; Plus demo menambah cetak Harian.

## v0.6.0 — profil perangkat dan Harian
- Sambutan di atas Scan saat pertama berkunjung, ikon SVG, dan satu notifikasi per halaman. Ringkasan profil, pilihan bahan, kartu Paket dan cincin Harian diperjelas; IMT hanya angka, bukan interpretasi. Harga tahunan adalah ilustrasi simulasi.
- Cara mulai dalam tiga langkah tanpa menggeser foto dari posisi pertama di Scan. Profil opsional dengan nama panggilan, tinggi, dan riwayat berat; mode tamu tetap bisa membaca label dan mencatat.
- Harian menampilkan rujukan AKG kelompok (Permenkes 28/2019), tren dan catatan; warna, cincin, dan grafik SVG dilengkapi teks. Preferensi bahan hanya dicocokkan dengan label/kamus, tidak menilai keamanan.
- Halaman Paket: QRIS ilustrasi, Plus demo dan kode institusi contoh. Plus membuka tren 30 hari, CSV, dan perbandingan hingga empat produk. Peringatan label tetap gratis. Contoh sponsor non-pangan hanya di Katalog, Harian, dan akhir Produk.
- Penyimpanan v4 memisahkan profil dan tamu tanpa menimpa v3. Cadangan profil berbentuk JSON lokal; bukan sinkronisasi atau autentikasi server.

## Perbaikan audit — pengalaman membaca label
- Scan menempatkan foto sebelum pemilihan produk, termasuk saat galeri kosong. Bandingkan mulai dari basis per 100 g/ml; centang hanya muncul pada basis tersebut.
- Header Produk memisahkan basis label dari hasil hitung; pernyataan alergen pada kemasan dipisahkan dari kamus dan klaim lainnya.
- Data gizi dan ID dalam cadangan v0.4/v2 diperiksa sebelum diganti. Hasil impor tidak diberi status terverifikasi.
- Dialog Catat menahan fokus keyboard dan mengembalikannya setelah ditutup; label pencarian, tab aktif, ikon tambah, dan kontras teks diperjelas. Cache aplikasi diperbarui.
- Cadangan migrasi mempertahankan ID lama dan angka tanpa takaran; header Produk mengikuti tabel yang dipakai untuk hitungan dan menandai basis setelah disajikan.

## Galeri pengenal kemasan bawaan
- Scan dapat menampilkan kandidat otomatis dari 88 referensi untuk delapan produk bawaan. Galeri lokal aktif tetap didahulukan; identitas tetap dikonfirmasi pengguna.
- Model dan transkripsi label tidak berubah. Validasi galeri hanya mencakup satu sesi dan belum mengukur produk di luar katalog; lihat `models/MODEL_CARD.md`.

## Katalog kemasan fisik — 7 Desember 2026
- Delapan produk dari label fisik menjadi katalog bawaan. Angka gizi, %AKG, komposisi, klaim/peringatan, dan sumber tersedia di detail produk sesuai label; nilai yang tidak tercetak tetap kosong.
- Katalog simulasi lama diganti ketika memuat penyimpanan yang masih berisi produk demo. Produk tambahan, catatan, snapshot belanja, dan galeri lokal tidak dihapus oleh migrasi.
- Galeri bawaan dikosongkan. Scan tetap mendukung pemeriksaan kualitas foto dan konfirmasi manual; pengenalan menggunakan galeri lokal yang aktif dan memiliki referensi yang cocok dengan ID katalog.
- Fixture sintetis dipindah ke folder uji, tidak dilayani situs. Cache service worker dinaikkan.

## v0.5.2 — 17 November 2026 · kenyamanan pengguna (UX), tanpa fitur besar
Commit lokal "v0.5.2 UX: Bagian A/B/C". Tidak ada perubahan pada `ingredient-parser.js`, logika gizi (`nutrition.js`), atau skema data. Keputusan "OTOMATIS — perlu ditinjau David" ada di `docs/decision_log.md`.

### Bagian A — navigasi & tombol Kembali
- `navigasi.js` (murni, UMD): hash, subhalaman, induk, rantai induk untuk link langsung, tujuan tombol Kembali, riwayat awal.
- "← Kembali" muncul otomatis di Produk, Bandingkan (bila dibuka dari produk), Pengaturan, dan Mode Peneliti.
- Kembali, baik tombol di layar maupun back browser/Android, memulihkan keadaan sebelumnya:
  - produk dan porsi yang dipilih (termasuk jumlah "Atur"), serta pasangan Bandingkan;
  - posisi gulir dan bagian lipat yang terbuka;
  - foto scan, kandidat, dan kata kunci Scan/Katalog (tetap di memori).
- Link langsung (`#compare`, `#product/…`, `#research`) mengisi rantai induk (Scan → Katalog → Produk), jadi Kembali pertama tidak keluar situs.
- Lembar (sheet) yang terbuka ditutup oleh tombol back, bukan pindah halaman.
- Tombol "◎ Scan produk lain" di halaman produk: foto, kandidat, dan kata kunci lama dikosongkan, lalu kamera/pemilih foto langsung dibuka.

### Bagian B — masalah kecil
- B1: setelah "Catat yang kumakan", pengguna tetap di halaman produk. Muncul notifikasi "Tercatat · Lihat Harian".
- B2: hapus catatan harian/belanja langsung terhapus, lalu muncul notifikasi "Dihapus · Urungkan" (5 detik). Logika ada di `ux-bantu.js`.
- B3: ketujuh `confirm()` bawaan diganti lembar konfirmasi bergaya aplikasi. Batal, ×, Esc, ketuk latar, atau tombol back = batal.
- B4: di ponsel, halaman digulir otomatis ke daftar kandidat begitu hasil model keluar.
- B5: kolom porsi "Atur" hanya mengganti bagian yang bergantung pada porsi, jadi kursor tidak melompat. `render()` juga menjaga fokus kolom teks yang sedang diketik.
- B6: tombol "⇅ Tukar A ↔ B" di Bandingkan. Produk asal tetap A.
- B7: tombol "Hari ini" di navigasi tanggal Harian dan Keranjang.
- B8: semua target sentuh minimal 44×44 px di layar ≤ 760 px (dicek otomatis).
- B9: unduhan model pertama (± 17 MB) menampilkan bilah progres dan pesan "hanya sekali". `vision.js` mengunduh model + runtime sendiri, lalu memberikan bufernya ke ONNX Runtime (`wasmBinary`) agar tidak diunduh dua kali.
- B10: daftar/halaman kosong selalu punya satu tombol tindakan berikutnya.

### Bagian C — audit alur (390 & 1280 px)
- Tabel gizi lengkap dan tabel Bandingkan muat di 390 px. Sebelumnya kolom produk B terdorong keluar layar.
- Ponsel: tombol "Ya, ini …" di Scan menempel di atas tab bawah setelah kandidat dipilih.
- Notifikasi pindah ke atas saat lembar terbuka, agar tidak menutupi tombol lembar.
- Tab yang menyala di halaman produk mengikuti tab asal (Katalog/Scan).
- "Habis/tidak dipakai" di lembar catat bisa langsung diurungkan.
- Notifikasi catat belanja dipersingkat.
- Temuan yang lebih besar hanya didaftar di `docs/LAPORAN_v0.5.2.md`.

### Uji
- 197 unit test lolos (sebelumnya 181). Baru: `tests/navigasi.test.js`, `tests/ux-bantu.test.js`, dan uji asap UI untuk A/B.
- Uji browser Playwright: 38/38 lolos di 390 px dan 1280 px (sebelumnya 16), termasuk back browser, link langsung, lembar + back, unduhan model dengan progres, dan target sentuh 44 px.
- Versi 0.5.2. Cache service worker **tidak** dinaikkan (`pilahgizi-v0.5.1`) karena model/runtime tidak berubah.

## v0.5.1 — 16 November 2026 · fitur pendukung (gate v0.5.0 tetap belum lolos)
Setiap langkah punya commit lokal "v0.5.1 langkah N". Keputusan "OTOMATIS — perlu ditinjau David" ada di `docs/decision_log.md`.

### Langkah 1: file repo tidak lagi tayang di situs
- `.vercelignore` berbentuk **daftar izin**: hanya `index.html`, `styles.css`, `*.js` root, `models/`, `vendor/`, `demo_kemasan/`, `data/pilahgizi_katalog_uji_8_produk.json`, `data/contoh/` yang dideploy. `/CLAUDE.md`, `/docs/*`, `/tests/*`, `/tools/*`, `/data/contoh_label_asli/*`, `/TEST_PLAN.md`, `/CHANGELOG.md`, `/PANDUAN.md`, `/.github/*`, `/*.py` (dan `README.md`, `package.json`) → 404.
- "Muat contoh label asli" membaca salinan `data/contoh/contoh_label_asli.v2.json` (dibuat `tools/konversi_contoh_v2.js`; harus identik, dicek test & CI).
- `serve.py` membaca `.vercelignore` yang sama: path di luar daftar izin dan isi folder → 404.
- `tests/akses-deploy.test.js`: menjalankan `serve.py` dan mencocokkan daftar blokir, daftar izin, file yang dimuat aplikasi, dan semua file repo.

### Langkah 2: riwayat "Terakhir dilihat"
- 10 produk terakhir yang dibuka lewat Scan atau Katalog, di halaman Scan, dengan tombol "Hapus riwayat". Key terpisah `pilahgizi_riwayat_v1`, tidak ikut ekspor. Logika murni `riwayat.js`.

### Langkah 3: keranjang → catatan belanja per tanggal
- `belanja.js` (murni): entri bertanggal dengan snapshot katalog, total per tanggal, ringkasan "7 hari terakhir" & "bulan ini", migrasi keranjang lama.
- Halaman Keranjang mengikuti pola Harian (navigasi tanggal, daftar, total) + tabel ringkasan rentang. "＋ Keranjang" membuka lembar jumlah kemasan + tanggal beli (default hari ini); tanggal bisa diubah per entri.
- Migrasi: keranjang lama → entri bertanggal hari migrasi, catatan "dipindahkan dari keranjang lama, tanggal beli tidak diketahui"; data mentah disimpan di `keranjang_lama`. Field `basket` tidak dipakai lagi. Belanja dan konsumsi tetap terpisah.

### Langkah 4: Harian "Dari keranjangku"
- Tab di lembar "Catat yang kumakan": belanja 14 hari terakhir (atau 30) yang belum habis, dengan **sisa perkiraan** = kemasan × isi bersih − yang sudah dicatat. Data kurang → "—"; melebihi isi → 0 + peringatan. Tandai "Habis/tidak dipakai".
- Catatan konsumsi menyimpan `belanjaId` sebagai referensi dan snapshot sendiri.

### Langkah 5: bagikan perbandingan sebagai gambar
- Tombol "Bagikan gambar" di Bandingkan: PNG 1080 px dari canvas (nama dua produk, nutrien disorot & nutrien lain per kemasan, "Data dari label kemasan · bukan penilaian kesehatan", tanggal, peringatan status data). `navigator.share` dengan file bila didukung, selain itu unduh. Tidak ada yang dikirim ke server. Logika isi di `bagikan.js`.

### Langkah 6: gula dalam sendok teh (fitur penelitian)
- `gula-sendok.js`: "1 sdt ≈ 4 g", dibulatkan ke ½ sendok, nilai "<" → "< … sdt", nilai kecil → "< ½ sdt". **Default mati**; dinyalakan di Pengaturan atau Mode Peneliti. Field `varian_tampilan.gula` ('gram' / 'gram+sendok') untuk uji A/B v0.8. Alasan & studi Nutrients 2020 di decision log.

### Uji
- 181 unit test lolos (sebelumnya 144).
- Uji browser Playwright (`npm run test:browser`, devDependency): 16/16 lolos di 390 px dan 1280 px. Job CI `browser` baru.
- Versi 0.5.1; cache service worker `pilahgizi-v0.5.1`.

## v0.5.0 — 7 November 2026 · "Komposisi jujur" (teknis selesai; gate belum lolos)

### Langkah 1: skema katalog dua lapis (selesai, belum dipakai UI)
- `docs/data_dictionary.md`: kamus data skema katalog v2. Isinya:
  - lapis 1 (teks persis label) dan lapis 2 (struktur dikurasi);
  - bahan bertingkat, BTP golongan/nama jenis/INS, persen `=`/`>=`, kadar terstruktur;
  - kode alergen, tag jenis peringatan;
  - gizi sebagai daftar tabel (basis + kondisi), kualifier `<`, %AKG, nutrien tambahan;
  - sumber, verifikasi, versi label.
- Daftar alergen dicocokkan dengan PerBPOM 31/2018 Pasal 49 ayat (3) jo. PerBPOM 20/2021. Perubahan PerBPOM 6/2024 dan daftar golongan BTP belum dicek (tugas terbuka).
- `catalog-schema.js`: validator murni (UMD) yang mengembalikan galat dan peringatan per field. Ditambah 34 unit test (`tests/catalog-schema.test.js`). Total 62 unit test.
- `tests/fixtures/katalog_fiktif.json`: kasus uji **FIKTIF** (maltodekstrin, "min. 5%", "<1 g", "setelah disajikan", "sekitar 10 sajian", dua kolom gizi).
- `data/contoh_label_asli/contoh_label_asli.v2.json`: 16 contoh label dikonversi ke skema v2 dengan `tools/konversi_contoh_v2.js`.
  - Hasil validasi: 0 galat, 28 peringatan.
  - Kode alergen hasil konversi ditandai `usulan_kurator`.
  - File lama tidak diubah.
- `tools/validasi_katalog.js`: ringkasan galat/peringatan per produk.
- `.gitignore` baru: foto mentah (`data/raw/`), foto pengguna, dataset, bobot model, berkas sistem. `.DS_Store` tidak lagi dilacak.
- Belum ada perubahan pada UI, `app.js`, dan `nutrition.js`.

### Langkah 2: pemecah komposisi (selesai; dibekukan di bd04da9)
- Rancangan pemecah, metrik, dan prosedur set uji tertahan ada di `docs/data_dictionary.md` §10.
- Validator skema punya tingkat **info**. Kondisi gizi `tidak_disebut` dari sumber non-kemasan sekarang menjadi info, bukan peringatan.
- Konvensi kunci jawaban KS1–KS13 ditetapkan. KS6 dan KS7a/KS7b mengikuti arti, bukan bentuk kurung.
- Koreksi K1–K8 diterapkan ke `contoh_label_asli.v2.json` lewat tabel `KOREKSI_KUNCI`; file lama tidak diubah.
- Field opsional `keterangan_tercetak` pada bahan. Validator memberi peringatan bila teksnya tidak ada di label.
- Metrik pemecah punya kategori benar / salah_ditandai / salah_diam_diam / hilang.
- Gate set tertahan: akurasi persis ≥ 90% dan salah_diam_diam ≤ 2%.
- Test baru: konvensi KS1 dan `keterangan_tercetak`. Total 64 unit test.
- `ingredient-parser.js`: pemecah komposisi murni. Ia hanya membaca struktur (kurung `( )`/`[ ]` bertingkat, pemisah `, ; & dan/and`, judul komponen, persen termasuk `min.`, INS, kadar `42mg/sachet`, keterangan `Kata:`). Tidak memakai daftar golongan, kamus, atau aturan produk. Setiap bahan menyimpan `posisi` dan `segmen`; kasus ragu diberi 15 kode peringatan.
- Skema: field `posisi`/`segmen` divalidasi terhadap teks label. Golongan BTP yang kosong pada usulan pemecah menjadi peringatan.
- `tools/evaluasi_pemecah.js`: kategori benar / salah_ditandai / salah_diam_diam / hilang (ditandai / tanpa peringatan) / tambahan, validitas posisi, dan daftar kesalahan dengan teks asli.
  - SET PENGEMBANGAN (bukan angka gate): 124/126 benar, 0 diam-diam.
  - FIKTIF: 6/7 benar.
- 36 test pemecah, mencakup setiap aturan dan setiap kode peringatan. Total 100 unit test.

### Langkah 3: cek konsistensi
- `consistency-check.js` (murni) untuk skema v2 dan CLI `tools/cek_konsistensi.js`. Cek yang dilakukan:
  - energi vs 4/4/9;
  - bagian ≤ keseluruhan;
  - natrium vs garam × 400;
  - energi dari lemak;
  - gula tambahan 0 padahal komposisi bergula;
  - takaran minuman;
  - %AKG (acuan 2150 kkal).
- Nilai "<" → info "tidak bisa dipastikan". Data web: 2 galat · 3 peringatan.
- `tests/pembekuan.test.js` mengunci hash `ingredient-parser.js`.

### Langkah 4: kamus "nama lain"
- `ingredient-dictionary.js` mencakup gula, karbohidrat cepat cerna bukan gula, poliol, pemanis buatan, sumber natrium, lemak trans, dan turunan alergen.
  - Pencocokan memakai frasa terpanjang, ditambah frasa penghalang.
  - Ikut memindai `keterangan_tercetak` dan kode INS.
  - Mendeteksi kata terpecah.
  - Temuan "ragu" dipisah.
- Semua entri berstatus `belum_ditinjau`, `sumber: null`. Recall terhadap kunci kurasi 100%.
- `jenisGula()` menyediakan data untuk kotak "Jenis gula yang ditemukan".

### Langkah 5: migrasi v0.4.0 → skema v2
- `catalog-migrate.js`. `katalog_v2` disimpan di samping `products` v0.4 (key `pilahgizi_v3`); salinan mentah ada di `asal_v04`. Produk, keranjang, catatan, fokus, dan tema dipertahankan.
- Status "verified" v0.4 diturunkan ke "belum_diverifikasi" (tidak ada bukti foto).

### Langkah 6: UI
- **Form katalog baru** (Pengaturan → Tambah produk):
  - teks label persis, kualifier `=`/`<`, kondisi (dijual/disajikan), "sekitar", dan sumber;
  - **pratinjau langsung** hasil pemecah, kamus, validator, dan cek konsistensi;
  - data bergalat tidak bisa disimpan.
- **Halaman produk**:
  - **jejak hitung** di bawah angka besar ("16 g per sajian (175 ml) × 2 sajian = 32 g");
  - nilai "<" tampil bertanda "<";
  - kotak **"Jenis gula yang ditemukan"** dihubungkan ke gula total.
- `nutrition.js`: tambahan `trace()`. Ukuran `.badge` 13 px. Versi 0.5.0; cache service worker `pilahgizi-v0.5.0`.
- `tests/ui-asap.test.js`: app.js dijalankan di DOM tiruan. Ini bukan uji browser.

### Langkah 7: CI
- `.github/workflows/test.yml` di Node 20 & 22 menjalankan:
  - semua unit test;
  - cek sintaks;
  - validator skema (wajib 0 galat);
  - pemeriksaan sinkron data v2.

### Tambahan: katalog contoh di Mode Peneliti
- Tombol "Muat contoh label asli (belum diverifikasi)" memuat `data/contoh_label_asli/contoh_label_asli.v2.json` sebagai katalog contoh terpisah (`pilahgizi_contoh_v1`). Katalog utama tidak tertimpa.
- Setiap produk contoh berbadge "Contoh dari web · belum diverifikasi".
  - Tabel gizinya tampil apa adanya; null → "—".
  - Produk contoh tidak bisa dicatat, masuk keranjang, atau dibandingkan.
- Tombol "Hapus katalog contoh".

### Hasil & batasan
- 144 unit test lolos.
- Gate v0.5.0 **belum lolos**: menunggu 10 label fisik, kunci jawabannya, dan satu kali jalan pemecah.
- Uji browser 390/1280 px belum otomatis.
- Keputusan otomatis yang perlu ditinjau: `docs/decision_log.md` dan `docs/LAPORAN_v0.5.md`.


## v0.4.0 — 7 November 2026 · scan berbasis ML

### Baru
- **Pengenalan kemasan di browser**: MobileNetV3-Small (bobot ImageNet, timm, Apache-2.0) diekspor ke ONNX, dijalankan dengan ONNX Runtime Web (WebAssembly). Foto tidak meninggalkan perangkat.
- Pendekatan **embedding + kNN**: menambah produk cukup dengan menambah foto referensi, tanpa melatih ulang. Produk asing ditolak lewat ambang kemiripan.
- Aturan terima: skor₁ ≥ τ dan skor₁ − skor₂ ≥ margin. Kandidat ditampilkan dengan foto referensi yang paling mirip. Konfirmasi tetap wajib, dan pilihan manual selalu menang atas model.
- **Mode Peneliti** (⚙ → Mode peneliti):
  - pendaftaran foto per produk dengan ID kemasan fisik dan ID sesi;
  - foto produk di luar katalog;
  - evaluasi tanpa kebocoran (leave-one-kemasan-out → sesi → foto);
  - top-1/top-3, kurva risk–coverage, contoh salah kenali;
  - saran ambang dengan margin pengaman;
  - ekspor/impor `gallery.json`.
- Galeri demo sintetis + 8 gambar `demo_kemasan/` untuk mencoba scan.
- Dukungan `visualGroup` di katalog: varian dengan desain sama tapi ukuran berbeda → pengguna diminta memilih ukuran.

### Siap online
- `vercel.json`: Content-Security-Policy, nosniff, no-referrer, Permissions-Policy (kamera hanya untuk situs sendiri).
- Semua library dan model disimpan di `vendor/` dan `models/`, tidak memuat skrip dari CDN.
- Service worker: model & runtime di-cache (cache-first), file aplikasi network-first.
- `serve.py`: server lokal dengan tipe file `.mjs`/`.wasm` yang benar dan header yang sama dengan Vercel.
- `PANDUAN.md`: panduan pemula dari laptop sampai online.

### Teknis
- `recognition.js` (logika murni) + 13 unit test. Total 28 unit test.
- `tools/export_embedder.py`: ekspor & verifikasi ONNX (selisih vs PyTorch ≈ 1×10⁻⁶).
- `tools/make_demo_images.py`: pembuat kemasan & foto demo sintetis.
- Notifikasi dibatasi maksimal 3 sekaligus.

### Hasil uji (data sintetis, bukan produk asli)
- Uji terpisah, 48 foto dari kemasan yang tidak pernah didaftarkan: top-1 46/48, diterima otomatis 32/48, **0 salah terima**.
- 30 produk asing: 1 diterima (3,3%).

### Belum
- Upload foto opsional dari pengguna uji (rencana v0.6.0).
- Galeri dari produk asli, latensi di ponsel target, fine-tuning.


## v0.3.0 — 6 November 2026 · "simpel tapi informatif"

### Disederhanakan
- 9 menu + 2 subhalaman → **5 menu** (Scan, Katalog, Bandingkan, Keranjang, Harian) + Pengaturan. Tab bawah di ponsel.
- Halaman Ringkasan, Alternatif, Profil, dan Kelola katalog dilebur: alternatif tampil di halaman produk; kelola katalog pindah ke Pengaturan.
- Peringatan berulang di setiap panel diringkas menjadi satu catatan per konteks dan satu baris di footer.
- Ukuran teks minimum 13 px (sebelumnya ada 7–11 px).

### Lebih informatif
- **Halaman produk berbasis porsi**: 1 sajian / ½ kemasan / 1 kemasan / jumlah bebas. Default **1 kemasan**.
- Angka nutrien yang disorot tampil besar, dengan **bilah % batas harian** (gula 50 g, natrium 2.000 mg; Permenkes 30/2013).
- Peringatan otomatis: "label menulis 16 g per sajian, satu kemasan berisi 2 sajian → 32 g".
- Alternatif menampilkan perubahan per kemasan, % turun, dan **trade-off** ("Tapi lebih tinggi: karbohidrat").
- Bandingkan: angka per kemasan berdampingan, kalimat kesimpulan, tabel dengan ✓ pada nilai lebih rendah, dan peringatan bila ukuran sajian/isi kemasan berbeda.
- Catat konsumsi lewat lembar cepat (½ sajian, 1 sajian, ½ kemasan, 1 kemasan) dengan pratinjau nutrien langsung.
- Cek kualitas foto (cahaya dan ketajaman, variansi Laplacian) saat unggah.
- Field opsional `nutriLevel` (A–D) hanya untuk nilai yang tercetak di label.

### Perbaikan bug
- Dropdown Bandingkan memakai satuan produk A untuk semua opsi (biskuit tampil "120 ml").
- Bila produk A tidak punya pasangan bersatuan sama, seluruh halaman Bandingkan terkunci dan A tidak bisa diganti.
- "100% lebih rendah" atau persentase besar dari selisih yang hanya hasil pembulatan label. Kini ada ambang selisih minimum.
- Bahan "gula" tidak dikenali kamus. Kamus juga ditambah perisa, antioksidan, minyak nabati, dan bahan pengembang.
- `num()` salah membaca "1.234,5".
- Tombol kembali browser tidak berfungsi. Kini setiap halaman punya alamat (`#product/…`, `#compare`, …).
- Input foto tidak membuka kamera belakang di ponsel (`capture="environment"`).

### Arsitektur
- Mesin hitung dipisah ke `nutrition.js` dan dihitung langsung dari basis label (tanpa perantara per-100).
- 15 unit test (`node --test tests/nutrition.test.js`).
- Storage key `pilahgizi_v3`. Data v0.2.x dimigrasikan otomatis: produk buatan sendiri, keranjang, catatan, dan tema dipertahankan.
- **Profil kondisi kesehatan (diabetes/hipertensi/ginjal) dihapus.** Data kesehatan termasuk data pribadi spesifik (UU PDP), sedangkan efeknya di aplikasi hanya mengubah urutan nutrien. Saat migrasi, kondisi lama dikonversi menjadi nutrien yang disorot (diabetes → karbohidrat, hipertensi → natrium) lalu dibuang.

## v0.2.2 — 5 November 2026

- Memperbaiki bug lebar kartu pada "Alternatif berdasarkan prioritas": markup hanya memiliki blok teks, tetapi CSS memaksa grid dua kolom dan menempatkan teks pada kolom 65 px. Layout kini satu kolom penuh dengan wrapping responsif.
- Memperluas halaman Bandingkan menjadi tiga basis: per 100 g/ml, per sajian, dan total satu kemasan penuh.
- Menambahkan ringkasan langsung untuk menjawab jumlah nutrien fokus apabila satu kemasan dihabiskan.
- Menghitung total kemasan dari nilai per 100 g/ml × isi bersih kemasan agar tidak bergantung pada jumlah sajian yang dibulatkan.
- Menghentikan perhitungan normalisasi jika satuan sajian dan kemasan tidak cocok; data kosong tetap ditampilkan sebagai —.
- Memperbaiki pemilihan Produk A di halaman Bandingkan agar dapat berasal dari seluruh katalog; Produk B otomatis menyesuaikan ke satuan yang sebanding.

## v0.2.1 — 5 November 2026

- Mengurangi katalog seed dari 20 menjadi 8 produk uji terarah.
- Menyediakan tiga pasangan alternatif seukuran: minuman 350 ml, biskuit 120 g, dan keripik 80 g.
- Menyediakan produk tanpa pasangan seukuran untuk menguji empty state.
- Menyediakan nilai nutrien `null` untuk menguji penanganan data tidak lengkap.
- Memperketat rekomendasi: alternatif utama harus lebih rendah pada prioritas pertama dan nilai kedua produk harus tersedia.
- Memisahkan pembanding trade-off, kandidat tidak sebanding, serta pembanding yang lebih tinggi pada fokus utama.
- Menampilkan status per nutrien dan perbandingan total per kemasan pada kartu alternatif.
- Memperbarui migrasi browser v0.2.0 ke seed 8 produk sambil mempertahankan data produk non-demo, profil, tema, dan riwayat konsumsi.

## v0.2.0 — 5 November 2026

- Memperluas seed katalog bawaan menjadi 20 produk demo.
- Menambahkan profil opsional diabetes, hipertensi, dan kondisi ginjal.
- Menambahkan hasil scan dan pencarian alternatif otomatis setelah konfirmasi manual.
- Menambahkan katalog, kamus bahan awal, perbandingan, keranjang, konsumsi harian, kelola katalog, dan dark mode.

## v0.1.1

- Memperbaiki impor JSON dan memisahkan tampilan Katalog dan Bandingkan.
