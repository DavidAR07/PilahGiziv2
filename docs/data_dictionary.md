# Kamus data — skema katalog PilahGizi v2 (v0.5.0)

Status: **RANCANGAN, menunggu persetujuan David** (2026-11-07). Belum ada kode yang memakai skema ini.

Prinsip yang dipegang skema ini (brief §2, §6):
- **Lapis 1 = teks persis label** dan menjadi sumber kebenaran. Lapis 2 = struktur hasil kurasi, boleh salah, selalu bisa dicek ulang ke lapis 1.
- **Data kosong = `null`, tidak pernah `0`.** `0` hanya boleh bila label mencetak "0".
- Nilai bertanda `<` (mis. "<1 g") disimpan sebagai batas atas, bukan dibulatkan menjadi angka pasti.
- Teks yang **bukan dari label** (artikel, deskripsi toko) tidak boleh masuk lapis 1.
- Validator mengembalikan dua tingkat masalah: **galat** (data tidak boleh dipakai) dan **peringatan** (boleh dipakai, perlu dicek).

Konvensi nama: nama field berbahasa Indonesia `snake_case`, mengikuti `data/contoh_label_asli/`. Pengecualian: kunci nutrien (`energy`, `sugar`, …) dan `visualGroup` tetap seperti v0.4.0 karena dipakai `nutrition.js` dan `app.js`.

Notasi kolom **Wajib**: W = field harus ada; O = boleh tidak ada. Kolom **Null**: apakah nilai `null` diizinkan dan artinya.

---

## 1. Berkas katalog (akar)

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `format` | string | W | tidak | `"pilahgizi-katalog"` | Harus persis. Galat bila lain. |
| `versi_skema` | integer | W | tidak | `2` | v0.4.0 dianggap versi 1 (tanpa field ini). Galat bila bukan 2. |
| `versi_katalog` | string | W | tidak | `"2026-11-07.1"` | Dinaikkan setiap katalog berubah. Disalin ke catatan konsumsi (brief §6.3, §7.4). |
| `produk` | array<Produk> | W | tidak | `[…]` | `id` unik di seluruh array (galat bila ganda). |

## 2. Produk — identitas

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `id` | string | W | tidak | `"real-koala-march-strawberry-37g"` | Pola `^[a-z0-9]+(-[a-z0-9]+)*$`. Unik. Satu `id` = satu kombinasi merek+nama+varian+isi bersih. |
| `merek` | string | W | tidak | `"Lotte"` | Tidak kosong. |
| `nama` | string | W | tidak | `"Koala March"` | Tidak kosong. |
| `varian` | string | W | ya = label tidak menyebut varian | `"Strawberry"` | Jangan menulis teks pengganti seperti "(tidak disebut)"; pakai `null`. |
| `kategori` | string | W | tidak | `"Makanan"` | Daftar dikenal: `Makanan`, `Minuman`. Nilai lain → peringatan (bukan galat), agar kategori baru bisa ditambah dengan sadar. |
| `isi_bersih` | Takaran | W | ya = belum diketahui | `{ "nilai": 37, "satuan": "g" }` | `nilai` > 0; `satuan` ∈ `g`, `ml`. `null` → peringatan: perhitungan per kemasan tidak bisa dilakukan. |
| `visualGroup` | string | O | ya = tidak punya kembaran visual | `"ultra-milk-coklat"` | Pola sama dengan `id`. Produk dengan nilai sama dianggap tidak bisa dibedakan secara visual → pengguna wajib memilih ukuran (brief §4 tahap 5). Peringatan bila hanya satu produk memakai grup itu. |
| `barcode` | string | O | ya | `"089686010947"` | Hanya digit, panjang 8, 12, 13, atau 14. Lain → peringatan. Belum dipakai untuk pengenalan (keputusan barcode masih terbuka). |
| `nomor_bpom` | string | O | ya | `"MD 468310053014"` | Disimpan seperti tercetak. Pola `^(MD|ML|SP|PIRT|P-IRT)\b` → bila tidak cocok, peringatan. |

**Takaran** (dipakai `isi_bersih` dan `gizi.takaran_saji`): `{ nilai: number > 0, satuan: "g" | "ml", tercetak?: string|null }`. `tercetak` menyimpan ukuran rumah tangga seperti `"1 bungkus (85 g)"`. Galat bila `nilai` ≤ 0 atau satuan lain. Isi bersih tidak memakai kualifier; field `kualifier: "="` di data contoh dibuang.

## 3. Lapis 1 — teks persis label (`lapis1`)

Wajib ada sebagai objek. Semua teks disalin **kata per kata**, termasuk huruf besar, tanda baca, dan salah ketik di label.

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `bahasa` | string | W | tidak | `"id"` | Kode ISO 639-1 (`id`, `en`, …). Bukan `id` → peringatan "label versi ekspor/asing". |
| `komposisi_tercetak` | string | W | ya = teks label belum ada | `"Tepung terigu, Campuran krim stroberi 60% (…)"` | String kosong `""` → galat (pakai `null`). Kurung `( )` dan `[ ]` harus seimbang → bila tidak, peringatan. |
| `pernyataan_alergen` | string | W | ya = belum diketahui | `"Mengandung alergen berupa gandum (gluten), susu, dan kedelai;"` | Teks persis. |
| `dapat_mengandung` | string | W | ya = belum diketahui | `"dapat mengandung jejak kacang pohon, telur, dan jelai (barley)."` | Teks persis. |
| `peringatan_tercetak` | array<string> | W | ya = belum diketahui | `["Mengandung pemanis buatan aspartam. …"]` | `[]` = **label sudah dicek dan tidak memuat peringatan**. `null` = belum dicek. Tiap elemen tidak kosong. |
| `nutri_level` | string | O | ya = tidak tercetak | `"B"` | ∈ `A`–`D`. Hanya bila logo tercetak di label; tidak pernah dihitung sendiri (aturan inti 6). |

