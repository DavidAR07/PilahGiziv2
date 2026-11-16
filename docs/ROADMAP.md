# Roadmap PilahGizi v0.5 → v1.0

Versi lengkap (bisa dikomentari): dokumen Claude "PilahGizi — Roadmap Pengembangan v0.5–v1.0" milik David. File ini adalah salinan kerja untuk repo, per 2026-11-07.

Prinsip: setiap versi punya satu tujuan dan satu **gate** yang harus lolos sebelum lanjut. Jangan membangun fitur tambahan sebelum fitur inti punya hasil uji (brief §3.3).

| Versi | Tujuan | Isi utama | Gate |
|---|---|---|---|
| **0.5.0** Komposisi jujur | Label asli tersimpan tanpa mengubah arti | Skema dua lapis; pemecah `( )`/`[ ]` bertingkat; kamus "nama lain" gula/natrium/lemak/pemanis; kotak "jenis gula"; alergen & peringatan sesuai label; kualifier `<` & basis; form katalog + cek konsistensi; jejak hitung ("16 g × 2 sajian = 32 g"); CI | 10 label asli utuh; pemecah benar ≥ 90% bahan; cek konsistensi lolos/bercatatan |
| **0.5.1** Pendukung (dikerjakan sebelum gate 0.5.0, atas permintaan David) | Menutup file repo dari situs; kebiasaan belanja & catat | `.vercelignore` daftar izin; riwayat "Terakhir dilihat"; keranjang → catatan belanja per tanggal; "Dari keranjangku" + sisa perkiraan; bagikan perbandingan sebagai gambar; gula dalam sendok teh (fitur penelitian, default mati); uji browser Playwright | Semua unit + uji browser lolos; `/CLAUDE.md` 404 di situs produksi (dicek David) |
| **0.6.0** Data asli & alat uji | Mengganti semua data fiktif | Katalog 20 produk asli (3–4 kategori) dengan entri ganda & bukti per nilai; galeri foto asli (≥ 20 foto × ≥ 3 kemasan + ≥ 30 produk asing); kamera live + bingkai panduan; Mode Uji Pengguna; halaman privasi; upload foto peserta opt-in | Top-1 & salah terima diukur pada set uji terpisah + foto toko; latensi ponsel target tercatat |
| **0.7.0** Model lebih tajam | Menangani varian mirip & ukuran | Barcode sebagai cadangan & penentu ukuran (bila diputuskan); fine-tuning metric learning vs classifier vs pralatih pada set uji yang sama; `visualGroup`; deteksi kemasan berubah; kartu dataset | Model baru lebih baik di set uji yang sama, atau tidak dipakai; hasil gagal tetap dilaporkan |
| **0.8.0** Uji pengguna | Menguji hipotesis brief §1.2 | 10–15 peserta: baca label langsung vs PilahGizi (produk setara, urutan seimbang, kunci jawaban); aksesibilitas; analitik anonim opt-in | Kesalahan pemahaman dianalisis; masalah kritis punya respons |
| **1.0** Rilis terbatas | Validasi penggunaan & bisnis | Kelompok kecil (kampus/komunitas); pemakaian berulang; kesediaan membayar; biaya rawat katalog | Keputusan ekspansi dari bukti, bukan asumsi |

## Ide tambahan (prioritas awal, bisa diubah)
| Ide | Versi | Prioritas |
|---|---|---|
| Entri ganda saat input katalog | 0.6 | Tinggi |
| Bukti per nilai (tautan ke potongan foto label) | 0.6 | Tinggi |
| Deteksi kemasan berubah → antrean kurator | 0.7 | Sedang |
| Jejak hitung di bawah angka besar | 0.5 | Tinggi |
| Setara sendok teh (diuji A/B dulu) | komponen 0.5.1 (default mati) · uji A/B 0.8 | Sedang |
| Aksesibilitas | 0.8 | Sedang |
| Mode Uji Pengguna | 0.6 | Tinggi |
| Pra-registrasi hipotesis uji pengguna | sebelum 0.6 | Tinggi |
| Kartu dataset + versi di setiap hasil | 0.7 | Sedang |
| Kamera live dengan bingkai panduan | 0.6 | Tinggi |
| Barcode sebagai jalur cadangan | 0.7 | Tinggi |
| Fine-tuning metric learning | 0.7 | Sedang |
| CI GitHub Actions (unit + browser test) | 0.5 (unit) · 0.5.1 (browser) | Tinggi |
| Pecah `app.js` per halaman | 0.6 | Sedang |
| Halaman privasi & kebijakan merek | 0.6 | Tinggi |
| Profil alergen lokal | setelah 1.0 | Rendah |
| Program edukasi institusi | setelah 1.0 | Rendah |
| Analitik anonim opt-in | 0.8 | Sedang |

## Ditolak (2026-11-16)
Logo halal / izin edar tercetak · baca keras (text-to-speech) · barcode 2D BPOM. Alasan: keunggulan PilahGizi adalah identifikasi lewat kemasan. (Barcode EAN sebagai jalur cadangan tetap keputusan terbuka.)

## Ditunda (2026-11-16)
F6–F12 (daftar dari David; nama fiturnya belum dicatat di repo).

## Sengaja ditunda
OCR untuk pengguna (boleh nanti hanya sebagai usulan untuk kurator) · skor sehat buatan sendiri · menghitung Nutri-Level sendiri · chatbot/LLM untuk gizi · profil kondisi kesehatan · katalog nasional · akun & sinkronisasi · monetisasi/iklan.
