# PilahGizi v0.7 — Lorong Toko

## Masalah yang dipilih

Di rak toko, pertanyaan pengguna bukan “apa skor produk ini?”, melainkan “angka ini untuk berapa banyak, dan bagaimana kalau saya makan sebanyak ini?”. PilahGizi menjawab dengan basis, hitungan, dan sumber yang bisa dibuka. Setelah pulang, pengguna bisa melihat pola catatan sendiri. Scan tetap mulai dari foto dan selalu meminta konfirmasi produk.

## Riset dan keputusan

| Temuan | Implikasi untuk PilahGizi |
| --- | --- |
| [FDA, Serving Size on the Nutrition Facts Label](https://www.fda.gov/food/nutrition-facts-label/serving-size-nutrition-facts-label): angka per sajian mudah disalahartikan sebagai angka per bungkus; tabel dua kolom membantu. | Pakai ide dua basis, bukan aturan AS. Buktikan dengan label Indonesia: ABC 18 g gula per 200 ml, estimasi 22,5 g per 250 ml; Nabati 2,5 sajian tercetak, tetapi 35 ÷ 15 ≈ 2,33 untuk estimasi isi bersih. |
| [FoodSwitch](https://www.foodswitch.com/app/foodswitch/) menampilkan substitusi dan peringkat; hasil rekomendasi bergantung pada skor, kategori, dan cakupan katalog. | Bandingkan satu nutrien pada satu basis yang cocok. Jangan menyebut produk “lebih sehat”, menyembunyikan peringatan, atau mengarang pengganti ketika katalog sempit. |
| [Permenkes 41/2014, Lampiran hlm. 36](https://jdih.kemkes.go.id/storage/documents/pdfs/2014permenkes041.pdf) merujuk [Permenkes 30/2013](https://jdih.kemkes.go.id/storage/documents/pdfs/2013permenkes030.pdf): 50 g gula, 2.000 mg **natrium**, dan 67 g lemak total per hari. | Gunakan dua acuan yang sudah ada dan tambahkan lemak total. Tampilkan selisih dari **catatan yang diketahui**, bukan jatah pribadi atau instruksi konsumsi. Jangan menyamakan mg natrium dengan mg garam. |
| [Siaran pers BPOM April](https://www.pom.go.id/siaran-pers/dukung-upaya-pemerintah-batasi-konsumsi-gula-garam-dan-lemak-kepala-bpom-setujui-kebijakan-pencantuman-nutri-level) masih membahas rancangan; [BPOM mengumumkan PerBPOM 10/2026](https://www.pom.go.id/siaran-pers/nutri-level-hadir-di-indonesia-permudah-konsumen-pilih-pangan-lebih-sehat) dengan masa transisi 24 bulan sejak 17 Juni 2026. | Ajarkan cara mengenali tanda A–D yang benar-benar dicetak. Tidak mewarnai produk tanpa label, menghitung huruf, atau memberi vonis. Tautkan kedua rilis dengan kronologi jelas. |
| Uji Chromium di `ef70197`: setelah service worker mengendalikan halaman, cache app berisi 0 entri dan muat ulang offline gagal `net::ERR_FAILED`; satu kali muat ulang dengan jaringan pada pengujian tidak memperbaikinya. Kode tidak melakukan precache pada install. | Isi cache aset inti sebelum mengklaim “Siap offline”. Jangan mengunduh model dan WASM secara diam-diam. Tunjukkan keterbatasan foto-ML saat aset pengenal belum diunduh. |

## Rancangan

1. **Masih muat hari ini?** di Produk, sebelum Catat. Pratinjau porsi yang sedang dipilih memakai tanggal hari ini dan ruang aktif. Untuk gula, natrium, dan lemak total: angka tercatat, tambahan dari porsi, dan selisih terhadap acuan. Jika nilai porsi hilang, tulis “Tidak tercantum” untuk nilai yang tidak tercetak, atau “Tidak bisa dihitung” jika basisnya tidak cocok. Jika ada catatan tak lengkap, jangan sajikan selisih sebagai angka pasti. Gula dapat dibaca dalam sendok teh (≈ 4 g, takaran visual). Jangan mengubah catatan.
2. **Satu kemasan ≠ satu sajian.** Jika basis bisa dihitung dan isi bersih lebih besar, tampilkan pita seperti label rak di Katalog; di Produk tunjukkan takaran, isi bersih, dan jejak estimasi per kemasan. Tampilkan selisih antara sajian tercetak dan ekuivalen bila ada. Gunakan gula, atau natrium bila gula tidak tercantum, tanpa membuat angka baru.
3. **Tebak Gula** dari Katalog. Lima produk label fisik dengan gula numerik per kemasan, diacak tanpa pengulangan. Jawab dengan masukan angka per ½ sdt; setelah jawaban, buka angka gram, perkiraan sdt, basis, dan tautan Produk. Skor adalah jumlah tebakan yang selisihnya maksimal ½ sdt terhadap hasil konversi tanpa pembulatan. Rekor lokal per perangkat; PNG hanya memuat hasil kuis, tanpa identitas. Jika produk yang cocok kurang dari lima, tidak mulai.
4. **Pilihan serupa.** Saring kategori, satuan, dan kondisi label yang cocok; pilih gula atau natrium dan urutkan kandidat yang benar-benar lebih rendah pada basis per 100 g/ml. Tunjukkan angka asal dan kandidat, tautan ke Produk, dan keadaan kosong. Jangan memberi rekomendasi medis atau mengganti pilihan pengguna.
5. **Kilas Mingguan.** Tujuh tanggal kalender termasuk hari ini, dari ruang aktif. Hari tercatat dan produk paling sering **dicatat** (jumlah entri, bukan ukuran porsi); gula berupa subtotal yang diketahui dan jumlah catatan tak diketahui. Hari tanpa catatan bukan hari dengan asupan nol. Unduh atau bagikan PNG hanya setelah tindakan eksplisit, tanpa nama, tinggi, berat, dan preferensi profil.
6. **Offline dan instalasi.** Precache app shell minimal termasuk katalog, gaya, JS lokal, galeri kosong, manifest, dan ikon. Navigasi offline kembali ke shell aplikasi. Tambahkan tombol instal jika browser menyediakan prompt; bila tidak, tampilkan petunjuk menu. Indikator menunggu verifikasi bahwa cache offline siap. ML tetap opsional.
7. **Teks besar.** Pilihan perangkat, tersimpan dalam skema v4 tanpa migrasi. Ukuran teks bertambah, kartu dan bilah tab boleh membungkus. Cek 390 px tanpa gulir horizontal.
8. **Kenali Nutri-Level.** Empat chip edukasi A–D untuk menjelaskan tanda pada kemasan, bukan menilai suatu merek. Terhubung dari Katalog dan Pengaturan.
9. **Mode Demo Reviewer.** Profil lokal terpisah dengan contoh catatan dalam tujuh hari dan tur tiga langkah. Reset hanya menghapus profil demo.
10. **Sorotan peringatan tercetak.** Dahulukan pernyataan tentang anak, bayi, hamil, menyusui, dan fenilalanin untuk semua pengguna. Profil AKG saat ini hanya menyediakan kelompok dewasa, jadi tidak ada tebakan usia, kehamilan, atau status menyusui.
11. **Kartu bahan yang kuhindari.** PNG untuk dicetak atau dibagikan secara sengaja; berisi pilihan bahan, bukan nama, takaran konsumsi, atau data tubuh.
12. **Cetak Harian (Plus demo).** Cetak tanggal terpilih atau simpan PDF melalui browser. Pratinjau tidak menyertakan nama atau data tubuh.
13. **Tonggak tanpa rentetan.** Tujuh tanggal berbeda cukup; tidak ada hitung mundur, kehilangan lencana, atau target konsumsi. Dapat disembunyikan di Pengaturan.
14. **Cari cepat.** Tombol di header dan pintasan keyboard, dengan hasil per kategori: produk, halaman, dan kamus. Penjelasan kamus tetap ditandai belum ditinjau ahli.

## Arah visual dan uji

Gunakan pita rak dan ilustrasi label gizi untuk membedakan informasi tercetak, perkiraan, dan latihan. Tema hijau tetap PilahGizi; aksen kuning menandai perbedaan basis, bukan penilaian produk. Kuis memakai kemasan skematik lokal dan indikator progres lima ronde. Pilihan dari [frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design): satu aksen visual per tugas, hierarki berdasarkan angka dan basis, tanpa animasi masuk pada setiap kartu. Pilihan dari [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): kartu yang membungkus, sasaran sentuh 44 px untuk tombol baru, fokus tidak tertutup header/tab, data grafik juga terbaca sebagai tabel, dan hormati preferensi gerak. Tolak karosel testimoni dan warna penilaian otomatis yang disarankan pencarian desain: keduanya tidak membantu membaca label. Tidak memuat font atau skrip dari CDN.

Uji unit: nol/null, basis dan kondisi berbeda, porsi berubah, catatan sebagian, tanggal lintas bulan, urutan dan batas kuis. Playwright 390/1280: Produk ABC dan Nabati, pemilihan porsi dan nutrien, kuis/PNG, rekap/PNG, edukasi, teks besar, dan muat ulang offline pertama dengan `context.setOffline(true)`. Simpan tangkapan layar dan tinjau visual. Parser, data label, pemisahan ruang, dan penempatan sponsor tidak diubah.

## Ide yang ditunda dan cara menilai manfaat

- **Usulan pertama untuk pilot: bandingkan label lama dan baru.** Siapkan foto dua kemasan berbeda dari SKU yang sama. Uji apakah pengguna bisa menemukan perubahan takaran atau alergen tanpa menyimpulkan bahwa produknya berubah saat bukti tidak cukup. Tunda implementasi hingga katalog mampu mengelola riwayat label per SKU.
- **Baca label bersama.** Mode presentasi satu angka besar, sumber, dan porsi nyata untuk pengajar atau orang tua, tanpa catatan tubuh. Uji apakah lebih mudah diterangkan daripada PDF cetak. Tunda sampai kebutuhan institusi tervalidasi; sponsor tidak masuk materi edukasi.
- **Catatan friksi lokal, tanpa telemetri.** Dalam sesi uji, ukur waktu untuk menjawab “berapa gula jika habis satu kemasan?”, tingkat kesalahan basis, pemahaman “belum diketahui”, dan apakah pengguna dapat kembali ke sumber. Target pilot: minimal 8/10 peserta menemukan basis dan angka benar dalam 30 detik setelah membuka Produk. Ini target uji, bukan hasil.
- Keputusan **OTOMATIS — perlu ditinjau David**: redaksi “Masih muat” jangan dibaca sebagai izin, ambang skor kuis, dan kategori yang cukup serupa untuk katalog lebih besar.

### Putaran riset lanjutan

| Bukti | Keputusan |
| --- | --- |
| [Studi IPB](https://journal.ipb.ac.id/index.php/jgizipangan/article/download/34672/21204), survei potong lintang 400 orang dewasa: skor pengetahuan rata-rata 7,7/14. | Uji pemahaman basis dan arti data kosong, bukan waktu bermain atau klaim perubahan perilaku. |
| [Eksperimen acak label depan kemasan di Indonesia](https://bmjpublichealth.bmj.com/content/4/1/e004319) mendapati perbedaan pemahaman antarformat. | Terima edukasi membaca tanda resmi; tolak skor PilahGizi karena eksperimen tidak menguji perhitungan aplikasi atau dampak klinis. |
| [Yuka menjelaskan alur kontribusi dan verifikasi basis data](https://help.yuka.io/l/en/article/5a4z64amnk-how-was-the-database-created). | Pertahankan jejak sumber dan status impor. Tunda tombol koreksi terbit langsung sampai ada peninjau; jangan ambil skor atau rekomendasi kesehatan Yuka. |
| [PerBPOM 10/2026, Pasal 27–29](https://jdih.pom.go.id/download/rule/1758/10/2026/Peraturan%20Badan%20Pengawas%20Obat%20dan%20Makanan%20Nomor%2010%20Tahun%202026%20tentang%20Informasi%20Nilai%20Gizi%20pada%20Label%20Pangan%20Olahan) membatasi lingkup jenis minuman dan konsentrat tertentu. | Jelaskan jenis produk dan kondisi siap konsumsi pada halaman edukasi; tidak menyamakan label depan kemasan dengan seluruh tabel gizi. |

### Putaran 2: dari membaca satu label ke berlatih dan meninjau

| Bukti → ide | Implementasi dan cara meninjau |
| --- | --- |
| [FDA: Serving Size on the Nutrition Facts Label](https://www.fda.gov/food/nutrition-facts-label/serving-size-nutrition-facts-label) menjelaskan bahwa satu kemasan dapat memuat beberapa sajian dan takaran bukan anjuran makan. Jadikan perbedaan ini mudah ditemukan sebelum membuka label. | **Filter Katalog “Hanya kemasan dengan lebih dari 1 sajian”** dipadukan dengan pencarian dan kategori, berdasarkan ekuivalen isi bersih, bukan penilaian produk. Uji: ABC 250/200 muncul, Buavita satu sajian tidak; reset mengembalikan katalog. |
| [Butler & Roediger, 2008](https://doi.org/10.3758/MC.36.3.604): umpan balik setelah pilihan ganda memperbaiki retensi dibanding tanpa umpan balik. Ini bukan bukti dampak kuis gizi, tetapi alasan untuk memudahkan peninjauan. | **Ulasan lima tebakan di hasil akhir**: buka kembali tebakan, angka per kemasan, dan produk asal tanpa memulai kuis ulang. Uji: kelima baris tersedia setelah ronde terakhir, terpisah dari PNG skor. |
| [American Heart Association: Keeping a Food Diary](https://www.heart.org/en/healthy-living/healthy-eating/losing-weight/keeping-a-food-diary) menyarankan mencatat porsi dan meninjau kembali catatan. Catatan yang sama perlu bisa dibaca dari lebih dari satu sudut. | **Pemilih nutrien Tren Harian** mengganti grafik dan tabel tanpa mengubah sorotan global. Uji: pilih Natrium, satuan berubah ke mg dan fokus tetap pada pemilih. Nilai yang tidak tersedia tetap dibedakan dari nol. |

Ulangi daftar periksa UI/UX Pro Max pada 390 dan 1280 px, terang dan gelap: target sentuh, fokus, kontras, pembungkusan, SVG, gerak yang dapat dikurangi, serta teks dan tabel untuk grafik. Bukti pemeriksaan: alur Playwright menyimpan tangkapan layar setelah cache inti siap dan memeriksa porsi, filter, ulasan, tren, demo, serta unduhan. Tidak ada klaim dampak pembelajaran sebelum uji pengguna.
