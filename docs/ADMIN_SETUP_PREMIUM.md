# Runbook Administrator: Penyiapan Sistem Paket Free & Premium PilahGizi

Dokumen ini memandu administrator utama menyiapkan database Supabase, Edge Functions pembayaran, serta menyalakan *feature flag* sistem paket **Free & Premium** pada aplikasi **PilahGizi Web** (`PilahGiziv2`).

---

## 0. Ringkasan Perubahan & Daftar File

### Gambaran Umum
Aplikasi PilahGizi kini mendukung model **Freemium (Free & Premium)** yang muncul setelah pengguna login:
- **Paket Free (Gratis):** Seluruh fitur lokal dan fitur keselamatan/kejujuran label tetap penuh (scan kemasan dengan model lokal, informasi gizi dasar & %AKG, peringatan sajian & alergen dasar, kalkulator porsi, 10 riwayat terakhir, 14 hari catatan lokal, bandingkan 2 produk, maksimal 2 rekomendasi alternatif sekategori, dan ekspor PNG dengan watermark standar).
- **Paket Premium (Berbayar):** Target batas harian personal otomatis (berdasarkan kelompok AKG, tinggi, berat, aktivitas), peringatan otomatis bahan yang dihindari (`avoided_ingredients`), perbandingan 3–4 produk sekaligus, semua rekomendasi alternatif lintas merek, ekspor PNG tanpa watermark, sinkronisasi cloud lintas perangkat (katalog pribadi, keranjang belanja, log harian), riwayat tanpa batas + laporan tren gizi bulanan + ekspor CSV/Excel, multi-profil hingga 4 anggota keluarga, serta *request* kurasi kemasan prioritas.
- **Keamanan Deployment Awal:** *Feature flag* `tiersEnabled` di `supabase-config.js` disetel ke `false` secara bawaan. Kode frontend dapat di-merge dan di-deploy lebih dulu tanpa memengaruhi pengguna yang ada sampai seluruh langkah di bawah selesai.

### Daftar File Baru & Diubah
| File | Status | Keterangan |
| :--- | :--- | :--- |
| `supabase/migrations/20261214095800_tiers.sql` | Baru | Migrasi idempoten: kolom `tier` & `tier_expires_at`, trigger proteksi, fungsi `is_premium()`, tabel `subscriptions`, `user_catalog`, `user_belanja`, `user_consumption`, `family_profiles`, `curation_requests` + RLS. |
| `supabase/migrations/20261214095800_tiers_rollback.sql` | Baru | Skrip rollback aman tanpa menghapus data pengguna. |
| `supabase/schema.sql` | Diubah | Diselaraskan dengan migrasi terbaru. |
| `supabase/tests/tiers_verification.sql` | Baru | Skrip verifikasi struktur, RLS, trigger proteksi, dan kedaluwarsa (otomatis *rollback*). |
| `supabase/functions/_shared/payment-adapter.ts` | Baru | Adapter penyedia pembayaran (`sandbox`, `midtrans`, `xendit`) + verifikasi signature webhook. |
| `supabase/functions/create-checkout/index.ts` | Baru | Edge Function pembuat transaksi checkout untuk pengguna yang sedang login. |
| `supabase/functions/payment-webhook/index.ts` | Baru | Edge Function penerima webhook pembayaran idempoten berdasarkan `order_id`. |
| `.env.example` | Baru | Template placeholder variabel lingkungan & secret. |
| `tiers.js` | Baru | Sumber kebenaran tunggal konfigurasi harga, durasi, feature flag, matriks fitur, helper `getTier()`/`can()`/`limitOf()`, dan komponen `<premium-gate>`. |
| `sync.js` | Baru | Logika sinkronisasi dua arah *Last-Write-Wins* (LWW), laporan tren 30 hari, dan ekspor CSV/Excel. |
| `supabase-config.js` | Diubah | Menambahkan flag `tiersEnabled: false`. |
| `akun.js` & `akun-ui.js` | Diubah | Memuat kolom `tier`, halaman **Paket** (`#paket`), checkout, multi-profil keluarga, dan request kurasi. |
| `app.js`, `navigasi.js`, `riwayat.js`, `bagikan.js`, `index.html`, `styles.css` | Diubah | Penegakan batas data Free, modal upsell, banner status paket, sinkronisasi cloud Premium, dan gaya UI. |
| `tests/tiers.test.js` | Baru | Unit test Node.js untuk logika paket, retensi, sinkronisasi LWW, dan ekspor CSV. |

