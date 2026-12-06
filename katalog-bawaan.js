/* Katalog label fisik, skema v2. Tidak memuat foto mentah maupun hasil pemecah. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./catalog-schema.js'));
  else root.PGKatalogBawaan = factory(root.PGCatalogSchema);
})(typeof self !== 'undefined' ? self : this, function (SKEMA) {
  'use strict';
  const tanggal = '2026-12-07';
  const akg = nilai => ({ nilai, kualifier: '=' });
  const persen = (nama_tercetak, nilai) => ({ nama_tercetak, nilai: null, satuan: null, kualifier: null, akg: akg(nilai) });
  const tambahan = (nama_tercetak, nilai, satuan) => ({ nama_tercetak, nilai, satuan, kualifier: '=', akg: null });
  const vitamin = daftar => Object.entries(daftar).map(([nama, nilai]) => persen('Vitamin ' + nama, nilai));
  const lihatTebal = 'Mengandung alergen, lihat daftar bahan yang dicetak tebal.';
  const tanpa = 'Tanpa Pengawet, Tanpa Pewarna Sintetik, Tanpa Pemanis Buatan.';

  function produk({ id, merek, nama, varian, ukuran, satuan = 'g', md, barcode = null, takaran, sajian, cetakTakaran,
    kolom = 'Jumlah per sajian', nilai, persenAKG, nutrien = [], bahan, alergen = null, mungkin = null, peringatan = null,
    kodeAlergen = null, kodeMungkin = null, tag = null, foto, catatan = [] }) {
    return {
      id, merek, nama, varian, kategori: satuan === 'g' ? 'Makanan' : 'Minuman',
      isi_bersih: { nilai: ukuran, satuan }, nomor_bpom: 'MD ' + md, barcode,
      lapis1: { bahasa: 'id', komposisi_tercetak: bahan, pernyataan_alergen: alergen, dapat_mengandung: mungkin,
        peringatan_tercetak: peringatan, nutri_level: null },
      lapis2: kodeAlergen || kodeMungkin || tag ? { komposisi: null,
        alergen: kodeAlergen || kodeMungkin ? { mengandung: kodeAlergen, dapat_mengandung: kodeMungkin } : null,
        tag_peringatan: tag } : null,
      gizi: [{
        kolom_tercetak: kolom, basis: 'per_sajian', kondisi: 'sebagaimana_dijual',
        takaran_saji: { nilai: takaran, satuan, ...(cetakTakaran ? { tercetak: cetakTakaran } : {}) },
        sajian_per_kemasan: sajian == null ? null : { nilai: sajian, kira_kira: false },
        nilai: Object.fromEntries(Object.entries(SKEMA.NUTRIEN).map(([key, satuanGizi]) => [key, Object.hasOwn(nilai, key)
          ? { nilai: nilai[key], satuan: satuanGizi, kualifier: '=', akg: Object.hasOwn(persenAKG, key) ? akg(persenAKG[key]) : null }
          : null])),
        nutrien_tambahan: nutrien.length ? nutrien : null, acuan_akg_kkal: 2150
      }],
      sumber: foto.map(berkas => ({ jenis: 'foto_kemasan', url: null, berkas, diakses: tanggal, keterangan: 'kemasan fisik, difoto 2026-12-07' })),
      verifikasi: { status: 'terverifikasi', oleh: 'David Akbar Ramadhan', tanggal, metode: 'Pencocokan dengan kemasan fisik dan foto label.' },
      versi_label: { kode: 'fisik-2026-12-07', diamati: tanggal, catatan: null },
      catatan_kualitas: catatan
    };
  }

  return { format: SKEMA.FORMAT_KATALOG, versi_skema: SKEMA.VERSI_SKEMA, versi_katalog: tanggal, produk: [
    produk({
      id: 'tictac-sapi-panggang-80g', merek: 'Dua Kelinci', nama: 'Tic Tac', varian: 'Sapi Panggang',
      ukuran: 80, md: '241188000200212', takaran: 20, sajian: 4,
      nilai: { energy: 100, energyFromFat: 40, fat: 4.5, transFat: 0, cholesterol: 0, satFat: 2, protein: 0, carbs: 14, fiber: 1, sugar: 0, sodium: 210 },
      persenAKG: { fat: 7, cholesterol: 0, satFat: 10, protein: 0, carbs: 4, fiber: 3, sodium: 14 },
      bahan: 'Tepung Tapioka, Minyak Sawit (mengandung Antioksidan TBHQ (E319)), Bumbu Sapi Panggang [mengandung Bawang Putih Bubuk, Kecap Bubuk, Rempah-Rempah, Dekstrin, Ekstrak Ragi, Perisa Sintetik BBQ, Perisa Sintetik Daging Sapi, Protein Kedelai Terhidrolisis, Penguat Rasa [Dinatrium Inosinat (E631), Dinatrium Guanilat (E627)], Pemanis Buatan Asesulfam-K (E950), Antikempal Silikon Dioksida (E551)], Penguat Rasa Mononatrium Glutamat (E621), Garam, Gula, Bawang Putih, Wijen, Pemanis Buatan Aspartam (E951).',
      alergen: lihatTebal,
      mungkin: 'Diproduksi dengan peralatan yang juga memproses produk yang mengandung gandum, krustasea, ikan, kacang, susu, seledri, dan mustar.',
      kodeAlergen: ['kedelai', 'wijen'], kodeMungkin: ['gluten', 'krustase', 'ikan', 'susu', 'seledri', 'mustard'],
      peringatan: ['Mengandung Pemanis Buatan.', 'Mengandung Fenilalanin, tidak cocok untuk penderita Fenilketonurik.', 'Mengandung pemanis buatan, disarankan tidak dikonsumsi oleh anak di bawah 5 (lima) tahun, ibu hamil dan ibu menyusui.'],
      tag: ['pemanis_buatan', 'fenilalanin'], foto: ['IMG_8461.jpeg', 'IMG_8469.jpeg'],
      catatan: ['Bahan bercetak tebal: Kecap Bubuk, Protein Kedelai Terhidrolisis, Wijen. Jenis kacang pada pernyataan peralatan tidak dirinci.']
    }),
    produk({
      id: 'garuda-pilus-sapi-panggang-80g', merek: 'Garudafood', nama: 'Garuda Pilus', varian: 'Sapi Panggang',
      ukuran: 80, md: '241188000300138', takaran: 20, sajian: 4,
      nilai: { energy: 100, energyFromFat: 45, fat: 5, satFat: 2.5, protein: 0, carbs: 14, sugar: 0, sodium: 200 },
      persenAKG: { fat: 7, satFat: 12, protein: 0, carbs: 4, sodium: 13 },
      bahan: 'Pati Tapioka, Minyak Nabati (Mengandung Antioksidan TBHQ [E319]), Bumbu Rasa Sapi Panggang (2.4%)(Mengandung Kedelai, Susu, Ikan, Penguat Rasa Dinatrium Inosinat [E631] dan Guanilat [E627], Antioksidan Asam Askorbat [E300], Ekstrak Daging Sapi (0.06%)), Garam, Gula, Penguat Rasa Mononatrium Glutamat [E621], Pasta Bawang Putih (0.5%)(Mengandung Ekstrak Bawang Putih (64.5%)), Pemanis Buatan Aspartam [E951].',
      alergen: lihatTebal, mungkin: 'Dapat mengandung gluten.', kodeAlergen: ['kedelai', 'susu', 'ikan'], kodeMungkin: ['gluten'],
      peringatan: ['Mengandung Pemanis buatan, disarankan tidak dikonsumsi oleh anak dibawah 5 (lima) tahun, ibu hamil, dan ibu menyusui.', 'Mengandung fenilalanin, tidak cocok untuk penderita fenilketonurik.'],
      tag: ['pemanis_buatan', 'fenilalanin'], foto: ['IMG_8462.jpeg', 'IMG_8471.jpeg'],
      catatan: ['Bahan bercetak tebal: Kedelai, Susu, Ikan.', 'Kemasan versi ekspor (distributor Indadi Utama (M) Sdn Bhd, Malaysia), dibeli di Indonesia.']
    }),
    produk({
      id: 'nabati-wafer-richeese-keju-35g', merek: 'Nabati', nama: 'Wafer Richeese', varian: 'Keju',
      ukuran: 35, md: '242839000100071', takaran: 15, sajian: 2.5,
      nilai: { energy: 70, energyFromFat: 25, fat: 2.5, cholesterol: 0, transFat: 0, satFat: 1, protein: 1, carbs: 11, sugar: 4, sodium: 60 },
      persenAKG: { fat: 4, cholesterol: 0, satFat: 6, protein: 1, carbs: 3, sodium: 4 },
      nutrien: vitamin({ A: 35, B1: 30, B2: 20, B6: 30, B12: 25 }),
      bahan: "Tepung Terigu, Gula, Minyak Nabati (mengandung Antioksidan TBHQ), Whey Bubuk, Bumbu Rasa Keju (mengandung Padatan Susu, Keju 0.05%, Penguat Rasa Mononatrium Glutamat dan Dinatrium 5'-ribonukleotida, Pewarna Sintetik (Ponceau 4R CI 16255 dan Kuning FCF CI 15985), Antioksidan Alfa Tokoferol), Pati Jagung, Garam, Pengemulsi Lesitin Kedelai, Pengembang, Perisa Sintetik (mengandung Padatan Susu), Penguat Rasa Mononatrium Glutamat, Vitamin (A (mengandung Antioksidan dl-Alfa Tokoferol), B1, B2, B6, B12), Pewarna Sintetik Kuning FCF CI 15985.",
      alergen: 'Mengandung Alergen, lihat daftar bahan yang dicetak tebal.',
      mungkin: 'Dapat mengandung Telur, Kedelai, Kacang Hazel, dan Kacang Tanah.',
      kodeAlergen: ['gluten', 'susu'], kodeMungkin: ['telur', 'kedelai', 'kacang_pohon', 'kacang_tanah'],
      foto: ['IMG_8474.jpeg', 'IMG_8475.jpeg'],
      catatan: ['Produsen: PT Kaldu Sari Nabati.', 'Bahan bercetak tebal: Tepung Terigu, Whey Bubuk, Padatan Susu, Keju.', 'Label: 2,5 sajian × 15 g = 37,5 g; isi bersih 35 g. Kedua angka dicatat sesuai kemasan.']
    }),
    produk({
      id: 'wafello-cheddar-gelati-38g', merek: 'Wafello', nama: 'Wafer', varian: 'Cheddar Gelati',
      ukuran: 38, md: '243139002500213', barcode: '8996001357927', takaran: 15, sajian: 2.5,
      nilai: { energy: 70, energyFromFat: 30, fat: 3.5, satFat: 1.5, protein: 1, carbs: 10, fiber: 1, sugar: 4, sodium: 105 },
      persenAKG: { fat: 5, satFat: 8, protein: 1, carbs: 3, fiber: 2, sodium: 7 },
      bahan: 'Tepung Terigu, Minyak Nabati (mengandung Antioksidan BHA), Jagung, Maltodekstrin, Whey, Gula, Laktosa, Krimer Nabati (mengandung Susu), Keju Cheddar (2.83%), Garam, Pengemulsi (Lesitin Kedelai dan Mono- dan Digliserida Asam Lemak), Perisa Sintetik, Pengembang (Natrium Bikarbonat dan Amonium Bikarbonat), Ekstrak Paprika, Penguat Rasa Mononatrium Glutamat.',
      alergen: lihatTebal + ' Contains Gluten, Milk, Soy.', kodeAlergen: ['gluten', 'susu', 'kedelai'],
      foto: ['IMG_8473.jpeg', 'IMG_8476.jpeg'],
      catatan: ['Produsen: PT Mayora Indah Tbk.', 'Bahan bercetak tebal: Tepung Terigu, Whey, Laktosa, Susu, Keju Cheddar.']
    }),
    produk({
      id: 'abc-minuman-buah-mangga-250ml', merek: 'ABC', nama: 'Minuman Buah', varian: 'Mangga',
      ukuran: 250, satuan: 'ml', md: '466628341010', takaran: 200, sajian: 1,
      nilai: { energy: 80, energyFromFat: 0, fat: 0, cholesterol: 0, satFat: 0, protein: 0, carbs: 19, sugar: 18, sodium: 25 },
      persenAKG: { fat: 0, cholesterol: 0, satFat: 0, protein: 0, carbs: 6, sodium: 2 },
      nutrien: vitamin({ C: 100 }),
      bahan: 'Air, gula, sari buah mangga (7.1%), sari buah apel (5%), pengatur keasaman, vitamin C, perisa sintetik, pemanis alami glikosida steviol, penstabil nabati.',
      mungkin: 'Diproduksi menggunakan peralatan yang juga memproses susu dan kedelai.', kodeMungkin: ['susu', 'kedelai'],
      peringatan: [tanpa], foto: ['IMG_8477.jpeg', 'IMG_8478.jpeg'],
      catatan: ['Produsen: Kraft Heinz.', 'Isi bersih 250 ml, tetapi label mencantumkan takaran saji 200 ml dengan 1 sajian per kemasan.']
    }),
    produk({
      id: 'buavita-mangga-245ml', merek: 'Buavita', nama: 'Buavita', varian: 'Mangga',
      ukuran: 245, satuan: 'ml', md: '466610120024', takaran: 245,
      kolom: 'Jumlah per kemasan', cetakTakaran: 'Jumlah per kemasan: 245 ml',
      nilai: { energy: 100, energyFromFat: 0, fat: 0, satFat: 0, protein: 0, carbs: 25, fiber: 1, sugar: 20, sodium: 85 },
      persenAKG: { fat: 0, satFat: 0, protein: 0, carbs: 8, fiber: 3, sodium: 6 },
      nutrien: vitamin({ A: 95, C: 100, B1: 30, B3: 35, B6: 20, B9: 25 }),
      bahan: 'Air, Sari Buah 39% (Pir 32%, Mangga 7%), Sukrosa, Penstabil Nabati, Perisa Sintetik Mangga, Pengatur Keasaman Asam Sitrat, Vitamin C, Pewarna Alami Beta-Karotene (sayuran) CI No 75130 (Mengandung Antioksidan Alfa Tokoferol), Vitamin B3, Pemanis Alami Glikosida Steviol, Vitamin B6, Vitamin A (Mengandung Antioksidan Alfa Tokoferol), Vitamin B9.',
      peringatan: [tanpa], foto: ['IMG_8479.jpeg'],
      catatan: ['Label memakai basis “Jumlah per kemasan: 245 ml”; satu kemasan menjadi satu sajian untuk perhitungan.']
    }),
    produk({
      id: 'ultra-milk-uht-cokelat-125ml', merek: 'Ultra Milk', nama: 'Susu UHT', varian: 'Cokelat',
      ukuran: 125, satuan: 'ml', md: '400810016129', barcode: '8998009010590', takaran: 125, sajian: 1, cetakTakaran: '125 ml (1 kotak)',
      nilai: { energy: 100, energyFromFat: 25, fat: 2.5, cholesterol: 5, satFat: 2, protein: 4, carbs: 15, fiber: 2, sugar: 12, sodium: 30 },
      persenAKG: { fat: 4, cholesterol: 2, satFat: 9, protein: 6, carbs: 5, fiber: 6, sodium: 2 },
      nutrien: [tambahan('Laktosa', 4, 'g'), tambahan('Sukrosa', 7, 'g'), ...vitamin({ A: 15, C: 6, D3: 8, K: 4, B1: 10, B2: 10, B3: 6, B6: 10, B12: 15 }),
        persen('Biotin', 10), persen('Kolin', 6), persen('Kalsium', 10), persen('Magnesium', 6), persen('Fosfor', 15), persen('Selenium', 6), persen('Kalium', 3), tambahan('Klorida', 112, 'mg')],
      bahan: 'Susu Sapi Segar (90%), Sukrosa, Susu Bubuk Full Cream, Susu Skim Bubuk, Kakao Bubuk (0,75%), Penstabil Nabati, Perisa Sintetik Cokelat (Mengandung Pewarna Alami Karamel Kelas IV), Garam.',
      alergen: lihatTebal, kodeAlergen: ['susu'],
      peringatan: ['Tanpa Pengawet, Tanpa Pemanis Buatan, Tanpa Pewarna Sintetik.', 'Tidak untuk menggantikan Air Susu Ibu.', 'Tidak cocok untuk bayi sampai usia 12 bulan.'],
      tag: ['tidak_untuk_bayi'], foto: ['IMG_8483.jpeg', 'IMG_8484.jpeg'],
      catatan: ['Produsen: Ultrajaya.', 'Bahan bercetak tebal: Susu Sapi Segar, Susu Bubuk Full Cream, Susu Skim Bubuk.']
    }),
    produk({
      id: 'diamond-milk-cokelat-125ml', merek: 'Diamond', nama: 'Diamond Milk', varian: 'Cokelat',
      ukuran: 125, satuan: 'ml', md: '242811017600439', barcode: '8999898963202', takaran: 125, sajian: 1,
      nilai: { energy: 110, energyFromFat: 25, fat: 2.5, cholesterol: 10, transFat: 0, satFat: 2, protein: 4, carbs: 17, fiber: 3, sugar: 14, sodium: 80 },
      persenAKG: { fat: 4, cholesterol: 4, satFat: 9, protein: 7, carbs: 5, fiber: 11, sodium: 5 },
      nutrien: [tambahan('Sukrosa', 7, 'g'), tambahan('Laktosa', 6, 'g'), ...vitamin({ A: 25, D: 45, E: 20, K: 20, B1: 30, B2: 25, B3: 25, B5: 20, B6: 20, B9: 25, B12: 30 }),
        persen('Biotin', 8), persen('Kalium', 4), persen('Kalsium', 20), persen('Fosfor', 20), persen('Magnesium', 10), persen('Zat Besi', 10), persen('Zink', 10), persen('Selenium', 30), tambahan('Klorida', 151, 'mg')],
      bahan: 'Susu Sapi Segar & Padatan Susu (49,9%), Air, Gula, Kakao Bubuk (0,85%), Penstabil Nabati, Perisa Sintetik, Premiks Vitamin.',
      alergen: lihatTebal, kodeAlergen: ['susu'],
      peringatan: ['Tidak untuk menggantikan Air Susu Ibu.', 'Tidak Cocok untuk Bayi sampai usia 12 bulan.'],
      tag: ['tidak_untuk_bayi'], foto: ['IMG_8481.jpeg', 'IMG_8482.jpeg'],
      catatan: ['Bahan bercetak tebal: Susu Sapi Segar & Padatan Susu.']
    })
  ] };
});
