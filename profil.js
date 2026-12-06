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
    try {
      const raw = storage.getItem(DATA);
      if (raw !== null) {
        const data = JSON.parse(raw);
        if (!sah(data)) throw new Error('Skema tidak dikenal');
        return { data, raw };
      }
      const lama = storage.getItem(LAMA);
      let cadangan = lama, legacy = false;
      if (lama === null) for (const key of LEGACY) {
        cadangan = storage.getItem(key);
        if (cadangan !== null) { legacy = true; break; }
      }
      const sumber = cadangan === null ? null : JSON.parse(cadangan);
      if (cadangan !== null && !objek(sumber)) throw new Error('Cadangan tidak valid');
      return { data: baru(), raw, sumber, legacy };
    } catch { return { data: baru(), raw: null, gagal: true }; }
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
  function isian({ nama, tinggiCm, kelompokAkg, aktivitas, preferensi }) {
    nama = typeof nama === 'string' ? nama.trim() : '';
    if (!nama || nama.length > 60 || (tinggiCm !== null && !numerik(tinggiCm))) return null;
    return { nama, tinggiCm, kelompokAkg: kelompokAkg || '', aktivitas: String(aktivitas || '').trim().slice(0, 100), preferensi: String(preferensi || '').trim().slice(0, 240) };
  }
  function catatBerat(lama, tanggal, kg, hariIni) {
    if (!tanggalSah(tanggal) || tanggal > hariIni || !numerik(kg)) return null;
    return [...lama.filter(e => e.tanggal !== tanggal), { id: tanggal, tanggal, kg }].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }
  function inisial(nama) { return nama.trim().split(/\s+/u).slice(0, 2).map(kata => Array.from(kata)[0]).join('').toLocaleUpperCase('id'); }
  return { LAMA, DATA, SESI, RIWAYAT, baca, tulis, bacaObjek, ruang, tanggalSah, isian, catatBerat, inisial };
});
