# Kamus data — skema katalog PilahGizi v2 (v0.5.0)

Status: **disetujui David 2026-11-07 dengan koreksi**. Validator: `catalog-schema.js` (+ `tests/catalog-schema.test.js`). Contoh terkonversi: `data/contoh_label_asli/contoh_label_asli.v2.json`. Kasus FIKTIF: `tests/fixtures/katalog_fiktif.json`.

Prinsip yang dipegang skema ini (brief §2, §6):
- **Lapis 1 = teks persis label** dan menjadi sumber kebenaran. Lapis 2 = struktur hasil kurasi, boleh salah, dan selalu bisa dicek ulang ke lapis 1.
- **Data kosong = `null`, tidak pernah `0`.** `0` hanya boleh bila label mencetak "0".
- Nilai bertanda `<` (mis. "<1 g") disimpan sebagai batas atas, bukan dibulatkan menjadi angka pasti.
- Teks yang **bukan dari label** (artikel, deskripsi toko) tidak boleh masuk lapis 1.
- Validator mengembalikan tiga tingkat per field: **galat** (data tidak boleh dipakai), **peringatan** (boleh dipakai, perlu dicek), dan **info** (keterangan yang wajar untuk jenis data itu, mis. data web).

Konvensi nama: nama field berbahasa Indonesia `snake_case`, mengikuti `data/contoh_label_asli/`. Pengecualian: kunci nutrien (`energy`, `sugar`, …) dan `visualGroup` tetap seperti v0.4.0 karena dipakai `nutrition.js` dan `app.js`.

Notasi kolom **Wajib**: W = field harus ada; O = boleh tidak ada. Kolom **Null**: apakah nilai `null` diizinkan dan artinya. Field yang tidak dikenal di objek mana pun → peringatan (menangkap salah ketik).

---

## 1. Berkas katalog (akar)

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `format` | string | W | tidak | `"pilahgizi-katalog"` | `pilahgizi-katalog` (katalog produksi) atau `pilahgizi-contoh-label-asli` (data uji). Lain → galat. |
| `versi_skema` | integer | W | tidak | `2` | v0.4.0 dianggap versi 1 (tanpa field ini). Bukan 2 → galat. |
| `versi_katalog` | string | W untuk `pilahgizi-katalog` | tidak | `"2026-11-07.1"` | Dinaikkan setiap katalog berubah. Disalin ke catatan konsumsi (brief §6.3, §7.4). |
| `produk` | array<Produk> | W | tidak | `[…]` | `id` unik (id ganda → galat). `visualGroup` yang hanya dipakai satu produk → peringatan. |

## 2. Produk — identitas

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `id` | string | W | tidak | `"real-koala-march-strawberry-37g"` | Pola `^[a-z0-9]+(-[a-z0-9]+)*$`. Satu `id` = satu kombinasi merek + nama + varian + isi bersih. |
| `merek` | string | W | tidak | `"Lotte"` | Tidak kosong. |
| `nama` | string | W | tidak | `"Koala March"` | Tidak kosong. |
| `varian` | string | W | ya = label tidak menyebut varian | `"Strawberry"` | Teks pengganti seperti `"(tidak disebut)"` atau `"-"` → peringatan; pakai `null`. |
| `kategori` | string | W | tidak | `"Makanan"` | Dikenal: `Makanan`, `Minuman`. Lain → peringatan. |
| `isi_bersih` | Takaran | W | ya = belum diketahui | `{ "nilai": 37, "satuan": "g" }` | `null` → peringatan (per kemasan tidak bisa dihitung). |
| `visualGroup` | string | O | ya | `"ultra-milk-coklat"` | Pola sama dengan `id`. Produk satu grup tidak bisa dibedakan secara visual → pengguna wajib memilih ukuran (brief §4 tahap 5). |
| `barcode` | string | O | ya | `"089686010947"` | Bukan 8/12/13/14 digit → peringatan. Belum dipakai untuk pengenalan (keputusan barcode masih terbuka). |
| `nomor_bpom` | string | O | ya | `"MD 468310053014"` | Seperti tercetak. Tidak diawali `MD`/`ML`/`SP`/`PIRT` → peringatan. |
| `usulan_kurator` | array<string> | O | — | `["varian"]` | Lihat §9. |

**Takaran** (dipakai `isi_bersih` dan `takaran_saji`): `{ nilai: number > 0, satuan: "g" | "ml", tercetak?: string|null }`. `tercetak` menyimpan ukuran rumah tangga seperti `"1 bungkus (85 g)"`. Nilai ≤ 0 atau satuan lain → galat.

## 3. Lapis 1 — teks persis label (`lapis1`)

Wajib ada sebagai objek. Semua teks disalin **kata per kata**, termasuk huruf besar, tanda baca, dan salah ketik di label. String kosong `""` di field teks mana pun → galat (pakai `null`).

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `bahasa` | string | W | tidak | `"id"` | Kode dua huruf. Bukan `id` → peringatan "label versi ekspor/asing". |
| `komposisi_tercetak` | string | W | ya = teks label belum ada | `"Tepung terigu, Campuran krim stroberi 60% (…)"` | Kurung `( )`/`[ ]` tidak seimbang → peringatan. |
| `pernyataan_alergen` | string | W | ya = belum diketahui | `"Mengandung alergen berupa gandum (gluten), susu, dan kedelai;"` | Teks persis. |
| `dapat_mengandung` | string | W | ya = belum diketahui | `"dapat mengandung jejak kacang pohon, telur, dan jelai (barley)."` | Teks persis. |
| `peringatan_tercetak` | array<string> | W | ya = belum dicek | `["Mengandung pemanis buatan aspartam. …"]` | `[]` = **label sudah dicek dan tidak memuat peringatan**. `null` = belum dicek. |
| `nutri_level` | string | O | ya = tidak tercetak | `"B"` | `A`–`D`, hanya bila logo tercetak. Tidak pernah dihitung sendiri (aturan inti 6). |

## 4. Teks bukan dari label (`teks_bukan_label`)

Opsional. Teks dari artikel atau deskripsi toko yang **tidak boleh** diperlakukan sebagai label. Tidak dipakai pemecah, kamus, maupun UI pengguna.

| Field | Tipe | Wajib | Null | Contoh |
|---|---|---|---|---|
| `komposisi`, `peringatan`, `alergen`, `dapat_mengandung` | string | O | ya | `"gluten, peanuts, soybeans (versi sumber)"` |
| `asal` | string | W bila objek ada | tidak | `"toko daring (deskripsi penjual)"` |

## 5. Lapis 2 — struktur dikurasi (`lapis2`)

Objek atau `null` (= belum dikurasi).

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `komposisi` | array<Bahan> | W | ya = belum dipecah | lihat §5.1 | Urutan array = urutan di label. Array kosong → galat. Ada struktur tetapi `lapis1.komposisi_tercetak` `null` → galat. |
| `alergen` | objek | W | ya = belum dikurasi | `{ "mengandung": ["gluten","susu","kedelai"], "dapat_mengandung": ["kacang_pohon","telur","gluten"] }` | Kode §5.3. Daftar berisi kode padahal teks lapis 1 padanannya `null` → galat. |
| `tag_peringatan` | array<string> | W | ya = belum dikurasi | `["pemanis_buatan","fenilalanin","laksatif_poliol"]` | Kode §5.4 (lain → galat). Ada tag padahal `lapis1.peringatan_tercetak` kosong/`null` → galat: tag harus bersumber dari teks label. |
| `usulan_kurator` | array<string> | O | — | | Lihat §9. |

