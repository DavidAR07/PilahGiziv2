# Changelog

## v0.5.0 — dalam pengerjaan · "Komposisi jujur"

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

### Langkah 2: pemecah komposisi (dalam pengerjaan)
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
