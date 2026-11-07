# PILAHGIZI
## Master Project Brief, Technical Roadmap, and AI Working Instructions

**Versi dokumen:** 1.0  
**Status proyek:** Konsep menuju prototipe fungsional  
**Pemilik ide:** David Akbar Ramadhan  
**Judul proyek:** Pengenalan Kemasan Berbasis Machine Learning untuk Membantu Konsumen Memahami Informasi Gizi

---

# 0. PETUNJUK PENGGUNAAN DOKUMEN

Dokumen ini merupakan konteks utama proyek PilahGizi. Gunakan sebagai acuan ketika membantu pengembangan produk, penelitian machine learning, pengolahan data, desain sistem, implementasi perangkat lunak, maupun evaluasi bisnis.

Jangan memperlakukan proyek ini sebagai permintaan untuk membuat aplikasi pemindai makanan generik.

Setiap keputusan teknis harus mempertimbangkan arsitektur, ruang lingkup, sumber data, dan batasan yang dijelaskan di sini.

Informasi dalam dokumen dibedakan menjadi tiga kategori:

- **Ditetapkan:** keputusan dan rancangan yang sudah dinyatakan dalam konsep PilahGizi.
- **Rekomendasi:** pendekatan teknis yang diusulkan untuk merealisasikan konsep.
- **Belum diputuskan:** hal yang memerlukan eksperimen, evaluasi, atau keputusan pemilik proyek.

Jangan mengubah rekomendasi menjadi fakta yang dianggap telah terbukti.

Jangan menyebut sesuatu sebagai implementasi yang sudah berhasil sebelum benar-benar dibuat dan diuji.

# 1. IDENTITAS DAN TUJUAN PROYEK

## 1.1 Definisi produk

PilahGizi adalah aplikasi yang membantu konsumen memahami informasi gizi makanan dan minuman kemasan melalui pengenalan visual kemasan berbasis machine learning.

Pengguna memotret bagian depan satu produk. Sistem mencoba mengenali identitas produk, menampilkan kandidat, meminta konfirmasi pengguna, lalu mengambil informasi gizi dan komposisi dari katalog produk yang telah dikurasi serta diperiksa secara manual.

Setelah identitas dipastikan, pengguna dapat:

1. Melihat informasi gizi produk.
2. Memahami istilah komposisi melalui kamus bahan.
3. Menghitung kandungan gizi berdasarkan jumlah konsumsi.
4. Membandingkan dua atau lebih produk.
5. Mendapatkan alternatif produk berdasarkan prioritas nutrien.
6. Membuat keranjang untuk menghitung total kandungan gizi dari produk yang dibeli.
7. Mencatat konsumsi harian secara terpisah dari keranjang belanja.
8. Menggunakan profil opsional untuk mendapatkan konteks informasi yang relevan.

## 1.2 Masalah utama yang ingin diselesaikan

Masalah utama bukan semata-mata konsumen tidak mengetahui angka gizi.

Masalahnya adalah konsumen perlu menghubungkan beberapa informasi yang sering disajikan secara terpisah:

- Nama dan jenis nutrien.
- Komposisi bahan.
- Jumlah nutrien per sajian.
- Ukuran satu sajian.
- Jumlah sajian dalam satu kemasan.
- Jumlah produk yang benar-benar dikonsumsi.

Sebagai ilustrasi, minuman yang memiliki 16 gram gula per sajian dengan dua sajian per botol memiliki total 32 gram gula untuk satu botol.

Seseorang yang hanya melihat angka per sajian dapat salah memperkirakan jumlah yang dikonsumsi apabila menghabiskan seluruh botol.

Selain itu, istilah bahan seperti sukrosa dan sirup glukosa dapat memerlukan penjelasan tambahan.

Hipotesis utama proyek:

**Antarmuka yang menerjemahkan informasi kemasan menjadi informasi terstruktur dan kontekstual dapat membantu mengurangi kesalahan pemahaman konsumen dibandingkan pembacaan label secara langsung.**

Hipotesis tersebut harus diuji. Jangan menyatakannya sebagai hasil penelitian sebelum pengujian dilakukan.

## 1.3 Tujuan utama

PilahGizi mempunyai dua tujuan pengembangan yang saling berkaitan.

**Tujuan teknis dan penelitian:**

Mengembangkan serta mengevaluasi pengenalan citra kemasan pada beberapa kondisi pemotretan, termasuk perubahan iluminansi, sudut kamera, jarak, pantulan, dan kekaburan.

**Tujuan produk:**

Mengembangkan sistem yang menghubungkan identitas produk dengan data gizi terverifikasi, kemudian menyajikan informasi tersebut dalam bentuk yang mudah dipahami dan dihitung.

Kedua tujuan tersebut harus dievaluasi secara terpisah. Model yang memiliki skor klasifikasi tinggi belum otomatis membuktikan bahwa pengguna memahami informasi gizi dengan benar.

# 2. PRINSIP DESAIN YANG TIDAK BOLEH DILANGGAR

Seluruh pengembangan harus mematuhi prinsip berikut.

## 2.1 ML tidak mengukur kandungan gizi

Model tidak boleh menyimpulkan kadar gula, natrium, kalori, maupun komposisi dari warna, bentuk, gambar, atau desain kemasan.

Tugas ML adalah mengenali identitas visual produk.

Setelah identitas cocok, sistem mengambil angka gizi dari katalog.

## 2.2 Katalog adalah sumber kebenaran informasi produk

Nilai gizi harus berasal dari informasi label yang dikumpulkan dan diverifikasi secara manual atau melalui sumber resmi yang dapat ditelusuri.

Setiap nilai perlu memiliki informasi asal data, satuan, basis perhitungan, dan status verifikasi.

Jangan mengarang angka untuk melengkapi kolom yang kosong.

Data tidak tersedia disimpan sebagai `null`, bukan angka nol.

## 2.3 Konfirmasi identitas merupakan bagian wajib alur

Model boleh menghasilkan beberapa kandidat.

Namun, identitas produk yang dipakai oleh sistem harus melalui konfirmasi pengguna, terutama ketika terdapat varian atau ukuran yang sulit dibedakan.

Jika model ragu, pengguna harus diminta memotret ulang atau memilih kandidat secara manual.