### 5.1 Bahan (simpul bertingkat)

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `tercetak` | string | W | tidak | `"Campuran krim stroberi"` | Potongan teks lapis 1 tanpa isi kurung dan tanpa persen. Tidak ditemukan di `komposisi_tercetak` (spasi dinormalkan, peka huruf besar) → peringatan. |
| `jenis` | string | W | tidak | `"majemuk"` | `bahan`, `majemuk`, `komponen`, `BTP`, `BTP_kelompok` (§5.2). Lain → galat. |
| `isi` | array<Bahan> | lihat aturan | tidak | `[…]` | **Wajib, tidak kosong** untuk `majemuk`, `komponen`, `BTP_kelompok`. **Dilarang** untuk `bahan` (galat). Pada `BTP` → peringatan. |
| `persen` | objek | O | ya | `{ "nilai": 5, "kualifier": ">=" }` | `nilai` 0 < x ≤ 100. `kualifier`: `=` (tercetak "8%") atau `>=` (tercetak "min. 5%"). Jumlah `nilai` pada satu tingkat > 100 → galat. |
| `golongan` | string | lihat aturan | ya | `"pengembang"` | **Wajib** untuk `BTP_kelompok`, dan untuk `BTP` yang tidak berada langsung di dalam `BTP_kelompok` (galat). Pengecualian: bila `lapis2.usulan_kurator` memuat `"komposisi"` (keluaran pemecah belum diperiksa), golongan kosong hanya **peringatan**, karena pemecah dilarang mengisi golongan. Huruf kecil. Di luar daftar §5.5 → **peringatan**. |
| `posisi`, `segmen` | `{awal, akhir}` | O | ya | `{ "awal": 0, "akhir": 6 }` | Keluaran pemecah (§10.2). `teks.slice(posisi) ≠ tercetak`, melewati panjang teks, atau `segmen` tidak mencakup `posisi` → galat. |
| `nama_jenis` | string | O | ya | `"aspartam"` | Nama jenis BTP dari teks label, huruf kecil. Bukan tebakan dari INS. |
| `ins` | string | O | ya | `"500(i)"` | Pola `^\d{3,4}[a-z]?(\((i|ii|iii|iv|v|vi)\))?$`. Tidak cocok → galat. |
| `kadar` | objek | O | ya | `{ "tercetak": "42mg/sachet", "nilai": 42, "satuan": "mg", "per": "sachet" }` | `tercetak` wajib (teks persis). `nilai` ≥ 0; `satuan`: `mg`, `g`, `µg`, `%`; `per`: teks atau `null`. |
| `alergen` | array<string> | O | ya | `["gluten"]` | Kode §5.3. Kode di luar daftar → **peringatan**. |
| `kelompok_kamus` | array<string> | O | ya | `["gula"]` | Kode §5.6 (lain → galat). Selalu array; string tunggal → galat. |
| `keterangan_tercetak` | string | O | ya | `"ADI: 50mg/kg berat badan/hari"`, `"palm"` | Isi kurung yang **menerangkan** bahan itu, bukan bahan penyusun (KS6, KS7b, KS8). Teks persis. Tidak ditemukan di teks label → peringatan. |
| `catatan` | string | O | ya | `"natrium karbonat"` | Catatan kurator, **bukan teks label**. |
| `usulan_kurator` | array<string> | O | — | `["alergen"]` | Lihat §9. |

### 5.2 Arti `jenis`

| Nilai | Arti | Contoh tercetak |
|---|---|---|
| `komponen` | Bagian produk dengan komposisi sendiri | `NOODLE: …`, `SEASONING POWDER: …` |
| `majemuk` | Bahan yang tersusun dari beberapa bahan, dirinci dalam kurung | `Campuran krim stroberi 60% (minyak nabati, gula, …)` |
| `bahan` | Bahan tunggal | `Garam` |
| `BTP_kelompok` | Golongan BTP diikuti beberapa jenis/INS dalam kurung | `Pengembang (amonium bikarbonat, natrium bikarbonat)` |
| `BTP` | Satu BTP | `antioxidant (319)`, `pemanis aspartam` |

### 5.3 Kode alergen

**Kelompok BPOM**, menurut **PerBPOM 31/2018 Pasal 49 ayat (3)** sebagaimana diubah **PerBPOM 20/2021** (angka 12; Berita Negara RI 2021 No. 884). Dicek David ke teks resmi, 2026-11-07.

| Kode | Teks peraturan |
|---|---|
| `gluten` | a. serealia mengandung gluten, yaitu gandum, rye, barley, oats, spelt atau strain hibrida |
| `telur` | b. telur |
| `ikan` | c. ikan |
| `krustase` | c. krustase (udang, lobster, kepiting) |
| `moluska` | c. moluska (tiram, kerang, bekicot, atau siput laut) |
| `kacang_tanah` | d. kacang tanah (peanut) |
| `kedelai` | d. kedelai |
| `susu` | e. susu (termasuk laktosa) |
| `kacang_pohon` | f. kacang pohon (tree nuts) |
| `sulfit` | g. sulfit, paling sedikit 10 mg/kg dihitung sebagai SO₂ untuk produk siap konsumsi |

**Di luar daftar BPOM**, muncul di label ekspor (contoh Indomie 85 g): `wijen`, `seledri`, `mustard`, `lupin`.

Aturan validator:
- Kode di luar kedua daftar → **peringatan**, bukan galat.
- "Jelai (barley)" dipetakan ke `gluten`, dan "laktosa" ke `susu`, sesuai teks peraturan.

Terkait: PerBPOM 31/2018 Pasal 51 (diubah PerBPOM 20/2021) mewajibkan bahan alergen dicetak tebal di daftar bahan. Cetak tebal tidak disimpan di skema ini.

Catatan: PerBPOM 6/2024 (perubahan kedua) belum diperiksa untuk Pasal 49 (Lampiran D).

### 5.4 Kode tag peringatan

Dasar: **PerBPOM 31/2018 Pasal 9 ayat (4)** sebagaimana diubah **PerBPOM 20/2021** (angka 3). Dicek David ke teks resmi, 2026-11-07. Ayat ini menyebut jenis peringatan pada label:
- (a) pemanis buatan dan poliol;
- (b) bersinggungan dengan bahan bersumber babi;
- (c) alergen;
- (d) minuman beralkohol;
- (e) produk susu.

Alergen disimpan terpisah (§5.3). Teks peringatan wajibnya sendiri belum dicek per jenis.

| Kode | Dipakai bila label memuat peringatan tentang… |
|---|---|
| `pemanis_buatan` | kandungan pemanis buatan |
| `fenilalanin` | fenilalanin / tidak cocok untuk penderita fenilketonuria |
| `laksatif_poliol` | efek laksatif bila dikonsumsi berlebihan (poliol) |
| `alkohol` | kandungan alkohol |
| `babi` | proses bersinggungan/fasilitas bersama dengan bahan bersumber babi |
| `produk_susu` | peringatan khusus produk susu |
| `kafein` | kandungan kafein |
| `tidak_untuk_bayi` | tidak untuk bayi / anak usia tertentu |
| `lainnya` | peringatan lain (perlu penjelasan di `catatan_kualitas`, bila tidak → peringatan) |

Tag hanya menyatakan **jenis**. Teks yang ditampilkan ke pengguna selalu dari `lapis1.peringatan_tercetak`.

### 5.5 Golongan BTP yang dikenal

> **BELUM DICEK KE PerBPOM 31/2018 jo. 20/2021** (maupun peraturan BTP).

Temuan per 2026-11-07:
- PerBPOM 20/2021 **tidak memuat daftar golongan BTP**. Ia hanya menyebut "nama golongan BTP" dan "nama jenis BTP" sebagai keterangan wajib pada label BTP eceran (Pasal 21).
- Daftar golongan ada di peraturan BTP tersendiri: **PerBPOM 11/2019**. Ada indikasi peraturan itu telah diganti/diubah (disebut PerBPOM 22/2023), tetapi teksnya belum saya buka.
- Sumber sekunder tidak sepakat soal jumlah golongan (26 atau 27; perisa diatur terpisah di PerBPOM 13/2020).

Daftar sementara (disusun dari ingatan, bukan dari teks peraturan): `antibuih`, `antikempal`, `antioksidan`, `bahan pengkarbonasi`, `bahan pelapis`, `garam pengemulsi`, `gas untuk kemasan`, `humektan`, `pembawa`, `pembentuk gel`, `pembuih`, `pemanis`, `pemanis alami`, `pemanis buatan`, `pengatur keasaman`, `pengawet`, `pengembang`, `pengemulsi`, `pengental`, `pengeras`, `penguat rasa`, `peningkat volume`, `penstabil`, `peretensi warna`, `perisa`, `perlakuan tepung`, `pewarna`, `pewarna alami`, `pewarna sintetis`, `propelan`, `sekuestran`.