---

## 1. Prasyarat & Data yang Perlu Disiapkan

- **Tujuan:** Memastikan seluruh akses dan perkakas siap sebelum menyentuh proyek produksi.
- **Tempat Mengerjakan:** Terminal lokal admin & Dashboard masing-masing layanan.
- **Data & Alat yang Diperlukan:**
  1. Hak akses **Owner/Admin** pada proyek Supabase (`<PROJECT_REF>`, sesuai `url` pada `supabase-config.js`).
  2. **Supabase CLI** terpasang di terminal (`supabase --version`).
  3. Akun penyedia pembayaran (**Midtrans** atau **Xendit**) yang sudah mengaktifkan kanal **QRIS** dan **e-wallet** (GoPay, OVO, DANA, ShopeePay), atau gunakan mode `sandbox` terlebih dahulu untuk uji internal.
  4. Akses push ke repository GitHub proyek (untuk re-deploy frontend Vercel).
- **Hasil yang Diharapkan:** Perintah `supabase --version` menampilkan versi CLI tanpa galat dan admin dapat membuka SQL Editor proyek Supabase.
- **Jika Gagal:** Instal Supabase CLI via `brew install supabase/tap/supabase` atau `npm i -g supabase`, lalu jalankan `supabase login`.

---

## 2. Backup Sebelum Perubahan

- **Tujuan:** Menyimpan cadangan database dan aturan RLS saat ini sebelum menjalankan migrasi.
- **Tempat Mengerjakan:** Dashboard Supabase (**Database → Backups**) dan **SQL Editor**.
- **Perintah / SQL:**
  1. Di Dashboard Supabase, buka **Database → Backups** dan buat manual backup (atau pastikan Point-in-Time Recovery aktif).
  2. Jalankan query berikut di **SQL Editor** dan simpan hasilnya sebagai arsip snapshot aturan RLS sebelum migrasi:
     ```sql
     select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
     from pg_policies
     where schemaname = 'public'
     order by tablename, policyname;
     ```
- **Hasil yang Diharapkan:** Cadangan database tercatat dan daftar kebijakan RLS `public.profiles` tersimpan.
- **Jika Gagal:** Jangan lanjutkan migrasi sebelum snapshot kebijakan RLS tersimpan.

---

## 3. Menjalankan Migrasi SQL

- **Tujuan:** Menambahkan kolom `tier` dan `tier_expires_at` pada `public.profiles`, trigger keamanan, fungsi `public.is_premium(uuid)`, serta tabel-tabel khusus Premium beserta RLS-nya.
- **Tempat Mengerjakan:** Dashboard Supabase → **SQL Editor → New query** (atau via CLI `supabase db push`).
- **Perintah / SQL:**
  Salin seluruh isi file **`supabase/migrations/20261214095800_tiers.sql`**, tempel ke **SQL Editor**, lalu klik **Run**.
- **Hasil yang Diharapkan:** Pesan `Success. No rows returned` (seluruh transaksi di dalam `begin; ... commit;` berhasil tanpa error).
- **Jika Gagal:** Karena migrasi dibungkus `begin; ... commit;`, kegagalan akan otomatis membatalkan seluruh perubahan parsial. Periksa pesan error (misal jika tabel `public.profiles` belum ada, jalankan `supabase/schema.sql` terlebih dahulu).

---

## 4. Menjalankan Skrip Verifikasi

- **Tujuan:** Memvalidasi seluruh kolom, fungsi, RLS, trigger penolak perubahan `tier` oleh klien, batas maksimal 4 profil keluarga, dan logika kedaluwarsa.
- **Tempat Mengerjakan:** Dashboard Supabase → **SQL Editor → New query**.
- **Perintah / SQL:**
  Salin seluruh isi file **`supabase/tests/tiers_verification.sql`**, tempel ke **SQL Editor**, lalu klik **Run**.
- **Hasil yang Diharapkan:**
  - Query bagian A menampilkan 2 kolom baru (`tier`, `tier_expires_at`), fungsi `is_premium` (`SECURITY DEFINER`), dan `rowsecurity = true` pada 7 tabel (`profiles`, `subscriptions`, `user_catalog`, `user_belanja`, `user_consumption`, `family_profiles`, `curation_requests`).
  - Bagian B memunculkan notice: `SEMUA UJI KEAMANAN & LOGIKA PAKET FREE/PREMIUM LOLOS!` dan otomatis melakukan `rollback` sehingga tidak menyisakan akun uji.

