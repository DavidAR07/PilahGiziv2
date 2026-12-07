(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGProfil = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LAMA = 'pilahgizi_v3', DATA = 'pilahgizi_v4', SESI = 'pilahgizi_sesi_v1', RIWAYAT = 'pilahgizi_riwayat_v2';
  const LEGACY = ['pilahgizi_mvp_v2', 'pilahgizi_mvp_v1'];
  const objek = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const ruang = () => ({ belanja: [], consumption: [], focus: 'sugar', preferensi: '', iklanDisembunyikan: {} });
  const baru = () => ({ skema: 4, katalog: {}, perangkat: {}, tamu: ruang(), profil: {} });
  const sah = v => objek(v) && v.skema === 4 && ['katalog', 'perangkat', 'tamu', 'profil'].every(k => objek(v[k]));

  function baca(storage) {
    let tidakTersedia = false;
    const ambil = key => {
      try { return storage.getItem(key); }
      catch (err) { tidakTersedia = true; throw err; }
    };
    try {
      const raw = ambil(DATA);
      if (raw !== null) {
        const data = JSON.parse(raw);
        if (!sah(data)) throw new Error('Skema tidak dikenal');
        return { data, raw };
      }
      const lama = ambil(LAMA);
      let cadangan = lama, legacy = false;
      if (lama === null) for (const key of LEGACY) {
        cadangan = ambil(key);
        if (cadangan !== null) { legacy = true; break; }
      }
      const sumber = cadangan === null ? null : JSON.parse(cadangan);
      if (cadangan !== null && !objek(sumber)) throw new Error('Cadangan tidak valid');
      return { data: baru(), raw, sumber, legacy };
    } catch { return tidakTersedia ? { data: baru(), raw: null, memori: true } : { data: baru(), raw: null, gagal: true }; }
  }
  function tulis(storage, raw, data) {
    try {
      if (!sah(data)) return { gagal: true };
      if (storage.getItem(DATA) !== raw) return { konflik: true };
      const next = JSON.stringify(data);
      if (next !== raw) storage.setItem(DATA, next);
      if (storage.getItem(DATA) !== next) return { gagal: true };
      return { raw: next };
    } catch { return { gagal: true }; }
  }
  function bacaObjek(storage, key) {
    try {
      const v = JSON.parse(storage.getItem(key));
      return objek(v) ? v : {};
    } catch { return {}; }
  }
  const numerik = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
  function tanggalSah(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const d = new Date(iso);
    return !isNaN(d) && d.toISOString().slice(0, 10) === iso;
  }
  const BAHAN = { susu: 'Susu', telur: 'Telur', kedelai: 'Kedelai', gluten: 'Gandum / gluten', kacang_tanah: 'Kacang tanah', kacang_pohon: 'Kacang pohon', ikan: 'Ikan', krustase: 'Krustasea', moluska: 'Moluska', sulfit: 'Sulfit', wijen: 'Wijen', pemanis_buatan: 'Pemanis buatan', fenilalanin: 'Fenilalanin' };
  const AKTIVITAS = ['Ringan', 'Sedang', 'Berat'];
  function isian({ nama, tinggiCm = null, kelompokAkg, aktivitas, preferensi, kategoriHindari }) {
    nama = typeof nama === 'string' ? nama.trim() : '';
    if (!nama || nama.length > 60 || (tinggiCm !== null && !numerik(tinggiCm))) return null;
    return { nama, tinggiCm, kelompokAkg: kelompokAkg || '', aktivitas: String(aktivitas || '').trim().slice(0, 100),
      preferensi: String(preferensi || '').trim().slice(0, 240), kategoriHindari: Array.isArray(kategoriHindari) ? [...new Set(kategoriHindari.filter(k => Object.hasOwn(BAHAN, k)))] : [] };
  }
  function catatBerat(lama, tanggal, kg, hariIni) {
    if (!tanggalSah(tanggal) || tanggal > hariIni || !numerik(kg)) return null;
    return [...lama.filter(e => e.tanggal !== tanggal), { id: tanggal, tanggal, kg }].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }
  function inisial(nama) { return nama.trim().split(/\s+/u).slice(0, 2).map(kata => Array.from(kata)[0]).join('').toLocaleUpperCase('id'); }
  function imt(cm, kg) {
    const nilai = numerik(cm) && numerik(kg) ? kg / (cm / 100) ** 2 : null;
    return numerik(nilai) ? nilai : null;
  }
  function kecocokan(label, profil, kamus) {
    if (!label) return {};
    const normal = teks => String(teks || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const istilah = String(profil.preferensi || '').split(',').map(normal).filter(Boolean);
    const kategori = new Set(profil.kategoriHindari || []);
    const langsung = teks => istilah.filter(k => ` ${normal(teks)} `.includes(` ${k} `));
    const cocok = teks => {
      const hasil = new Map();
      const tambah = nilai => { const key = normal(nilai); if (key && key !== 'skim' && !hasil.has(key)) hasil.set(key, nilai); };
      for (const k of langsung(teks)) tambah(k);
      for (const { entri, awal, akhir } of kamus(teks || '')) {
        if (kategori.has(entri.alergen) || kategori.has(entri.kelompok) ||
            langsung(entri.alergen?.replaceAll('_', ' ')).length || langsung(entri.nama_baku).length) tambah(teks.slice(awal, akhir));
      }
      for (const k of kategori) {
        if (k === 'fenilalanin' || k === 'krustase') {
          const nama = k === 'krustase' ? /\bkrustasea?\b/iu : /\bfenilalanin\b/iu;
          tambah(String(teks || '').match(nama)?.[0]);
        }
      }
      return [...hasil.values()];
    };
    const peringatan = (label.peringatan_tercetak || []).filter(teks => /^mengandung\b/iu.test(teks.trim()));
    return { mengandung: cocok(label.pernyataan_alergen), mungkin: cocok(label.dapat_mengandung),
      terkait: cocok([label.komposisi_tercetak, ...peringatan].filter(Boolean).join(' · ')) };
  }
  return { LAMA, DATA, SESI, RIWAYAT, BAHAN, AKTIVITAS, baca, tulis, bacaObjek, ruang, tanggalSah, isian, catatBerat, inisial, imt, kecocokan };
});