Golongan di luar daftar → **peringatan**.

**Tugas terbuka:**
- Unduh teks peraturan BTP yang berlaku dari JDIH BPOM.
- Cocokkan daftar ini dengan teks tersebut.
- Cantumkan pasal/lampirannya di sini.

### 5.6 Kode `kelompok_kamus`

`gula`, `karbohidrat_cepat_cerna` (bukan gula, mis. maltodekstrin), `poliol`, `pemanis_buatan`, `natrium`, `lemak_trans`. Kode lain → galat (daftar milik PilahGizi, bukan dari peraturan). Kamus "nama lain" (langkah 4) akan mengusulkan kode; nilai di lapis 2 adalah hasil kurasi.

## 6. Gizi (`gizi`)

**Array tabel** (satu elemen per kolom tabel informasi nilai gizi), atau `null` (= tabel gizi belum ada). Array kosong → galat. Objek tunggal (bentuk lama) → galat.

Contoh dua kolom: "Per sajian (setelah disajikan)" dan "Per 100 g (bubuk)" → dua elemen.

### 6.1 Tabel gizi

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `kolom_tercetak` | string | O | ya | `"Per 100 g (bubuk)"` | Judul kolom persis. |
| `basis` | string | W | tidak | `"per_sajian"` | `per_sajian`, `per_100g`, `per_100ml`, `tidak_jelas`. `tidak_jelas` → peringatan, dan mesin hitung **tidak boleh** memakai tabel ini. `per_100g` pada isi bersih ml (atau sebaliknya) → peringatan. |
| `kondisi` | string | W | tidak | `"setelah_disajikan"` | `sebagaimana_dijual`, `setelah_disajikan`, `tidak_disebut`. `tidak_disebut` → **info** bila tidak ada sumber `foto_kemasan` (data web: memang tidak bisa diketahui), **peringatan** bila label sudah dilihat dari foto kemasan. |
| `penyajian_tercetak` | string | O | ya | `"1 sachet (30 g) dilarutkan dalam 200 ml air"` | **Wajib** bila `setelah_disajikan` (galat). |
| `takaran_saji` | Takaran | W | ya | `{ "nilai": 30, "satuan": "g", "tercetak": "1 sachet (30 g)" }` | `null` dengan basis `per_sajian` → galat. Satuan beda dengan isi bersih → peringatan. |
| `sajian_per_kemasan` | objek | W | ya | `{ "nilai": 10, "kira_kira": true }` | `nilai` > 0. `kira_kira: true` bila label menulis "sekitar". `isi_bersih ÷ takaran_saji` beda > 5% dari `nilai` dan `kira_kira` false → peringatan. |
| `nilai` | objek<KunciNutrien, NilaiGizi \| null> | W | tidak (boleh `{}`) | §6.2 | Kunci tidak ada atau `null` = label tidak mencantumkan. Kunci di luar §6.3 → galat. |
| `nutrien_tambahan` | array | O | ya | `[{ "nama_tercetak": "Vitamin A", "nilai": null, "satuan": null, "kualifier": null, "akg": { "nilai": 55, "kualifier": "=" } }]` | Untuk vitamin, mineral, dll. `nama_tercetak` wajib. Bila `nilai` diisi, `satuan` dan `kualifier` wajib. Tanpa nilai dan tanpa %AKG → peringatan. |
| `acuan_akg_tercetak` | string | O | ya | `"% AKG berdasarkan kebutuhan energi 2150 kkal."` | Teks persis. |
| `acuan_akg_kkal` | number | O | ya | `2150` | Ada %AKG tetapi kosong → peringatan. |
| `usulan_kurator` | array<string> | O | — | `["nutrien_tambahan"]` | Lihat §9. |

Aturan antar-tabel:
- Pasangan `basis` + `kondisi` yang sama di dua tabel → galat.
- Takaran saji yang berbeda antar tabel `per_sajian` → peringatan.

### 6.2 NilaiGizi

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `nilai` | number | W | tidak | `1` | ≥ 0. Bila label tidak mencetak angka, seluruh NilaiGizi = `null`. |
| `satuan` | string | W | tidak | `"g"` | Harus sama dengan satuan baku kunci (§6.3). Lain → galat. |
| `kualifier` | string | W | tidak | `"<"` | `=` atau `<`. `<` = "kurang dari `nilai`". `<` dengan `nilai` 0 → galat. |
| `akg` | objek | O | ya | `{ "nilai": 16, "kualifier": "=" }` | %AKG seperti tercetak. `kualifier` `=` atau `<`. |

**Aturan hitung untuk `<`** (diterapkan nanti di `nutrition.js`, bukan di validator):
1. Hasil kali tetap bertanda `<`: 2 sajian × "<1 g" = "<2 g". Tidak pernah ditampilkan sebagai angka pasti.
2. **Perbandingan yang melibatkan nilai `<` (di salah satu atau kedua sisi) berhasil "tidak bisa dipastikan"**, bukan "lebih rendah" atau "lebih tinggi". Begitu pula untuk persentase turun, alternatif, dan tanda ✓ di tabel Bandingkan.
3. Total keranjang/harian yang menjumlahkan nilai `<` ditampilkan bertanda `<`. Contoh: 5 g + "<1 g" = "<6 g" (disetujui David 2026-11-07).

### 6.3 Kunci nutrien dan satuan baku

| Kunci | Nama di label | Satuan |
|---|---|---|
| `energy` | Energi total | `kkal` |
| `energyFromFat` | Energi dari lemak | `kkal` |
| `fat` | Lemak total | `g` |
| `satFat` | Lemak jenuh | `g` |
| `transFat` | Lemak trans | `g` |
| `cholesterol` | Kolesterol | `mg` |
| `protein` | Protein | `g` |
| `carbs` | Karbohidrat total | `g` |
| `fiber` | Serat pangan | `g` |
| `sugar` | Gula (total) | `g` |
| `addedSugar` | Gula tambahan (hanya bila tercetak) | `g` |
| `sodium` | Natrium | `mg` |
| `salt` | Garam (umumnya label ekspor) | `g` |

## 7. Sumber, verifikasi, versi label

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `sumber` | array<Sumber> | W | tidak | `[…]` | Minimal 1. |
| `sumber[].jenis` | string | W | tidak | `"toko_daring"` | `foto_kemasan`, `situs_produsen`, `openfoodfacts`, `toko_daring`, `artikel`, `fiktif`, `lainnya`. |
| `sumber[].url` | string | O | ya | `"https://…"` | URL http(s). `http://` → peringatan. |
| `sumber[].berkas` | string | O | ya | `"data/raw/bukti/…-label.jpg"` | Rujukan foto label. Foto disimpan di `data/raw/`, tidak di-commit. |
| `sumber[].diakses` | string | W | tidak | `"2026-11-07"` | `YYYY-MM-DD`. |
| `sumber[].keterangan` | string | O | ya | `"data kontribusi publik"` | — |
| `verifikasi.status` | string | W | tidak | `"belum_diverifikasi"` | `belum_diverifikasi`, `terverifikasi`, `fiktif`. |
| `verifikasi.oleh` / `.tanggal` / `.metode` | string | W bila terverifikasi | ya | `"David"` / `"2026-11-20"` / `"dicocokkan_foto_kemasan_fisik"` | Lihat aturan verifikasi di bawah tabel. |
| `versi_label` | objek | W | tidak | `{ "kode": "2026-11-web", "diamati": "2026-11-07", "catatan": null }` | `kode` tidak kosong; `diamati` = tanggal label dilihat. Bila label berubah, entri lama dipindah ke `riwayat_label` (brief §6.3). |
| `riwayat_label` | array | O | ya | `[{ versi_label, lapis1, lapis2, gizi }]` | Disiapkan untuk v0.6+. Kode versi ganda (termasuk dengan versi sekarang) → galat. |
| `catatan_kualitas` | array<string> | O | ya | `["Takaran saji 35 g, padahal …"]` | Catatan kurator. |
| `situasi` | array<string> | O | ya | `["S01","S02"]` | Hanya data uji. Bukan `Snn` → peringatan. |