| Objek / Skenario Uji | Hasil yang Diharapkan |
| :--- | :--- |
| `profiles.tier` | Ada (`text`, `NOT NULL`, default `'free'`) |
| `profiles.tier_expires_at` | Ada (`timestamptz`, nullable) |
| `public.is_premium(uid)` | `true` hanya jika `tier = 'premium'` dan belum kedaluwarsa |
| `authenticated` update `profiles.tier` | **DITOLAK** (error permission/trigger) |
| `free` user insert ke `user_consumption` | **DITOLAK** oleh kebijakan RLS |
| `premium` user insert ke `user_consumption` | **DIIZINKAN** |
| `premium` user insert anggota keluarga ke-5 | **DITOLAK** oleh trigger batas maksimal 4 anggota |

- **Jika Gagal:** Baca baris `GAGAL UJI ...` pada pesan error untuk mengetahui kebijakan atau trigger mana yang belum terpasang, lalu jalankan ulang `supabase/migrations/20261214095800_tiers.sql`.

---

## 5. Mengisi Secret / Environment Variable Backend

- **Tujuan:** Menyimpan kunci API penyedia pembayaran dan konfigurasi webhook secara aman di server Supabase (bukan di kode frontend).
- **Tempat Mengerjakan:** Terminal lokal admin (dalam direktori root repo `PilahGiziv2`).
- **Perintah:**
  1. Tautkan proyek Supabase (ganti `<PROJECT_REF>` dengan ID proyek pada URL di `supabase-config.js`):
     ```bash
     supabase link --project-ref <PROJECT_REF>
     ```
  2. Setel secret sesuai penyedia pembayaran yang dipilih (ganti nilai placeholder `<...>` dengan kunci asli):
     ```bash
     # Wajib untuk semua mode
     supabase secrets set \
       PUBLIC_SITE_URL="https://<DOMAIN_VERCEL_ANDA>.vercel.app" \
       PAYMENT_PROVIDER="sandbox" \
       PAYMENT_ENV="sandbox" \
       SANDBOX_WEBHOOK_SECRET="<BUAT_STRING_ACAK_32_KARAKTER>" \
       PAYMENT_SANDBOX_AUTO_APPROVE="false"

     # Tambahkan jika memakai Midtrans:
     supabase secrets set \
       PAYMENT_PROVIDER="midtrans" \
       MIDTRANS_SERVER_KEY="SB-Mid-server-<KUNCI_SERVER_MIDTRANS>"

     # Tambahkan jika memakai Xendit:
     supabase secrets set \
       PAYMENT_PROVIDER="xendit" \
       XENDIT_SECRET_KEY="xnd_development_<KUNCI_SECRET_XENDIT>" \
       XENDIT_CALLBACK_TOKEN="<TOKEN_VERIFIKASI_CALLBACK_XENDIT>"
     ```
- **Hasil yang Diharapkan:** Perintah `supabase secrets list` menampilkan nama-nama variabel di atas dalam bentuk *digest*.
- **Jika Gagal:** Pastikan token akses Supabase CLI masih berlaku (`supabase login`) dan `--project-ref` sesuai dengan proyek.

---

## 6. Men-deploy Edge Functions

- **Tujuan:** Mengaktifkan endpoint `create-checkout` dan `payment-webhook` di Supabase.
- **Tempat Mengerjakan:** Terminal lokal admin (dalam direktori root repo `PilahGiziv2`).
- **Perintah:**
  ```bash
  supabase functions deploy create-checkout --no-verify-jwt
  supabase functions deploy payment-webhook --no-verify-jwt
  ```
  *(Catatan: `--no-verify-jwt` dipakai pada gateway agar `OPTIONS` CORS dan webhook eksternal dari Midtrans/Xendit dapat masuk; verifikasi JWT pengguna tetap dilakukan di dalam kode `create-checkout` melalui `supabase.auth.getUser()`, dan verifikasi signature webhook dilakukan di dalam `payment-webhook`.)*