Jangan memaksakan prediksi hanya supaya alur aplikasi selalu menghasilkan jawaban.

## 2.4 Perhitungan harus deterministik

Perhitungan nutrien, porsi, keranjang, dan rekomendasi harus memakai fungsi serta aturan yang dapat diperiksa.

Jangan menggunakan model generatif atau LLM untuk menghitung nilai gizi.

## 2.5 Pembelian tidak sama dengan konsumsi

Keranjang menghitung total kandungan nutrien dari produk yang dibeli.

Catatan konsumsi menghitung jumlah nutrien yang benar-benar dikonsumsi pada tanggal tertentu.

Keduanya harus memiliki penyimpanan dan logika berbeda.

## 2.6 Informasi kesehatan bukan diagnosis

Aplikasi memberikan konteks informasi, bukan keputusan medis.

Peringatan tidak boleh menyatakan suatu produk pasti aman atau berbahaya bagi kondisi medis tertentu.

Profil kesehatan bersifat opsional. Tinggi badan dan berat badan saja tidak cukup untuk menetapkan kebutuhan energi atau batas medis.

## 2.7 Privasi menjadi bagian dari desain

Pengguna tidak harus memasukkan data pribadi hanya untuk melakukan scan.

Foto pengguna tidak otomatis dimasukkan ke dataset pelatihan.

Pengumpulan foto untuk pengembangan model membutuhkan persetujuan terpisah.

Profil pengguna harus dapat dilewati, diubah, dan dihapus.

# 3. RUANG LINGKUP PRODUK

## 3.1 Fitur MVP

MVP merupakan versi pertama yang cukup lengkap untuk diuji dengan pengguna sebenarnya.

Fitur yang masuk ruang lingkup:

| Modul | Fungsi utama |
|---|---|
| Scan kemasan | Memotret satu produk |
| Pengenalan ML | Menghasilkan kandidat identitas |
| Konfirmasi produk | Memastikan nama, varian, dan ukuran |
| Detail produk | Menampilkan informasi gizi |
| Kamus bahan | Menjelaskan istilah komposisi |
| Alternatif | Menampilkan produk dengan nilai nutrien lebih rendah |
| Perbandingan | Membandingkan nilai gizi pada basis setara |
| Keranjang | Mengakumulasi kandungan gizi produk yang dibeli |
| Konsumsi harian | Mencatat porsi yang dikonsumsi |
| Profil opsional | Memberi konteks informasi pengguna |
| Pengelolaan katalog | Memasukkan dan memperbarui data produk |

## 3.2 Batasan versi awal

Katalog awal direncanakan sekitar 20 varian produk makanan dan minuman.

Satu foto digunakan untuk mengenali satu kemasan.

Data gizi dan komposisi dimasukkan secara manual.

Pengenalan teks otomatis pada label atau OCR belum menjadi bagian MVP.

Pengenalan banyak produk sekaligus belum menjadi bagian MVP.

Ekspansi katalog nasional belum menjadi sasaran pertama.

Produk baru tidak otomatis dapat dikenali hanya karena datanya sudah dimasukkan ke katalog. Model juga memerlukan data citra dan pembaruan kelas atau strategi pengenalannya.

## 3.3 Pengembangan berikutnya

Fitur berikut dapat dipertimbangkan setelah MVP stabil:

- OCR label nutrisi.
- Barcode scanning.
- Perluasan katalog.
- Pengenalan beberapa produk dalam satu foto.
- Sinkronisasi katalog melalui layanan eksternal.
- Riwayat konsumsi dan ekspor lanjutan.
- Program edukasi untuk institusi.

Jangan membangun fitur tambahan sebelum fitur inti memiliki hasil pengujian yang memadai.

# 4. ALUR KERJA SISTEM

Alur utama PilahGizi harus mengikuti urutan berikut.

**Tahap 1 — Pengambilan citra**

Pengguna memilih fitur scan dan memotret bagian depan satu kemasan.

Antarmuka memberikan panduan jarak, posisi, dan area pemotretan.

**Tahap 2 — Pemeriksaan citra**

Sistem memeriksa apakah citra cukup layak diproses.

Pemeriksaan dapat mencakup:
- Citra tidak terlalu kabur.
- Kemasan berada di area panduan.
- Produk tidak terlalu terpotong.
- Tidak terdapat gangguan visual yang membuat pengenalan tidak layak.

**Tahap 3 — Inferensi ML**

Model menghasilkan daftar kandidat produk, skor model, dan versi model yang digunakan.

Kandidat dengan skor tertinggi belum otomatis dianggap benar.

**Tahap 4 — Keputusan penerimaan**

Rancangan awal menggunakan dua kondisi:

`score_top1 >= threshold`

dan

`score_top1 - score_top2 >= margin`

Threshold dan margin dipilih berdasarkan data validasi.

Softmax tidak boleh langsung disebut probabilitas kebenaran karena skor tersebut belum tentu terkalibrasi.

Jika hasil tidak memenuhi kriteria, sistem meminta foto ulang atau konfirmasi manual.

**Tahap 5 — Konfirmasi identitas**

Pengguna mengonfirmasi:
- Merek.
- Nama produk.
- Varian.
- Ukuran kemasan.

Apabila ukuran tidak dapat dibedakan secara visual, sistem harus meminta pengguna memilih ukuran.

**Tahap 6 — Pengambilan data**

Sistem menggunakan `product_id` yang telah dikonfirmasi untuk mengambil data dari katalog terverifikasi.

Jika identitas tidak ditemukan, data belum diperiksa, atau informasi penting tidak tersedia, proses harus berhenti dengan pesan yang jelas.

**Tahap 7 — Pengolahan informasi**

Mesin aturan melakukan:
- Normalisasi satuan.
- Perhitungan porsi.
- Penjelasan komposisi.
- Perbandingan nutrien.
- Pemilihan alternatif.
- Perhitungan keranjang.
- Pencatatan konsumsi.

**Tahap 8 — Penyajian**

Hasil ditampilkan sebagai informasi produk, bukan keputusan medis.

# 5. ARSITEKTUR TEKNIS YANG DIUSULKAN

Arsitektur awal direkomendasikan berbentuk modular monolith.

Artinya, sistem memiliki beberapa modul dengan tanggung jawab jelas tetapi belum perlu dipecah menjadi banyak layanan terpisah.