## 4. Teks bukan dari label (`teks_bukan_label`)

Opsional. Untuk teks dari artikel atau deskripsi toko yang **tidak boleh** diperlakukan sebagai label. Tidak dipakai pemecah, kamus, maupun UI pengguna.

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `komposisi` | string | O | ya | `"Oat, Ekstrak Malt, Telur, …"` | — |
| `peringatan` | string | O | ya | `"Perhatian: tidak cocok untuk penderita fenilketonurik, efek laktasi, …"` | — |
| `asal` | string | W bila objek ada | tidak | `"deskripsi toko daring"` | Menjelaskan dari mana teks berasal. |

## 5. Lapis 2 — struktur dikurasi (`lapis2`)

Objek atau `null` (= belum dikurasi). Bila `lapis1.komposisi_tercetak` `null`, maka `lapis2.komposisi` harus `null` (galat bila tidak: struktur tanpa teks sumber).

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `komposisi` | array<Bahan> | W | ya = belum dipecah | lihat §5.1 | Urutan array = urutan di label. |
| `alergen` | objek | W | ya = belum dikurasi | `{ "mengandung": ["gluten","susu","kedelai"], "dapat_mengandung": ["kacang_pohon","telur","gluten"] }` | Kode dari §5.3. Tiap daftar boleh `null` bila teks lapis 1-nya `null`. |
| `tag_peringatan` | array<string> | W | ya = belum dikurasi | `["pemanis_buatan","fenilalanin","laksatif_poliol"]` | Kode dari §5.4. Galat bila ada tag tetapi `lapis1.peringatan_tercetak` kosong/`null` (tag harus bersumber dari teks label). |

### 5.1 Bahan (simpul bertingkat)

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `tercetak` | string | W | tidak | `"Campuran krim stroberi"` | Potongan teks dari lapis 1 tanpa isi kurung dan tanpa persen. Harus ditemukan di `komposisi_tercetak` (perbandingan dengan spasi dinormalkan, peka huruf besar) → bila tidak, peringatan. |
| `jenis` | string | W | tidak | `"majemuk"` | ∈ `bahan`, `majemuk`, `komponen`, `BTP`, `BTP_kelompok` (lihat §5.2). |
| `isi` | array<Bahan> | lihat aturan | tidak | `[…]` | **Wajib dan tidak kosong** untuk `majemuk`, `komponen`, `BTP_kelompok`. **Dilarang** untuk `bahan`. Untuk `BTP` hanya boleh bila label memang merinci (jarang) → peringatan. |
| `persen` | number | O | ya | `60` | 0 < persen ≤ 100, seperti tercetak (QUID). Jumlah persen pada satu tingkat > 100 → galat. |
| `golongan` | string | lihat aturan | ya | `"pengembang"` | **Wajib** untuk `BTP_kelompok`. Untuk `BTP` wajib kecuali berada langsung di dalam `BTP_kelompok` (mewarisi golongan induk). Huruf kecil. Golongan di luar daftar §5.5 → peringatan. |
| `nama_jenis` | string | O | ya | `"aspartam"` | Nama jenis BTP, huruf kecil, diambil dari teks label. Bukan nama hasil tebakan dari INS. |
| `ins` | string | O | ya | `"500(i)"` | Pola `^\d{3,4}[a-z]?(\((i|ii|iii|iv|v|vi)\))?$`. Tidak cocok → galat. |
| `kadar` | objek | O | ya | `{ "tercetak": "42mg/sachet", "nilai": 42, "satuan": "mg", "per": "sachet" }` | `tercetak` wajib (teks persis). `nilai` ≥ 0, `satuan` ∈ `mg`, `g`, `µg`, `%`; `per` teks bebas atau `null`. |
| `alergen` | array<string> | O | ya | `["gluten"]` | Kode §5.3. Menandai bahan sebagai sumber alergen. |
| `kelompok_kamus` | array<string> | O | ya | `["gula"]` | Kode §5.6. Selalu array, walau satu nilai. |
| `catatan` | string | O | ya | `"natrium karbonat"` | Catatan kurator, **bukan teks label**. Tidak pernah ditampilkan sebagai kutipan label. |

Field lain pada simpul → peringatan "field tidak dikenal" (menangkap salah ketik).

### 5.2 Arti `jenis`

| Nilai | Arti | Contoh tercetak |
|---|---|---|
| `komponen` | Bagian produk dengan komposisi sendiri (label menulis `NAMA:` atau `NAMA (…)` untuk bagian kemasan) | `NOODLE: …`, `SEASONING POWDER: …` |
| `majemuk` | Bahan yang tersusun dari beberapa bahan, dirinci dalam kurung | `Campuran krim stroberi 60% (minyak nabati, gula, …)` |
| `bahan` | Bahan tunggal | `Garam` |
| `BTP_kelompok` | Golongan BTP diikuti beberapa jenis/INS dalam kurung | `Pengembang (amonium bikarbonat, natrium bikarbonat)` |
| `BTP` | Satu BTP | `antioxidant (319)`, `pemanis aspartam` |