Aturan verifikasi (semua pelanggaran → galat):
- `terverifikasi` mewajibkan `oleh`, `tanggal`, `metode`, dan minimal satu sumber berjenis `foto_kemasan`. Ini menjaga syarat gate: label baru lolos setelah dicocokkan dengan kemasan fisik.
- Status `fiktif` ⇔ semua sumber berjenis `fiktif`.

## 8. Batas validator skema

Cek angka (energi vs makronutrien, gula ≤ karbohidrat, natrium vs garam, %AKG vs nilai, persen sajian) **bukan bagian validator skema**. Cek itu ada di modul cek konsistensi (langkah 3). Validator skema memeriksa bentuk, tipe, nilai yang diizinkan, dan aturan antar-field di dokumen ini.

## 9. `usulan_kurator`

Boleh ada di produk, `lapis2`, `lapis2.alergen`, simpul Bahan, dan tabel gizi. Isinya nama field **di objek yang sama** yang nilainya diusulkan (otomatis atau oleh asisten) dan belum diperiksa David.
- Setiap `usulan_kurator` → peringatan.
- Menunjuk field yang tidak ada → galat.
- Setelah diperiksa, kurator menghapus nama field dari daftar (atau seluruh `usulan_kurator`).

## 10. Pemecah komposisi (`ingredient-parser.js`, langkah 2)

Status: rancangan disetujui David 2026-11-07. B1 disetujui. **B2 selesai, menunggu konfirmasi**: `ingredient-parser.js`, `tests/ingredient-parser.test.js`, `tools/evaluasi_pemecah.js`. Pemecah **belum dibekukan** (tag `pemecah-beku-v1` dibuat David).

### 10.1 Tugas dan batas

- Masukan: `lapis1.komposisi_tercetak`, satu string, tidak diubah.
- Keluaran: `{ komposisi: Bahan[] | null, peringatan: Peringatan[] }`. Ini **usulan** `lapis2.komposisi`. Bila disalin ke katalog, `lapis2.usulan_kurator` berisi `"komposisi"` sampai David memeriksanya.
- Prinsip: **pemecah tidak menebak diam-diam.** Setiap keputusan yang tidak pasti menghasilkan peringatan. Bila struktur tidak bisa dibaca sama sekali (mis. kurung tidak seimbang), `komposisi: null` + peringatan. Teks tidak dipecah sembarangan.
- Pemecah **hanya membaca struktur teks**: kurung, pemisah, angka, pola INS/persen/kadar, huruf besar. Ia tidak memakai daftar golongan BTP, kamus bahan, nama produk, atau merek.
- Pemecah **tidak mengisi** `kelompok_kamus` (langkah 4), `golongan`, `nama_jenis`, `catatan`, dan **tidak mengusulkan alergen**. Usulan alergen datang dari kamus (langkah 4), selalu dengan `usulan_kurator`.
- Modul murni (UMD), deterministik, tanpa I/O.

### 10.2 Simpul keluaran

Setiap simpul memakai field Bahan (§5.1). `keterangan_tercetak` sudah ada di skema (B1). `posisi` dan `segmen` ditambahkan di B2:

| Field | Tipe | Isi |
|---|---|---|
| `posisi` | `{ awal, akhir }` | Indeks karakter `tercetak` di teks asli (0-based, `akhir` eksklusif). Wajib berlaku `teks.slice(awal, akhir) === tercetak`; validator memberi **galat** bila tidak. |
| `segmen` | `{ awal, akhir }` | Rentang seluruh elemen: nama + persen + kadar + kurung. Dipakai untuk menyorot di form katalog. |
| `keterangan_tercetak` | string | Isi kurung yang berupa keterangan, bukan bahan (mis. `"ADI: 50mg/kg berat badan/hari"`). Teks persis. |

Peringatan: `{ kode, pesan, posisi: { awal, akhir }, jalur }`. `jalur` = indeks simpul keluaran yang dimaksud, mis. `[0, 3]` = anak ke-4 dari elemen pertama. Nilainya `null` untuk peringatan tingkat teks. Kode dari §10.4.

**Konvensi `tercetak`:** hanya **nama** elemen, tanpa persen, kadar, dan kurung yang sudah diurai menjadi struktur. Contoh: `antioxidant (319)` → `tercetak: "antioxidant"`, `ins: "319"`. Pengecualian: elemen yang seluruhnya kode INS (mis. `500(i)`) memakai kode itu sebagai `tercetak`.

### 10.3 Aturan

**A. Kurung.**
- `( )` dan `[ ]` diperlakukan sama dan boleh bertingkat. Pasangan harus cocok jenisnya.
- Pengecualian INS: `(` yang menempel langsung pada angka dan berisi angka romawi `i`–`vi` (mis. `500(i)`) adalah bagian kode INS, bukan kurung isi.
- Kurung tidak seimbang → `komposisi: null` + `KURUNG_TIDAK_SEIMBANG`.

**B. Judul komponen** (hanya tingkat teratas).
- Pola: 1–4 kata huruf (boleh tanda hubung) diikuti `:`, di awal teks atau setelah titik tingkat teratas. Contoh: `NOODLE:`, `SEASONING POWDER:`.
- Elemen setelahnya menjadi `isi` komponen sampai judul berikutnya atau titik penutup. `tercetak` = judul tanpa `:`.
- Judul bukan huruf kapital semua (mis. `Seasoning powder:`) tetap dikenali → `JUDUL_BUKAN_KAPITAL`.
- Bila teks sudah punya ≥ 1 komponen, elemen tingkat teratas setelah titik yang namanya seluruhnya huruf kapital dan punya kurung isi (mis. `FRIED ONION (contain antioxidant (319))`) → `komponen` + `KOMPONEN_TANPA_TITIK_DUA`.
- `:` di dalam kurung tidak pernah dianggap judul (lihat aturan G).

**C. Pemisah** (berlaku di setiap tingkat, hanya di luar kurung yang lebih dalam).
- `,` dan `;` adalah pemisah. Pengecualian: koma di antara dua digit adalah desimal (`0,5%`).
- ` & ` adalah pemisah.
- Kata ` dan ` / ` and ` (tidak peka huruf besar) adalah pemisah. Bila daftar itu tidak punya `,`/`;` sama sekali (mis. `Vegetable oil and onion`), ini rawan karena bisa saja satu nama bahan → `DAN_SATU_SATUNYA_PEMISAH`.
- `.` di akhir daftar (sebelum judul berikutnya atau akhir teks) adalah penutup, tidak masuk elemen. Titik di tingkat teratas yang bukan penutup komponen dan tidak diikuti judul → pemisah + `TITIK_DI_TENGAH`. Titik di dalam angka (`3.95`) dan pada singkatan `min.`/`maks.` bukan pemisah.
- Elemen kosong (`a,,b`, koma di akhir) dibuang → `ELEMEN_KOSONG`.

**D. Pemisah hilang.**
- Bila setelah kurung penutup atau token persen/kadar masih ada kata baru tanpa pemisah (mis. `Madu (0.2%) Antioksidan (Vitamin C)`), elemen dipisah di situ → `PEMISAH_HILANG`.
- Ini satu-satunya pemisahan tanpa tanda baca, dan selalu diberi peringatan.

**E. Persen.**
- Bentuk dikenal: `60%`, `(3.95%)`, `0,5%`, `min. 5%`, `minimal 5%`, `min 5%`, `≥ 5%`.
- Desimal titik dan koma diterima.
- `min`/`minimal`/`≥` → `kualifier: ">="`; lainnya `"="`.
- Persen boleh berdiri setelah nama atau menjadi satu-satunya isi kurung.
- Bentuk lain (`maks. 2%`, `<2%`, `kurang dari 2%`) → `persen` tidak diisi, teksnya tetap di elemen → `PERSEN_TIDAK_DIKENAL`.
- Dua persen pada satu elemen → yang pertama dipakai → `PERSEN_GANDA`.

