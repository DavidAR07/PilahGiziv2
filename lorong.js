(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./nutrition.js'));
  else root.PGLorong = factory(root.PGNutrition);
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  const GGL = ['sugar', 'sodium', 'fat'];
  const diketahui = v => Number.isFinite(v) && v >= 0;

  function pratinjau(p, jumlah, catatan) {
    return GGL.map(key => {
      const acuan = N.DAILY_REFERENCE[key].value;
      const nilai = catatan.map(e => e.nutrients?.[key]);
      const tercatat = nilai.every(diketahui) ? nilai.reduce((a, b) => a + b, 0) : null;
      const tambahan = jumlah > 0 ? N.forAmount(p, key, jumlah) : null;
      const selisih = tambahan !== null && tercatat !== null ? acuan - tercatat - tambahan : null;
      return { key, acuan, tercatat, tambahan, selisih };
    });
  }

  function bedaSajian(p) {
    const faktor = N.servingsInPackage(p);
    if (!(faktor > 1)) return null;
    const key = ['sugar', 'sodium', 'energy'].find(k => N.perPackage(p, k) !== null);
    return { faktor, key, nilai: key ? N.perPackage(p, key) : null, perSajian: key ? N.perServing(p, key) : null };
  }

  function pilihan(base, daftar, key, kondisi) {
    if (!['sugar', 'sodium'].includes(key) || kondisi(base) !== 'sebagaimana_dijual') return [];
    return daftar.filter(p => p.id !== base.id && p.category === base.category && kondisi(p) === 'sebagaimana_dijual')
      .map(p => ({ p, beda: N.compare(base, p, key) }))
      .filter(({ beda }) => beda.status === 'lower')
      .sort((a, b) => a.beda.b - b.beda.b);
  }

  return { pratinjau, bedaSajian, pilihan };
});