## 5.1 Komponen utama

**A. Frontend**

Bertanggung jawab terhadap kamera, antarmuka, konfirmasi produk, informasi gizi, dan interaksi pengguna.

**B. Backend**

Bertanggung jawab terhadap pengelolaan katalog, autentikasi jika diperlukan, penyimpanan profil, keranjang, dan catatan konsumsi.

**C. Modul ML**

Bertanggung jawab menerima citra, melakukan preprocessing, menjalankan model, dan mengembalikan kandidat produk.

**D. Database**

Menyimpan katalog produk, komposisi, informasi nutrien, versi data, kamus bahan, dan catatan pengguna.

**E. Admin/pengelola katalog**

Digunakan untuk memasukkan serta memeriksa produk, memperbarui label, dan mengelola status verifikasi.

## 5.2 Rekomendasi teknologi awal

Teknologi belum boleh dianggap final sebelum dilakukan uji kelayakan sederhana.

Kandidat yang layak dievaluasi:

| Komponen | Kandidat awal |
|---|---|
| Bahasa ML | Python |
| Framework model | TensorFlow/Keras |
| Model awal | MobileNetV3Small |
| Backend | FastAPI |
| Database prototipe | SQLite |
| Database pengembangan lanjut | PostgreSQL |
| Frontend | Web mobile/PWA atau Flutter |
| Pengolahan citra | Pillow/OpenCV |
| Pengujian | Pytest dan pengujian aplikasi |

Rekomendasi proses:

Mulailah dengan membuktikan pipeline pengenalan citra secara terpisah dari aplikasi.

Setelah pipeline berjalan, lakukan eksperimen kecil untuk membandingkan web mobile/PWA dan Flutter dari sisi akses kamera, kemudahan integrasi, kinerja, dan cara distribusi.

Jangan memilih teknologi hanya karena populer.

Jangan menggunakan microservices, cloud infrastructure kompleks, atau integrasi berbayar sebelum ada kebutuhan yang terukur.

## 5.3 Kontrak antarmodul

Modul ML minimal mengembalikan:

- `candidate_product_id`
- `candidate_score`
- `model_version`
- `needs_confirmation`
- `rejection_reason`, jika ada.

Modul katalog mengembalikan:

- Identitas produk.
- Varian dan ukuran.
- Komposisi.
- Informasi gizi.
- Versi katalog.
- Status verifikasi.

Mesin aturan menerima data produk yang sudah dipastikan dan menghasilkan perhitungan dalam format terstruktur.

Pemisahan ini penting agar perubahan model tidak merusak cara perhitungan nutrisi.

## 5.4 Contoh struktur proyek

Struktur berikut merupakan rekomendasi, bukan ketentuan yang sudah diterapkan.

```text
PilahGizi/
│
├── README.md
├── docs/
│   ├── PRD.md
│   ├── architecture.md
│   ├── data_dictionary.md
│   ├── experiment_protocol.md
│   ├── test_plan.md
│   ├── decision_log.md
│   └── known_limitations.md
│
├── data/
│   ├── raw/
│   ├── processed/
│   ├── annotations/
│   └── catalog/
│
├── ml/
│   ├── preprocessing/
│   ├── training/
│   ├── evaluation/
│   ├── inference/
│   └── models/
│
├── backend/
│   ├── api/
│   ├── catalog/
│   ├── nutrition/
│   ├── recommendations/
│   ├── basket/
│   └── consumption/
│
├── frontend/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── ml/
│   └── usability/
│
└── scripts/
```

Data mentah dan foto pribadi tidak boleh otomatis dimasukkan ke repository publik.

# 6. SISTEM KATALOG PRODUK

Katalog merupakan salah satu komponen paling kritis.

Kesalahan katalog dapat menghasilkan informasi gizi yang salah walaupun model mengenali produk dengan benar.

## 6.1 Identitas produk

Setiap produk harus memiliki identitas yang tidak ambigu.

Informasi minimum:

| Field | Penjelasan |
|---|---|
| product_id | ID unik produk |
| brand | Merek |
| product_name | Nama produk |
| variant | Varian/rasa |
| category | Kategori |
| package_size | Ukuran kemasan |
| package_unit | g, ml, atau satuan yang sesuai |
| serving_size | Ukuran sajian |
| serving_unit | Satuan sajian |
| servings_per_package | Jumlah sajian per kemasan |
| ingredients_raw | Komposisi asli label |
| label_images | Bukti foto label |
| verification_status | Status verifikasi |
| verified_at | Tanggal pemeriksaan |
| catalog_version | Versi data |

Identitas produk harus mempertimbangkan perbedaan varian dan ukuran.

Jika ukuran kemasan tidak bisa dikenali secara visual, jangan memaksakan model membedakannya.

## 6.2 Data nutrien

Nutrien yang perlu diprioritaskan:

- Energi total.
- Lemak total.
- Lemak jenuh.
- Protein.
- Karbohidrat total.
- Gula total.
- Gula tambahan apabila tersedia pada label.
- Natrium.

Setiap nilai harus disimpan bersama:
- Nama nutrien.
- Nilai numerik.
- Satuan.
- Basis nilai.
- Sumber informasi.
- Status verifikasi.

Jangan menganggap label yang tidak mencantumkan suatu nutrien berarti kandungannya nol.

## 6.3 Versi kemasan

Perubahan desain kemasan dapat disertai perubahan komposisi atau nilai gizi.

Karena itu, versi label perlu disimpan.

Jangan menghapus riwayat informasi lama hanya karena katalog diperbarui.

Catatan konsumsi harus menyimpan salinan data gizi yang berlaku saat pencatatan dibuat.

## 6.4 Kamus bahan

Kamus bahan sekurang-kurangnya menyimpan:

- Nama baku.
- Sinonim.
- Fungsi bahan.
- Penjelasan bahasa sehari-hari.
- Sumber informasi.
- Status peninjauan.

Bahan yang belum dikenal tidak boleh diberi penjelasan rekaan.

Penjelasan yang sensitif terhadap kesehatan perlu ditinjau oleh pihak yang memiliki kompetensi gizi atau keamanan pangan.

# 7. MESIN PERHITUNGAN GIZI

