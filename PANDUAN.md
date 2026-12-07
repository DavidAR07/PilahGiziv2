# Panduan PilahGizi v0.4.0 (untuk pemula)

Panduan ini terdiri dari empat bagian. Kerjakan berurutan:

- **A.** Coba di laptop (± 5 menit)
- **B.** Online di Vercel supaya bisa dibuka lewat link (± 15 menit)
- **C.** Mengisi galeri dengan foto produk asli
- **D.** Masalah umum
- **E.** Bekerja bersama Claude di terminal

---

## A. Coba di laptop

**1. Pasang Python** (kalau belum ada)
- Windows: unduh dari python.org, lalu centang **"Add Python to PATH"** saat instalasi.
- Mac: buka Terminal, ketik `python3 --version`. Kalau muncul nomor versi, Python sudah ada.

**2. Ekstrak zip**, lalu buka folder `PilahGizi_Web_MVP`.

**3. Buka terminal di folder itu**
- Windows: klik kolom alamat di File Explorer, ketik `cmd`, tekan Enter.
- Mac: klik kanan folder → *New Terminal at Folder*.

**4. Jalankan server**
```
python serve.py
```
Di Mac, pakai `python3 serve.py`. Kalau muncul tulisan `PilahGizi berjalan di http://localhost:8000`, server sudah jalan.

**5. Buka browser** (Chrome/Edge) ke **http://localhost:8000**

**6. Coba scan**
- Pilih produk lewat pencarian, misalnya **Tic Tac Sapi Panggang 80 g**, lalu konfirmasi merek, varian, dan ukuran.
- **Ambil atau unggah foto** boleh dipakai untuk memeriksa kualitas foto. Tanpa foto referensi, foto belum menghasilkan saran otomatis.

**7. Coba dengan kemasan fisik.** Setelah mendaftarkan foto referensi di Mode Peneliti (bagian C), potret kemasan asli dan unggah foto baru. Pemakaian pertama dengan galeri aktif memuat model dan runtime sekitar 17 MB.

> Untuk berhenti: tekan `Ctrl + C` di terminal.

---

## B. Online di Vercel

Cara ini tidak memakai terminal. Kamu butuh akun **GitHub** (tempat menyimpan kode) dan **Vercel** (yang menayangkannya).

### B1. Simpan kode di GitHub
1. Daftar di **github.com**.
2. Klik **+** (kanan atas) → **New repository**.
   - Repository name: `pilahgizi`
   - Pilih **Private**
   - Klik **Create repository**
3. Di halaman repo yang masih kosong, klik **uploading an existing file**.
4. Buka folder `PilahGizi_Web_MVP` di komputermu, **pilih semua isinya** (bukan foldernya), lalu seret ke halaman GitHub.
   - Pastikan `index.html` berada di level paling atas, bukan di dalam subfolder.
5. Tulis pesan, misalnya `PilahGizi v0.4.0`, lalu klik **Commit changes**.

### B2. Tayangkan di Vercel
1. Buka **vercel.com** → **Sign Up** → **Continue with GitHub**. Pilih paket **Hobby** (gratis, untuk proyek pribadi/non-komersial).
2. Klik **Add New… → Project**.
3. Di daftar repository, cari `pilahgizi` lalu klik **Import**.
   - Kalau repo-nya tidak muncul, klik **Adjust GitHub App Permissions** dan izinkan repo `pilahgizi`.
4. Di halaman pengaturan:
   - **Framework Preset:** `Other`
   - **Build Command / Output Directory:** biarkan kosong (default)
5. Klik **Deploy** dan tunggu ± 1 menit.
6. Selesai. Kamu mendapat link seperti `https://pilahgizi-xxxx.vercel.app`.

### B3. Cek di ponsel
- Buka link-nya di ponsel. Tab **Scan** → **Ambil atau unggah foto**. Kamera akan terbuka.
- Arahkan ke kemasan asli. Bila galeri belum tersedia di perangkat tersebut, konfirmasi produk secara manual.

> Kalau pengguna uji diminta login Vercel saat membuka link: di Vercel buka **Project → Settings → Deployment Protection**, pastikan domain **production** (`…vercel.app` tanpa kode acak) bisa diakses publik. Bagikan link production, bukan link "preview".

### B4. Memperbarui aplikasi
Setiap kali ada file yang diganti di GitHub (**Add file → Upload files**, lalu timpa file lama), Vercel otomatis men-deploy ulang dalam ± 1 menit.

---

## C. Mengisi galeri dengan foto produk asli

Galeri bawaan (`models/gallery.json`) dipakai bersama setelah rilis. Untuk melanjutkan dari referensi yang sudah dirilis, buka Mode Peneliti dan pilih **Salin galeri bawaan ke lokal** terlebih dahulu. Jika galeri lokal sudah berisi foto, langkah ini **menggantinya**, bukan menggabungkan; ekspor galeri lokal dulu jika perlu.