### 5.3 Kode alergen

`gluten`, `krustasea`, `telur`, `ikan`, `kacang_tanah`, `kedelai`, `susu`, `kacang_pohon`, `sulfit`, `wijen`, `seledri`, `mustard`, `lupin`, `moluska`.

Delapan kelompok pertama + sulfit mengikuti daftar alergen pada pelabelan pangan olahan BPOM; empat terakhir muncul di label ekspor (contoh Indomie 85 g). **Daftar ini perlu dicocokkan ulang dengan teks Peraturan BPOM tentang label pangan olahan sebelum dipakai di UI**; saya belum memeriksa teks peraturannya langsung. Kode di luar daftar → galat. "Jelai (barley)" dipetakan ke `gluten`.

### 5.4 Kode tag peringatan

| Kode | Dipakai bila label memuat peringatan tentang… |
|---|---|
| `pemanis_buatan` | kandungan pemanis buatan |
| `fenilalanin` | fenilalanin / tidak cocok untuk penderita fenilketonuria |
| `laksatif_poliol` | efek laksatif/pencahar bila dikonsumsi berlebihan |
| `alkohol` | kandungan alkohol |
| `kafein` | kandungan kafein |
| `tidak_untuk_bayi` | tidak untuk bayi / anak usia tertentu |
| `lainnya` | peringatan lain (wajib ada `catatan_kualitas` yang menjelaskan) |

Tag hanya menyatakan **jenis** peringatan. Teks yang ditampilkan ke pengguna selalu dari `lapis1.peringatan_tercetak`.

### 5.5 Golongan BTP yang dikenal (untuk peringatan, bukan galat)

`antibuih`, `antikempal`, `antioksidan`, `bahan pengkarbonasi`, `bahan pelapis`, `garam pengemulsi`, `gas untuk kemasan`, `humektan`, `pembawa`, `pembentuk gel`, `pembuih`, `pemanis`, `pemanis alami`, `pemanis buatan`, `pengatur keasaman`, `pengawet`, `pengembang`, `pengemulsi`, `pengental`, `pengeras`, `penguat rasa`, `peningkat volume`, `penstabil`, `peretensi warna`, `perisa`, `perlakuan tepung`, `pewarna`, `pewarna alami`, `pewarna sintetis`, `propelan`, `sekuestran`.

Disusun dari ingatan atas golongan BTP pada peraturan BPOM tentang bahan tambahan pangan; **harus dicek ke teks peraturan** sebelum dianggap final. Karena itu golongan di luar daftar hanya menghasilkan peringatan.

### 5.6 Kode `kelompok_kamus`

`gula`, `karbohidrat_cepat_cerna` (bukan gula, mis. maltodekstrin), `poliol`, `pemanis_buatan`, `natrium`, `lemak_trans`. Kode lain → galat. Isinya akan diusulkan otomatis oleh kamus "nama lain" (langkah 4) dan dikonfirmasi kurator; nilai di lapis 2 adalah hasil kurasi.

## 6. Gizi (`gizi`)

Objek atau `null` (= tabel gizi belum ada). Satu objek = satu kolom tabel informasi nilai gizi.

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `basis` | string | W | tidak | `"per_sajian"` | ∈ `per_sajian`, `per_100g`, `per_100ml`, `tidak_jelas`. `tidak_jelas` → peringatan, dan mesin hitung **tidak boleh** memakai nilai ini. `per_100g` dengan `isi_bersih.satuan` = `ml` (atau sebaliknya) → peringatan. |
| `kondisi` | string | W | tidak | `"setelah_disajikan"` | ∈ `sebagaimana_dijual`, `setelah_disajikan`, `tidak_disebut`. `setelah_disajikan` mewajibkan `penyajian_tercetak`. `tidak_disebut` pada produk yang perlu diseduh/dimasak → peringatan (tidak dapat dicek otomatis, jadi validator memberi peringatan untuk semua `tidak_disebut`). |
| `penyajian_tercetak` | string | O | ya | `"1 sachet (30 g) dilarutkan dalam 200 ml air"` | Teks persis. |
| `takaran_saji` | Takaran | W | ya = tidak tercetak | `{ "nilai": 35, "satuan": "g", "tercetak": "1 sachet (35 g)" }` | Wajib bukan `null` bila `basis` = `per_sajian` (galat). Satuan beda dengan `isi_bersih` → peringatan (per kemasan tidak bisa dihitung). |
| `sajian_per_kemasan` | objek | W | ya = tidak tercetak | `{ "nilai": 10, "kira_kira": true }` | `nilai` > 0. `kira_kira: true` bila label menulis "sekitar". Bila `isi_bersih ÷ takaran_saji` berbeda > 5% dari `nilai` dan `kira_kira` false → peringatan. |
| `nilai` | objek<KunciNutrien, NilaiGizi \| null> | W | tidak (boleh `{}`) | lihat §6.1 | Kunci tidak ada atau `null` = label tidak mencantumkan. Kunci di luar §6.2 → galat (pakai `nutrien_tambahan`). |
| `nutrien_tambahan` | array<NutrienTambahan> | O | ya | `[{ "nama_tercetak": "Vitamin A", "nilai": null, "satuan": null, "kualifier": null, "akg": { "nilai": 55, "kualifier": "=" } }]` | Untuk vitamin, mineral, dan nutrien lain di luar §6.2. |
| `acuan_akg_tercetak` | string | O | ya | `"% AKG berdasarkan kebutuhan energi 2150 kkal."` | Teks persis catatan kaki AKG. |
| `acuan_akg_kkal` | number | O | ya | `2150` | Wajib bila ada `akg` di salah satu nilai (peringatan bila hilang). |

