/* PilahGizi — isi gambar "Bagikan perbandingan" (v0.5.1). Logika murni, UMD (browser: window.PGBagikan; Node: require).
   Menyusun TEKS yang digambar (tanpa canvas) agar bisa diuji: nama dua produk, nilai per kemasan nutrien yang
   disorot dan nutrien lain, catatan wajib, tanggal. Tanpa data pribadi (tidak ada catatan makan/belanja/riwayat).
   Penggambaran canvas ada di app.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGBagikan = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const CATATAN = 'Data dari label kemasan · bukan penilaian kesehatan';
  const LEBAR = 1080;

  /** @param N  modul nutrition.js
      @param teksNilai (nilai, key) → string tampil (null → "—")
      @param tanggalTeks tanggal pembuatan, sudah diformat */
  function isiPerbandingan(a, b, fokus, N, teksNilai, tanggalTeks) {
    if (!a || !b) return null;
    const nama = p => `${p.name} · ${p.variant}`;
    const ukuran = p => `${p.brand} · isi ${teksAngka(p.packageSize)} ${N.unitOf(p)}`;
    const baris = key => ({ key, label: N.NUTRIENTS[key].label, a: teksNilai(N.perPackage(a, key), key), b: teksNilai(N.perPackage(b, key), key) });
    const status = [a, b].some(p => p.status === 'demo') ? 'Berisi data simulasi/fiktif untuk pengujian.'
      : [a, b].some(p => p.status !== 'verified') ? 'Sebagian data belum diverifikasi dengan kemasan fisik.' : '';
    const adaKosong = N.KEYS.some(k => N.perPackage(a, k) === null || N.perPackage(b, k) === null);
    const catatanLain = [];
    if (Number(a.packageSize) !== Number(b.packageSize)) catatanLain.push('Isi kemasan berbeda; total per kemasan tidak setara.');
    if (adaKosong) catatanLain.push('— = tidak tercantum di label, bukan nol.');
    return {
      judul: 'Perbandingan per kemasan',
      produk: [{ nama: nama(a), sub: ukuran(a) }, { nama: nama(b), sub: ukuran(b) }],
      sorot: baris(fokus),
      lain: N.KEYS.filter(k => k !== fokus).map(baris),
      catatan: CATATAN, catatanLain, status, tanggal: tanggalTeks
    };
  }
  function teksAngka(v) {
    const n = Number(v);
    return Number.isFinite(n) ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n) : '—';
  }
  /** Pecah teks menjadi baris yang lebarnya ≤ maks menurut `ukur(teks)`; kata yang terlalu panjang dipotong per huruf. */
  function bungkus(teks, maks, ukur) {
    const kata = String(teks || '').split(/\s+/).filter(Boolean), out = [];
    let baris = '';
    for (const k of kata) {
      const coba = baris ? `${baris} ${k}` : k;
      if (ukur(coba) <= maks) { baris = coba; continue; }
      if (baris) out.push(baris);
      if (ukur(k) <= maks) { baris = k; continue; }
      let pot = '';
      for (const h of k) { if (ukur(pot + h) > maks && pot) { out.push(pot); pot = h; } else pot += h; }
      baris = pot;
    }
    if (baris) out.push(baris);
    return out.length ? out : [''];
  }
  function namaBerkas(tanggalIso) { return `pilahgizi-perbandingan-${tanggalIso}.png`; }
  return { CATATAN, LEBAR, isiPerbandingan, bungkus, namaBerkas };
});