**F. INS.**
- Kode: `\d{3,4}[a-z]?` dengan akhiran romawi opsional `(i)`–`(vi)`. Boleh diawali `ins`/`INS` (dengan atau tanpa spasi).
- Kurung yang isinya **tepat satu** kode (`(621)`, `(ins500)`) → `ins` milik elemen itu; elemen menjadi `BTP`.
- Kurung berisi beberapa elemen (`(500(i), 501(i))`, `(621, 631, 627)`) → `isi`. Tiap kode menjadi simpul `BTP` dengan `tercetak` = teks kode.
- `E322` dan sejenisnya tidak diubah menjadi INS → elemen biasa + `KODE_E`.

**G. Kadar dan keterangan.**
- Kadar: `angka + satuan (mg|g|µg|mcg) + "/" + per` setelah nama, mis. `42mg/sachet` → `kadar: { tercetak: "42mg/sachet", nilai: 42, satuan: "mg", per: "sachet" }`. Kadar tidak pernah menjadi bahan. Tanpa `/` tidak dianggap kadar (bisa bagian nama).
- Kurung yang diawali `Kata:` (mis. `(ADI: 50mg/kg berat badan/hari)`) → `keterangan_tercetak`, bukan isi → `KETERANGAN_DALAM_KURUNG` (supaya kurator melihatnya). Ini satu-satunya keterangan yang bisa dikenali dari struktur saja.

**H. Pola "Golongan (nama jenis)" — struktur saja.**
- Nama yang diikuti kurung isi menjadi simpul **berisi** dengan `isi`.
- Kurung diawali `contain`/`contains`/`mengandung`: awalannya dibuang dan sisanya menjadi `isi` → **`KURUNG_MENGANDUNG`**. Pemecah tidak bisa membedakan KS7a (bahan penyusun → anak) dari KS7b (keterangan → `keterangan_tercetak`).
- Simpul berisi menjadi `BTP_kelompok` hanya bila **semua** anaknya `BTP` (berdasarkan INS). Selain itu `majemuk`.
- Pemecah tidak bisa membedakan `Pengatur Keasaman (Asam Sitrat, …)` (BTP_kelompok) dari bahan majemuk tanpa daftar golongan. Karena itu metrik (§10.5) hanya membandingkan **kelas struktur**.
- Daun: ada `ins` → `BTP`; selain itu `bahan`.
- Kurung isi dengan **tepat satu** elemen non-INS (mis. `(palm)`, `(Vitamin C)`) tetap menjadi `isi` → `ISI_SATU_ELEMEN`. Pemecah tidak membedakan KS4 (nama jenis → anak) dari KS6 (keterangan asal → `keterangan_tercetak`). Bila salah, kesalahannya tercatat sebagai `salah_ditandai` (§10.5).
- Lebih dari satu kurung isi pada satu elemen → digabung → `KURUNG_GANDA`.

**I. Teks kotor yang tidak diperbaiki.**
- Kata terpecah (`monosodium, glutamate`): pemecah menghasilkan dua elemen, karena mendeteksinya butuh kamus. Di langkah 4, kamus memeriksa pasangan elemen bersebelahan yang bila digabung cocok dengan frasa kamus → peringatan "mungkin kata terpecah". Pemecah sendiri tidak menggabung.
- Salah ketik, huruf besar/kecil, dan spasi ganda dibiarkan seperti tercetak.

### 10.4 Kode peringatan pemecah

`KURUNG_TIDAK_SEIMBANG`, `JUDUL_BUKAN_KAPITAL`, `KOMPONEN_TANPA_TITIK_DUA`, `DAN_SATU_SATUNYA_PEMISAH`, `TITIK_DI_TENGAH`, `ELEMEN_KOSONG`, `ELEMEN_TANPA_NAMA` (elemen diawali kurung/persen, mis. `Gula, (5%)`; tidak diurai), `PEMISAH_HILANG`, `PERSEN_TIDAK_DIKENAL`, `PERSEN_GANDA`, `KODE_E`, `KETERANGAN_DALAM_KURUNG`, `ISI_SATU_ELEMEN`, `KURUNG_MENGANDUNG`, `KURUNG_GANDA`.

### 10.5 Metrik evaluasi

**Set evaluasi:**
- Produk yang punya `lapis1.komposisi_tercetak` **dan** `lapis2.komposisi` di `contoh_label_asli.v2.json`: 10 produk web, ± 130 simpul setelah koreksi §10.6.
- Kasus FIKTIF dilaporkan **terpisah** (7 simpul).
- Indomie 80 g punya teks tetapi tidak punya kunci: dipecah dan ditampilkan, tidak diberi skor.

**Penyelarasan:**
- Di setiap daftar saudara (mulai dari akar), simpul kunci dan simpul pemecah diselaraskan dengan LCS (longest common subsequence). Kuncinya `tercetak` dengan spasi dinormalkan dan peka huruf besar.
- Anak dari pasangan yang selaras diselaraskan secara rekursif.
- Anak dari simpul kunci yang tidak punya pasangan otomatis dihitung salah.

**Simpul kunci "benar"** bila punya pasangan dan semua field berikut sama:

| Field | Cara membandingkan |
|---|---|
| `tercetak` | sama setelah normalisasi spasi (lewat penyelarasan) |
| kelas struktur | `komponen` / `berisi` (`majemuk`, `BTP_kelompok`) / `tunggal` (`bahan`, `BTP`) |
| `persen` | `nilai` dan `kualifier` sama, atau keduanya kosong |
| `ins` | sama persis, atau keduanya kosong |
| `kadar` | `tercetak`, `nilai`, `satuan`, `per` sama, atau keduanya kosong |

**Tidak dibandingkan:**
- `bahan` vs `BTP` dan `majemuk` vs `BTP_kelompok`: butuh daftar golongan/kamus.
- `golongan`, `nama_jenis`, `kelompok_kamus`, `alergen`, `catatan`, `keterangan_tercetak`, `usulan_kurator`.

`keterangan_tercetak` tidak dibandingkan langsung. Pengaruhnya tetap terasa: bila pemecah menjadikan `(palm)` anak, simpul kunci induknya salah kelas (`tunggal` vs `berisi`).

**Kategori setiap simpul kunci** (tepat satu):

| Kategori | Definisi |
|---|---|
| `benar` | Punya pasangan dan semua field yang dibandingkan sama. |
| `salah_ditandai` | Punya pasangan, ada field yang berbeda, **dan** pemecah memberi peringatan yang `jalur`-nya menunjuk simpul pasangan itu atau induk langsungnya. |
| `salah_diam_diam` | Punya pasangan, ada field yang berbeda, dan tidak ada peringatan seperti di atas. |
| `hilang_ditandai` | Tidak punya pasangan (termasuk anak dari simpul yang hilang), dan ada peringatan yang menunjuk tempatnya: `jalur` peringatan = simpul pemecah pasangan leluhur terdekat yang selaras, **atau** `posisi` peringatan beririsan dengan letak `tercetak` kunci di teks. Letak dicari sebagai kemunculan pertama di dalam `segmen` leluhur itu, atau di seluruh teks bila tidak ada leluhur yang selaras. |
| `hilang_tanpa_peringatan` | Tidak punya pasangan dan tidak ada peringatan seperti di atas. |

**diam_diam** = `salah_diam_diam` + `hilang_tanpa_peringatan`.

**Simpul tambahan** (ada di hasil pemecah, tidak berpasangan dengan kunci; termasuk anaknya) dilaporkan terpisah dan **belum masuk gate**:
- `tambahan_ditandai`: ada peringatan dengan `jalur` = simpul itu atau induk langsungnya.
- `tambahan_diam_diam`: tidak ada peringatan seperti itu.

Peringatan tingkat teks (`jalur: null`, mis. `KURUNG_TIDAK_SEIMBANG`) tidak membuat simpul mana pun menjadi `ditandai`.

