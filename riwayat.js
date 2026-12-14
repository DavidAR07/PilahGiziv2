/* PilahGizi — riwayat "Terakhir dilihat" (v0.5.1 + dukungan batas tier Free/Premium).
   Logika murni, UMD (browser: window.PGRiwayat; Node: require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGRiwayat = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAKS = 10;
  const ASAL = ['scan', 'katalog'];

  /** Bersihkan data tersimpan: hanya entri sah, tanpa duplikat, paling baru dulu, opsional dibatasi `maks`. */
  function bersihkan(daftar, maks = MAKS) {
    if (!Array.isArray(daftar)) return [];
    const batas = Number.isFinite(maks) && maks > 0 ? maks : Infinity;
    const lihat = new Set(), out = [];
    for (const e of daftar) {
      if (!e || typeof e.productId !== 'string' || !e.productId || lihat.has(e.productId)) continue;
      lihat.add(e.productId);
      out.push({ productId: e.productId, at: typeof e.at === 'string' ? e.at : '', via: ASAL.includes(e.via) ? e.via : 'scan' });
      if (out.length >= batas) break;
    }
    return out;
  }
  /** Catat produk yang dibuka: pindah ke depan (tanpa duplikat), potong sesuai `maks`. Tidak mengubah masukan. */
  function catat(daftar, productId, via, now = new Date(), maks = MAKS) {
    if (typeof productId !== 'string' || !productId) return bersihkan(daftar, maks);
    const e = { productId, at: now.toISOString(), via: ASAL.includes(via) ? via : 'scan' };
    return bersihkan([e, ...bersihkan(daftar, Infinity).filter(x => x.productId !== productId)], maks);
  }
  /** Entri yang produknya masih ada di katalog, dengan opsi pemotongan tampilan sesuai batas tier. */
  function yangAda(daftar, adaFn, maks = MAKS) {
    return bersihkan(daftar, maks).filter(e => adaFn(e.productId));
  }
  return { MAKS, bersihkan, catat, yangAda };
});