- **Cara Mengetes Function Hidup (ganti `<BASE_FUNCTIONS_URL>` dengan `<url pada supabase-config.js>/functions/v1`):**
  ```bash
  curl -i -X OPTIONS "<BASE_FUNCTIONS_URL>/create-checkout"
  curl -i -X POST "<BASE_FUNCTIONS_URL>/payment-webhook" \
    -H "Content-Type: application/json" \
    -d '{"order_id":"TEST"}'
  ```
- **Hasil yang Diharapkan:**
  - `create-checkout` merespons `HTTP 200` (untuk `OPTIONS`).
  - `payment-webhook` merespons `HTTP 401` (`{"error":"INVALID_SIGNATURE"}`), menandakan function hidup dan menolak permintaan tanpa signature sah.
- **Jika Gagal:** Cek log di Dashboard Supabase → **Edge Functions → Logs** untuk melihat detail error runtime Deno.

---

## 7. Mendaftarkan URL Webhook di Dashboard Penyedia Pembayaran

- **Tujuan:** Menghubungkan notifikasi status pembayaran dari Midtrans/Xendit ke Edge Function `payment-webhook`.
- **Tempat Mengerjakan:** Dashboard penyedia pembayaran (Midtrans MAP atau Xendit Dashboard).
- **URL Webhook Persis:**
  Gabungkan `url` proyek di `supabase-config.js` dengan akhiran `/functions/v1/payment-webhook` (format: `<SUPABASE_URL>/functions/v1/payment-webhook`).
- **Pengaturan yang Dicentang:**
  - **Midtrans (Settings → Configuration → Payment Notification URL):** Isi kolom *Payment Notification URL* dengan URL di atas. Pastikan kanal **QRIS** dan **e-Wallet** aktif.
  - **Xendit (Settings → Developers → Webhooks → Invoices):** Isi URL pada bagian **Invoices Paid / Expired** dengan URL di atas, lalu salin *Webhook Verification Token* ke secret `XENDIT_CALLBACK_TOKEN`.
- **Cara Mengetes Notifikasi:** Klik tombol **Test Webhook / Send Test Notification** di dashboard penyedia pembayaran dan pastikan status HTTP yang diterima adalah `200` atau `404` (jika `order_id` dummy tidak ada di tabel `subscriptions`), bukan `401` atau `500`.
- **Jika Gagal:** Jika status `401`, pastikan `MIDTRANS_SERVER_KEY` atau `XENDIT_CALLBACK_TOKEN` di `supabase secrets` persis sama dengan yang tertera di dashboard penyedia.

---

## 8. Menyalakan Feature Flag Frontend & Re-deploy

- **Tujuan:** Mengaktifkan antarmuka paket Free & Premium bagi pengguna setelah backend siap.
- **Tempat Mengerjakan:** File `supabase-config.js` di repository & Vercel.
- **Perintah / Perubahan:**
  1. Buka `supabase-config.js` dan ubah `tiersEnabled` dari `false` menjadi `true`.
  2. Pastikan file baru (`tiers.js`, `sync.js`) sudah tercakup oleh aturan `!/*.js` di `.vercelignore`.
  3. Commit perubahan `supabase-config.js` dan push ke branch utama GitHub agar Vercel otomatis men-deploy ulang.
- **Hasil yang Diharapkan:** Setelah login, pengguna melihat badge paket (`Free` / `★`) di tombol **Profil** dan menu **Kelola Paket** (`#paket`).
- **Jika Gagal:** Jika halaman masih menampilkan versi lama, lakukan *Hard Reload* (`Ctrl+Shift+R`) atau naikkan konstanta `CACHE` di `sw.js` agar *Service Worker* memperbarui aset.

---

## 9. Uji End-to-End di Mode Sandbox

