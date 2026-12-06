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

  const JENIS = Object.freeze({
    Minuman: Object.freeze({ 'minuman-buah': 'Minuman buah', susu: 'Susu', teh: 'Teh', kopi: 'Kopi', 'minuman-cokelat': 'Minuman cokelat' }),
    Makanan: Object.freeze({ wafer: 'Wafer', pilus: 'Pilus' })
  });
  const JENIS_BAWAAN = Object.freeze({
    'abc-minuman-buah-mangga-250ml': 'minuman-buah',
    'buavita-mangga-245ml': 'minuman-buah',
    'ultra-milk-uht-cokelat-125ml': 'susu',
    'diamond-milk-cokelat-125ml': 'susu',
    'tictac-sapi-panggang-80g': 'pilus',
    'garuda-pilus-sapi-panggang-80g': 'pilus',
    'nabati-wafer-richeese-keju-35g': 'wafer',
    'wafello-cheddar-gelati-38g': 'wafer'
  });
  function subkategoriSah(kategori, jenis) {
    return typeof jenis === 'string' && Object.hasOwn(JENIS, kategori) && Object.hasOwn(JENIS[kategori], jenis) ? jenis : null;
  }
  function subkategori(p) {
    const jenis = p.status === 'verified' && Object.hasOwn(JENIS_BAWAAN, p.id) ? JENIS_BAWAAN[p.id] : p.subkategori;
    return subkategoriSah(p.category, jenis);
  }

  function pilihan(base, daftar, key, kondisi) {
    const jenis = subkategori(base);
    if (!jenis || !['sugar', 'sodium'].includes(key) || kondisi(base) !== 'sebagaimana_dijual') return [];
    return daftar.filter(p => p.id !== base.id && subkategori(p) === jenis && kondisi(p) === 'sebagaimana_dijual')
      .map(p => ({ p, beda: N.compare(base, p, key) }))
      .filter(({ beda }) => beda.status === 'lower')
      .sort((a, b) => a.beda.b - b.beda.b);
  }

  function kuis(daftar, acak = Math.random) {
    const calon = daftar.map(p => ({ p, gram: N.perPackage(p, 'sugar') }))
      .filter(({ p, gram }) => p.status === 'verified' && diketahui(gram));
    for (let i = calon.length - 1; i > 0; i--) {
      const j = Math.floor(acak() * (i + 1));
      [calon[i], calon[j]] = [calon[j], calon[i]];
    }
    const nol = calon.find(r => r.gram === 0);
    const ronde = calon.filter(r => r.gram > 0 || r === nol).slice(0, 5);
    return ronde.length === 5 ? ronde : [];
  }

  function sumberKuis(rekaman) {
    return rekaman?.sumber?.some(s => s.jenis === 'foto_kemasan')
      ? 'Foto label pada kemasan fisik' : 'Label terverifikasi di katalog';
  }

  function rekap(catatan, awal, akhir) {
    const hari = new Set(), produk = new Map();
    let gula = null, tidakDiketahui = 0;
    for (const e of catatan) {
      if (!(e.date >= awal && e.date <= akhir)) continue;
      hari.add(e.date);
      const v = e.nutrients?.sugar;
      if (diketahui(v)) gula = (gula ?? 0) + v;
      else tidakDiketahui++;
      const kunci = e.productId || e.productName;
      if (!kunci) continue;
      const p = produk.get(kunci) || { nama: e.productName || 'Produk', jumlah: 0 };
      p.jumlah++;
      produk.set(kunci, p);
    }
    const maksimum = Math.max(0, ...Array.from(produk.values(), p => p.jumlah));
    return { gula, tidakDiketahui, hari: hari.size, teratas: Array.from(produk.values()).filter(p => p.jumlah === maksimum) };
  }

  function peringatan(label) {
    return (Array.isArray(label?.peringatan_tercetak) ? label.peringatan_tercetak : [])
      .filter(teks => typeof teks === 'string' && /fenilalanin|anak\s+di\s*bawah|ibu\s+(?:hamil|menyusui)|air susu ibu|tidak cocok untuk bayi/i.test(teks));
  }

  function mingguDemo(daftar, tanggal, hariIni = tanggal.at(-1)) {
    const layak = daftar.filter(p => N.validSizes(p));
    if (!layak.length) return [];
    return tanggal.flatMap((d, i) => {
      const banyak = d === hariIni ? Math.min(4, layak.length) : 1;
      return Array.from({ length: banyak }, (_, j) => {
        const p = layak[(i + j) % layak.length];
        const jumlah = (i + j) % 2 ? p.packageSize : p.servingSize;
        return N.makeConsumptionEntry(p, jumlah, d, new Date(d + 'T12:00:00'));
      }).filter(Boolean);
    });
  }

  function cari(daftar, kata) {
    const normal = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('id').trim();
    const potongan = normal(kata).split(/\s+/).filter(Boolean);
    return daftar.filter(x => {
      const isi = normal(x.cari || x.nama);
      return potongan.every(k => isi.includes(k));
    });
  }

  return { pratinjau, bedaSajian, pilihan, JENIS, subkategori, subkategoriSah, kuis, sumberKuis, rekap, peringatan, mingguDemo, cari };
});
