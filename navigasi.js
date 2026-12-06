/* PilahGizi — logika navigasi murni (v0.5.2). Tanpa DOM; dipakai app.js dan diuji di Node.
   Setiap entri riwayat browser (history.state) menyimpan "lokasi" + keadaan yang perlu dipulihkan saat Kembali:
   { pg: 1, idx, page, productId?, dari?, portion?, compare?, scroll?, lipat?, lembar? }
   - idx    : kedalaman entri di dalam situs (0 = entri pertama). idx > 0 berarti Kembali tetap di dalam situs.
   - dari   : ID produk asal saat Bandingkan dibuka dari halaman produk (Bandingkan menjadi subhalaman).
   - lembar : entri tambahan saat lembar (sheet) terbuka, agar tombol back browser menutup lembar dulu.
   Pola modul: UMD (module.exports + window.PGNavigasi). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGNavigasi = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VERSI = 1;
  /** Halaman yang punya tombol tab di navigasi utama. */
  const TAB_UTAMA = ['scan', 'catalog', 'compare', 'basket', 'daily'];
  const HALAMAN = ['scan', 'catalog', 'compare', 'basket', 'daily', 'settings', 'product', 'research', 'masuk', 'profil', 'paket', 'gabung', 'privasi', 'tebak-gula', 'nutri-level', 'scan-bandingkan', 'metodologi'];

  function teksAman(v) { return typeof v === 'string' ? v : ''; }
  function porsiSah(mode, custom) {
    if (['serving', 'half', 'package'].includes(mode)) return { mode, custom: '' };
    const nilai = Number(custom);
    if (mode === 'custom' && typeof custom === 'string' && /^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(custom) && Number.isFinite(nilai) && nilai > 0) {
      return { mode, custom: String(nilai) };
    }
  }

  /** '#product/abc' → { page: 'product', productId: 'abc' }. Hash tidak dikenal → Scan. */
  function bacaHash(hash) {
    const isi = teksAman(hash).replace(/^#/, '');
    const garis = isi.indexOf('/');
    const nama = garis < 0 ? isi : isi.slice(0, garis);
    if (nama === 'scan-bandingkan') {
      let dari = '';
      try { if (garis >= 0) dari = decodeURIComponent(isi.slice(garis + 1)); } catch { /* kembali ke Scan */ }
      return dari ? { page: nama, dari } : { page: 'scan' };
    }
    if (nama === 'product') {
      const sisa = garis < 0 ? '' : isi.slice(garis + 1);
      const batas = sisa.indexOf('?porsi=');
      let id = '';
      try { id = decodeURIComponent(batas < 0 ? sisa : sisa.slice(0, batas)); } catch { id = ''; }
      if (!id) return { page: 'scan' };
      const lok = { page: 'product', productId: id };
      if (batas >= 0) {
        const [mode, custom] = sisa.slice(batas + 7).split(':');
        const portion = porsiSah(mode, custom);
        if (portion) lok.portion = portion;
      }
      return lok;
    }
    return { page: HALAMAN.includes(nama) ? nama : 'scan' };
  }
  function hashDari(lok) {
    if (lok.page === 'scan-bandingkan') return `#scan-bandingkan/${encodeURIComponent(teksAman(lok.dari))}`;
    if (lok.page !== 'product') return `#${lok.page}`;
    const p = porsiSah(lok.portion?.mode, lok.portion?.custom);
    return `#product/${encodeURIComponent(teksAman(lok.productId))}${p ? `?porsi=${p.mode}${p.custom ? ':' + p.custom : ''}` : ''}`;
  }
  /** Lokasi yang sama (halaman, produk, asal Bandingkan)? */
  function samaLokasi(a, b) {
    if (!a || !b || a.page !== b.page) return false;
    if (a.page === 'product') return teksAman(a.productId) === teksAman(b.productId);
    if (a.page === 'compare' || a.page === 'scan-bandingkan') return teksAman(a.dari) === teksAman(b.dari);
    return true;
  }

  /** Subhalaman = bukan tab utama: tampilkan tombol "← Kembali". Bandingkan hanya subhalaman bila dibuka dari produk. */
  function adalahSubhalaman(lok) {
    if (!lok) return false;
    if (lok.page === 'compare') return !!lok.dari;
    return !TAB_UTAMA.includes(lok.page);
  }
  /** Induk logis, dipakai bila tidak ada entri sebelumnya di dalam situs (mis. dibuka lewat link langsung). */
  function induk(lok) {
    if (!lok || lok.page === 'scan') return null;
    if (lok.page === 'product') return { page: 'catalog' };
    if (lok.page === 'tebak-gula' || lok.page === 'nutri-level') return { page: 'catalog' };
    if (lok.page === 'research' || lok.page === 'metodologi') return { page: 'settings' };
    if (lok.page === 'scan-bandingkan' && lok.dari) return { page: 'product', productId: lok.dari };
    if (lok.page === 'profil') return { page: 'masuk' };
    if (lok.page === 'gabung') return { page: 'paket' };
    if (lok.page === 'compare' && lok.dari) return { page: 'product', productId: lok.dari };
    return { page: 'scan' };
  }
  /** Rantai induk dari Scan sampai induk langsung (tanpa lokasi itu sendiri). Contoh: produk → [scan, catalog]. */
  function rantaiInduk(lok) {
    const out = [];
    let x = induk(lok);
    while (x && out.length < 6) { out.unshift(x); x = induk(x); }
    return out;
  }

  /** Buat entri riwayat. Field tambahan yang undefined tidak ikut. */
  function entri(lok, idx, tambahan = {}) {
    const e = { pg: VERSI, idx: Number.isInteger(idx) && idx >= 0 ? idx : 0, page: lok.page };
    if (lok.page === 'product') e.productId = teksAman(lok.productId);
    if (['compare', 'scan-bandingkan'].includes(lok.page) && lok.dari) e.dari = teksAman(lok.dari);
    for (const [k, v] of Object.entries(tambahan)) if (v !== undefined && v !== null && v !== false) e[k] = v;
    return e;
  }
  function sah(st) {
    return !!st && typeof st === 'object' && st.pg === VERSI && HALAMAN.includes(st.page) && Number.isInteger(st.idx) && st.idx >= 0
      && (st.page !== 'product' || (typeof st.productId === 'string' && st.productId !== ''))
      && (st.page !== 'scan-bandingkan' || !!teksAman(st.dari));
  }
  function lokasiDari(st) { return sah(st) ? { page: st.page, productId: st.productId, dari: st.dari } : null; }

  /** Tombol "← Kembali" di layar: mundur di riwayat bila masih di dalam situs, selain itu ganti ke induk. */
  function tujuanKembali(st, lok) {
    if (sah(st) && st.idx > 0) return { jenis: 'mundur' };
    const ke = induk(lok);
    return ke ? { jenis: 'ganti', ke } : { jenis: 'diam' };
  }

  /** Saat aplikasi dibuka. Muat ulang (state cocok dengan hash) → pulihkan. Link langsung → isi rantai induk
      agar tombol back pertama tetap di dalam situs. Hasil: { pulihkan } atau { isi: [entri…] } (entri terakhir = lokasi). */
  function rencanaAwal(st, lok) {
    if (sah(st) && !st.lembar && samaLokasi(lokasiDari(st), lok)) return { pulihkan: st };
    if (sah(st) && st.lembar && samaLokasi(lokasiDari(st), lok)) {
      // Muat ulang saat lembar terbuka: lembar sudah hilang; pakai entri yang sama tanpa tanda lembar.
      const { lembar, ...tanpa } = st;
      return { pulihkan: tanpa };
    }
    const rantai = rantaiInduk(lok);
    return { isi: [...rantai.map((l, i) => entri(l, i)), entri(lok, rantai.length, { portion: lok.portion })] };
  }

  return { VERSI, TAB_UTAMA, HALAMAN, bacaHash, hashDari, samaLokasi, adalahSubhalaman, induk, rantaiInduk, entri, sah, lokasiDari, tujuanKembali, rencanaAwal };
});