Mesin ini harus dikembangkan sebagai modul mandiri dan diuji sebelum diintegrasikan dengan ML.

## 7.1 Normalisasi per 100 gram atau 100 mililiter

Apabila label menyatakan jumlah nutrien `ns` untuk sajian sebesar `qs`, maka:

`n100 = 100 * ns / qs`

Contoh:

Label minuman menyatakan 32 gram gula untuk 350 ml.

Maka:

`n100 = 100 * 32 / 350`

Hasilnya sekitar 9,14 gram gula per 100 ml.

Gram dan mililiter tidak boleh dianggap setara tanpa informasi konversi yang sesuai.

## 7.2 Konsumsi aktual

Jika pengguna mengonsumsi sebanyak `q`, kandungan nutriennya:

`n(q) = n100 * q / 100`

Contoh:

Apabila konsumen meminum 175 ml dari minuman yang memiliki 32 gram gula per 350 ml:

Jumlah gula yang dikonsumsi adalah setengah dari isi kemasan, yaitu 16 gram.

## 7.3 Keranjang

Keranjang menghitung kandungan nutrien dari jumlah produk yang dimasukkan.

Misalnya:
- Dua botol teh, masing-masing 32 gram gula.
- Satu kemasan biskuit, 30 gram gula.

Total gula keranjang:

`2 * 32 + 30 = 94 gram`

Angka tersebut adalah kandungan gula dalam seluruh produk yang dibeli, bukan konsumsi harian pengguna.

## 7.4 Catatan konsumsi

Catatan konsumsi perlu menyimpan:

- Tanggal.
- Produk.
- Jumlah yang dikonsumsi.
- Satuan konsumsi.
- Nutrien yang dihitung.
- Snapshot data katalog saat pencatatan.

Perubahan data katalog di masa depan tidak boleh mengubah riwayat konsumsi secara retrospektif.

## 7.5 Perbandingan produk

Gunakan basis yang setara.

Contoh:
- Produk A: gula 9,14 g/100 ml.
- Produk B: gula 4 g/100 ml.

Penurunan relatif:

`((9,14 - 4) / 9,14) * 100%`

Hasil sekitar 56%.

Persentase penurunan hanya dihitung ketika nilai produk awal positif.

Jika nilai awal nol, jangan menghasilkan persentase penurunan yang tidak bermakna.

## 7.6 Rekomendasi alternatif

Pengguna memilih prioritas:
- Gula.
- Natrium.
- Lemak jenuh.

Sistem mengambil kandidat terverifikasi dari kategori yang sama dengan basis perbandingan setara.

Produk lain tetap dapat diperiksa agar pengguna tidak kehilangan konteks nutrien yang berbeda.

Urutan rekomendasi tidak boleh ditentukan oleh pembayaran merek.

Jika tidak ada kandidat yang memenuhi kriteria, tampilkan kondisi kosong dengan jujur.

# 8. PROFIL DAN PERINGATAN KESEHATAN

Modul ini bukan prioritas sebelum sistem katalog dan perhitungan dasar stabil.

## 8.1 Prinsip umum

WHO menganjurkan konsumsi gula bebas kurang dari 10% energi harian dan natrium kurang dari 2.000 mg per hari untuk orang dewasa.

Namun, gula total pada label tidak boleh secara otomatis diperlakukan sebagai gula bebas.

Sistem harus mempertahankan kategori nutrien sebagaimana tertera pada label dan menjelaskan keterbatasannya.

## 8.2 Profil opsional

Profil dapat mencakup:
- Usia.
- Tinggi badan.
- Berat badan.
- Aktivitas.
- Preferensi atau prioritas nutrien.
- Informasi kondisi kesehatan yang dipilih secara sukarela.

Tinggi dan berat badan saja tidak cukup untuk menghitung kebutuhan energi.

Estimasi energi memerlukan parameter tambahan, persamaan yang terdokumentasi, dan peninjauan ahli gizi.

## 8.3 Konteks kondisi tertentu

Diabetes: informasi karbohidrat dan porsi perlu ditonjolkan, tidak hanya gula.

Hipertensi: natrium dapat ditonjolkan.

Kondisi ginjal: aplikasi tidak boleh menyimpulkan kecocokan produk hanya dari data gula dan natrium.

Anak, kehamilan, menyusui, dan kondisi medis tertentu membutuhkan pertimbangan khusus. Jangan menerapkan rumus dewasa secara otomatis.

# 9. PENGEMBANGAN MACHINE LEARNING

Ini merupakan salah satu bagian utama kontribusi teknis PilahGizi.

## 9.1 Formulasi masalah

Masalah awal adalah klasifikasi citra tertutup untuk mengenali produk yang sudah terdaftar.

Namun, sistem juga harus menghadapi produk yang belum masuk katalog.

Karena itu, eksperimen tidak cukup hanya menguji apakah model dapat mengklasifikasikan kelas yang dikenal.

Model juga harus dievaluasi terhadap kemampuan menolak prediksi yang tidak dapat dipercaya.

## 9.2 Model awal

Gunakan MobileNetV3Small dengan transfer learning sebagai baseline awal.

Tahap pelatihan:

1. Gunakan bobot pralatih.
2. Ganti lapisan klasifikasi akhir sesuai jumlah kelas produk.
3. Latih lapisan klasifikasi.
4. Evaluasi baseline.
5. Lakukan fine-tuning pada sebagian lapisan apabila diperlukan.
6. Bandingkan hasil dengan konfigurasi awal.

Jangan langsung mengasumsikan MobileNetV3Small merupakan model terbaik.

Keputusan akhir harus berasal dari evaluasi pada dataset yang sama.

## 9.3 Rancangan dataset

Target awal dalam konsep:

- Sekitar 20 kelas/varian produk.
- Sekitar 150 foto per kelas.
- Total sekitar 3.000 foto asli.

Jumlah ini adalah target pengumpulan awal, bukan jaminan dataset sudah cukup.

Data harus mencakup:
- Beberapa kemasan fisik.
- Beberapa sesi pemotretan.
- Perangkat kamera berbeda jika memungkinkan.
- Latar belakang berbeda.
- Sudut kamera berbeda.
- Jarak berbeda.
- Tingkat iluminansi berbeda.
- Kondisi pantulan berbeda.

