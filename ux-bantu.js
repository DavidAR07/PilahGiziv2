/* PilahGizi — bantuan UX murni (v0.5.2): hapus dengan "Urungkan", teks progres unduhan model.
   Tanpa DOM; dipakai app.js dan diuji di Node. Pola UMD (module.exports + window.PGUx). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGUx = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /** Lama notifikasi "Dihapus · Urungkan" (ms). */
  const DURASI_URUNGKAN = 5000;

  /** Hapus satu entri ber-id dari daftar tanpa mengubah daftar asli.
      Hasil: { daftar, terhapus: { index, item } } atau null bila id tidak ada. */
  function hapus(daftar, id) {
    if (!Array.isArray(daftar)) return null;
    const i = daftar.findIndex(x => x && x.id === id);
    if (i < 0) return null;
    return { daftar: daftar.slice(0, i).concat(daftar.slice(i + 1)), terhapus: { index: i, item: daftar[i] } };
  }
  /** Kembalikan entri yang dihapus ke posisi semula (dibatasi panjang daftar saat ini).
      Bila entri ber-id sama sudah ada, daftar tidak diubah (urungkan dua kali tidak menggandakan). */
  function urungkan(daftar, terhapus) {
    const d = Array.isArray(daftar) ? daftar : [];
    if (!terhapus || !terhapus.item) return d;
    if (d.some(x => x && x.id === terhapus.item.id)) return d;
    const i = Math.min(Math.max(0, Number(terhapus.index) || 0), d.length);
    return [...d.slice(0, i), terhapus.item, ...d.slice(i)];
  }

  const MB = 1024 * 1024;
  function angkaMB(b) {
    return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(b / MB);
  }
  /** Persen unduhan, dibulatkan ke bawah; tidak pernah 100 sebelum selesai, tidak pernah negatif. */
  function persen(diterima, total, selesai = false) {
    if (selesai) return 100;
    if (!(total > 0) || !(diterima > 0)) return 0;
    return Math.max(0, Math.min(99, Math.floor((diterima / total) * 100)));
  }
  /** Teks progres: "6,2 dari 17,3 MB · 36%". Total tidak diketahui → "6,2 MB diunduh". */
  function teksProgres(diterima, total) {
    const d = Math.max(0, Number(diterima) || 0);
    if (!(total > 0)) return `${angkaMB(d)} MB diunduh`;
    return `${angkaMB(Math.min(d, total))} dari ${angkaMB(total)} MB · ${persen(d, total)}%`;
  }

  return { DURASI_URUNGKAN, hapus, urungkan, persen, teksProgres };
});
