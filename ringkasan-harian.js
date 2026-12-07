(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGHarian = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function rekap(entri, key) {
    const angka = entri.map(e => e?.nutrients?.[key]).filter(n => typeof n === 'number' && Number.isFinite(n) && n >= 0);
    return { nilai: angka.length ? angka.reduce((a, b) => a + b, 0) : null, lengkap: angka.length > 0 && angka.length === entri.length };
  }
  function mundur(iso, hari) {
    const tanggal = new Date(iso);
    tanggal.setUTCDate(tanggal.getUTCDate() - hari);
    return tanggal.toISOString().slice(0, 10);
  }
  function tren(entri, akhir, hari, key) {
    const perTanggal = new Map();
    for (const e of entri) {
      if (!perTanggal.has(e.date)) perTanggal.set(e.date, []);
      perTanggal.get(e.date).push(e);
    }
    return Array.from({ length: hari }, (_, i) => {
      const tanggal = mundur(akhir, hari - i - 1);
      const data = perTanggal.get(tanggal) || [];
      return { tanggal, ...rekap(data, key), ada: data.length > 0 };
    });
  }
  function beruntun(entri, hariIni) {
    const tanggal = new Set(entri.map(e => e.date));
    const offset = tanggal.has(hariIni) ? 0 : 1;
    let jumlah = 0;
    while (tanggal.has(mundur(hariIni, jumlah + offset))) jumlah++;
    return jumlah;
  }
  function csv(rows) {
    return rows.map(row => row.map(v => typeof v === 'number' ? String(v) : `"${String(v ?? '').replace(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u, m => "'" + m).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  }
  return { rekap, tren, beruntun, csv };
});