- **Tujuan:** Memverifikasi seluruh alur dari pendaftaran hingga aktivasi Premium dan idempotensi webhook.
- **Tempat Mengerjakan:** Aplikasi web (URL staging/produksi) + Terminal / SQL Editor.
- **Langkah Uji:**
  1. **Daftar & Login:** Buat akun uji baru, konfirmasi email, lalu masuk. Pastikan badge paket menunjukkan **Free** dan fitur terkunci menampilkan ikon gembok (`🔒`).
  2. **Buat Transaksi Upgrade:** Buka **Profil → Kelola Paket**, klik **Upgrade Bulanan**. Catat `order_id` baru yang muncul di tabel `public.subscriptions` (status `pending`).
  3. **Simulasikan Pembayaran Sukses (Webhook Pertama):**
     - Jika memakai Midtrans/Xendit Sandbox: selesaikan pembayaran di simulator QRIS/e-wallet penyedia.
     - Jika memakai mode `sandbox` internal: kirim webhook uji dengan `SANDBOX_WEBHOOK_SECRET`:
       ```bash
       curl -i -X POST "<SUPABASE_URL>/functions/v1/payment-webhook" \
         -H "Content-Type: application/json" \
         -H "x-sandbox-secret: <SANDBOX_WEBHOOK_SECRET_ANDA>" \
         -d '{"order_id":"<ORDER_ID_DARI_TABEL>","status":"paid","amount":29000}'
       ```
  4. **Verifikasi Perubahan Tier:** Muat ulang halaman aplikasi. Pastikan status berubah menjadi **★ Paket Premium Aktif** dengan tanggal berakhir 30 hari ke depan, serta fitur Premium terbuka (multi-banding 4 produk, laporan tren bulanan, ekspor CSV, multi-profil keluarga, dan sinkronisasi cloud).
  5. **Uji Idempotensi (Webhook Kedua):** Jalankan ulang perintah `curl` pada langkah 3 dengan `order_id` yang sama persis.
- **Hasil yang Diharapkan:**
  - Webhook kedua mengembalikan `{"ok":true,"idempotent":true,...}` dengan `HTTP 200`.
  - Kolom `tier_expires_at` pada `public.profiles` **tidak bertambah lagi** menjadi 60 hari (tetap 30 hari).
- **Jika Gagal:** Periksa baris transaksi pada `public.subscriptions` dan log Edge Function `payment-webhook`.

---

## 10. Memberi & Mencabut Akses Premium Manual

- **Tujuan:** Memberikan akses Premium secara manual kepada penguji atau sebagai kompensasi layanan.
- **Tempat Mengerjakan:** Dashboard Supabase → **SQL Editor**.
- **SQL Pemberian Akses Premium (misal 30 hari):**
  ```sql
  update public.profiles p
     set tier = 'premium',
         tier_expires_at = now() + interval '30 days'
    from auth.users u
   where p.id = u.id
     and u.email = 'email.pengguna@contoh.com';
  ```
- **SQL Pencabutan Akses Premium (kembalikan ke Free):**
  ```sql
  update public.profiles p
     set tier = 'free',
         tier_expires_at = null
    from auth.users u
   where p.id = u.id
     and u.email = 'email.pengguna@contoh.com';
  ```
- **Hasil yang Diharapkan:** `UPDATE 1` dan pengguna langsung melihat perubahan status setelah memuat ulang aplikasi.

---

## 11. Beralih dari Sandbox ke Produksi

- **Tujuan:** Mengaktifkan transaksi pembayaran nyata setelah uji sandbox lulus.
- **Tempat Mengerjakan:** Terminal admin & Dashboard penyedia pembayaran.
- **Langkah Perubahan:**
  1. Ganti secret dari kunci sandbox ke kunci produksi:
     ```bash
     supabase secrets set \
       PAYMENT_ENV="production" \
       PAYMENT_PROVIDER="midtrans" \
       MIDTRANS_SERVER_KEY="Mid-server-<KUNCI_PRODUKSI>"
     # Atau untuk Xendit:
     # supabase secrets set PAYMENT_ENV="production" PAYMENT_PROVIDER="xendit" XENDIT_SECRET_KEY="xnd_production_<KUNCI_PRODUKSI>" XENDIT_CALLBACK_TOKEN="<TOKEN_PRODUKSI>"
     ```
  2. Daftarkan ulang URL webhook (`<SUPABASE_URL>/functions/v1/payment-webhook`) pada mode **Live / Production** di dashboard Midtrans/Xendit.
  3. Lakukan 1 transaksi riil nominal kecil dan verifikasi bahwa `subscriptions.status` berubah menjadi `paid` serta `profiles.tier` menjadi `premium`.

---

## 12. Prosedur Rollback