### 6.1 NilaiGizi

| Field | Tipe | Wajib | Null | Contoh | Aturan |
|---|---|---|---|---|---|
| `nilai` | number | W | tidak | `1` | ≥ 0. Bila label tidak mencetak angka, seluruh NilaiGizi = `null`, bukan `nilai: null`. |
| `satuan` | string | W | tidak | `"g"` | Harus sama dengan satuan baku kunci (§6.2). Lain → galat. |
| `kualifier` | string | W | tidak | `"<"` | ∈ `=`, `<`. `<` berarti "kurang dari `nilai`" (mis. "<1 g" → `{ nilai: 1, kualifier: "<" }`). `<` dengan `nilai` 0 → galat. |
| `akg` | objek | O | ya | `{ "nilai": 16, "kualifier": "=" }` | %AKG seperti tercetak. `nilai` ≥ 0; `kualifier` ∈ `=`, `<`. |

Aturan hitung untuk `<` (diterapkan nanti di `nutrition.js`, bukan di skema): hasil kali tetap bertanda `<` (2 sajian × "<1 g" = "<2 g"); tidak pernah ditampilkan sebagai angka pasti; perbandingan yang melibatkan `<` berstatus "tidak dapat dibandingkan" kecuali kedua sisi jelas terpisah.

### 6.2 Kunci nutrien dan satuan baku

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
| `sumber` | array<Sumber> | W | tidak | `[…]` | Minimal 1 (galat bila kosong). |
| `sumber[].jenis` | string | W | tidak | `"toko_daring"` | ∈ `foto_kemasan`, `situs_produsen`, `openfoodfacts`, `toko_daring`, `artikel`, `fiktif`, `lainnya`. |
| `sumber[].url` | string | O | ya | `"https://…"` | Harus `https://` bila diisi (peringatan bila `http://`). |
| `sumber[].berkas` | string | O | ya | `"bukti/real-koala-…-label.jpg"` | Rujukan foto label. Foto tidak di-commit ke repo publik. |
| `sumber[].diakses` | string (tanggal) | W | tidak | `"2026-11-07"` | Format `YYYY-MM-DD`. |
| `sumber[].keterangan` | string | O | ya | `"data kontribusi publik"` | — |
| `verifikasi.status` | string | W | tidak | `"belum_diverifikasi"` | ∈ `belum_diverifikasi`, `terverifikasi`, `fiktif`. |
| `verifikasi.oleh` | string | lihat aturan | ya | `"David"` | Wajib bila `terverifikasi`. |
| `verifikasi.tanggal` | string (tanggal) | lihat aturan | ya | `"2026-11-20"` | Wajib bila `terverifikasi`. |
| `verifikasi.metode` | string | lihat aturan | ya | `"dicocokkan_foto_kemasan_fisik"` | Wajib bila `terverifikasi`. `terverifikasi` tanpa satu pun `sumber.jenis = foto_kemasan` → **galat**. `fiktif` mewajibkan semua sumber berjenis `fiktif`, dan sebaliknya. |
| `versi_label` | objek | W | tidak | `{ "kode": "2026-11-web", "diamati": "2026-11-07", "catatan": null }` | `kode` unik per produk; `diamati` = tanggal label dilihat. Bila label berubah, entri lama dipindah ke `riwayat_label` (tidak dihapus, brief §6.3). |
| `riwayat_label` | array | O | ya | `[{ versi_label, lapis1, lapis2, gizi }]` | Disiapkan untuk v0.6+. Validator v0.5.0 hanya memeriksa bahwa tiap elemen punya `versi_label.kode` yang berbeda. |
| `catatan_kualitas` | array<string> | O | ya | `["Takaran saji 35 g, padahal …"]` | Catatan kurator tentang data yang meragukan. |
| `situasi` | array<string> | O | ya | `["S01","S02"]` | Hanya untuk data uji (`S01`–`S16`, lihat `data/contoh_label_asli/README.md`). |

## 8. Cek silang (galat/peringatan antar-field)

Cek angka seperti energi vs makronutrien, gula ≤ karbohidrat, natrium vs garam, dan %AKG vs nilai **bukan bagian validator skema**. Cek itu dipindah ke modul cek konsistensi (langkah 3). Validator skema hanya memeriksa bentuk, tipe, nilai yang diizinkan, dan aturan antar-field di tabel di atas.

---

## Lampiran A — Contoh pemetaan

### A.1 Indomie Mi Goreng 85 g (`real-indomie-mi-goreng-85g`)
Lapis 2 dipotong: hanya komponen pertama dan satu majemuk bertingkat yang ditampilkan.

