/* PilahGizi — mesin hitung gizi (deterministik, tanpa ML/LLM).
   Dipakai oleh browser (window.PGNutrition) dan Node (require) untuk unit test.
   Prinsip:
   - Nilai kosong selalu null, tidak pernah dianggap 0.
   - Semua hitungan diambil langsung dari basis label (per sajian), tanpa perantara
     per-100 yang dibulatkan, agar galat tidak menumpuk. Pembulatan hanya saat tampil.
   - g dan ml tidak pernah disamakan. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGNutrition = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const NUTRIENTS = {
    energy: { label: 'Energi', unit: 'kkal', minDiff100: 5 },
    sugar: { label: 'Gula total', unit: 'g', minDiff100: 0.5 },
    sodium: { label: 'Natrium', unit: 'mg', minDiff100: 5 },
    satFat: { label: 'Lemak jenuh', unit: 'g', minDiff100: 0.5 },
    carbs: { label: 'Karbohidrat', unit: 'g', minDiff100: 0.5 },
    protein: { label: 'Protein', unit: 'g', minDiff100: 0.5 }
  };
  const KEYS = Object.keys(NUTRIENTS);
  const FOCUS_KEYS = ['sugar', 'sodium', 'satFat', 'carbs'];

  /* Acuan konteks harian untuk dewasa. Bukan target personal.
     Sumber: Permenkes No. 30 Tahun 2013, Pasal 4 ayat (2): gula > 50 g,
     natrium > 2000 mg, lemak total > 67 g per orang per hari dikaitkan dengan risiko PTM. */
  const DAILY_REFERENCE = {
    sugar: { value: 50, unit: 'g', source: 'Permenkes 30/2013' },
    sodium: { value: 2000, unit: 'mg', source: 'Permenkes 30/2013' }
  };

  function isNum(v) { return v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)); }
  function unitOf(p) { return String(p?.packageUnit || '').trim().toLowerCase(); }
  function productDisplayName(p) {
    const clean = value => String(value ?? '').trim().replace(/\s+/g, ' ');
    const brand = clean(p?.brand), name = clean(p?.name), variant = clean(p?.variant);
    const lowerBrand = brand.toLowerCase(), lowerName = name.toLowerCase();
    const suffix = lowerName.slice(lowerBrand.length);
    const includesBrand = lowerName.startsWith(lowerBrand) && (!suffix || /^[^\p{L}\p{N}]/u.test(suffix));
    return [brand && !includesBrand ? brand : '', name, variant].filter(Boolean).join(' ');
  }
  function entryDisplayName(e, product) {
    return productDisplayName(e.catalogSnapshot) || productDisplayName(product) || e.productName || e.productId || 'Produk';
  }
  function unitsMatch(p) {
    const pu = unitOf(p), su = String(p?.servingUnit || '').trim().toLowerCase();
    return pu !== '' && pu === su;
  }
  function validSizes(p) {
    return unitsMatch(p) && Number(p?.servingSize) > 0 && Number(p?.packageSize) > 0;
  }

  /** Nilai per sajian persis seperti tercatat dari label. */
  function perServing(p, key) {
    const v = p?.nutrients?.[key];
    return isNum(v) ? Number(v) : null;
  }
  /** Nilai untuk jumlah `amount` (dalam satuan sajian). */
  function forAmount(p, key, amount) {
    const v = perServing(p, key);
    if (v === null || !validSizes(p) || !(Number(amount) >= 0)) return null;
    return v * Number(amount) / Number(p.servingSize);
  }
  function per100(p, key) { return forAmount(p, key, 100); }
  function perPackage(p, key) { return validSizes(p) ? forAmount(p, key, p.packageSize) : null; }

  /** Jumlah sajian setara berdasarkan isi bersih fisik. */
  function servingsInPackage(p) {
    return validSizes(p) ? Number(p.packageSize) / Number(p.servingSize) : null;
  }
  /** True bila jumlah sajian tercatat berbeda dari isi bersih ÷ ukuran sajian. */
  function servingsMismatch(p) {
    const calc = servingsInPackage(p), declared = Number(p?.servingsPerPackage);
    return calc !== null && declared > 0 && Math.abs(calc - declared) > 0.05;
  }

  /** Bandingkan kandidat terhadap acuan pada basis per 100 g/ml.
      status: lower | higher | similar | unknown.
      Selisih di bawah ambang minimum dianggap "similar" agar angka label yang
      sudah dibulatkan tidak menghasilkan klaim persentase yang menyesatkan. */
  function compare(base, candidate, key) {
    if (unitOf(base) !== unitOf(candidate)) return { status: 'unknown', a: null, b: null, diff: null, pct: null };
    const a = per100(base, key), b = per100(candidate, key);
    if (a === null || b === null) return { status: 'unknown', a, b, diff: null, pct: null };
    const diff = b - a;
    if (Math.abs(diff) < NUTRIENTS[key].minDiff100) return { status: 'similar', a, b, diff, pct: null };
    const pct = a > 0 ? Math.abs(diff) / a * 100 : null;
    return { status: diff < 0 ? 'lower' : 'higher', a, b, diff, pct };
  }

  /** Produk sebanding: kategori, satuan, dan isi bersih sama. */
  function comparableProducts(base, products) {
    if (!base) return [];
    return products.filter(p => p.id !== base.id && p.category === base.category &&
      unitOf(p) === unitOf(base) && Math.abs(Number(p.packageSize) - Number(base.packageSize)) < 1e-9);
  }

  /** Alternatif = produk sebanding yang LEBIH RENDAH pada fokus utama (data lengkap).
      Diurutkan dari nilai fokus terendah. Mengembalikan juga daftar lain untuk transparansi. */
  function alternatives(base, products, focus) {
    const pool = comparableProducts(base, products);
    const lower = [], others = [];
    for (const p of pool) {
      const c = compare(base, p, focus);
      (c.status === 'lower' ? lower : others).push({ product: p, cmp: c });
    }
    lower.sort((x, y) => x.cmp.b - y.cmp.b || x.product.name.localeCompare(y.product.name, 'id'));
    return { lower, others, poolSize: pool.length };
  }

  /** Total keranjang. Bila ada produk tanpa data suatu nutrien, total nutrien itu null
      dan nama produknya dicatat di `missing`. */
  function basketTotals(basket, products) {
    const items = Object.entries(basket || {})
      .map(([id, qty]) => ({ product: products.find(p => p.id === id), qty: Number(qty) || 0 }))
      .filter(x => x.product && x.qty > 0);
    const totals = {}, missing = {};
    for (const key of KEYS) {
      let sum = 0; missing[key] = [];
      for (const { product, qty } of items) {
        const v = perPackage(product, key);
        if (v === null) missing[key].push(product.name); else sum += v * qty;
      }
      totals[key] = missing[key].length ? null : sum;
    }
    return { items, totals, missing, count: items.reduce((s, x) => s + x.qty, 0) };
  }

  /** Catatan konsumsi dengan snapshot katalog saat dicatat. */
  function makeConsumptionEntry(p, amount, date, now = new Date()) {
    if (!p || !(Number(amount) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return null;
    if (!validSizes(p)) return null;
    const nutrients = {};
    for (const key of KEYS) nutrients[key] = forAmount(p, key, amount);
    return {
      id: `cons-${now.getTime()}-${Math.random().toString(16).slice(2, 6)}`,
      productId: p.id, productName: productDisplayName(p),
      amount: Number(amount), unit: p.servingUnit, date, nutrients,
      catalogSnapshot: JSON.parse(JSON.stringify(p)), createdAt: now.toISOString()
    };
  }

  /** Total harian. Tanpa catatan → 0. Ada catatan tanpa data → null (tidak lengkap). */
  function dailyTotals(entries) {
    const out = {};
    for (const key of KEYS) {
      if (!entries.length) { out[key] = 0; continue; }
      const vals = entries.map(e => e?.nutrients?.[key]);
      out[key] = vals.every(isNum) ? vals.reduce((s, v) => s + Number(v), 0) : null;
    }
    return out;
  }

  /** Persentase terhadap acuan harian (null bila tidak ada acuan / nilai). */
  function referenceShare(key, value) {
    const ref = DAILY_REFERENCE[key];
    if (!ref || value === null || value === undefined) return null;
    return Number(value) / ref.value * 100;
  }

  /** Jejak hitung (v0.5.0): angka per sajian di label × jumlah sajian = hasil.
      Dipakai UI untuk menulis "16 g × 2 sajian = 32 g". Tidak membulatkan; pembulatan hanya saat tampil.
      `tandaKurangDari` = nilai batas atas bila label menulis "<X" (nilai per sajian tidak diketahui pasti):
      hasilnya tetap batas atas ("<1 g × 2 sajian = <2 g"). */
  function trace(p, key, amount, tandaKurangDari = null) {
    if (!validSizes(p)) return { ok: false, alasan: 'ukuran_tidak_sah' };
    if (!(Number(amount) >= 0) || amount === null || amount === '') return { ok: false, alasan: 'jumlah_tidak_sah' };
    const faktor = Number(amount) / Number(p.servingSize);
    const sv = perServing(p, key);
    if (sv !== null) return { ok: true, kurangDari: false, perSajian: sv, ukuranSajian: Number(p.servingSize), satuan: unitOf(p), faktor, hasil: sv * faktor };
    if (isNum(tandaKurangDari) && Number(tandaKurangDari) > 0) {
      const batas = Number(tandaKurangDari);
      return { ok: true, kurangDari: true, perSajian: batas, ukuranSajian: Number(p.servingSize), satuan: unitOf(p), faktor, hasil: batas * faktor };
    }
    return { ok: false, alasan: 'tidak_tercantum' };
  }

  return {
    NUTRIENTS, KEYS, FOCUS_KEYS, DAILY_REFERENCE, trace,
    unitOf, productDisplayName, entryDisplayName, unitsMatch, validSizes, perServing, forAmount, per100, perPackage,
    servingsInPackage, servingsMismatch, compare, comparableProducts, alternatives,
    basketTotals, makeConsumptionEntry, dailyTotals, referenceShare
  };
});