- **Tujuan:** Mengembalikan sistem dengan aman apabila terjadi kendala kritis setelah go-live.
- **Langkah 1 — Matikan Feature Flag Frontend (Cepat, < 2 menit):**
  1. Ubah `tiersEnabled: false` di `supabase-config.js`, commit, dan push ke GitHub (atau rollback deployment di dashboard Vercel).
  2. Aplikasi akan otomatis berjalan normal sebagai mode tunggal (Free) untuk seluruh pengguna tanpa error.
- **Langkah 2 — Rollback Skema Database (Hanya bila diperlukan):**
  1. Jalankan seluruh isi file **`supabase/migrations/20261214095800_tiers_rollback.sql`** di **SQL Editor** Supabase.
  2. Skrip ini mencabut trigger dan kebijakan RLS Premium **tanpa menghapus data pengguna** yang sudah tersimpan di tabel cloud.

---

## 13. Pemantauan Setelah Go-Live

Gunakan query berikut di **SQL Editor** Supabase untuk memantau kesehatan layanan berlangganan:

```sql
-- 1. Jumlah pelanggan Premium aktif saat ini
select count(*) as pelanggan_premium_aktif
from public.profiles
where tier = 'premium'
  and (tier_expires_at is null or tier_expires_at > now());

-- 2. Pembayaran gagal atau kedaluwarsa dalam 7 hari terakhir
select order_id, user_id, provider, plan_code, amount, status, created_at
from public.subscriptions
where status in ('failed', 'expired')
  and created_at >= now() - interval '7 days'
order by created_at desc;

-- 3. Langganan Premium yang akan berakhir dalam 5 hari ke depan
select p.id, u.email, p.nickname, p.tier_expires_at
from public.profiles p
join auth.users u on u.id = p.id
where p.tier = 'premium'
  and p.tier_expires_at between now() and now() + interval '5 days'
order by p.tier_expires_at asc;
```

---

## 14. Daftar Periksa Go-Live & Keputusan Terbuka

### Checklist Go-Live
- [ ] Backup database & snapshot `pg_policies` sudah disimpan (Langkah 2).
- [ ] Migrasi `supabase/migrations/20261214095800_tiers.sql` sukses dijalankan (Langkah 3).
- [ ] Skrip verifikasi `supabase/tests/tiers_verification.sql` lulus semua uji (Langkah 4).
- [ ] Secret pembayaran & `PUBLIC_SITE_URL` sudah disetel via `supabase secrets set` (Langkah 5).
- [ ] Edge Functions `create-checkout` dan `payment-webhook` sudah di-deploy (Langkah 6).
- [ ] URL webhook terdaftar di dashboard penyedia pembayaran (Langkah 7).
- [ ] Uji end-to-end sandbox + uji idempotensi webhook 2x berhasil (Langkah 9).
- [ ] `tiersEnabled: true` di `supabase-config.js` sudah di-deploy ke produksi (Langkah 8 & 11).

### Keputusan yang Masih Membutuhkan Konfirmasi Pemilik Proyek
1. **Penyedia Pembayaran Produksi:** Konfirmasi apakah memakai **Midtrans** atau **Xendit** sebagai gateway utama.
2. **Harga & Durasi Paket:** Nilai saat ini di `tiers.js` dan `create-checkout/index.ts` menggunakan konfigurasi awal **Rp29.000 / 30 hari** dan **Rp249.000 / 365 hari** — perlu konfirmasi final sebelum produksi dibuka.
3. **Jadwal Rilis Barcode/OCR (v0.7):** Fitur ini saat ini ditandai *"Segera hadir"* (`BARCODE_OCR_READY: false` di `tiers.js`) hingga modul pemindai EAN/OCR selesai dibangun.

---

## Pesan Singkat untuk Admin (Siap Kirim)

> Halo Admin, kode sistem paket **Free & Premium** untuk **PilahGizi Web** sudah siap dan aman di-deploy (flag `tiersEnabled` masih `false` secara bawaan). Mohon bantuannya menjalankan migrasi SQL (`supabase/migrations/20261214095800_tiers.sql`), skrip verifikasi (`supabase/tests/tiers_verification.sql`), menyetel secret pembayaran, serta men-deploy Edge Functions (`create-checkout` & `payment-webhook`). Panduan lengkap langkah demi langkah beserta SQL dan perintah CLI siap salin sudah tersedia di **`docs/ADMIN_SETUP_PREMIUM.md`**. Setelah selesai, mohon ubah `tiersEnabled: true` di `supabase-config.js`. Terima kasih!