```json
{
  "id": "real-indomie-mi-goreng-85g",
  "merek": "Indomie", "nama": "Mi Goreng", "varian": "Original", "kategori": "Makanan",
  "isi_bersih": { "nilai": 85, "satuan": "g" },
  "visualGroup": null,
  "barcode": "089686010947",
  "nomor_bpom": null,
  "lapis1": {
    "bahasa": "en",
    "komposisi_tercetak": "NOODLE: Wheat flour, vegetable oil, tapioca starch, acidity regulator (500(i), 501(i)), stabilizer (452(i), 412), antioxidant (319) and colouring (102). SEASONING POWDER: … FRIED ONION (contain antioxidant (319)).",
    "pernyataan_alergen": "CONTAINS: Gluten, egg, dairy, soybean, sulphite, celery and sesame.",
    "dapat_mengandung": "May Contain: Peanuts, crustacean, fish, tree nuts and mustard.",
    "peringatan_tercetak": null,
    "nutri_level": null
  },
  "lapis2": {
    "komposisi": [
      { "tercetak": "NOODLE", "jenis": "komponen", "isi": [
        { "tercetak": "Wheat flour", "jenis": "bahan", "alergen": ["gluten"] },
        { "tercetak": "vegetable oil", "jenis": "bahan" },
        { "tercetak": "tapioca starch", "jenis": "bahan" },
        { "tercetak": "acidity regulator", "jenis": "BTP_kelompok", "golongan": "pengatur keasaman", "isi": [
          { "tercetak": "500(i)", "jenis": "BTP", "ins": "500(i)", "catatan": "natrium karbonat" },
          { "tercetak": "501(i)", "jenis": "BTP", "ins": "501(i)", "catatan": "kalium karbonat" } ] },
        { "tercetak": "antioxidant (319)", "jenis": "BTP", "golongan": "antioksidan", "ins": "319", "catatan": "TBHQ" }
      ] },
      { "tercetak": "SEASONING POWDER", "jenis": "komponen", "isi": [
        { "tercetak": "Sugar", "jenis": "bahan", "kelompok_kamus": ["gula"] },
        { "tercetak": "flavor enhancer (621)", "jenis": "BTP", "golongan": "penguat rasa", "ins": "621", "kelompok_kamus": ["natrium"] },
        { "tercetak": "synthetic chicken flavor", "jenis": "majemuk", "isi": [
          { "tercetak": "flavor enhancer", "jenis": "BTP_kelompok", "golongan": "penguat rasa", "isi": [
            { "tercetak": "631", "jenis": "BTP", "ins": "631", "kelompok_kamus": ["natrium"] },
            { "tercetak": "627", "jenis": "BTP", "ins": "627", "kelompok_kamus": ["natrium"] } ] } ] }
      ] }
    ],
    "alergen": {
      "mengandung": ["gluten", "telur", "susu", "kedelai", "sulfit", "seledri", "wijen"],
      "dapat_mengandung": ["kacang_tanah", "krustasea", "ikan", "kacang_pohon", "mustard"]
    },
    "tag_peringatan": null
  },
  "gizi": {
    "basis": "per_sajian", "kondisi": "tidak_disebut", "penyajian_tercetak": null,
    "takaran_saji": { "nilai": 85, "satuan": "g", "tercetak": null },
    "sajian_per_kemasan": { "nilai": 1, "kira_kira": false },
    "nilai": {
      "energy":  { "nilai": 400, "satuan": "kkal", "kualifier": "=" },
      "fat":     { "nilai": 16,  "satuan": "g",    "kualifier": "=" },
      "satFat":  { "nilai": 8,   "satuan": "g",    "kualifier": "=" },
      "carbs":   { "nilai": 55,  "satuan": "g",    "kualifier": "=" },
      "sugar":   { "nilai": 6,   "satuan": "g",    "kualifier": "=" },
      "fiber":   { "nilai": 3,   "satuan": "g",    "kualifier": "=" },
      "protein": { "nilai": 7,   "satuan": "g",    "kualifier": "=" },
      "salt":    { "nilai": 2.172, "satuan": "g",  "kualifier": "=" },
      "sodium":  { "nilai": 338, "satuan": "mg",   "kualifier": "=" }
    }
  },
  "sumber": [{ "jenis": "openfoodfacts", "url": "https://world.openfoodfacts.org/product/0089686010947/indomie-mi-goreng-fried-noodle-85g", "diakses": "2026-11-07", "keterangan": "data kontribusi publik" }],
  "verifikasi": { "status": "belum_diverifikasi", "oleh": null, "tanggal": null, "metode": null },
  "versi_label": { "kode": "2026-11-web", "diamati": "2026-11-07", "catatan": "label ekspor berbahasa Inggris" },
  "catatan_kualitas": ["Garam 2,172 g/sajian tidak cocok dengan natrium 338 mg …"],
  "situasi": ["S01","S02","S03","S05","S08","S11","S12"]
}
```
Validator skema yang diharapkan: 0 galat; peringatan: `bahasa` ≠ `id`, `kondisi` = `tidak_disebut`. Selisih garam vs natrium ditangkap cek konsistensi (langkah 3), bukan validator skema.