Menambahkan foto ke galeri lokal yang sama menambah referensi (misalnya 5 foto menjadi 10). Muat ulang di browser yang sama tidak menghapus galeri selama data situs masih ada. Untuk ganti browser, ekspor JSON dari browser lama lalu impor di browser baru; impor mengganti galeri lokal, bukan menggabungkan. Saat dirilis, berkas terbaru mengganti berkas lama, jadi ekspor dari galeri lokal yang sudah memuat semua referensi yang ingin dipertahankan.

### C1. Siapkan katalog
1. Pilih salah satu dari delapan produk bawaan, atau gunakan **⚙ Pengaturan → Tambah produk ke katalog** bila produknya belum ada.
2. Cek setiap angka gizi dengan foto label. Statusnya "belum diverifikasi" sampai kamu periksa.

### C2. Kumpulkan foto referensi (pakai ponsel, langsung di aplikasi)
1. Buka aplikasi di ponsel → **⚙ → Buka mode peneliti**.
2. Pilih **Produk**.
3. Isi **ID kemasan fisik**, misalnya `kemasan-1`. Kalau kamu membeli 3 botol yang sama, pakai `kemasan-1`, `kemasan-2`, `kemasan-3`.
4. Isi **ID sesi foto**, misalnya tanggal hari ini.
5. Klik **＋ Tambah foto produk ini** lalu ambil beberapa foto.

Target per produk: **≥ 20 foto dari ≥ 3 kemasan fisik**. Variasikan:
- sudut: lurus dan miring ± 30°;
- jarak: dekat sampai sedang;
- cahaya: terang, redup, lampu toko;
- latar: meja, rak, tangan.

Kemasan harus memenuhi sebagian besar bingkai. Sedikit latar boleh terlihat; tidak perlu dihapus. Variasikan latar agar merek dan desain kemasan yang konsisten, bukan mejanya. Pastikan kemasan tetap tajam, logo dan tulisan utama terbaca, serta hindari produk lain yang menonjol.

6. Kumpulkan juga **≥ 30 foto produk lain yang TIDAK ada di katalog**, lewat tombol **＋ Foto produk di luar katalog**. Foto ini dipakai untuk mengukur seberapa sering produk asing salah diterima.

> Kalau ada gambar resmi produk (dari situs atau e-commerce produsen), boleh ditambahkan sebagai `kemasan-0`.

### C3. Evaluasi
1. Klik **Jalankan evaluasi**.
2. Lihat:
   - **Top-1**: tebakan pertama benar;
   - **Top-3**: jawaban benar ada di 3 kandidat;
   - **Contoh salah kenali**: pasangan produk yang tertukar.
3. Kalau muncul saran ambang, klik **Pakai ambang ini**.
4. Kalau muncul peringatan kuning, baca dulu. Biasanya artinya foto masih kurang atau kemasan fisiknya hanya satu.

### C4. Rilis
1. Klik **↓ Ekspor gallery.json**.
2. Di GitHub, buka folder `models` → **Add file → Upload files** → unggah `gallery.json` (menimpa yang lama) → **Commit**.
3. Tunggu Vercel deploy ulang ± 1 menit. Sekarang semua pengguna memakai galerimu.

> Penting: galeri yang dibuat di ponsel tersimpan di ponsel itu. Kalau aplikasi dibuka di perangkat lain, perangkat itu memakai galeri bawaan sampai `gallery.json` baru di-deploy.

---

## D. Masalah umum

| Gejala | Penyebab & solusi |
|---|---|
| "Pengenalan otomatis belum aktif" atau "Pengenalan gagal" di laptop | Aplikasi dibuka dengan klik dua kali `index.html` (alamatnya `file://…`), sehingga model dan galeri tidak bisa dimuat. Jalankan lewat `python serve.py`. |
| Selalu "kurang mirip" | Galeri belum berisi produk itu, foto terlalu gelap/kecil, atau kemasan tidak memenuhi bingkai. Cek di Mode Peneliti. |
| Dua varian sering tertukar | Tambah foto kedua varian dari lebih banyak kemasan fisik. Kalau tetap tertukar, itu batas model tanpa fine-tuning (lihat `models/MODEL_CARD.md`). |
| Aplikasi online tidak berubah setelah update | Buka ulang tab atau tarik layar ke bawah untuk refresh. Service worker baru aktif setelah halaman dimuat ulang. |
| Ekspor galeri gagal / "Penyimpanan browser penuh" | Terlalu banyak foto di satu perangkat. Ekspor dulu, hapus produk yang sudah selesai, lalu lanjutkan. |

## E. Bekerja bersama Claude di terminal

Claude tidak membawa ingatan percakapan ke sesi baru. Semua konteks proyek ada di file:
- `CLAUDE.md` — dibaca otomatis setiap sesi (aturan, struktur, status, langkah berikutnya)
- `docs/PROJECT_BRIEF.md`, `docs/ROADMAP.md`, `docs/decision_log.md`

Setiap selesai satu pekerjaan, minta Claude memperbarui bagian **Status** di `CLAUDE.md` dan menambah baris di `decision_log.md`, supaya sesi berikutnya tetap nyambung.

## Menjalankan unit test (opsional, butuh Node.js)
```
node --test tests/nutrition.test.js tests/recognition.test.js
```