**Skor yang dilaporkan:**
1. **Akurasi persis per bahan (micro)** = `benar` ÷ semua simpul kunci. Pada 10 produk web ini angka **set pengembangan**, bukan angka gate. Gate diukur dengan rumus yang sama pada **set tertahan** (§10.7).
1b. **Proporsi tiap kategori** (`benar`, `salah_ditandai`, `salah_diam_diam`, `hilang_ditandai`, `hilang_tanpa_peringatan`) dan **diam_diam** ÷ semua simpul kunci. Simpul tambahan dilaporkan sebagai jumlah.
2. **Akurasi per produk** = benar ÷ simpul kunci produk itu, ditambah rata-ratanya (macro). Macro dilaporkan karena Indomie 85 g sendiri ± 40% dari semua simpul.
3. **Presisi** = simpul pemecah yang berpasangan dan benar ÷ semua simpul pemecah. Menangkap pemecahan berlebih.
4. **Validitas posisi** = simpul dengan `teks.slice(awal, akhir) === tercetak`. **Harus 100%**; bila tidak, itu bug.
5. Jumlah peringatan per kode.
6. **Daftar kesalahan** per simpul: jalur, alasan (`tidak ditemukan`, `kelas`, `persen`, `ins`, `kadar`), dan simpul tambahan dari pemecah.

**Batasan metrik:**
- Aturan §10.3 disusun setelah melihat ke-10 teks ini, jadi skor set pengembangan **lebih tinggi daripada kinerja pada label baru**. Laporan set ini selalu berjudul "SET PENGEMBANGAN — bukan angka gate".
- Kunci jawaban set pengembangan berasal dari data web yang belum diverifikasi.

### 10.6 Konvensi struktur kunci jawaban (KS) dan koreksi

Aturan berikut khusus untuk **menulis kunci jawaban** (`lapis2.komposisi` hasil kurasi). Berbeda dengan pemecah, kurator boleh memakai pengetahuannya: tahu bahwa "Antioksidan" adalah golongan BTP, membaca arti kata, dan sebagainya. Struktur yang dihasilkan harus sama untuk teks yang strukturnya sama.

| Kode | Aturan |
|---|---|
| **KS1** | `tercetak` = nama elemen saja: tanpa persen, kadar, dan kurung yang diurai menjadi struktur. Elemen yang seluruhnya kode INS memakai kode itu sebagai `tercetak` (`500(i)`). |
| **KS2** | Nama + kurung berisi **tepat satu kode INS** (dengan/tanpa awalan `ins`) → satu simpul `BTP`, `ins` = kode tanpa awalan, tanpa `isi`. Contoh: `antioxidant (319)`, `soy lecithin (ins322)`. |
| **KS3** | Nama + kurung `( )` atau `[ ]` berisi **≥ 2 elemen** → simpul berisi dengan `isi` = elemen-elemen itu, urut seperti tercetak. |
| **KS4** | **Golongan BTP** + kurung berisi **satu nama tanpa INS** → `BTP_kelompok` (`golongan` diisi) dengan **satu anak** `BTP`; `nama_jenis` di anak. Contoh: `Antioksidan (Asam Askorbat)`. |
| **KS5** | **Golongan BTP** + kurung berisi **beberapa nama/kode** → `BTP_kelompok` dengan anak `BTP` per elemen. Contoh: `Pengatur Keasaman (Asam Sitrat, Natrium Sitrat)`. |
| **KS6** | Nama + kurung berisi **satu kata/frasa keterangan asal atau jenis yang bukan bahan penyusun** (mis. `(palm)`) → `keterangan_tercetak` = isi kurung persis. Bukan anak. *(Diubah 2026-11-07: kunci mengikuti arti, bukan bentuk kurung.)* |
| **KS7a** | `(contain/contains/mengandung X)` yang menyebut **bahan penyusun di dalam bahan itu** → X menjadi `isi`; kata awalan tidak masuk `tercetak` anak. Induknya `majemuk`, atau `komponen` bila induk komponen. Contoh: `synthetic chicken flavor (contain flavor enhancer (631, 627))`, `FRIED ONION (contain antioxidant (319))`. |
| **KS7b** | `(contain/contains/mengandung X)` yang **menjelaskan bahan itu sendiri atau alergennya** → `keterangan_tercetak` = isi kurung persis (termasuk kata awalan). Contoh: `Sodium Caseinate (contain milk protein)`. |
| **KS8** | Kurung diawali `Kata:` (mis. `(ADI: …)`) → `keterangan_tercetak` (teks persis), bukan `isi`. |
| **KS9** | Persen (`60%`, `(3.95%)`, `min. 5%`) → field `persen` milik elemen itu, tidak masuk `tercetak`. |
| **KS10** | Kadar `angka satuan/per` → field `kadar`, tidak masuk `tercetak`. |
| **KS11** | Judul `NAMA:` → `komponen` (`tercetak` tanpa `:`). Di teks yang punya komponen, elemen tingkat teratas berhuruf kapital semua dengan kurung isi (`FRIED ONION (…)`) juga `komponen`. |
| **KS12** | `,` `;` `&` `dan`/`and`, dan pemisah yang hilang (`Madu (0.2%) Antioksidan`) memisahkan elemen sesuai arti label. |
| **KS13** | Golongan BTP tanpa kurung (`thickener`, `Emulsifier`) → satu simpul `BTP` dengan `golongan`, tanpa `isi`. |

**Koreksi yang diterapkan** (tabel `KOREKSI_KUNCI` di `tools/konversi_contoh_v2.js`; dicatat juga di `koreksi_kunci` dalam v2):

| Kode | Entri | Kunci lama | Kunci baru | Aturan |
|---|---|---|---|---|
| K1 | Indomie 85 g › NOODLE | `antioxidant (319)` (BTP, ins 319) | `antioxidant` (BTP, ins 319) | KS1, KS2 |
| K1 | Indomie 85 g › FRIED ONION | `antioxidant (319)` | `antioxidant` | KS1, KS2 |
| K2 | Indomie 85 g › NOODLE | `colouring (102)` | `colouring` | KS1, KS2 |
| K3 | Indomie 85 g › SEASONING POWDER | `flavor enhancer (621)` | `flavor enhancer` | KS1, KS2 |
| K4 | Oreo | `sodium bicarbonate (ins500)` | `sodium bicarbonate` (ins 500) | KS1, KS2 |
| K4 | Oreo | `ammonium bicarbonate (ins503)` | `ammonium bicarbonate` (ins 503) | KS1, KS2 |
| K4 | Oreo | `soy lecithin (ins322)` | `soy lecithin` (ins 322) | KS1, KS2 |
| K5 | Oreo | `non-hydrogenated vegetable oil (palm)` (bahan) | `non-hydrogenated vegetable oil` (bahan), `keterangan_tercetak: "palm"`; `catatan` tetap | KS1, KS6 |
| K6 | NU Green Tea | `Antioksidan (Vitamin C)` (BTP, nama_jenis vitamin c) | `Antioksidan` (BTP_kelompok, golongan antioksidan) › `Vitamin C` (BTP, nama_jenis vitamin c) | KS1, KS4 |
| K7 | Luwak › Krimer | `Sodium Caseinate (contain milk protein)` (bahan) | `Sodium Caseinate` (bahan), `keterangan_tercetak: "contain milk protein"`; `alergen`/`kelompok_kamus`/`catatan` tetap | KS1, KS7b |
| K8 | Tropicana Slim | `pemanis aspartam` (tanpa keterangan) | `pemanis aspartam`, `keterangan_tercetak: "ADI: 50mg/kg berat badan/hari"`; `kadar` dan `catatan` tetap | KS8 |

**Kunci yang tidak dikoreksi:**
- Pola KS7a di Indomie (`synthetic chicken flavor`, `FRIED ONION`) sudah sesuai.
- Pola KS4/KS5 di Fruit Tea sudah sesuai.