### A.2 Lotte Koala March Strawberry 37 g (`real-koala-march-strawberry-37g`)
```json
{
  "id": "real-koala-march-strawberry-37g",
  "merek": "Lotte", "nama": "Koala March", "varian": "Strawberry", "kategori": "Makanan",
  "isi_bersih": { "nilai": 37, "satuan": "g" },
  "lapis1": {
    "bahasa": "id",
    "komposisi_tercetak": "Tepung terigu, Campuran krim stroberi 60% (minyak nabati, gula, laktosa, susu bubuk skim, bubuk stroberi), Pati jagung, Lemak reroti, Gula, Gula inversi, Kalsium karbonat, Pengembang (amonium bikarbonat, natrium bikarbonat), Garam, Perisa sintetik stroberi, Pewarna alami.",
    "pernyataan_alergen": "Mengandung alergen berupa gandum (gluten), susu, dan kedelai;",
    "dapat_mengandung": "dapat mengandung jejak kacang pohon, telur, dan jelai (barley).",
    "peringatan_tercetak": null
  },
  "lapis2": {
    "komposisi": [
      { "tercetak": "Tepung terigu", "jenis": "bahan", "alergen": ["gluten"] },
      { "tercetak": "Campuran krim stroberi", "jenis": "majemuk", "persen": 60, "isi": [
        { "tercetak": "minyak nabati", "jenis": "bahan" },
        { "tercetak": "gula", "jenis": "bahan", "kelompok_kamus": ["gula"] },
        { "tercetak": "laktosa", "jenis": "bahan", "kelompok_kamus": ["gula"], "alergen": ["susu"], "catatan": "gula susu" },
        { "tercetak": "susu bubuk skim", "jenis": "bahan", "alergen": ["susu"] },
        { "tercetak": "bubuk stroberi", "jenis": "bahan" } ] },
      { "tercetak": "Pati jagung", "jenis": "bahan" },
      { "tercetak": "Lemak reroti", "jenis": "bahan", "catatan": "shortening; jenis lemak tidak dirinci" },
      { "tercetak": "Gula", "jenis": "bahan", "kelompok_kamus": ["gula"] },
      { "tercetak": "Gula inversi", "jenis": "bahan", "kelompok_kamus": ["gula"] },
      { "tercetak": "Kalsium karbonat", "jenis": "bahan" },
      { "tercetak": "Pengembang", "jenis": "BTP_kelompok", "golongan": "pengembang", "isi": [
        { "tercetak": "amonium bikarbonat", "jenis": "BTP", "nama_jenis": "amonium bikarbonat" },
        { "tercetak": "natrium bikarbonat", "jenis": "BTP", "nama_jenis": "natrium bikarbonat", "kelompok_kamus": ["natrium"] } ] },
      { "tercetak": "Garam", "jenis": "bahan", "kelompok_kamus": ["natrium"] },
      { "tercetak": "Perisa sintetik stroberi", "jenis": "BTP", "golongan": "perisa" },
      { "tercetak": "Pewarna alami", "jenis": "BTP", "golongan": "pewarna alami" }
    ],
    "alergen": { "mengandung": ["gluten", "susu", "kedelai"], "dapat_mengandung": ["kacang_pohon", "telur", "gluten"] },
    "tag_peringatan": null
  },
  "gizi": null,
  "sumber": [{ "jenis": "toko_daring", "url": "https://www.k24klik.com/p/koala-march-strawberry-37g-45884", "diakses": "2026-11-07", "keterangan": "deskripsi penjual" }],
  "verifikasi": { "status": "belum_diverifikasi", "oleh": null, "tanggal": null, "metode": null },
  "versi_label": { "kode": "2026-11-web", "diamati": "2026-11-07", "catatan": null },
  "catatan_kualitas": ["Gula muncul empat kali …", "'Kedelai' ada di pernyataan alergen tapi tidak terlihat di komposisi …"]
}
```
Validator skema yang diharapkan: 0 galat, 0 peringatan. `gizi: null` sah (tabel gizi belum ada); UI menampilkan "data gizi belum tersedia", bukan nol.