Foto beruntun dari satu sesi tidak boleh dibagikan secara sembarangan ke kelompok latih dan uji.

## 9.4 Pembagian dataset

Rancangan awal:

| Kelompok | Proporsi |
|---|---:|
| Training | 70% |
| Validation | 15% |
| Testing | 15% |

Pembagian harus mempertimbangkan sesi pemotretan atau identitas kemasan fisik.

Jangan membiarkan:
- Duplikat.
- Foto yang hampir identik.
- Augmentasi dari foto yang sama.

Muncul pada kelompok training dan testing secara bersamaan.

Augmentasi hanya diterapkan pada data training.

Sisihkan pula produk di luar katalog untuk pengujian penolakan prediksi.

## 9.5 Eksperimen kondisi optik

Faktor yang diamati:

| Variabel | Satuan atau cara pengamatan |
|---|---|
| Iluminansi | lux |
| Sudut kamera | derajat |
| Jarak kamera | sentimeter |
| Pantulan | kategori/kondisi yang dicatat |
| Kekaburan gerak | kategori atau ukuran yang didefinisikan |

Iluminansi harus diukur menggunakan luxmeter.

Jangan menyamakan lux dengan tingkat kecerahan piksel.

Rancangan awal dapat menggunakan tiga tingkat pencahayaan, tiga sudut, dan tiga jarak. Nilai aktual ditentukan setelah uji awal perangkat kamera.

Ubah satu faktor pada satu waktu atau gunakan rancangan blok dengan variabel lain dicatat secara konsisten.

Bandingkan model:
- Tanpa augmentasi pencahayaan/geometri tertentu.
- Dengan augmentasi pencahayaan/geometri.

Keduanya harus dievaluasi menggunakan data uji yang sama.

## 9.6 Metrik evaluasi

Jangan hanya melaporkan accuracy.

Laporkan sekurang-kurangnya:

1. Macro-F1.
2. Confusion matrix.
3. Akurasi top-1.
4. Akurasi top-3.
5. Proporsi prediksi yang diterima.
6. Kesalahan di antara prediksi yang diterima.
7. Produk asing yang salah diterima.
8. Kalibrasi skor model.
9. Latensi median.
10. Latensi persentil ke-95.

Sertakan jumlah sampel dan interval ketidakpastian yang sesuai.

Threshold penerimaan ditentukan berdasarkan validation set, bukan testing set.

Data testing harus tetap independen dari proses pemilihan parameter.

## 9.7 Pengujian produk asing

Model perlu diuji terhadap produk yang tidak terdaftar.

Tujuannya mengetahui apakah model justru memaksakan produk asing masuk ke salah satu kelas yang dikenal.

Salah satu ukuran penting adalah tingkat penerimaan salah terhadap produk asing.

Jika produk asing sering diterima sebagai produk katalog, sistem belum dapat dianggap cukup aman untuk penggunaan yang lebih luas.

## 9.8 Efisiensi penggunaan

Ukur latensi inferensi pada perangkat target.

Perhatikan:
- Waktu preprocessing.
- Waktu inferensi.
- Waktu pengambilan data katalog.
- Ukuran model.
- Penggunaan memori.
- Kebutuhan jaringan apabila inferensi dilakukan di server.

Jangan hanya mengukur performa di komputer pengembang apabila sasaran penggunaan adalah ponsel.

# 10. RANCANGAN ANTARMUKA

Pertahankan urutan alur yang telah dirancang dalam dokumen konsep.

| Nomor | Layar | Fungsi |
|---|---|---|
| 1 | Scan kemasan | Beranda dan akses scan |
| 2 | Foto kemasan | Pengambilan citra |
| 3 | Konfirmasi produk | Memastikan identitas |
| 4 | Informasi produk | Menampilkan nilai gizi |
| 5 | Kenali bahan | Penjelasan komposisi |
| 6 | Saran alternatif | Rekomendasi berbasis nutrien |
| 7 | Bandingkan produk | Perbandingan produk |
| 8 | Keranjang gizi | Total kandungan produk yang dibeli |
| 9 | Konsumsi harian | Catatan porsi aktual |
| 10 | Profil opsional | Informasi dan preferensi pengguna |
| 11 | Input produk manual | Panel pengelolaan katalog |

Implementasi tidak harus mengikuti susunan visual wireframe secara kaku, tetapi perilaku setiap fitur harus konsisten dengan fungsi yang ditentukan.

Pisahkan tampilan pengguna dengan panel administrasi katalog.

# 11. PENGUJIAN DAN VALIDASI

Proyek harus memiliki pengujian pada empat lapisan.

## 11.1 Pengujian data

Pastikan:
- Setiap produk memiliki identitas unik.
- Varian tidak tertukar.
- Satuan konsisten.
- Nilai gizi memiliki bukti.
- Data belum diverifikasi tidak dianggap final.
- Nilai yang tidak tersedia tidak diubah menjadi nol.
- Versi katalog dapat ditelusuri.

## 11.2 Pengujian mesin perhitungan

Buat unit test untuk:
- Konversi per sajian ke per 100 g/ml.
- Perhitungan jumlah konsumsi.
- Konversi satuan yang sah.
- Total keranjang.
- Penghitungan konsumsi harian.
- Persentase penurunan alternatif.
- Nilai nol.
- Data kosong.
- Batas pembulatan.
- Perubahan versi katalog.

Uji perhitungan menggunakan contoh yang dihitung secara independen.

## 11.3 Pengujian ML

Lakukan evaluasi terhadap:
- Varian mirip.
- Ukuran kemasan mirip.
- Perubahan pencahayaan.
- Perubahan sudut.
- Perubahan jarak.
- Pantulan.
- Kekaburan.
- Produk asing.

Simpan konfigurasi, versi dataset, versi model, dan hasil eksperimen.

Jangan mengubah hasil eksperimen yang gagal agar tampak lebih baik.

## 11.4 Uji pemahaman pengguna

Rancangan awal adalah 10–15 peserta konsumen.

Peserta diminta menjalankan tugas:

1. Membaca jumlah gula per botol.
2. Mengidentifikasi perbedaan angka per sajian dan per kemasan.
3. Membandingkan produk.
4. Memilih alternatif berdasarkan prioritas nutrien.
5. Mencatat konsumsi setengah porsi.

