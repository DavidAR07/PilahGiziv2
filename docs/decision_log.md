# Decision log — PilahGizi

Format: tanggal · keputusan · alasan · status. Yang terbaru di atas.

| Tanggal | Keputusan | Alasan | Status |
|---|---|---|---|
| 2026-11-07 | Gate pemecah diperketat: diam_diam = salah_diam_diam + hilang_tanpa_peringatan, harus ≤ 2% simpul kunci (bersama akurasi persis ≥ 90%). Simpul tambahan (ditandai / diam-diam) dilaporkan, belum masuk gate. Kamus langkah 4 wajib memindai `keterangan_tercetak` | Bahan yang hilang tanpa peringatan sama berbahayanya dengan bahan salah tanpa peringatan. Laktosa sebagai keterangan tetap harus terlihat di kotak jenis gula | Ditetapkan (memperbarui baris gate sebelumnya) |
| 2026-11-07 | Kunci jawaban mengikuti ARTI: KS6 `(palm)` → `keterangan_tercetak`; KS7 dipecah: KS7a "contain X" bahan penyusun → anak, KS7b "contain X" yang menjelaskan bahan/alergennya → `keterangan_tercetak`. Field `keterangan_tercetak` masuk skema. Pemecah tidak membedakan KS4/KS6/KS7a/KS7b, cukup memberi peringatan `ISI_SATU_ELEMEN`/`KURUNG_MENGANDUNG` | Bentuk kurung sama tidak berarti makna sama; kunci adalah acuan kebenaran, bukan cermin aturan pemecah | Ditetapkan (menggantikan KS6/KS7 versi pertama) |
| 2026-11-07 | Gate pemecah di set tertahan: akurasi persis ≥ 90% **dan** salah_diam_diam ≤ 2% simpul kunci (kategori benar / salah_ditandai / salah_diam_diam / hilang) | Kesalahan yang diberi peringatan bisa ditangkap kurator; kesalahan diam-diam yang berbahaya | Ditetapkan |
| 2026-11-07 | Pemecah komposisi: set web = set pengembangan; gate ≥ 90% diukur pada set tertahan label fisik (tag `pemecah-beku-v1`, kunci dibuat dulu, dijalankan sekali). Kunci jawaban mengikuti konvensi KS1–KS13; koreksi kunci hanya bila ada aturan KS | Aturan pemecah disusun setelah melihat set web → skornya optimis; koreksi kunci tanpa aturan rawan bias ke pemecah | Ditetapkan |
| 2026-11-07 | Skema katalog v2 disetujui (`docs/data_dictionary.md`): gizi = daftar tabel (basis + kondisi per tabel); persen bahan berkualifier `=`/`>=`; nilai `<` tetap `<` saat dikalikan dan perbandingan yang melibatkannya = "tidak bisa dipastikan"; alergen & golongan BTP tak dikenal hanya peringatan; usulan otomatis ditandai `usulan_kurator` | Label asli punya tabel dua kolom, "min. 5%", nilai "<1 g"; daftar alergen/BTP belum dicek final ke peraturan | Ditetapkan |
| 2026-11-07 | Cakupan v0.5.0 mengikuti `docs/ROADMAP.md`: CI GitHub Actions dan jejak hitung masuk v0.5.0; upload foto peserta di v0.6.0 | CHANGELOG v0.4.0 dan daftar v0.5.0 di CLAUDE.md tidak sama dengan roadmap | Ditetapkan |
| 2026-11-07 | Data label dari web hanya untuk kasus uji, status "belum diverifikasi" | Open Food Facts & toko daring terbukti memuat kesalahan (natrium vs garam, basis per sachet, salah ketik) | Ditetapkan |
| 2026-11-07 | Skema komposisi dua lapis (teks tercetak + struktur dikurasi) untuk v0.5.0 | Label asli memuat bahan majemuk, BTP, alergen, nilai `<1 g`, basis "setelah disajikan" yang tidak muat di skema lama | Ditetapkan |
| 2026-11-07 | Fitur "nama lain gula" berbahasa netral, terhubung ke gula total | Nama lain gula legal; yang membingungkan adalah penamaan & pemecahan urutan. Hindari menuduh merek | Ditetapkan |
| 2026-11-07 | Hosting: Vercel Hobby (fase non-komersial) | Batas deploy longgar (100/hari) vs Netlify kredit (±20 deploy/bulan, situs dijeda bila habis). Pindah ke Pro/lainnya saat komersial | Ditetapkan |
| 2026-11-07 | Pengguna uji membuka lewat link online → galeri dirilis sebagai `models/gallery.json` | Galeri lokal di localStorage tidak ada di ponsel peserta | Ditetapkan |
| 2026-11-07 | Upload foto peserta: opt-in per foto, EXIF dibuang, kode sesi, kurasi manual, gelombang pertama = set uji in-the-wild | Persetujuan (UU PDP, brief §2.7); mencegah kebocoran data uji ke training | Direncanakan (v0.6) |
| 2026-11-07 | Saran ambang memakai margin pengaman 0,03 terhadap produk asing | Tanpa margin, 2/15 produk asing lolos di data uji terpisah | Ditetapkan |
| 2026-11-07 | Pengenalan: embedding MobileNetV3-Small pralatih + kNN di browser (ONNX Runtime Web) | Tambah produk tanpa melatih ulang; penolakan produk asing alami; foto tidak keluar perangkat | Ditetapkan (classifier & fine-tuning = pembanding di v0.7) |
| 2026-11-07 | Library & model disimpan lokal, CSP `script-src 'self' 'wasm-unsafe-eval'` | Mencegah skrip/model diganti pihak ketiga | Ditetapkan |
| 2026-11-06 | Profil kondisi kesehatan dihapus; diganti "nutrien yang disorot" | Data kesehatan = data pribadi spesifik (UU PDP); manfaatnya kecil | Ditetapkan |
| 2026-11-06 | Halaman produk default "1 kemasan" + kotak "label menulis X per sajian, kemasan berisi N sajian" | Inti hipotesis brief §1.2 | Ditetapkan |
| 2026-11-06 | Bilah % batas harian: gula 50 g, natrium 2.000 mg (Permenkes 30/2013 Pasal 4 ayat 2) | Acuan resmi Indonesia; bukan target pribadi | Ditetapkan |
| 2026-11-06 | Selisih per 100 di bawah ambang (energi 5 kkal, natrium 5 mg, lainnya 0,5 g) = "setara" | Angka label sudah dibulatkan; mencegah klaim persen menyesatkan | Ditetapkan |
| 2026-11-06 | Alternatif hanya produk dengan kategori, satuan, dan isi kemasan sama | Keputusan v0.2.1 dipertahankan; rencana: tambah subkategori lalu longgarkan ukuran | Ditinjau ulang nanti |
| — | Barcode sebagai jalur cadangan | Belum diputuskan | **Terbuka** |
| — | Tujuan utama: lomba/skripsi vs produk | Belum diputuskan | **Terbuka** |
