(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGPaket = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KODE = 'KAMPUS-DEMO';
  const SPONSOR = { id: 'alat-tulis-demo', kategori: 'alat-tulis', judul: 'Ruang Catat', teks: 'Contoh sponsor alat tulis untuk kebiasaan mencatat sehari-hari.', asetSvg: 'buku', rute: ['catalog', 'daily', 'product'] };
  function kode(v) { return typeof v === 'string' && v.trim().toUpperCase() === KODE; }
  function akses({ plus = false, institusi = false } = {}) {
    return { plus: plus === true, institusi: kode(institusi), banding: plus === true ? 4 : 2, hari: plus === true ? 30 : 7, laporan: plus === true, bebasIklan: plus === true || kode(institusi) };
  }
  function tampil(rute, bebasIklan, sembunyi, tanggal, sponsor = SPONSOR) {
    return !bebasIklan && ['catalog', 'daily', 'product'].includes(rute) &&
      ['alat-tulis', 'edukasi'].includes(sponsor.kategori) && sponsor.rute.includes(rute) && sembunyi?.[sponsor.id] !== tanggal;
  }
  return { KODE, SPONSOR, kode, akses, tampil };
});