Bandingkan tugas membaca label secara langsung dengan menggunakan PilahGizi.

Seimbangkan urutan tugas untuk mengurangi efek belajar.

Ukuran yang diukur:
- Kesalahan pemahaman.
- Waktu penyelesaian.
- Kebutuhan bantuan.
- Kesalahan memilih produk.
- Kemampuan menjelaskan kembali informasi.

Ukuran sampel awal tersebut ditujukan untuk menemukan masalah interaksi, bukan membuktikan manfaat kesehatan pada populasi.

# 12. VALIDASI BISNIS

Validasi komersial dilakukan setelah nilai produk mulai terbukti secara fungsional.

## 12.1 Pengguna sasaran

Pengguna awal:
- Konsumen dewasa.
- Mahasiswa.
- Pekerja muda.
- Konsumen yang rutin membeli makanan atau minuman kemasan.

Segmen berikutnya dapat mencakup konsumen yang sedang mengatur pola makan serta pendamping anggota keluarga.

## 12.2 Nilai yang diuji

Jangan hanya bertanya apakah pengguna menyukai aplikasi.

Uji apakah mereka:
- Menggunakan scan untuk memilih produk.
- Memahami angka gizi dengan lebih baik.
- Menggunakan fitur perbandingan.
- Menggunakan catatan konsumsi.
- Kembali menggunakan aplikasi.
- Bersedia membayar fitur tambahan.

## 12.3 Model pemasukan

Opsi awal:
- Scan dan informasi dasar gratis.
- Riwayat dan ekspor lanjutan berbayar.
- Program edukasi untuk institusi.

Harga, kesediaan membayar, dan kelayakan pendapatan belum diketahui.

Jangan membuat proyeksi bisnis seolah-olah sudah divalidasi.

# 13. ROADMAP EKSEKUSI

Gunakan tahapan berikut sebagai urutan kerja utama.

Setiap tahap harus menghasilkan artefak yang dapat diperiksa sebelum melanjutkan ke tahap berikutnya.

## FASE 0 — Pembekuan kebutuhan dan desain proyek

**Tujuan:** Mengubah ide menjadi spesifikasi yang dapat diimplementasikan.

Pekerjaan:
1. Susun Product Requirements Document (PRD).
2. Definisikan setiap fitur.
3. Tetapkan ruang lingkup MVP.
4. Tentukan entitas dan struktur data.
5. Buat diagram alur sistem.
6. Identifikasi keputusan teknologi yang masih terbuka.
7. Buat daftar risiko dan keputusan teknis.

Output:
- `PRD.md`
- `architecture.md`
- `data_dictionary.md`
- `decision_log.md`
- `risk_register.md`

**Gate:** Tidak boleh ada ketidakjelasan mengenai sumber nilai gizi, fungsi ML, dan aturan identitas produk.

## FASE 1 — Pengumpulan dan kurasi data produk

**Tujuan:** Membangun katalog kecil yang benar-benar dapat dipercaya.

Pekerjaan:
1. Tentukan kandidat 20 produk/varian.
2. Pastikan setiap produk mudah diperoleh.
3. Foto bagian depan kemasan.
4. Foto label informasi gizi.
5. Foto komposisi.
6. Catat ukuran dan basis sajian.
7. Masukkan nilai ke format data baku.
8. Periksa kembali setiap angka.
9. Berikan status verifikasi.
10. Catat versi label dan tanggal pemeriksaan.

Output:
- Katalog produk awal.
- Dataset label gizi.
- Arsip bukti foto.
- Data dictionary.
- Template penambahan produk.

**Gate:** Setiap informasi yang akan ditampilkan mempunyai sumber yang dapat ditelusuri.

## FASE 2 — Pembuktian pipeline ML

**Tujuan:** Membuktikan bahwa pengenalan kemasan memungkinkan secara teknis.

Pekerjaan:
1. Mulai dengan 3–5 kelas sebagai pilot.
2. Kumpulkan citra berlabel.
3. Buat preprocessing.
4. Latih baseline MobileNetV3Small.
5. Ukur hasil awal.
6. Uji produk yang tidak terdaftar.
7. Implementasikan mekanisme penolakan prediksi.
8. Evaluasi apakah model membedakan varian yang hampir sama.

Output:
- Dataset pilot.
- Notebook/script training.
- Model baseline.
- Hasil evaluasi.
- Analisis kesalahan.

**Gate:** Pipeline dapat dijalankan dari citra sampai prediksi kandidat dengan hasil yang terukur. Pilot belum boleh dianggap bukti bahwa target 20 kelas sudah tercapai.

## FASE 3 — Mesin aturan gizi

**Tujuan:** Membangun seluruh logika informasi dan perhitungan secara independen dari ML.

Pekerjaan:
1. Implementasikan normalisasi.
2. Implementasikan kalkulasi per porsi.
3. Implementasikan keranjang.
4. Implementasikan catatan konsumsi.
5. Implementasikan perbandingan produk.
6. Implementasikan saran alternatif.
7. Buat unit test.
8. Uji data kosong dan perbedaan satuan.

Output:
- Modul perhitungan.
- Dokumentasi rumus.
- Unit test.
- Contoh input-output.

**Gate:** Semua contoh perhitungan dapat diverifikasi secara independen.

## FASE 4 — Integrasi aplikasi

**Tujuan:** Menggabungkan frontend, backend, katalog, dan model.

Pekerjaan:
1. Bangun antarmuka scan.
2. Integrasikan kamera.
3. Integrasikan inferensi ML.
4. Buat layar konfirmasi.
5. Hubungkan product_id dengan katalog.
6. Hubungkan mesin aturan.
7. Bangun halaman produk.
8. Bangun kamus bahan.
9. Bangun perbandingan.
10. Bangun keranjang dan catatan konsumsi.
11. Bangun panel pengelolaan katalog.

Output:
- Prototipe aplikasi fungsional.
- Dokumentasi instalasi.
- Dokumentasi API.
- Pengujian integrasi.

**Gate:** Satu foto harus dapat menghasilkan alur lengkap sampai informasi produk setelah konfirmasi identitas.

## FASE 5 — Evaluasi teknis dan pengguna

**Tujuan:** Menentukan apakah sistem dapat digunakan secara andal.