**Kasus yang tidak tercakup aturan KS:** tidak ada.
- Pemindaian semua simpul kunci yang `tercetak`-nya memuat kurung, persen, titik dua, atau angka hanya menemukan K1–K7, plus `500(i)`/`501(i)`/`452(i)`. Tiga yang terakhir sudah sesuai KS1.
- Test `contoh label asli v2: kunci mengikuti konvensi KS1` menjaga agar tidak muncul lagi.

### 10.6b Hasil set pengembangan B2 (2026-11-07) — **SET PENGEMBANGAN, bukan angka gate**

Perintah: `node tools/evaluasi_pemecah.js`. Ringkasan: 10 produk web, 126 simpul kunci.

| | Hasil |
|---|---|
| benar | 124 |
| salah_ditandai | 2 |
| salah_diam_diam / hilang_tanpa_peringatan | 0 / 0 |
| akurasi persis micro / macro | 98,4% / 98,1% |
| diam_diam | 0,0% |
| presisi | 96,9% |
| tambahan | 2, semuanya ditandai |
| validitas posisi | 100% |

Dua kesalahan yang tersisa adalah kasus yang memang dirancang untuk tidak dibedakan pemecah. Keduanya ditandai:
- Luwak `Sodium Caseinate (contain milk protein)` (KS7b, `KURUNG_MENGANDUNG`);
- Oreo `non-hydrogenated vegetable oil (palm)` (KS6, `ISI_SATU_ELEMEN`).

FIKTIF: 6/7 benar. Kesalahan pada `susu bubuk (mengandung laktosa)` (KS7b) ditandai.

Angka ini optimis karena aturan disusun setelah melihat teks yang sama (§10.5).

### 10.7 Prosedur set uji tertahan (gate)

Disetujui David 2026-11-07.
1. **10 produk web** (`contoh_label_asli.v2.json`) = **set pengembangan**. Skornya dilaporkan dengan judul "SET PENGEMBANGAN — bukan angka gate". FIKTIF dilaporkan terpisah.
2. Sebelum label fisik dimasukkan ke repo, David **commit lalu memberi tag `pemecah-beku-v1`**. Pemecah yang dinilai adalah versi pada tag itu.
3. **Kunci jawaban label fisik dibuat lebih dulu** (mengikuti KS1–KS13), sebelum pemecah dijalankan pada teks label itu.
4. Pemecah **dijalankan sekali** pada set tertahan. Hasilnya dilaporkan **apa adanya**, termasuk kegagalan.
5. **Gate diukur pada set tertahan, dan kedua syarat harus terpenuhi:**
   - akurasi persis (`benar` ÷ simpul kunci, micro) **≥ 90%**;
   - **diam_diam** (`salah_diam_diam` + `hilang_tanpa_peringatan`) **≤ 2%** simpul kunci.

   Simpul tambahan dilaporkan, tetapi belum masuk gate.
6. Perbaikan setelah itu menjadi versi pemecah baru. Skor set tertahan lama tidak ditimpa. Set tertahan berikutnya harus label baru yang belum pernah dilihat.


## 11. Kamus "nama lain" (`ingredient-dictionary.js`, langkah 4)

- Kelompok: `gula`, `karbohidrat_cepat_cerna`, `poliol`, `pemanis_buatan`, `natrium`, `lemak_trans`, plus turunan alergen (kode §5.3). Frasa bahasa Indonesia dan Inggris.
- **Semua entri `status: "belum_ditinjau"`, `sumber: null`**, karena belum ada peninjau gizi dan belum ada sumber primer. Penjelasan pendek dan netral. Test menolak kata penilaian ("sehat", "berbahaya", …).
- Pencocokan **frasa terpanjang** pada token kata. Contoh: `sirup jagung tinggi fruktosa` adalah satu entri, bukan `sirup jagung` + `fruktosa`.
- **Frasa penghalang** mencegah salah cocok: `non-hydrogenated`, `susu kedelai` (→ kedelai, bukan susu), `krimer nabati`, `susu kelapa`.
- Memindai `tercetak`, **`keterangan_tercetak`** (sumber `keterangan`), dan kode INS. Tabel INS hanya memuat kode yang namanya jelas: senyawa natrium, sulfit, pemanis buatan, poliol.
- Tanda **ragu** (peringatan `KAMUS_RAGU`, tidak dimasukkan ke daftar "jelas"):
  - nama bahan di dalam perisa (`Perisa sintetik madu`);
  - konsentrat buah;
  - ekstrak malt;
  - dekstrin;
  - `terhidrogenasi` tanpa "sebagian";
  - sulfit (kewajiban label bergantung kadar).
- `KATA_TERPECAH`: dua elemen bersebelahan yang bila digabung tepat sama dengan satu frasa kamus (mis. `monosodium` + `glutamate`).
- Kotak "Jenis gula yang ditemukan" (`jenisGula`) menggabungkan:
  - `kelompok_kamus` hasil kurasi (sumber `kurasi`);
  - temuan kamus (sumber `kamus`, belum ditinjau). Laktosa yang hanya disebut sebagai keterangan tetap tampil, bertanda "disebut sebagai keterangan".
- Recall terhadap kunci kurasi v2: semua kelompok dan alergen ditemukan (diuji).

---

## Lampiran A — Contoh pemetaan

Hasil lengkap ke-16 entri ada di `data/contoh_label_asli/contoh_label_asli.v2.json`. Berkas itu dibuat ulang dengan `node tools/konversi_contoh_v2.js`. Potongan di bawah menunjukkan bagian yang paling penting.

### A.1 Indomie Mi Goreng 85 g (`real-indomie-mi-goreng-85g`) — potongan
```json
{
  "lapis1": {
    "bahasa": "en",
    "komposisi_tercetak": "NOODLE: Wheat flour, vegetable oil, tapioca starch, acidity regulator (500(i), 501(i)), … FRIED ONION (contain antioxidant (319)).",
    "pernyataan_alergen": "CONTAINS: Gluten, egg, dairy, soybean, sulphite, celery and sesame.",
    "dapat_mengandung": "May Contain: Peanuts, crustacean, fish, tree nuts and mustard.",
    "peringatan_tercetak": null
  },
  "lapis2": {
    "komposisi": [
      { "tercetak": "NOODLE", "jenis": "komponen", "isi": [
        { "tercetak": "Wheat flour", "jenis": "bahan", "alergen": ["gluten"], "usulan_kurator": ["alergen"] },
        { "tercetak": "acidity regulator", "jenis": "BTP_kelompok", "golongan": "pengatur keasaman", "isi": [
          { "tercetak": "500(i)", "jenis": "BTP", "ins": "500(i)", "catatan": "natrium karbonat" },
          { "tercetak": "501(i)", "jenis": "BTP", "ins": "501(i)", "catatan": "kalium karbonat" } ] }
      ] },
      { "tercetak": "SEASONING POWDER", "jenis": "komponen", "isi": [
        { "tercetak": "synthetic chicken flavor", "jenis": "majemuk", "isi": [
          { "tercetak": "flavor enhancer", "jenis": "BTP_kelompok", "golongan": "penguat rasa", "isi": [
            { "tercetak": "631", "jenis": "BTP", "ins": "631", "kelompok_kamus": ["natrium"] },
            { "tercetak": "627", "jenis": "BTP", "ins": "627", "kelompok_kamus": ["natrium"] } ] } ] }
      ] }
    ],
    "alergen": {
      "mengandung": ["gluten", "telur", "susu", "kedelai", "sulfit", "seledri", "wijen"],
      "dapat_mengandung": ["kacang_tanah", "krustase", "ikan", "kacang_pohon", "mustard"],
      "usulan_kurator": ["mengandung", "dapat_mengandung"]
    },
    "tag_peringatan": null
  },
  "gizi": [{
    "basis": "per_sajian", "kondisi": "tidak_disebut",
    "takaran_saji": { "nilai": 85, "satuan": "g" },
    "sajian_per_kemasan": { "nilai": 1, "kira_kira": false },
    "nilai": { "energy": { "nilai": 400, "satuan": "kkal", "kualifier": "=" }, "salt": { "nilai": 2.172, "satuan": "g", "kualifier": "=" }, "sodium": { "nilai": 338, "satuan": "mg", "kualifier": "=" } }
  }]
}
```
Hasil validator: 0 galat, 7 peringatan:
- bahasa `en`;
- 5 usulan kurator alergen;
- kondisi `tidak_disebut`.

