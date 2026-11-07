# Laporan v0.5.0 "Komposisi jujur" — 2026-11-07

**Status: teknis selesai, GATE BELUM LOLOS.** Semua langkah ada di commit lokal "v0.5 langkah 3…7". Belum di-push.

## Yang selesai
| Langkah | Hasil |
|---|---|
| 1 Skema dua lapis | `catalog-schema.js` dan `docs/data_dictionary.md` |
| 2 Pemecah komposisi | `ingredient-parser.js`, dibekukan di commit bd04da9 dan dikunci hash |
| 3 Cek konsistensi | `consistency-check.js`, `tools/cek_konsistensi.js`. Data web: 2 galat · 3 peringatan (kesalahan sumber yang sudah diketahui) |
| 4 Kamus "nama lain" | `ingredient-dictionary.js`: 7 kelompok, memindai `keterangan_tercetak`, semua entri "belum ditinjau" |
| 5 Migrasi v0.4 → v2 | `catalog-migrate.js`: `katalog_v2` disimpan di samping data lama; tidak ada data yang dibuang |
| 6 UI | Form katalog + pratinjau pemecah; kotak "Jenis gula yang ditemukan"; jejak hitung "16 g per sajian × 2 sajian = 32 g"; nilai "<" |
| 7 CI | `.github/workflows/test.yml` (Node 20 & 22) |

## Hasil test
- **143/143 unit test lolos**, termasuk 5 uji asap UI di DOM tiruan.
- Validator: data v2 0 galat; FIKTIF 0 galat.
- Pemecah, **SET PENGEMBANGAN (bukan angka gate)**:
  - 124/126 benar, diam_diam 0%;
  - 2 kesalahan, keduanya ditandai (KS6/KS7b).
- **Belum teruji:**
  - browser sungguhan di 390/1280 px (Playwright dan Chrome tidak ada di mesin ini; daftar cek manual #26–36 ada di `TEST_PLAN.md`);
  - CI di GitHub belum pernah jalan karena belum di-push;
  - Node 20 hanya dicek lewat pemindaian fitur.

## Keputusan otomatis yang perlu ditinjau
Semua tercatat di `docs/decision_log.md` dengan status "OTOMATIS — perlu ditinjau David".
1. **Tag `pemecah-beku-v1` tidak ada di repo lokal.** Saya tidak membuat tag; pembekuan dijaga dengan hash di `tests/pembekuan.test.js`.
2. **Cek konsistensi:**
   - acuan %AKG 2150 kkal belum dicek ke peraturan, jadi selisihnya hanya peringatan;
   - nilai "<" tidak dibandingkan.
3. **Kamus:**
   - tanpa sumber primer;
   - "Konsentrat Buah Apel" dan perisa madu dicatat sebagai "perlu dicek", bukan gula pasti;
   - tabel INS hanya memuat kode yang namanya jelas (perlu dicek ke peraturan BTP).
4. **Migrasi:**
   - data v2 disimpan di samping data lama;
   - status "verified" v0.4 diturunkan;
   - tanggal diakses = tanggal migrasi;
   - kategori kosong tidak ditebak.
5. **UI:**
   - nilai "<" baru ditampilkan di halaman produk; keranjang/harian/bandingkan menganggapnya "tidak lengkap";
   - penjumlahan "5 g + <1 g = <6 g" **belum** diterapkan;
   - form hanya untuk satu tabel per sajian;
   - produk dari form selalu "belum diverifikasi".
6. **CI:** laporan pemecah dan cek konsistensi tidak menggagalkan CI. Gate diukur sekali secara manual.

## Yang perlu kamu lakukan selanjutnya
1. Tinjau keputusan "OTOMATIS" di `docs/decision_log.md`, lalu ubah statusnya.
2. Push dan pastikan CI hijau. Bila tag `pemecah-beku-v1` ada di GitHub, cocokkan dengan commit bd04da9.
3. Jalankan daftar cek manual #26–36 di `TEST_PLAN.md` (ponsel atau DevTools 390 px, dan 1280 px).
4. **Gate:** foto 10 label fisik dan simpan di `data/raw/` (tidak di-commit). Lalu:
   - cocokkan setiap kata dan angka;
   - tulis kunci jawaban (KS1–KS13) **sebelum** menjalankan pemecah;
   - jalankan `node tools/evaluasi_pemecah.js <berkas>` sekali.

   Gate lolos bila akurasi persis ≥ 90% **dan** diam_diam ≤ 2%, ditambah 10 label tersimpan utuh dan cek konsistensi lolos atau bercatatan.
5. Periksa semua `usulan_kurator` (alergen dan nutrien tambahan) di `contoh_label_asli.v2.json`.
6. Tugas terbuka:
   - PerBPOM 6/2024;
   - golongan BTP dan kode INS;
   - acuan %AKG;
   - peninjau gizi untuk kamus.