Pekerjaan:
1. Uji model pada dataset uji independen.
2. Uji kondisi pemotretan.
3. Uji produk asing.
4. Uji konsistensi perhitungan.
5. Uji latensi.
6. Laksanakan uji pengguna 10–15 orang.
7. Bandingkan pemahaman dengan pembacaan label langsung.
8. Catat semua kesalahan kritis.
9. Buat daftar perbaikan.

Output:
- Laporan evaluasi ML.
- Laporan pengujian aplikasi.
- Laporan uji pengguna.
- Daftar masalah dan perbaikan.

**Gate:** Kesalahan identitas, kesalahan perhitungan, dan kekeliruan pemahaman telah dianalisis serta memiliki respons yang jelas.

## FASE 6 — Evaluasi produk dan bisnis

**Tujuan:** Menguji apakah produk memiliki nilai penggunaan berulang dan peluang komersial.

Pekerjaan:
1. Observasi penggunaan setelah uji pertama.
2. Ukur fitur yang benar-benar digunakan.
3. Evaluasi retensi.
4. Uji kesediaan membayar.
5. Wawancarai calon mitra edukasi.
6. Perkirakan biaya pemeliharaan katalog dan aplikasi.
7. Evaluasi model pendapatan.

Output:
- Laporan validasi bisnis.
- Estimasi biaya.
- Evaluasi segmen pasar.
- Rekomendasi arah pengembangan.

**Gate:** Keputusan ekspansi didasarkan pada bukti penggunaan, bukan sekadar asumsi pasar.

# 14. KRITERIA KEBERHASILAN PROYEK

Jangan membuat target performa secara sembarangan sebelum baseline tersedia.

Namun, beberapa syarat kualitas dasar sudah dapat ditetapkan.

| Area | Syarat keberhasilan |
|---|---|
| Identitas produk | Tidak ada pengambilan data gizi otomatis tanpa identitas yang dikonfirmasi |
| Katalog | Nilai yang ditampilkan dapat ditelusuri ke sumbernya |
| Data hilang | Nilai kosong tidak dianggap nol |
| Perhitungan | Hasil cocok dengan perhitungan independen |
| Keranjang | Tidak tercampur dengan konsumsi harian |
| ML | Hasil evaluasi mencakup prediksi diterima dan ditolak |
| Produk asing | Risiko salah penerimaan diukur |
| UX | Pengguna mampu menjalankan tugas yang ditentukan dan kesalahannya tercatat |
| Privasi | Foto tidak otomatis menjadi data pelatihan |
| Kesehatan | Tidak ada klaim diagnosis atau jaminan keamanan produk |

Target numerik ML harus ditentukan setelah eksperimen baseline dan analisis konsekuensi kesalahan.

Jangan menyatakan proyek berhasil hanya karena aplikasi dapat dibuka atau model dapat mengeluarkan label.

# 15. RISIKO UTAMA DAN PENGENDALIAN

| Risiko | Dampak | Penanganan |
|---|---|---|
| Varian mirip | Data gizi salah | Konfirmasi produk |
| Kemasan berubah | Model gagal mengenali | Versi kemasan dan pembaruan dataset |
| Produk asing | Salah klasifikasi | Penolakan prediksi |
| Data label tidak lengkap | Informasi menyesatkan | Status verifikasi dan null |
| Satuan salah | Kalkulasi keliru | Normalisasi dan unit test |
| Gula total disamakan dengan gula bebas | Kesimpulan kesehatan keliru | Pertahankan kategori nutrien |
| Model terlalu cocok pada dataset | Generalisasi buruk | Pemisahan sesi dan kemasan fisik |
| Penggunaan profil berlebihan | Risiko privasi dan klaim medis | Profil opsional dan batas penggunaan |
| Katalog membesar tanpa kontrol | Kualitas data turun | Prosedur kurasi |
| Fitur terlalu cepat bertambah | MVP tidak selesai | Prioritaskan gate tiap fase |

# 16. ATURAN KERJA UNTUK MODEL AI

Model AI yang membantu proyek harus bertindak sebagai rekan kerja teknis dan penelitian, bukan generator jawaban generik.

## 16.1 Cara berpikir

Sebelum menyelesaikan setiap tugas:
1. Pahami tujuan fitur atau eksperimen.
2. Periksa konteks proyek.
3. Identifikasi hubungan dengan modul lain.
4. Bedakan data yang tersedia dan asumsi.
5. Tentukan cara memverifikasi hasil.
6. Kerjakan sesuai ruang lingkup.

Jangan menambahkan fitur hanya karena terdengar menarik.

Jangan mengubah desain inti tanpa alasan teknis yang jelas.

## 16.2 Ketentuan saat menulis kode

- Berikan kode yang benar-benar dapat dijalankan.
- Jangan menggunakan pseudocode ketika implementasi diminta.
- Jangan meninggalkan placeholder seperti `TODO`, `pass`, atau `...` untuk bagian yang diminta selesai.
- Sertakan dependensi dan cara menjalankan.
- Sertakan cara menguji.
- Tangani error yang relevan.
- Pertahankan fitur yang sudah berjalan.
- Periksa kompatibilitas dengan struktur proyek.
- Jangan mengklaim kode telah diuji apabila tidak benar-benar dijalankan.
- Jika diminta memperbaiki file yang sudah ada, periksa keseluruhan file sebelum mengubahnya.
- Jika diminta memberikan revisi kode penuh, berikan satu file utuh dari awal sampai akhir, bukan potongan yang harus dirangkai sendiri.

## 16.3 Ketentuan analisis ML

Setiap pembahasan ML harus menjelaskan:
- Dataset yang digunakan.
- Jumlah kelas dan jumlah citra.
- Strategi pembagian dataset.
- Preprocessing.
- Arsitektur model.
- Hyperparameter.
- Metrik evaluasi.
- Confusion matrix.
- Kesalahan yang terjadi.
- Keterbatasan eksperimen.

Jangan mengarang akurasi, F1-score, atau hasil eksperimen.

Jangan menyamakan skor softmax dengan probabilitas kebenaran.

Jangan menggunakan data testing untuk memilih threshold.

## 16.4 Ketentuan analisis gizi