### A.3 Energen Sereal Instan (`real-energen-sachet`)
```json
{
  "id": "real-energen-sachet",
  "merek": "Energen", "nama": "Sereal Instan", "varian": null, "kategori": "Minuman",
  "isi_bersih": null,
  "lapis1": { "bahasa": "id", "komposisi_tercetak": null, "pernyataan_alergen": null, "dapat_mengandung": null, "peringatan_tercetak": null },
  "teks_bukan_label": {
    "komposisi": "Oat, Ekstrak Malt, Telur, Premiks Vitamin, Susu Bubuk, Kalsium Karbonat, Jagung, Garam, Krimer, Gula, Terigu",
    "asal": "artikel kesehatan; urutan BUKAN urutan label"
  },
  "lapis2": null,
  "gizi": {
    "basis": "per_sajian", "kondisi": "tidak_disebut", "penyajian_tercetak": null,
    "takaran_saji": { "nilai": 35, "satuan": "g", "tercetak": null },
    "sajian_per_kemasan": null,
    "nilai": {
      "energy":        { "nilai": 150, "satuan": "kkal", "kualifier": "=" },
      "energyFromFat": { "nilai": 30,  "satuan": "kkal", "kualifier": "=" },
      "fat":           { "nilai": 3.5, "satuan": "g",  "kualifier": "=", "akg": { "nilai": 5,  "kualifier": "=" } },
      "cholesterol":   { "nilai": 0,   "satuan": "mg", "kualifier": "=" },
      "satFat":        { "nilai": 3,   "satuan": "g",  "kualifier": "=", "akg": { "nilai": 16, "kualifier": "=" } },
      "protein":       { "nilai": 2,   "satuan": "g",  "kualifier": "=", "akg": { "nilai": 3,  "kualifier": "=" } },
      "carbs":         { "nilai": 28,  "satuan": "g",  "kualifier": "=", "akg": { "nilai": 9,  "kualifier": "=" } },
      "fiber":         { "nilai": 2,   "satuan": "g",  "kualifier": "=", "akg": { "nilai": 6,  "kualifier": "=" } },
      "sugar":         { "nilai": 16,  "satuan": "g",  "kualifier": "=" },
      "sodium":        { "nilai": 210, "satuan": "mg", "kualifier": "=", "akg": { "nilai": 14, "kualifier": "=" } }
    },
    "nutrien_tambahan": [
      { "nama_tercetak": "Vitamin A", "nilai": null, "satuan": null, "kualifier": null, "akg": { "nilai": 55, "kualifier": "=" } },
      { "nama_tercetak": "Kalsium",   "nilai": null, "satuan": null, "kualifier": null, "akg": { "nilai": 10, "kualifier": "=" } }
    ],
    "acuan_akg_tercetak": "% AKG berdasarkan kebutuhan energi 2150 kkal.",
    "acuan_akg_kkal": 2150
  },
  "sumber": [{ "jenis": "artikel", "url": "https://www.alodokter.com/energen", "diakses": "2026-11-07", "keterangan": "artikel kesehatan" }],
  "verifikasi": { "status": "belum_diverifikasi", "oleh": null, "tanggal": null, "metode": null },
  "versi_label": { "kode": "2026-11-web", "diamati": "2026-11-07", "catatan": "varian tidak diketahui" },
  "catatan_kualitas": ["Takaran saji 35 g, padahal varian di toko tercatat 29 g atau 40 g per sachet …", "Basis nilai (kering vs setelah diseduh 150 ml) tidak disebut: tidak boleh ditebak."]
}
```
(`nutrien_tambahan` dipotong: 14 vitamin/mineral lain ditulis dengan pola yang sama.)
Validator skema yang diharapkan: 0 galat; peringatan: `isi_bersih` null, `kondisi` = `tidak_disebut`.

### A.4 FIKTIF — minuman serbuk dengan nilai `<1 g` dan basis "setelah disajikan"
**Data rekaan untuk unit test. Bukan produk nyata. Akan disimpan di file test, bukan di `data/contoh_label_asli/`.**
```json
{
  "id": "fiktif-minuman-serbuk-cokelat-300g",
  "merek": "FIKTIF", "nama": "Minuman Serbuk Cokelat", "varian": "Cokelat", "kategori": "Minuman",
  "isi_bersih": { "nilai": 300, "satuan": "g" },
  "lapis1": {
    "bahasa": "id",
    "komposisi_tercetak": "Gula, maltodekstrin, bubuk kakao 8%, susu bubuk (mengandung laktosa), garam, pengemulsi lesitin kedelai, perisa identik alami vanila.",
    "pernyataan_alergen": "Mengandung susu dan kedelai.",
    "dapat_mengandung": null,
    "peringatan_tercetak": []
  },
  "lapis2": {
    "komposisi": [
      { "tercetak": "Gula", "jenis": "bahan", "kelompok_kamus": ["gula"] },
      { "tercetak": "maltodekstrin", "jenis": "bahan", "kelompok_kamus": ["karbohidrat_cepat_cerna"] },
      { "tercetak": "bubuk kakao", "jenis": "bahan", "persen": 8 },
      { "tercetak": "susu bubuk", "jenis": "majemuk", "alergen": ["susu"], "isi": [
        { "tercetak": "laktosa", "jenis": "bahan", "kelompok_kamus": ["gula"], "alergen": ["susu"] } ] },
      { "tercetak": "garam", "jenis": "bahan", "kelompok_kamus": ["natrium"] },
      { "tercetak": "pengemulsi lesitin kedelai", "jenis": "BTP", "golongan": "pengemulsi", "nama_jenis": "lesitin kedelai", "alergen": ["kedelai"] },
      { "tercetak": "perisa identik alami vanila", "jenis": "BTP", "golongan": "perisa" }
    ],
    "alergen": { "mengandung": ["susu", "kedelai"], "dapat_mengandung": null },
    "tag_peringatan": []
  },
  "gizi": {
    "basis": "per_sajian", "kondisi": "setelah_disajikan",
    "penyajian_tercetak": "1 sachet (30 g) dilarutkan dalam 200 ml air",
    "takaran_saji": { "nilai": 30, "satuan": "g", "tercetak": "1 sachet (30 g)" },
    "sajian_per_kemasan": { "nilai": 10, "kira_kira": true },
    "nilai": {
      "energy":  { "nilai": 120, "satuan": "kkal", "kualifier": "=" },
      "fat":     { "nilai": 1,   "satuan": "g",    "kualifier": "<", "akg": { "nilai": 1, "kualifier": "<" } },
      "satFat":  { "nilai": 0,   "satuan": "g",    "kualifier": "=" },
      "protein": { "nilai": 1,   "satuan": "g",    "kualifier": "<" },
      "carbs":   { "nilai": 28,  "satuan": "g",    "kualifier": "=", "akg": { "nilai": 9, "kualifier": "=" } },
      "sugar":   { "nilai": 18,  "satuan": "g",    "kualifier": "=" },
      "sodium":  { "nilai": 95,  "satuan": "mg",   "kualifier": "=", "akg": { "nilai": 6, "kualifier": "=" } }
    },
    "acuan_akg_tercetak": "*Persen AKG berdasarkan kebutuhan energi 2150 kkal.",
    "acuan_akg_kkal": 2150
  },
  "sumber": [{ "jenis": "fiktif", "url": null, "diakses": "2026-11-07", "keterangan": "kasus uji sintetis" }],
  "verifikasi": { "status": "fiktif", "oleh": null, "tanggal": null, "metode": null },
  "versi_label": { "kode": "fiktif-1", "diamati": "2026-11-07", "catatan": null }
}
```
Yang diuji kasus ini: `<` pada nilai dan %AKG; `0` tercetak tetap 0; `kondisi: setelah_disajikan` + `penyajian_tercetak`; `sajian_per_kemasan.kira_kira: true` (300 ÷ 30 = 10, cocok); `peringatan_tercetak: []` (sudah dicek, tidak ada) vs `null`; maltodekstrin sebagai `karbohidrat_cepat_cerna`. Validator skema yang diharapkan: 0 galat, 0 peringatan. Varian rusak (mis. `<` dengan nilai 0, `setelah_disajikan` tanpa `penyajian_tercetak`) dibuat di test untuk memastikan galat muncul.

