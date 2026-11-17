# Laporan v0.5.2 (UX) — 2026-11-17

**Status:** tiga commit lokal "v0.5.2 UX: Bagian A/B/C" + satu commit dokumen. **Belum di-push.** Tidak ada perubahan pada `ingredient-parser.js`, logika gizi, atau skema data.
- **Unit:** 197/197 lolos.
- **Browser (Playwright, 390 & 1280 px):** 38/38 lolos.
- **Keputusan OTOMATIS:** 8 baris bertanggal 2026-11-17 di `docs/decision_log.md`.

| Masalah | Ditemukan di | Status | Cara mengecek |
|---|---|---|---|
| Tidak ada tombol kembali setelah Produk → Bandingkan | Laporan David | Diperbaiki (A) | TEST_PLAN #53; uji browser "A scan → produk → bandingkan" |
| Kembali tidak memulihkan porsi, gulir, foto/kandidat, kata kunci | Aturan A2 | Diperbaiki (A) | #53, #55 |
| Link langsung + back keluar dari situs | Aturan A3 | Diperbaiki; **perlu dicek di ponsel** (intervensi riwayat Chrome) | #58 |
| Back saat lembar terbuka pindah halaman | Aturan A4 | Diperbaiki (A) | #59 |
| Tidak ada "Scan produk lain" | Aturan A5 | Diperbaiki (A) | #60 |
| B1 dipindah paksa ke Harian setelah catat | Bagian B | Diperbaiki | #54 |
| B2 hapus tanpa konfirmasi/urungkan | Bagian B | Diperbaiki (Urungkan 5 detik) | #61 |
| B3 `confirm()` bawaan | Bagian B (7 tempat) | Diperbaiki (lembar konfirmasi) | #62 |
| B4 kandidat terlewat di ponsel | Bagian B | Diperbaiki | #53 (390 px) |
| B5 kursor "Atur" melompat | Bagian B | Diperbaiki | #64 |
| B6 tidak bisa tukar A ↔ B | Bagian B | Diperbaiki | #65 |
| B7 tidak ada "Hari ini" | Bagian B | Diperbaiki | #66 |
| B8 target sentuh < 44 px (`.text-btn`, `.qty`, `.seg`, chip, ikon 38 px) | Bagian B | Diperbaiki (≤ 760 px) | uji browser "B8" |
| B9 unduhan model tanpa progres; pesan lama "± 6 MB" keliru (total ± 17 MB) | Bagian B | Diperbaiki | #63 |
| B10 halaman kosong tanpa tindakan (Harian, cari Scan/Katalog, Bandingkan, Dari keranjangku) | Bagian B | Diperbaiki | uji asap UI "B6/B7/B10" |
| Tabel gizi lengkap & Bandingkan bergeser 100 px; kolom produk B tersembunyi | Audit C, 390 px | Diperbaiki | uji browser "C" |
| Tombol "Ya, ini …" jauh di bawah daftar manual | Audit C, 390 px | Diperbaiki (menempel) | uji browser "C" |
| Notifikasi menutupi tombol "Pilih" di lembar | Audit C, 390 px | Diperbaiki (notifikasi ke atas) | #56 |
| Tab Scan menyala padahal produk dibuka dari Katalog | Audit C | Diperbaiki | uji browser "C" |
| "Habis/tidak dipakai" di lembar tidak bisa langsung dibatalkan | Audit C | Diperbaiki (Urungkan) | #56 |
| Notifikasi belanja terlalu panjang | Audit C | Diperbaiki | #56 |
| Kolom cari kehilangan fokus saat hasil model tiba | Audit kode C | Diperbaiki | Scan: foto, lalu langsung ketik di kolom cari |
| "＋ Catat" dari Harian langsung memilih produk pertama katalog, tanpa pencarian | Audit C | Didaftar saja (desain lembar) | Harian → ＋ Catat |
| Tombol Kembali ikut tergulir di halaman produk yang panjang | Audit C | Didaftar saja (bilah lengket = desain) | Produk → gulir ke bawah |
| Keranjang kosong tetap menampilkan total "0 kkal" | Audit C | Didaftar saja (0 di sini benar; perlu keputusan tampilan) | Keranjang → tanggal kosong |
| Tabel galeri Mode Peneliti bergulir samping di 390 px | Audit C | Didaftar saja (alat peneliti) | Mode Peneliti di 390 px |
| Daftarkan foto (Mode Peneliti) belum menampilkan progres unduhan model | Audit kode C | Didaftar saja | Hapus data situs → Mode Peneliti → Tambah foto |
| "Hapus riwayat" merah mencolok di atas Scan | Audit C | Didaftar saja (desain) | Scan dengan riwayat |
| Format tanggal mengikuti bahasa browser (mm/dd/yyyy) | Audit C | Didaftar saja (bawaan `<input type=date>`) | Browser berbahasa Inggris |

**Belum teruji:**
- back fisik Android dan gestur iOS;
- Safari iOS untuk `wasmBinary`;
- Vercel produksi (#40–41 dari v0.5.1 masih berlaku);
- job CI `browser` di GitHub.