- Selalu pertahankan satuan.
- Tunjukkan basis perhitungan.
- Jangan mengisi data yang kosong dengan perkiraan.
- Jangan menyamakan gula total dan gula bebas.
- Jangan menyimpulkan keamanan medis dari satu atau dua nutrien.
- Jangan mencampurkan keranjang dan konsumsi.
- Gunakan sumber yang dapat ditelusuri.

## 16.5 Ketentuan penulisan dan dokumentasi

Gunakan bahasa Indonesia teknis yang natural.

Hindari kalimat promosi berlebihan.

Jangan menulis bahwa PilahGizi revolusioner, inovatif secara mutlak, memiliki akurasi tinggi, atau terbukti berdampak apabila tidak ada bukti.

Pisahkan:
- Fakta.
- Hasil pengujian.
- Interpretasi.
- Hipotesis.
- Rekomendasi.

Untuk referensi eksternal, gunakan sumber primer atau dokumentasi resmi yang relevan. Jangan membuat sitasi fiktif.

## 16.6 Format respons ketika mengerjakan tugas

Setiap pekerjaan teknis idealnya menghasilkan:

1. Tujuan pekerjaan.
2. Konteks dan kondisi awal.
3. Keputusan teknis beserta alasannya.
4. Implementasi atau hasil analisis.
5. Pengujian yang dilakukan.
6. Hasil pengujian.
7. Keterbatasan.
8. Langkah teknis berikutnya.

Tidak perlu mengulang seluruh dokumen proyek pada setiap respons. Gunakan hanya bagian konteks yang relevan.

# 17. FORMAT KONTEXT TAMBAHAN UNTUK SETIAP SESI AI

Ketika melanjutkan proyek di sesi baru, sertakan informasi berikut agar AI tidak bekerja berdasarkan asumsi yang sudah kedaluwarsa.

```text
PROYEK:
PilahGizi

FASE SAAT INI:
[Isi fase yang sedang dikerjakan]

TUJUAN SESI:
[Hasil spesifik yang ingin dicapai]

KONDISI IMPLEMENTASI:
[Status aplikasi, model, database, dan dataset]

FILE TERKAIT:
[Daftar file dan versi terbaru]

HASIL TERAKHIR:
[Hasil pengujian, angka, kendala, dan keputusan]

MASALAH SAAT INI:
[Masalah yang perlu diselesaikan]

BATASAN:
[Bagian yang tidak boleh diubah]

OUTPUT YANG DIMINTA:
[File, analisis, desain, atau hasil yang harus dihasilkan]

KRITERIA PENERIMAAN:
[Bagaimana hasil akan dinyatakan benar]
```

Jangan menganggap status sesi sebelumnya masih berlaku apabila ada file atau hasil pengujian yang lebih baru.

# 18. PRIORITAS PEKERJAAN PERTAMA

Jangan langsung membangun seluruh aplikasi.

Urutan awal yang direkomendasikan:

**Prioritas 1: Mengunci spesifikasi.**

Buat PRD yang mendefinisikan secara operasional setiap fitur, aturan, input, output, dan keadaan error.

**Prioritas 2: Membangun struktur katalog.**

Buat template data produk dan masukkan beberapa produk nyata yang labelnya bisa diperiksa.

**Prioritas 3: Membuat pilot pengenalan citra.**

Gunakan 3–5 kelas terlebih dahulu untuk membuktikan alur pengumpulan data, training, inference, dan evaluasi.

**Prioritas 4: Membuat mesin hitungan mandiri.**

Uji perhitungan gizi sebelum menghubungkannya dengan model.

**Prioritas 5: Mengintegrasikan aplikasi.**

Lanjutkan setelah kontrak data dan modul dasar stabil.

Dengan urutan ini, risiko membangun aplikasi yang terlihat menarik tetapi memiliki sumber data dan logika yang tidak dapat dipercaya dapat dikurangi.

# 19. PROMPT PEMBUKA UNTUK MODEL AI

Gunakan instruksi berikut ketika memulai sesi pengerjaan PilahGizi:

---

Saya sedang mengembangkan PilahGizi, sebuah aplikasi pengenalan kemasan makanan dan minuman berbasis machine learning untuk membantu konsumen memahami informasi gizi.

Saya telah memberikan dokumen Master Project Brief sebagai sumber konteks utama. Pelajari seluruh dokumen sebelum memberikan rekomendasi atau menulis implementasi.

Posisikan dirimu sebagai technical co-pilot yang menggabungkan kemampuan:
- Software engineering.
- Machine learning dan computer vision.
- Data engineering.
- Perancangan sistem.
- Eksperimen dan evaluasi ilmiah.
- Product development.

Saya tidak membutuhkan jawaban generik, daftar fitur tambahan tanpa prioritas, atau kode yang sekadar terlihat masuk akal.

Saya membutuhkan proses kerja yang dapat direproduksi, implementasi yang dapat dijalankan, data yang dapat ditelusuri, dan hasil yang dapat diverifikasi.

Jaga batas inti proyek:

1. ML hanya mengenali identitas visual kemasan.
2. Data gizi berasal dari katalog terverifikasi.
3. Pengguna mengonfirmasi identitas produk.
4. Perhitungan menggunakan mesin aturan deterministik.
5. Keranjang berbeda dengan catatan konsumsi.
6. Informasi kesehatan tidak boleh menjadi diagnosis.
7. Evaluasi ML harus menggunakan data uji independen.

Jangan langsung membangun semua fitur.

Mulailah dengan memetakan status proyek, menyusun kebutuhan yang belum lengkap, menentukan dependensi pekerjaan, dan menghasilkan rencana implementasi yang memiliki output serta kriteria pengujian.

Setiap keputusan yang belum didukung data harus diberi label asumsi atau rekomendasi.

Setiap implementasi harus menyertakan cara menjalankan dan memverifikasi hasilnya.

Jika terdapat beberapa alternatif teknis, bandingkan berdasarkan kebutuhan proyek, bukan popularitas teknologi.

Pertahankan fitur yang telah bekerja dan jangan mengubah komponen yang tidak terkait dengan pekerjaan saat ini.

Tujuan akhir kita bukan hanya menghasilkan aplikasi yang berjalan, tetapi membangun sistem PilahGizi yang valid secara teknis, memiliki informasi yang dapat ditelusuri, dapat dievaluasi secara ilmiah, dan memiliki manfaat pengguna yang dapat diuji.

---