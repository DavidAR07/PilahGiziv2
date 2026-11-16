# Laporan v0.5.1 — 2026-11-16

**Status:** semua 7 langkah selesai sebagai commit lokal "v0.5.1 langkah N" (+ satu commit uji browser). **Belum di-push.** Gate v0.5.0 tetap **belum lolos** (menunggu 10 label fisik).

## Yang selesai
| Langkah | Hasil |
|---|---|
| 1 Tutup file repo | `.vercelignore` **daftar izin**: hanya file aplikasi yang dideploy, sisanya 404. `serve.py` membaca file yang sama. Contoh label dimuat dari salinan `data/contoh/`. |
| 2 Riwayat | Baris "Terakhir dilihat" (10 produk) di Scan + "Hapus riwayat"; hanya di perangkat (`pilahgizi_riwayat_v1`). |
| 3 Belanja per tanggal | `belanja.js`. Halaman Keranjang memakai navigasi tanggal + ringkasan "7 hari terakhir" & "bulan ini". Keranjang lama dimigrasi dengan catatan; data aslinya disimpan di `keranjang_lama`. |
| 4 Dari keranjangku | Tab di lembar catat makan: belanja 14 hari (atau 30), sisa **perkiraan**, "—" bila data kurang, 0 + peringatan bila berlebih, tandai habis. Konsumsi menyimpan `belanjaId`. |
| 5 Bagikan gambar | PNG 1080 px dari canvas; Web Share bila didukung, selain itu unduh; tanpa server, tanpa data pribadi. |
| 6 Sendok teh | `gula-sendok.js`, **bawaan mati**, varian `gram` / `gram+sendok` untuk uji A/B v0.8. |
| 7 Dokumen | Decision log, ROADMAP (baris 0.5.1, Ditolak, Ditunda), CHANGELOG, TEST_PLAN #40–52, CLAUDE.md. |

## Hasil test
- **Unit: 181/181 lolos** (`node --test tests/*.test.js`; sebelumnya 144). Termasuk `tests/akses-deploy.test.js`, yang menjalankan `serve.py` dan mengecek blokir/izin pada semua file repo.
- **Browser (Playwright, Chromium headless): 16/16 lolos** di 390 px dan 1280 px. Alur langkah 2–6, tanpa gulir horizontal, teks ≥ 13 px, tanpa galat JS, migrasi keranjang lama, PNG 1080 px.
  - Satu masalah ditemukan dan diperbaiki: di 390 px, kolom "Bulan ini" pada tabel ringkasan terdorong keluar layar.
- **Belum teruji:**
  - Vercel produksi (apakah `/CLAUDE.md` benar-benar 404; cek #40–41);
  - dialog bagikan asli di ponsel dan keterbacaan gambar di WhatsApp (#49);
  - job CI `browser` di GitHub.

## Keputusan OTOMATIS yang perlu kamu tinjau
Rinciannya di `docs/decision_log.md` (baris bertanggal 2026-11-16).
1. **Penutupan file memakai `.vercelignore` daftar izin, bukan aturan 404 di `vercel.json`.** `vercel.json` tidak bisa memberi 404 untuk file statis yang ada tanpa menulis ulang CSP ke `routes` lama. Ikut tertutup juga: `README.md`, `package.json`, dan setiap file baru sampai diizinkan. Dokumentasi Vercel menyebut file yang diabaikan tidak dideploy, tetapi belum dicek untuk deploy lewat Git, jadi **cek setelah push**.
2. Riwayat **tidak ikut ekspor** JSON dan terhapus saat "Reset". Produk contoh dari web tidak dicatat.
3. Belanja: gizi dihitung dari snapshot saat dicatat. Entri dengan isi bersih kosong tetap boleh dicatat (gizi "Tidak lengkap"). "＋ Keranjang" kini membuka lembar jumlah + tanggal, dan tombol "Kosongkan" dihapus. Ringkasan rentang selalu relatif ke **hari ini**. Lencana tab = kemasan hari ini.
4. Migrasi keranjang: produk yang sudah tidak ada di katalog tidak dijadikan entri, hanya dilaporkan; isi mentahnya tetap di `keranjang_lama`. Field `basket` tidak ditulis lagi.
5. "Dari keranjangku": konsumsi dihitung dari **snapshot belanja**, bukan katalog terkini. Catatan bersatuan beda → sisa "—". Menghapus entri belanja tidak menghapus catatan makan.
6. Gambar bagikan saya tambahi tiga hal yang tidak diminta: "— = tidak tercantum, bukan nol", "isi kemasan berbeda", dan peringatan data simulasi/belum diverifikasi. Tidak ada tanda ✓ atau kesimpulan. Nilai "<" tampil "—".
7. Sendok teh: pembulatan seri ke atas (5 g → "≈ 1½ sdt"); nilai "<" dibulatkan ke atas. Tampil di produk, Bandingkan, dan Harian, tetapi tidak di gambar bagikan.
   - **Sitasi:** Merillat & González-Vallejo (2020), *Nutrients* 12(2):394, doi:10.3390/nu12020394.
   - Studi itu memakai tabung gula, bukan sendok. Hanya abstraknya yang terbaca, dan isinya menyebut **taksiran berlebihan**. Klaim "memperbaiki perkiraan" belum saya temukan, jadi perlu dicek ke teks lengkap.
8. Playwright dipasang sebagai devDependency, dengan job CI terpisah. Versi naik ke 0.5.1, termasuk cache service worker.
9. **F6–F12 ditunda, tetapi namanya tidak ada di repo.** Saya tidak menebaknya; tolong lengkapi barisnya di decision log.
