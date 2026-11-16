/* PilahGizi — riwayat "Terakhir dilihat" (v0.5.1). Logika murni, UMD (browser: window.PGRiwayat; Node: require).
   Hanya menyimpan ID produk + waktu + asal (scan/katalog). Disimpan di perangkat (localStorage
   `pilahgizi_riwayat_v1`), terpisah dari data app, tidak ikut ekspor. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGRiwayat = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAKS = 10;
  const ASAL = ['scan', 'katalog'];

  /** Bersihkan data tersimpan: hanya entri sah, tanpa duplikat, paling baru dulu, maks. 10. */
  function bersihkan(daftar) {
    if (!Array.isArray(daftar)) return [];
    const lihat = new Set(), out = [];
    for (const e of daftar) {
      if (!e || typeof e.productId !== 'string' || !e.productId || lihat.has(e.productId)) continue;
      lihat.add(e.productId);
      out.push({ productId: e.productId, at: typeof e.at === 'string' ? e.at : '', via: ASAL.includes(e.via) ? e.via : 'scan' });
      if (out.length >= MAKS) break;
    }
    return out;
  }
  /** Catat produk yang dibuka: pindah ke depan (tanpa duplikat), potong ke 10. Tidak mengubah masukan. */
  function catat(daftar, productId, via, now = new Date()) {
    if (typeof productId !== 'string' || !productId) return bersihkan(daftar);
    const e = { productId, at: now.toISOString(), via: ASAL.includes(via) ? via : 'scan' };
    return bersihkan([e, ...bersihkan(daftar).filter(x => x.productId !== productId)]);
  }
  /** Entri yang produknya masih ada di katalog (produk terhapus tidak ditampilkan, tapi tidak dibuang). */
  function yangAda(daftar, adaFn) {
    return bersihkan(daftar).filter(e => adaFn(e.productId));
  }
  return { MAKS, bersihkan, catat, yangAda };
});
