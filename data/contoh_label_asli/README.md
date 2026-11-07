# Contoh label produk asli untuk PilahGizi

Dikumpulkan 2026-11-07 dari web. **Status: BELUM DIVERIFIKASI terhadap kemasan fisik.**

## Isi folder
| File | Isi |
|---|---|
| `contoh_label_asli.json` | 16 entri produk: teks komposisi dari sumber (lapis 1), struktur hasil pecahan yang dibuat manual sebagai **kunci jawaban** untuk menguji pemecah v0.5.0 (lapis 2), data gizi + kualifier + basis, tag situasi, catatan kualitas |
| `cek_konsistensi.js` | Rancangan cek konsistensi untuk form katalog v0.5.0. Dari folder utama repo: `node data/contoh_label_asli/cek_konsistensi.js data/contoh_label_asli/contoh_label_asli.json` |
| `hasil_cek.txt` | Keluaran cek pada data ini: 2 galat, 4 peringatan |
| `contoh_label_asli.v2.json` | Data yang sama dalam skema katalog v2 (`docs/data_dictionary.md`), dibuat ulang dengan `node tools/konversi_contoh_v2.js`. Kode alergen dan nama nutrien tambahan hasil konversi ditandai `usulan_kurator` (belum diperiksa). **Jangan edit file lama**: masih dipakai `cek_konsistensi.js` |

## Matriks cakupan situasi
| Kode | Situasi | Jumlah | Produk |
|---|---|---:|---|
| S01 | Gula muncul dengan beberapa nama (nama lain gula) | 6 | Indomie Mi Goreng Original; NÜ (ABC) Green Tea Rasa Madu; Luwak White Koffie Original; Oreo Biskuit Sandwich Original; Fruit Tea (Sosro) Fruit Tea Freeze; Lotte Koala March Strawberry |
| S02 | Bahan majemuk bertingkat (kurung, kurung siku, kurung di dalam kurung) | 4 | Indomie Mi Goreng Original; Luwak White Koffie Original; Fruit Tea (Sosro) Fruit Tea Freeze; Lotte Koala March Strawberry |
| S03 | BTP ditulis dengan golongan + nama jenis atau nomor INS | 6 | Indomie Mi Goreng Original; NÜ (ABC) Green Tea Rasa Madu; Oreo Biskuit Sandwich Original; Fruit Tea (Sosro) Fruit Tea Freeze; Lotte Koala March Strawberry; Lotte Xylitol Gum Fresh Mint |
| S04 | Persen bahan utama / komponen (QUID) | 3 | NÜ (ABC) Green Tea Rasa Madu; Sosro Teh Botol Original; Lotte Koala March Strawberry |
| S05 | Pernyataan alergen dan 'dapat mengandung' | 3 | Indomie Mi Goreng Original; Oreo Biskuit Sandwich Original; Lotte Koala March Strawberry |
| S06 | Pemanis buatan dan/atau poliol + peringatan | 2 | Lotte Xylitol Gum Fresh Mint; Tropicana Slim Sweetener Classic |
| S07 | Gula alami dari susu (laktosa) atau turunan susu | 2 | Luwak White Koffie Original; Lotte Koala March Strawberry |
| S08 | Sumber natrium selain garam (MSG, natrium benzoat, natrium bikarbonat, dll.) | 5 | Indomie Mi Goreng Original; Luwak White Koffie Original; Oreo Biskuit Sandwich Original; Fruit Tea (Sosro) Fruit Tea Freeze; Lotte Koala March Strawberry |
| S09 | Tabel gizi lengkap dengan %AKG dan energi dari lemak | 1 | Energen Sereal Instan |
| S10 | Basis nilai gizi ambigu (kering vs diseduh, per 100 g vs per sachet) | 2 | Luwak White Koffie Original; Energen Sereal Instan |
| S11 | Kesalahan data di sumber (angka tidak konsisten, salah ketik) | 5 | Indomie Mi Goreng Original; Indomie Mie Goreng (versi 80 g); Luwak White Koffie Original; Oreo Biskuit Sandwich Original; Tropicana Slim Sweetener Classic |
| S12 | Label versi ekspor / bahasa Inggris / ukuran berbeda dari pasar Indonesia | 3 | Indomie Mi Goreng Original; Indomie Mie Goreng (versi 80 g); Oreo Biskuit Sandwich Original |
| S13 | Komposisi sangat sederhana atau data tidak tersedia | 6 | Sosro Teh Botol Original; Sosro Teh Botol Less Sugar; Ultra Milk Susu UHT Coklat 125 ml; Ultra Milk Susu UHT Coklat 200 ml; Ultra Milk Susu UHT Coklat 250 ml; Aqua Air Mineral |
| S14 | Varian ukuran dengan desain kemasan sama (visualGroup) | 3 | Ultra Milk Susu UHT Coklat 125 ml; Ultra Milk Susu UHT Coklat 200 ml; Ultra Milk Susu UHT Coklat 250 ml |
| S15 | Jenis lemak disebut (minyak sawit, lemak reroti, non-hidrogenasi) | 3 | Indomie Mie Goreng (versi 80 g); Oreo Biskuit Sandwich Original; Lotte Koala March Strawberry |
| S16 | Klaim 'less sugar' tanpa pemanis buatan (gula lebih sedikit, bukan diganti) | 1 | Sosro Teh Botol Less Sugar |

**Belum tercakup:** maltodekstrin, nilai bertanda `<1 g`, sajian per kemasan "sekitar", basis "setelah disajikan" yang tertulis eksplisit, lemak terhidrogenasi sebagian. Contohnya perlu dicari dari foto kemasan langsung.

## Cara memakai
1. **Kasus uji pemecah komposisi (v0.5.0):** masukkan `lapis1.komposisi_tercetak`, bandingkan hasilnya dengan `lapis2.komposisi` di `contoh_label_asli.v2.json` (di file lama: `lapis2_kunci_jawaban`).
2. **Kasus uji kamus "nama lain":** `kelompok_kamus` di kunci jawaban menandai gula, natrium, poliol, dan pemanis buatan.
3. **Kasus uji cek konsistensi:** entri dengan `catatan_kualitas` berisi kesalahan sumber yang harus tertangkap.
4. **Sebelum masuk katalog:** foto label asli, cocokkan setiap kata dan angka, ganti status menjadi terverifikasi.

## Keterbatasan
- Teks diambil lewat alat pembaca web yang meringkas halaman; transkripsi kata per kata bisa keliru.
- Open Food Facts adalah kontribusi publik. Ditemukan: natrium tidak cocok dengan garam, nilai per sachet dicatat per 100 g, "gula tambahan 0 g" yang salah, takaran saji "200 g" untuk minuman.
- Toko daring bisa menulis ulang peringatan dan alergen; disimpan terpisah sebagai `peringatan_versi_toko`.
- Beberapa entri berbahasa Inggris (label ekspor), dengan ukuran dan resep berbeda dari versi Indonesia.
- Nama merek dipakai hanya untuk identifikasi kasus uji, bukan penilaian produk.