---

## Lampiran B — Perubahan nama/bentuk dari `data/contoh_label_asli/contoh_label_asli.json`

| # | Sekarang | Menjadi | Catatan |
|---:|---|---|---|
| 1 | `lapis2_kunci_jawaban` (array) | `lapis2.komposisi` | Di test tetap diperlakukan sebagai kunci jawaban pemecah. |
| 2 | — | `lapis2.alergen`, `lapis2.tag_peringatan` | Baru; diisi dari teks lapis 1. |
| 3 | `alergen: true` (10 simpul) | `alergen: ["gluten"]` dst. | Perlu dikurasi per simpul: `true` tidak menyebut alergen yang mana. |
| 4 | `kelompok_kamus: "gula"` | `kelompok_kamus: ["gula"]` | Selalu array. |
| 5 | `kadar: "42 mg/sachet"` | `kadar: { tercetak, nilai, satuan, per }` | 1 simpul (Tropicana Slim). |
| 6 | `nama_jenis` campuran huruf (`Aspartam`, `aspartam`) | huruf kecil | 5 simpul. |
| 7 | `gizi.basis` teks bebas (`"per sajian"`, `"per 100 ml"`, `"TIDAK JELAS"`, `"per sajian (kering atau diseduh TIDAK DISEBUT)"`) | `gizi.basis` (kode) + `gizi.kondisi` + `gizi.penyajian_tercetak` | Mis. Energen → `per_sajian` + `tidak_disebut`; Luwak → `tidak_jelas`. |
| 8 | `gizi.akg_tercetak` (objek terpisah) + `gizi.catatan_akg` | `nilai.<kunci>.akg` + `nutrien_tambahan[].akg` + `acuan_akg_tercetak` + `acuan_akg_kkal` | Satu tempat per nutrien. |
| 9 | `salt_off`, `addedSugar_off` | `salt`, `addedSugar` | Asal OFF sudah tercatat di `sumber`; akhiran `_off` dibuang. |
| 10 | `takaran_saji.kualifier`, `isi_bersih.kualifier` | dihapus | Selalu `"="` di data; takaran tidak memakai `<`. |
| 11 | `sumber[].jenis` teks bebas (`"openfoodfacts (data kontribusi publik)"`) | kode + `keterangan` | `openfoodfacts`, `toko_daring`, `artikel`. |
| 12 | `varian: "(tidak disebut)"` | `varian: null` | 1 entri (Energen). |
| 13 | `lapis1.komposisi_versi_sumber`, `lapis1.peringatan_versi_toko` | `teks_bukan_label.{komposisi, peringatan, asal}` | Dikeluarkan dari lapis 1 karena bukan teks label (4 entri). |
| 14 | `lapis1.peringatan_tercetak: []` (16 entri) | `null` | Belum ada yang dicek ke kemasan, jadi "tidak ada peringatan" belum diketahui. |
| 15 | `status_semua` (akar berkas) | `verifikasi` per produk + `versi_label` | Semua `belum_diverifikasi`. |
| 16 | Akar: `format: "pilahgizi-contoh-label-asli"`, `versi: "0.1"` | tetap, ditambah `versi_skema: 2` | Berkas contoh bukan katalog produksi, jadi `format`-nya sengaja berbeda; validator menerima keduanya untuk entri produk. |

Pemetaan katalog v0.4.0 (`brand`, `packageSize`, `nutrients`, `ingredients`, `status`, …) ke skema ini dikerjakan di langkah 5 (migrasi).

## Lampiran C — Hal yang belum ditangani skema ini

- Tabel gizi dengan **dua kolom** (per 100 g dan per sajian sekaligus): saat ini hanya satu kolom per produk. Bila ditemukan di label asli, perlu `gizi` berbentuk array.
- Persen bahan dengan kualifier ("min. 5%"): `persen` hanya angka.
- Bukti per nilai (potongan foto per angka): direncanakan v0.6.
- Status verifikasi per bagian (komposisi vs gizi): saat ini satu status per produk.