Selisih garam vs natrium ditangkap cek konsistensi, bukan validator skema.

### A.2 Lotte Koala March Strawberry 37 g — potongan lapis 2
```json
[
  { "tercetak": "Tepung terigu", "jenis": "bahan", "alergen": ["gluten"], "usulan_kurator": ["alergen"] },
  { "tercetak": "Campuran krim stroberi", "jenis": "majemuk", "persen": { "nilai": 60, "kualifier": "=" }, "isi": [
    { "tercetak": "gula", "jenis": "bahan", "kelompok_kamus": ["gula"] },
    { "tercetak": "laktosa", "jenis": "bahan", "kelompok_kamus": ["gula"], "alergen": ["susu"], "catatan": "gula susu", "usulan_kurator": ["alergen"] } ] },
  { "tercetak": "Pengembang", "jenis": "BTP_kelompok", "golongan": "pengembang", "isi": [
    { "tercetak": "amonium bikarbonat", "jenis": "BTP" },
    { "tercetak": "natrium bikarbonat", "jenis": "BTP", "kelompok_kamus": ["natrium"] } ] }
]
```
`gizi: null` sah (tabel gizi belum ada); UI menampilkan "data gizi belum tersedia", bukan nol. Hasil validator: 0 galat, 4 peringatan (semuanya usulan kurator alergen).

### A.3 Energen Sereal Instan — potongan
```json
{
  "varian": null,
  "isi_bersih": null,
  "lapis1": { "bahasa": "id", "komposisi_tercetak": null, "pernyataan_alergen": null, "dapat_mengandung": null, "peringatan_tercetak": null },
  "teks_bukan_label": { "komposisi": "Oat, Ekstrak Malt, Telur, … (daftar dari artikel, urutan BUKAN urutan label)", "asal": "artikel kesehatan" },
  "lapis2": null,
  "gizi": [{
    "basis": "per_sajian", "kondisi": "tidak_disebut",
    "takaran_saji": { "nilai": 35, "satuan": "g" }, "sajian_per_kemasan": null,
    "nilai": {
      "satFat": { "nilai": 3, "satuan": "g", "kualifier": "=", "akg": { "nilai": 16, "kualifier": "=" } },
      "sodium": { "nilai": 210, "satuan": "mg", "kualifier": "=", "akg": { "nilai": 14, "kualifier": "=" } }
    },
    "nutrien_tambahan": [{ "nama_tercetak": "Vitamin A", "nilai": null, "satuan": null, "kualifier": null, "akg": { "nilai": 55, "kualifier": "=" } }],
    "usulan_kurator": ["nutrien_tambahan"],
    "acuan_akg_tercetak": "% AKG berdasarkan kebutuhan energi 2150 kkal.",
    "acuan_akg_kkal": 2150
  }]
}
```
`nama_tercetak` vitamin dibuat dari kunci lama (`vitA` → "Vitamin A"), jadi ditandai usulan. Hasil validator: 0 galat, 3 peringatan:
- isi bersih `null`;
- usulan `nutrien_tambahan`;
- kondisi `tidak_disebut`.

### A.4 FIKTIF — minuman serbuk (`tests/fixtures/katalog_fiktif.json`)
**Data rekaan untuk unit test, bukan produk nyata.** Yang dicakup kasus ini:
- maltodekstrin sebagai `karbohidrat_cepat_cerna`;
- "susu bubuk min. 5%" → `persen: { nilai: 5, kualifier: ">=" }`;
- dua tabel gizi:
  - per sajian `setelah_disajikan` + `penyajian_tercetak`, dengan "<1 g" pada lemak dan protein, "<1%" AKG, lemak jenuh "0 g" tercetak, dan "sekitar 10 sajian" (`kira_kira: true`);
  - per 100 g `sebagaimana_dijual`;
- `peringatan_tercetak: []` (sudah dicek, tidak ada).

Hasil validator: 0 galat, 0 peringatan. Varian rusak dibuat di `tests/catalog-schema.test.js`.

---

## Lampiran B — Perubahan dari `contoh_label_asli.json` (v0.1) ke `.v2.json`

File lama tidak diubah (masih dipakai `cek_konsistensi.js`). Konversi: `tools/konversi_contoh_v2.js`.

| # | Lama | Baru | Catatan |
|---:|---|---|---|
| 1 | `lapis2_kunci_jawaban` | `lapis2.komposisi` | Di test tetap dipakai sebagai kunci jawaban pemecah. |
| 2 | — | `lapis2.alergen` | Kode dari teks `pernyataan_alergen`/`dapat_mengandung`, ditandai `usulan_kurator`. |
| 3 | `alergen: true` (10 simpul) | `alergen: ["gluten"]` dst. + `usulan_kurator: ["alergen"]` | Usulan dari kata kunci (terigu/wheat → gluten, laktosa/caseinate → susu, soy → kedelai, sesame → wijen). |
| 4 | `kelompok_kamus: "gula"` | `["gula"]` | Selalu array. |
| 5 | `persen: 60` | `persen: { nilai: 60, kualifier: "=" }` | 4 simpul. |
| 6 | `kadar: "42 mg/sachet"` | `{ tercetak: "42mg/sachet", nilai: 42, satuan: "mg", per: "sachet" }` | `tercetak` disamakan dengan teks label (tanpa spasi). |
| 7 | `nama_jenis`, `golongan` campuran huruf | huruf kecil | |
| 8 | `gizi` objek + `basis` teks bebas | `gizi: [tabel]` + `basis` kode + `kondisi: "tidak_disebut"` | Kondisi tidak ditebak. Luwak → `tidak_jelas`. |
| 9 | `gizi.akg_tercetak` + `catatan_akg` | `nilai.<kunci>.akg`, `nutrien_tambahan[].akg` (usulan), `acuan_akg_tercetak`, `acuan_akg_kkal` | |
| 10 | `salt_off`, `addedSugar_off` | `salt`, `addedSugar` | Asal OFF tercatat di `sumber`. |
| 11 | `kualifier` pada `isi_bersih`/`takaran_saji` | dihapus | |
| 12 | `sumber[].jenis` teks bebas | kode + `keterangan` | |
| 13 | `varian` `"(tidak disebut)"`, `"(versi 80 g)"`, `"-"` | `null` + baris di `catatan_kualitas` | Energen, Indomie 80 g, Aqua. |
| 14 | `komposisi_versi_sumber`, `peringatan_versi_toko`, alergen bertanda "(versi sumber)" | `teks_bukan_label` | Oreo: teks alergen dari OFF dikeluarkan dari lapis 1. |
| 15 | `peringatan_tercetak: []` | `null` | Belum ada yang dicek ke kemasan. |
| 16 | `status_semua` (akar) | `verifikasi` per produk + `versi_label` | Semua `belum_diverifikasi`. |

Pemetaan katalog v0.4.0 (`brand`, `packageSize`, `nutrients`, …) dikerjakan di langkah 5 (migrasi).

## Lampiran C — Belum ditangani

- Status verifikasi per bagian (komposisi vs gizi): saat ini satu status per produk.
- Bukti per nilai (potongan foto per angka): direncanakan v0.6.
- Cetak tebal alergen di daftar bahan (PerBPOM 31/2018 Pasal 51): tidak disimpan.
- Persen bahan dengan kualifier selain `=`/`>=` (mis. "kurang dari 2%"): belum ada contoh.

## Lampiran D — Tugas terbuka

1. Cek PerBPOM 6/2024 (perubahan kedua PerBPOM 31/2018): apakah Pasal 49 (alergen) atau Pasal 9 (peringatan) berubah.
2. Buka teks peraturan BTP yang berlaku (PerBPOM 11/2019 atau penggantinya) dan cocokkan daftar golongan §5.5.
3. David memeriksa semua field bertanda `usulan_kurator` di `contoh_label_asli.v2.json`.
