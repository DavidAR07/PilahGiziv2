# Kartu Model: pengenal kemasan PilahGizi v1

## Ringkasan
| | |
|---|---|
| Tugas | Mengenali **identitas visual** kemasan dari foto bagian depan. Tidak mengukur atau menebak kandungan gizi. |
| Cara kerja | Embedding + pencarian tetangga terdekat (kNN), bukan klasifikasi. |
| Model | MobileNetV3-Small 1.0 (timm `mobilenetv3_small_100.lamb_in1k`), bobot ImageNet-1k, **tanpa fine-tuning** |
| Keluaran model | Vektor 1024 dimensi dari lapisan sebelum klasifikasi, dinormalisasi L2 |
| File | `embedder.onnx` (± 6 MB, opset 17), SHA-256 `ab5c9c6a…` |
| Runtime | ONNX Runtime Web 1.22 (WebAssembly, 1 thread), sepenuhnya di perangkat pengguna |
| Lisensi bobot | Apache-2.0 (timm) |
| Pembuat ekspor | `tools/export_embedder.py`. Hasil ONNX dicocokkan dengan PyTorch, selisih maksimum ≈ 1×10⁻⁶. |

## Prapemrosesan (harus identik untuk referensi dan scan)
1. Terapkan orientasi EXIF.
2. Potong persegi di tengah (sisi = sisi terpendek foto).
3. Ubah ke 224×224 (canvas, kualitas tinggi).
4. RGB ÷ 255. Normalisasi mean/std ImageNet sudah ada **di dalam** model.

## Keputusan penerimaan
- Skor produk = cosine similarity tertinggi terhadap foto referensi produk itu.
- Diterima bila **skor₁ ≥ τ** dan **skor₁ − skor₂ ≥ margin**. Skor ini bukan probabilitas.
- Diterima atau tidak, **pengguna tetap wajib mengonfirmasi**.
- τ dan margin disimpan di `gallery.json` dan dipilih dari data validasi lewat Mode Peneliti. Aturannya: cakupan terbesar dengan kesalahan ≤ 2% dan produk asing yang diterima ≤ 5%, ditambah margin pengaman 0,03 terhadap skor produk asing.

## Status galeri
`gallery.json` bawaan berisi 177 referensi dari delapan produk, hasil ekspor Mode Peneliti oleh David. Model tidak dilatih ulang: berkas ini memuat embedding dan thumbnail 96 × 96 px, bukan foto asli. Galeri lokal aktif dengan ID yang cocok tetap didahulukan.

### Validasi ekspor galeri bawaan
- Semua referensi tercatat dalam satu sesi dan satu ID kemasan per produk. Pengukuran memakai pemisahan per foto (*leave-one-image-out*), bukan per kemasan atau sesi. Hasil ini cenderung optimistis dan bukan ukuran akurasi pada foto pengguna baru.
- Evaluasi ulang atas 177 referensi: **top-1 175/177 (98,9%)**, **top-3 177/177 (100%)**. Dua kesalahan top-1: ABC → Ultra Milk dan ABC → Buavita, masing-masing satu foto.
- Pada ambang ekspor (τ 0,57; margin 0), **177/177 (100%)** diterima, dengan **2/177 (1,1%)** salah di antara yang diterima. Margin 0 tidak mensyaratkan selisih positif antara kandidat pertama dan kedua. Tidak ada foto luar katalog; tingkat salah terima produk asing belum terukur. Ambang dipilih pada data validasi yang sama.

### Hasil historis — uji sintetis, bukan galeri bawaan
Angka berikut berasal dari pengujian sebelumnya dengan kemasan sintetis (`tools/make_demo_images.py`).

| Ukuran | Validasi (112 foto, leave-one-kemasan-out) | Uji terpisah (48 foto dari kemasan ke-4 + 30 produk asing) |
|---|---|---|
| Top-1 | 88,4% | 46/48 (95,8%) |
| Top-3 | 100% | — |
| Diterima otomatis | 50% (τ 0,85, margin 0,05) | 32/48 (66,7%) |
| Salah di antara yang diterima | 0% | **0/32** |
| Produk asing diterima | 3,3% | 1/30 (3,3%) |
| Latensi (Chromium desktop, headless) | praproses ± 12 ms, inferensi ± 13 ms | — |

Kesalahan top-1 terbanyak terjadi pada **pasangan berdesain sama** (Keripik Kentang ↔ Keripik Panggang). Ini contoh kasus "varian mirip" di brief §11.3.

**Angka-angka ini tidak mewakili kinerja pada produk asli.** Data sintetis jauh lebih seragam daripada foto sungguhan. Kinerja nyata baru bisa diketahui setelah galeri diisi foto kemasan asli dan diuji pada set terpisah, termasuk foto di toko.

## Batasan yang diketahui
- Tidak membedakan ukuran kemasan yang desainnya sama. Pakai `visualGroup` di katalog agar pengguna diminta memilih ukuran.
- Potong persegi di tengah dapat memotong bagian atas atau bawah kemasan yang tinggi.
- Tanpa fine-tuning, varian dengan desain hampir identik bisa sering tertukar atau ditolak.
- Latensi di ponsel kelas bawah belum diukur.

## Langkah lanjut
1. Tambah ragam referensi: ≥ 20 foto per produk dari ≥ 3 kemasan fisik, plus ≥ 30 foto produk di luar katalog. Uji terpisah dengan sesi dan kemasan yang tidak dipakai untuk memilih ambang.
2. Ukur latensi di ponsel target.
3. Jalur penelitian: bandingkan dengan classifier MobileNetV3Small yang di-fine-tune dan dengan embedding hasil metric learning, pada set uji yang sama.
