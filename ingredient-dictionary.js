/* PilahGizi — kamus "nama lain" bahan (langkah 4 v0.5.0).
   Modul murni (browser: window.PGKamus; Node: require). Deterministik, tanpa I/O.

   Isi: frasa yang menandai kelompok (gula, karbohidrat cepat cerna bukan gula, poliol, pemanis buatan,
   sumber natrium, lemak trans) dan turunan alergen (kode alergen skema v2).
   - SEMUA entri berstatus "belum_ditinjau": belum ada peninjau gizi. Sumber primer belum dicantumkan (null).
   - Penjelasan sengaja pendek dan netral; tidak ada klaim sehat/berbahaya.
   - Pencocokan frasa terpanjang pada token kata; frasa penghalang (mis. "non hydrogenated") mencegah salah cocok.
   - Hasil kamus adalah USULAN. Alergen selalu usulan kurator.
   - Memindai `tercetak`, `keterangan_tercetak`, dan kode INS. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGKamus = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STATUS = 'belum_ditinjau';
  const KELOMPOK = {
    gula: 'Gula',
    karbohidrat_cepat_cerna: 'Karbohidrat cepat cerna (bukan gula)',
    poliol: 'Poliol (gula alkohol)',
    pemanis_buatan: 'Pemanis buatan',
    natrium: 'Sumber natrium',
    lemak_trans: 'Kemungkinan sumber lemak trans'
  };

  /* Entri: [id, nama_baku, kelompok|null, alergen|null, frasa[], penjelasan, opsi?]
     opsi.ragu = alasan: kecocokan selalu diberi peringatan untuk dicek kurator.
     opsi.penghalang = true: frasa dikenali tetapi tidak menandai apa pun (mencegah frasa pendek ikut cocok). */
  const DATA = [
    // ---- gula ----
    ['gula', 'gula', 'gula', null, ['gula', 'sugar', 'gula pasir', 'gula tebu', 'cane sugar', 'gula kastor', 'gula halus', 'icing sugar', 'gula batu'], 'Gula.'],
    ['sukrosa', 'sukrosa', 'gula', null, ['sukrosa', 'sucrose'], 'Nama kimia gula pasir.'],
    ['gula-aren', 'gula aren / gula kelapa / gula merah', 'gula', null, ['gula aren', 'gula kelapa', 'gula merah', 'gula jawa', 'palm sugar', 'coconut sugar', 'brown sugar', 'gula cokelat', 'gula coklat'], 'Gula dari nira atau gula yang belum dimurnikan penuh.'],
    ['gula-inversi', 'gula inversi', 'gula', null, ['gula inversi', 'invert sugar', 'sirup gula inversi'], 'Gula yang dipecah menjadi glukosa dan fruktosa.'],
    ['glukosa', 'glukosa / dekstrosa', 'gula', null, ['glukosa', 'glucose', 'dekstrosa', 'dextrose'], 'Jenis gula.'],
    ['sirup-glukosa', 'sirup glukosa', 'gula', null, ['sirup glukosa', 'glucose syrup', 'sirup glukosa kering', 'glucose syrup solids', 'sirup jagung', 'corn syrup', 'sirup maltosa', 'maltose syrup'], 'Sirup dari pati yang berisi gula.'],
    ['fruktosa', 'fruktosa', 'gula', null, ['fruktosa', 'fructose', 'sirup fruktosa', 'fructose syrup'], 'Jenis gula.'],
    ['hfcs', 'sirup jagung tinggi fruktosa', 'gula', null, ['sirup jagung tinggi fruktosa', 'high fructose corn syrup', 'hfcs', 'sirup glukosa fruktosa', 'glucose fructose syrup'], 'Sirup gula dari jagung.'],
    ['laktosa', 'laktosa', 'gula', 'susu', ['laktosa', 'lactose'], 'Gula yang ada di susu.'],
    ['maltosa', 'maltosa', 'gula', null, ['maltosa', 'maltose'], 'Jenis gula.'],
    ['madu', 'madu', 'gula', null, ['madu', 'honey'], 'Madu termasuk sumber gula.'],
    ['molase', 'molase', 'gula', null, ['molase', 'molasses', 'tetes tebu'], 'Sirup sisa pembuatan gula tebu.'],
    ['konsentrat-buah', 'konsentrat / jus buah pekat', 'gula', null, ['konsentrat buah', 'fruit juice concentrate', 'fruit concentrate', 'jus buah pekat', 'sari buah pekat'], 'Sari buah pekat; gulanya ikut terhitung sebagai gula.', { ragu: 'bergantung bentuk bahan; periksa apakah konsentrat sari buah' }],
    ['ekstrak-malt', 'ekstrak malt', 'gula', 'gluten', ['ekstrak malt', 'malt extract', 'malt'], 'Ekstrak serealia yang banyak berisi maltosa.', { ragu: 'kadar gula dan asal serealia perlu dicek' }],
    // ---- karbohidrat cepat cerna bukan gula ----
    ['maltodekstrin', 'maltodekstrin', 'karbohidrat_cepat_cerna', null, ['maltodekstrin', 'maltodextrin'], 'Karbohidrat dari pati yang cepat dicerna; biasanya tidak dihitung sebagai gula di tabel gizi.'],
    ['dekstrin', 'dekstrin', 'karbohidrat_cepat_cerna', null, ['dekstrin', 'dextrin'], 'Karbohidrat dari pati.', { ragu: 'ada jenis dekstrin yang tahan cerna' }],
    // ---- poliol ----
    ['sorbitol', 'sorbitol', 'poliol', null, ['sorbitol', 'sirup sorbitol', 'sorbitol syrup'], 'Pemanis golongan poliol.'],
    ['xilitol', 'xilitol', 'poliol', null, ['xilitol', 'xylitol'], 'Pemanis golongan poliol.'],
    ['maltitol', 'maltitol', 'poliol', null, ['maltitol', 'sirup maltitol', 'maltitol syrup'], 'Pemanis golongan poliol.'],
    ['manitol', 'manitol', 'poliol', null, ['manitol', 'mannitol'], 'Pemanis golongan poliol.'],
    ['eritritol', 'eritritol', 'poliol', null, ['eritritol', 'erythritol'], 'Pemanis golongan poliol.'],
    ['isomalt', 'isomalt', 'poliol', null, ['isomalt'], 'Pemanis golongan poliol.'],
    ['laktitol', 'laktitol', 'poliol', null, ['laktitol', 'lactitol'], 'Pemanis golongan poliol.'],
    // ---- pemanis buatan ----
    ['pemanis-buatan', 'pemanis buatan', 'pemanis_buatan', null, ['pemanis buatan', 'artificial sweetener', 'artificial sweeteners'], 'Golongan pemanis buatan.'],
    ['aspartam', 'aspartam', 'pemanis_buatan', null, ['aspartam', 'aspartame'], 'Pemanis buatan.'],
    ['asesulfam', 'asesulfam-K', 'pemanis_buatan', null, ['asesulfam k', 'asesulfam kalium', 'acesulfame k', 'acesulfame potassium', 'asesulfam'], 'Pemanis buatan.'],
    ['sukralosa', 'sukralosa', 'pemanis_buatan', null, ['sukralosa', 'sucralose'], 'Pemanis buatan.'],
    ['sakarin', 'sakarin', 'pemanis_buatan', null, ['sakarin', 'saccharin', 'natrium sakarin', 'sodium saccharin'], 'Pemanis buatan.'],
    ['siklamat', 'siklamat', 'pemanis_buatan', null, ['siklamat', 'cyclamate', 'natrium siklamat', 'sodium cyclamate'], 'Pemanis buatan.'],
    ['neotam', 'neotam', 'pemanis_buatan', null, ['neotam', 'neotame'], 'Pemanis buatan.'],
    // ---- natrium ----
    ['garam', 'garam', 'natrium', null, ['garam', 'salt', 'garam dapur', 'garam beriodium', 'iodized salt', 'natrium klorida', 'sodium chloride'], 'Garam dapur (natrium klorida), sumber natrium.'],
    ['natrium', 'senyawa natrium', 'natrium', null, ['natrium', 'sodium', 'dinatrium', 'disodium', 'mononatrium', 'monosodium', 'trinatrium', 'trisodium'], 'Bahan bernama "natrium/sodium" menambah natrium.'],
    ['msg', 'mononatrium glutamat (MSG)', 'natrium', null, ['mononatrium glutamat', 'monosodium glutamat', 'monosodium glutamate', 'msg', 'vetsin'], 'Penguat rasa yang mengandung natrium.'],
    // ---- lemak trans ----
    ['hidrogenasi-sebagian', 'minyak terhidrogenasi sebagian', 'lemak_trans', null, ['terhidrogenasi sebagian', 'hidrogenasi sebagian', 'partially hydrogenated', 'lemak trans', 'trans fat'], 'Minyak terhidrogenasi sebagian dapat mengandung lemak trans.'],
    ['hidrogenasi', 'minyak terhidrogenasi (tidak disebut sebagian/penuh)', 'lemak_trans', null, ['terhidrogenasi', 'hydrogenated'], 'Minyak terhidrogenasi; jenisnya tidak disebut.', { ragu: 'hidrogenasi penuh dan sebagian berbeda; label tidak menyebut' }],
    ['non-hidrogenasi', 'minyak tidak terhidrogenasi', null, null, ['non hydrogenated', 'non hidrogenasi', 'tidak terhidrogenasi', 'non terhidrogenasi'], '', { penghalang: true }],
    // ---- turunan alergen (kode PerBPOM 31/2018 Pasal 49 ayat (3) jo. 20/2021) ----
    ['gluten', 'serealia mengandung gluten', null, 'gluten', ['gluten', 'gandum', 'wheat', 'terigu', 'tepung terigu', 'wheat flour', 'barley', 'jelai', 'rye', 'gandum hitam', 'oat', 'oats', 'spelt'], 'Turunan serealia mengandung gluten.'],
    ['susu', 'susu dan turunannya', null, 'susu', ['susu', 'milk', 'dairy', 'kasein', 'casein', 'kaseinat', 'caseinate', 'whey', 'keju', 'cheese', 'mentega', 'butter', 'milk protein', 'protein susu', 'skim'], 'Turunan susu.'],
    ['kedelai', 'kedelai dan turunannya', null, 'kedelai', ['kedelai', 'soy', 'soya', 'soybean', 'soybeans', 'lesitin kedelai', 'soy lecithin', 'susu kedelai', 'soy milk', 'kecap', 'tahu', 'tempe'], 'Turunan kedelai.'],
    ['telur', 'telur', null, 'telur', ['telur', 'egg', 'eggs', 'kuning telur', 'putih telur', 'egg yolk'], 'Turunan telur.'],
    ['kacang-tanah', 'kacang tanah', null, 'kacang_tanah', ['kacang tanah', 'peanut', 'peanuts', 'groundnut'], 'Kacang tanah.'],
    ['ikan', 'ikan', null, 'ikan', ['ikan', 'fish', 'kecap ikan', 'fish sauce', 'teri', 'anchovy'], 'Turunan ikan.'],
    ['krustase', 'krustase', null, 'krustase', ['udang', 'shrimp', 'prawn', 'kepiting', 'crab', 'lobster', 'crustacean', 'rebon', 'terasi'], 'Turunan krustase.'],
    ['moluska', 'moluska', null, 'moluska', ['kerang', 'tiram', 'oyster', 'cumi', 'squid', 'sotong', 'mussel', 'clam'], 'Turunan moluska.'],
    // Jenis: FDA, Questions and Answers Regarding Food Allergen Labeling (edisi 5), Tabel 1. Ejaan "Kacang Hazel": label fisik Nabati Richeese.
    ['kacang-pohon', 'kacang pohon', null, 'kacang_pohon', ['kacang pohon', 'tree nut', 'tree nuts', 'almon', 'almond', 'kenari', 'walnut',
      'kacang hazel', 'hazelnut', 'kacang mete', 'kacang mede', 'mete', 'mede', 'cashew', 'pistasio', 'pistachio', 'makadamia', 'macadamia', 'pekan', 'pecan', 'kacang brazil'], 'Kacang pohon.'],
    ['sulfit', 'sulfit', null, 'sulfit', ['sulfit', 'sulphite', 'sulfite', 'metabisulfit', 'metabisulphite', 'bisulfit', 'belerang dioksida', 'sulfur dioxide'], 'Sulfit (wajib dicantumkan bila ≥ 10 mg/kg).', { ragu: 'kewajiban label bergantung kadar ≥ 10 mg/kg' }],
    ['wijen', 'wijen', null, 'wijen', ['wijen', 'sesame'], 'Wijen (di luar daftar BPOM; muncul di label ekspor).'],
    // ---- penghalang umum ----
    ['krimer', 'krimer', null, null, ['krimer nabati', 'non dairy creamer', 'non dairy'], '', { penghalang: true }],
    ['santan', 'santan', null, null, ['susu kelapa', 'coconut milk'], '', { penghalang: true }]
  ];

  /* Kode INS → kelompok/alergen. Hanya kode yang namanya jelas mengandung natrium atau termasuk sulfit. */
  const INS = {
    '211': { nama: 'natrium benzoat', kelompok: 'natrium' },
    '221': { nama: 'natrium sulfit', kelompok: 'natrium', alergen: 'sulfit' },
    '222': { nama: 'natrium bisulfit', kelompok: 'natrium', alergen: 'sulfit' },
    '223': { nama: 'natrium metabisulfit', kelompok: 'natrium', alergen: 'sulfit' },
    '220': { nama: 'belerang dioksida', alergen: 'sulfit' },
    '224': { nama: 'kalium metabisulfit', alergen: 'sulfit' },
    '250': { nama: 'natrium nitrit', kelompok: 'natrium' },
    '251': { nama: 'natrium nitrat', kelompok: 'natrium' },
    '262(i)': { nama: 'natrium asetat', kelompok: 'natrium' },
    '331': { nama: 'natrium sitrat', kelompok: 'natrium' },
    '331(i)': { nama: 'mononatrium sitrat', kelompok: 'natrium' },
    '331(iii)': { nama: 'trinatrium sitrat', kelompok: 'natrium' },
    '339': { nama: 'natrium fosfat', kelompok: 'natrium' },
    '452(i)': { nama: 'natrium polifosfat', kelompok: 'natrium' },
    '500': { nama: 'natrium karbonat', kelompok: 'natrium' },
    '500(i)': { nama: 'natrium karbonat', kelompok: 'natrium' },
    '500(ii)': { nama: 'natrium hidrogen karbonat', kelompok: 'natrium' },
    '621': { nama: 'mononatrium glutamat', kelompok: 'natrium' },
    '627': { nama: 'dinatrium guanilat', kelompok: 'natrium' },
    '631': { nama: 'dinatrium inosinat', kelompok: 'natrium' },
    '635': { nama: 'dinatrium 5\'-ribonukleotida', kelompok: 'natrium' },
    '950': { nama: 'asesulfam-K', kelompok: 'pemanis_buatan' },
    '951': { nama: 'aspartam', kelompok: 'pemanis_buatan' },
    '952': { nama: 'siklamat', kelompok: 'pemanis_buatan' },
    '954': { nama: 'sakarin', kelompok: 'pemanis_buatan' },
    '955': { nama: 'sukralosa', kelompok: 'pemanis_buatan' },
    '420': { nama: 'sorbitol', kelompok: 'poliol' },
    '421': { nama: 'manitol', kelompok: 'poliol' },
    '953': { nama: 'isomalt', kelompok: 'poliol' },
    '965': { nama: 'maltitol', kelompok: 'poliol' },
    '966': { nama: 'laktitol', kelompok: 'poliol' },
    '967': { nama: 'xilitol', kelompok: 'poliol' },
    '968': { nama: 'eritritol', kelompok: 'poliol' }
  };

  /* Awalan yang menandakan nama rasa (perisa/flavor). Kecocokan bahan pangan di dalamnya diberi tanda ragu:
     "Perisa sintetik madu" belum tentu berisi madu. */
  const AWALAN_PERISA = /^(perisa|flavou?r|flavouring|flavoring|aroma|essence|esens)\b/i;

  const ENTRI = DATA.map(([id, nama_baku, kelompok, alergen, frasa, penjelasan, opsi = {}]) => ({
    id, nama_baku, kelompok, alergen, frasa, penjelasan, sumber: null, status: STATUS,
    ragu: opsi.ragu || null, penghalang: !!opsi.penghalang
  }));

  // ---------- tokenisasi & indeks frasa ----------
  function token(teks) {
    const out = [];
    const re = /[a-z0-9À-ɏ]+/gi;
    let m;
    while ((m = re.exec(String(teks)))) out.push({ k: m[0].toLowerCase(), awal: m.index, akhir: m.index + m[0].length });
    return out;
  }
  const INDEKS = new Map();   // token pertama → [{tok:[...], entri}] urut panjang menurun
  for (const e of ENTRI) for (const f of e.frasa) {
    const tok = token(f).map(t => t.k);
    if (!tok.length) continue;
    if (!INDEKS.has(tok[0])) INDEKS.set(tok[0], []);
    INDEKS.get(tok[0]).push({ tok, entri: e, frasa: f });
  }
  for (const daftar of INDEKS.values()) daftar.sort((a, b) => b.tok.length - a.tok.length);

  /** Cocokkan frasa terpanjang pada teks. Mengembalikan [{entri, frasa, awal, akhir}] (penghalang tidak ikut). */
  function cocokkanTeks(teks) {
    const tk = token(teks), out = [];
    for (let i = 0; i < tk.length;) {
      const kandidat = INDEKS.get(tk[i].k) || [];
      const hit = kandidat.find(c => c.tok.every((t, j) => tk[i + j] && tk[i + j].k === t));
      if (!hit) { i++; continue; }
      const akhirTok = tk[i + hit.tok.length - 1];
      if (!hit.entri.penghalang) out.push({ entri: hit.entri, frasa: hit.frasa, awal: tk[i].awal, akhir: akhirTok.akhir });
      i += hit.tok.length;
    }
    return out;
  }

  /** Apakah gabungan dua teks bersebelahan persis sama dengan satu frasa kamus yang lebih panjang? */
  function frasaGabungan(a, b) {
    const tok = token(`${a} ${b}`).map(t => t.k);
    const kandidat = INDEKS.get(tok[0]) || [];
    const hit = kandidat.find(c => c.tok.length === tok.length && c.tok.every((t, j) => tok[j] === t));
    return hit && !hit.entri.penghalang ? hit : null;
  }

  /** Analisis komposisi bertingkat (lapis2.komposisi atau keluaran pemecah).
      Mengembalikan { temuan: [...], peringatan: [...] }. */
  function analisis(komposisi) {
    const temuan = [], peringatan = [];
    (function jelajah(arr, jalur, perisaInduk) {
      (arr || []).forEach((n, i) => {
        if (!n || typeof n.tercetak !== 'string') return;
        const j = jalur.concat(i);
        const urutan = j.map(x => x + 1).join('.');
        const perisa = perisaInduk || AWALAN_PERISA.test(n.tercetak);
        const catat = (sumber, teksCocok, entri, info = {}) => {
          const raguPerisa = perisa && entri.kelompok !== 'natrium' && entri.kelompok !== 'pemanis_buatan' && entri.kelompok !== 'poliol';
          const ragu = info.ragu || entri.ragu || (raguPerisa ? 'disebut dalam nama perisa; belum tentu bahannya ada' : null);
          temuan.push({ jalur: j, urutan, tercetak: n.tercetak, sumber, teks_cocok: teksCocok, entri_id: entri.id, nama_baku: entri.nama_baku,
            kelompok: entri.kelompok, alergen: entri.alergen, ragu, status: STATUS });
          if (ragu) peringatan.push({ kode: 'KAMUS_RAGU', jalur: j, pesan: `"${teksCocok}" (${entri.nama_baku}): ${ragu}` });
        };
        for (const m of cocokkanTeks(n.tercetak)) catat('tercetak', n.tercetak.slice(m.awal, m.akhir), m.entri);
        if (typeof n.keterangan_tercetak === 'string') {
          for (const m of cocokkanTeks(n.keterangan_tercetak)) catat('keterangan', n.keterangan_tercetak.slice(m.awal, m.akhir), m.entri);
        }
        if (typeof n.ins === 'string') {
          const kodeIns = INS[n.ins] || INS[n.ins.replace(/\(.*\)$/, '')];
          if (kodeIns) catat('ins', `INS ${n.ins}`, { id: `ins-${n.ins}`, nama_baku: kodeIns.nama, kelompok: kodeIns.kelompok || null, alergen: kodeIns.alergen || null, ragu: kodeIns.alergen === 'sulfit' ? 'kewajiban label sulfit bergantung kadar' : null });
        }
        // Kata terpecah: elemen ini + saudara berikutnya = satu frasa kamus.
        const berikut = arr[i + 1];
        if (berikut && typeof berikut.tercetak === 'string' && !n.isi && !berikut.isi) {
          const g = frasaGabungan(n.tercetak, berikut.tercetak);
          if (g) peringatan.push({ kode: 'KATA_TERPECAH', jalur: j, pesan: `"${n.tercetak}" + "${berikut.tercetak}" mungkin satu bahan: "${g.frasa}" (${g.entri.nama_baku})` });
        }
        jelajah(n.isi, j, perisa);
      });
    })(komposisi, [], false);
    return { temuan, peringatan };
  }

  /** Nilai gula total per tabel gizi (teks siap tampil diserahkan ke UI). */
  function gulaTotal(produk) {
    const out = [];
    for (const t of (produk && Array.isArray(produk.gizi) ? produk.gizi : [])) {
      const v = t && t.nilai ? t.nilai.sugar : null;
      out.push({ basis: t.basis, kondisi: t.kondisi, takaran_saji: t.takaran_saji || null, nilai: v && Number.isFinite(v.nilai) ? v.nilai : null, kualifier: v ? v.kualifier : null });
    }
    return out;
  }

  /** Data kotak "Jenis gula yang ditemukan".
      komposisi = lapis2.komposisi (kurasi) atau keluaran pemecah (usulan).
      Gabungan: kelompok_kamus hasil kurasi (sumber "kurasi") + temuan kamus (sumber "kamus").
      Temuan ragu dipisah agar tidak tercampur dengan yang jelas. */
  function jenisGula(komposisi, produk) {
    const { temuan, peringatan } = analisis(komposisi);
    const gula = [], ragu = [], karbo = [], pemanisLain = [];
    const sudah = new Set();
    const tambah = (daftar, x) => { const k = `${daftar === gula ? 'g' : daftar === ragu ? 'r' : daftar === karbo ? 'k' : 'p'}|${x.urutan}|${x.teks}`; if (!sudah.has(k)) { sudah.add(k); daftar.push(x); } };
    (function kurasi(arr, jalur) {
      (arr || []).forEach((n, i) => {
        const j = jalur.concat(i), urutan = j.map(x => x + 1).join('.');
        const kk = Array.isArray(n.kelompok_kamus) ? n.kelompok_kamus : [];
        if (kk.includes('gula')) tambah(gula, { urutan, teks: n.tercetak, sumber: 'kurasi', keterangan: false });
        if (kk.includes('karbohidrat_cepat_cerna')) tambah(karbo, { urutan, teks: n.tercetak, sumber: 'kurasi', keterangan: false });
        if (kk.includes('poliol') || kk.includes('pemanis_buatan')) tambah(pemanisLain, { urutan, teks: n.tercetak, sumber: 'kurasi', keterangan: false });
        kurasi(n.isi, j);
      });
    })(komposisi, []);
    for (const t of temuan) {
      const x = { urutan: t.urutan, teks: t.sumber === 'keterangan' ? t.teks_cocok : t.tercetak, nama_baku: t.nama_baku, sumber: 'kamus', keterangan: t.sumber === 'keterangan', ragu: t.ragu };
      if (t.kelompok === 'gula') tambah(t.ragu ? ragu : gula, x);
      else if (t.kelompok === 'karbohidrat_cepat_cerna') tambah(t.ragu ? ragu : karbo, x);
      else if (t.kelompok === 'poliol' || t.kelompok === 'pemanis_buatan') tambah(pemanisLain, x);
    }
    // Item kamus yang sama dengan item kurasi (urutan & teks sama) tidak digandakan.
    const kunciKurasi = new Set(gula.filter(x => x.sumber === 'kurasi').map(x => `${x.urutan}|${x.teks}`));
    const bersih = d => d.filter(x => x.sumber === 'kurasi' || !kunciKurasi.has(`${x.urutan}|${x.teks}`));
    return { gula: bersih(gula), ragu, karbo, pemanisLain, gulaTotal: gulaTotal(produk), peringatan, status: STATUS };
  }

  return { ENTRI, INS, KELOMPOK, STATUS, token, cocokkanTeks, analisis, jenisGula, gulaTotal };
});
