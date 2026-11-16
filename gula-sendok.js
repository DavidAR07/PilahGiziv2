/* PilahGizi — gula sebagai sendok teh (v0.5.1, FITUR PENELITIAN, default mati). UMD (window.PGSendok / require).
   Asumsi tertulis: 1 sdt ≈ 4 g. Pembulatan ke ½ sendok terdekat; tidak ada pecahan lain (¼, ⅓) agar tidak
   memberi kesan presisi palsu. Nilai bertanda "<" (batas atas) dibulatkan KE ATAS ke ½ sendok dan ditulis
   "< … sdt" agar tetap batas atas yang benar. Nilai > 0 yang terlalu kecil untuk ½ sendok ditulis "< ½ sdt",
   bukan "0 sdt". Nilai kosong (null) → tidak ditampilkan.
   Varian tampilan disiapkan untuk uji A/B Mode Uji Pengguna (v0.8): 'gram' | 'gram+sendok'. Lihat decision_log. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGSendok = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const GRAM_PER_SDT = 4;
  const ASUMSI = '1 sdt ≈ 4 g';
  const VARIAN = ['gram', 'gram+sendok'];
  const VARIAN_BAWAAN = 'gram';
  const MAKS_IKON = 20;

  function varianSah(v) { return VARIAN.includes(v) ? v : VARIAN_BAWAAN; }
  /** "½", "1", "1½", "12" */
  function teksSetengah(x) {
    const utuh = Math.floor(x), sisa = x - utuh;
    if (sisa < 0.25) return String(utuh);
    return utuh ? `${utuh}½` : '½';
  }
  /** @param gram nilai gula (g) atau batas atas bila kurangDari
      @returns null bila tidak ada nilai; selain itu { sdt, teks, kurangDari, penuh, setengah, lebih } */
  function hitung(gram, opsi = {}) {
    if (gram === null || gram === undefined || gram === '' || !Number.isFinite(Number(gram)) || Number(gram) < 0) return null;
    const g = Number(gram), kurangDari = opsi.kurangDari === true;
    const mentah = g / GRAM_PER_SDT;
    let sdt, teks;
    if (kurangDari) {
      sdt = Math.max(0.5, Math.ceil(mentah * 2 - 1e-9) / 2);
      teks = `< ${teksSetengah(sdt)} sdt`;
    } else if (g === 0) {
      sdt = 0; teks = '0 sdt';
    } else {
      sdt = Math.round(mentah * 2) / 2;
      if (sdt === 0) { sdt = 0.5; teks = '< ½ sdt'; return bentuk(sdt, teks, true); }
      teks = `≈ ${teksSetengah(sdt)} sdt`;
    }
    return bentuk(sdt, teks, kurangDari);
  }
  function bentuk(sdt, teks, kurangDari) {
    const penuh = Math.floor(sdt), setengah = sdt - penuh >= 0.25 ? 1 : 0;
    const total = penuh + setengah;
    return { sdt, teks, kurangDari, penuh: Math.min(penuh, MAKS_IKON), setengah: penuh >= MAKS_IKON ? 0 : setengah, lebih: Math.max(0, total - MAKS_IKON) };
  }
  return { GRAM_PER_SDT, ASUMSI, VARIAN, VARIAN_BAWAAN, MAKS_IKON, varianSah, hitung, teksSetengah };
});
