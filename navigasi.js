/* PilahGizi — logika navigasi murni (v0.5.2 + halaman paket). Tanpa DOM; dipakai app.js dan diuji di Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGNavigasi = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VERSI = 1;
  const TAB_UTAMA = ['scan', 'catalog', 'compare', 'basket', 'daily'];
  const HALAMAN = ['scan', 'catalog', 'compare', 'basket', 'daily', 'settings', 'product', 'research', 'masuk', 'daftar', 'profil', 'paket', 'lupa-sandi', 'sandi-baru'];

  function teksAman(v) { return typeof v === 'string' ? v : ''; }

  function bacaHash(hash) {
    const isi = teksAman(hash).replace(/^#/, '');
    const garis = isi.indexOf('/');
    const nama = garis < 0 ? isi : isi.slice(0, garis);
    if (nama === 'product') {
      let id = '';
      try { id = decodeURIComponent(garis < 0 ? '' : isi.slice(garis + 1)); } catch { id = ''; }
      return id ? { page: 'product', productId: id } : { page: 'scan' };
    }
    return { page: HALAMAN.includes(nama) ? nama : 'scan' };
  }
  function hashDari(lok) {
    return lok.page === 'product' ? `#product/${encodeURIComponent(teksAman(lok.productId))}` : `#${lok.page}`;
  }
  function samaLokasi(a, b) {
    if (!a || !b || a.page !== b.page) return false;
    if (a.page === 'product') return teksAman(a.productId) === teksAman(b.productId);
    if (a.page === 'compare') return teksAman(a.dari) === teksAman(b.dari);
    return true;
  }

  function adalahSubhalaman(lok) {
    if (!lok) return false;
    if (lok.page === 'compare') return !!lok.dari;
    return !TAB_UTAMA.includes(lok.page);
  }
  function induk(lok) {
    if (!lok || lok.page === 'scan') return null;
    if (lok.page === 'product') return { page: 'catalog' };
    if (lok.page === 'research') return { page: 'settings' };
    if (lok.page === 'paket') return { page: 'profil' };
    if (['daftar', 'lupa-sandi', 'sandi-baru'].includes(lok.page)) return { page: 'masuk' };
    if (lok.page === 'compare' && lok.dari) return { page: 'product', productId: lok.dari };
    return { page: 'scan' };
  }
  function rantaiInduk(lok) {
    const out = [];
    let x = induk(lok);
    while (x && out.length < 6) { out.unshift(x); x = induk(x); }
    return out;
  }

  function entri(lok, idx, tambahan = {}) {
    const e = { pg: VERSI, idx, page: lok.page };
    if (lok.page === 'product' && lok.productId) e.productId = lok.productId;
    if (lok.page === 'compare' && lok.dari) e.dari = lok.dari;
    return Object.assign(e, tambahan);
  }
  function sah(st) {
    return !!(st && typeof st === 'object' && st.pg === VERSI && typeof st.idx === 'number' && st.idx >= 0 && HALAMAN.includes(st.page));
  }
  function setelahNavigasi(sekarang, tujuan, replace = false) {
    const cur = sah(sekarang) ? sekarang : { idx: 0, page: 'scan' };
    if (replace) return { aksi: 'replace', idx: cur.idx };
    if (samaLokasi(cur, tujuan)) return { aksi: 'none', idx: cur.idx };
    return { aksi: 'push', idx: cur.idx + 1 };
  }
  function tujuanKembali(sekarang, stackCount) {
    if (sah(sekarang) && sekarang.idx > 0 && stackCount > 1) return { jenis: 'history' };
    const p = induk(sekarang);
    return p ? { jenis: 'induk', lokasi: p } : { jenis: 'scan', lokasi: { page: 'scan' } };
  }
  function rencanaAwal(stateBrowser, lokasiHash) {
    if (sah(stateBrowser)) return { pulihkan: stateBrowser };
    const rantai = rantaiInduk(lokasiHash);
    const isi = [...rantai.map((lok, i) => entri(lok, i)), entri(lokasiHash, rantai.length)];
    return { isi };
  }

  return { VERSI, TAB_UTAMA, HALAMAN, bacaHash, hashDari, samaLokasi, adalahSubhalaman, induk, rantaiInduk, entri, sah, setelahNavigasi, tujuanKembali, rencanaAwal };
});
