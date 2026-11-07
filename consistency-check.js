/* PilahGizi — cek konsistensi angka label (langkah 3 v0.5.0), untuk skema katalog v2.
   Modul murni (browser: window.PGConsistency; Node: require). Deterministik.
   Asal: data/contoh_label_asli/cek_konsistensi.js (rancangan v0.1, tetap dipakai untuk file lama).

   Prinsip:
   - Angka label sudah dibulatkan → ambang longgar; hasilnya untuk KURATOR, bukan koreksi otomatis.
   - Nilai bertanda "<" tidak dibandingkan sebagai angka pasti → tingkat info "tidak bisa dipastikan".
   - Tidak pernah mengubah data.

   cekProduk(p) → { hasil: [{ tingkat: 'galat'|'peringatan'|'info'|'ok', kode, tabel, pesan }] } */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGConsistency = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Acuan %AKG yang dipakai label lama "berdasarkan kebutuhan energi 2150 kkal".
     Hanya untuk mencocokkan %AKG yang TERCETAK. Angka acuan BELUM dicek ke peraturan yang berlaku
     (lihat docs/decision_log.md); karena itu selisih hanya menghasilkan peringatan. */
  const ACUAN_AKG_2150 = { fat: 67, satFat: 20, protein: 60, carbs: 325, fiber: 30, sodium: 1500 };
  const AMBANG = { energiPersen: 15, natriumGaramPersen: 20, akgPoin: 2 };

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  /** Nilai pasti ("=") atau null. */
  const pasti = (t, k) => (isObj(t.nilai) && isObj(t.nilai[k]) && t.nilai[k].kualifier === '=' && Number.isFinite(t.nilai[k].nilai)) ? t.nilai[k].nilai : null;
  const kurangDari = (t, k) => isObj(t.nilai) && isObj(t.nilai[k]) && t.nilai[k].kualifier === '<';
  const selisihPersen = (a, b) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-9) * 100;
  const bulat = x => Math.round(x * 10) / 10;

  function adaKelompok(komposisi, kelompok) {
    let ada = false;
    (function jelajah(arr) { for (const n of arr || []) { if (Array.isArray(n.kelompok_kamus) && n.kelompok_kamus.includes(kelompok)) ada = true; jelajah(n.isi); } })(komposisi);
    return ada;
  }

  function cekTabel(p, t, i, out) {
    const tag = `gizi[${i}]`;
    const tambah = (tingkat, kode, pesan) => out.push({ tingkat, kode, tabel: tag, pesan });
    if (t.basis === 'tidak_jelas') tambah('peringatan', 'BASIS_TIDAK_JELAS', 'Basis nilai tidak jelas; angka tabel ini tidak dipakai untuk menghitung.');

    // Energi vs makronutrien (faktor Atwater umum 4/4/9).
    const E = pasti(t, 'energy'), F = pasti(t, 'fat'), C = pasti(t, 'carbs'), P = pasti(t, 'protein');
    if ([E, F, C, P].every(x => x !== null)) {
      const est = 4 * C + 4 * P + 9 * F, d = selisihPersen(E, est);
      tambah(d > AMBANG.energiPersen ? 'peringatan' : 'ok', 'ENERGI_MAKRO', `Energi ${E} kkal vs 4×karbohidrat + 4×protein + 9×lemak = ${Math.round(est)} kkal (selisih ${Math.round(d)}%).`);
    } else if (['energy', 'fat', 'carbs', 'protein'].some(k => kurangDari(t, k)) && E !== null) {
      tambah('info', 'ENERGI_MAKRO', 'Energi vs makronutrien tidak bisa dipastikan karena ada nilai bertanda "<".');
    }

    // Bagian ≤ keseluruhan.
    for (const [a, b, label] of [['sugar', 'carbs', 'Gula ≤ karbohidrat'], ['addedSugar', 'sugar', 'Gula tambahan ≤ gula total'],
      ['satFat', 'fat', 'Lemak jenuh ≤ lemak total'], ['transFat', 'fat', 'Lemak trans ≤ lemak total'], ['fiber', 'carbs', 'Serat ≤ karbohidrat']]) {
      const x = pasti(t, a), y = pasti(t, b);
      if (x !== null && y !== null) tambah(x <= y + 1e-9 ? 'ok' : 'galat', 'BAGIAN_LEBIH_BESAR', `${label}: ${x} vs ${y}.`);
      else if ((x !== null || kurangDari(t, a)) && (y !== null || kurangDari(t, b)) && (kurangDari(t, a) || kurangDari(t, b))) {
        tambah('info', 'BAGIAN_LEBIH_BESAR', `${label}: tidak bisa dipastikan (ada nilai "<").`);
      }
    }

    // Natrium vs garam: garam (g) × 400 = natrium (mg), karena garam = natrium × 2,5.
    const garam = pasti(t, 'salt'), na = pasti(t, 'sodium');
    if (garam !== null && na !== null) {
      const harap = garam * 400, d = selisihPersen(na, harap);
      tambah(d > AMBANG.natriumGaramPersen ? 'galat' : 'ok', 'NATRIUM_GARAM', `Natrium ${na} mg vs garam ${garam} g × 400 = ${Math.round(harap)} mg (selisih ${Math.round(d)}%).`);
    }

    // Energi dari lemak.
    const ef = pasti(t, 'energyFromFat');
    if (ef !== null && F !== null) {
      const d = selisihPersen(ef, 9 * F);
      tambah(d > AMBANG.energiPersen ? 'peringatan' : 'ok', 'ENERGI_LEMAK', `Energi dari lemak ${ef} vs 9×lemak = ${Math.round(9 * F)} kkal.`);
    }

    // Gula tambahan 0 padahal komposisi memuat bahan kelompok gula (hasil kurasi lapis 2).
    if (pasti(t, 'addedSugar') === 0 && isObj(p.lapis2) && adaKelompok(p.lapis2.komposisi, 'gula')) {
      tambah('galat', 'GULA_TAMBAHAN_NOL', 'Gula tambahan tercatat 0 g padahal komposisi memuat bahan kelompok gula.');
    }

    // Takaran saji g untuk minuman bersatuan ml.
    if (isObj(t.takaran_saji) && isObj(p.isi_bersih) && p.kategori === 'Minuman' && p.isi_bersih.satuan === 'ml' && t.takaran_saji.satuan !== 'ml') {
      tambah('peringatan', 'TAKARAN_MINUMAN', `Takaran saji ${t.takaran_saji.nilai} ${t.takaran_saji.satuan} untuk minuman bersatuan ml.`);
    }

    // %AKG tercetak vs hitung (hanya acuan 2150 kkal).
    const adaAkg = isObj(t.nilai) && Object.values(t.nilai).some(v => isObj(v) && isObj(v.akg));
    if (adaAkg && t.acuan_akg_kkal !== 2150) {
      tambah('info', 'AKG_ACUAN', `%AKG tidak dicek: acuan energi ${t.acuan_akg_kkal ?? 'tidak dicatat'} (hanya acuan 2150 kkal yang dikenal).`);
    } else if (adaAkg) {
      for (const [k, ref] of Object.entries(ACUAN_AKG_2150)) {
        const x = pasti(t, k), v = isObj(t.nilai) ? t.nilai[k] : null;
        if (x === null || !isObj(v) || !isObj(v.akg) || v.akg.kualifier !== '=') continue;
        const hitung = x / ref * 100;
        tambah(Math.abs(hitung - v.akg.nilai) > AMBANG.akgPoin ? 'peringatan' : 'ok', 'AKG', `%AKG ${k}: tercetak ${v.akg.nilai}%, hitung ${bulat(hitung)}% (acuan ${ref}).`);
      }
    }
  }

  /** Cek satu produk skema v2. */
  function cekProduk(p) {
    const out = [];
    if (!isObj(p)) return { hasil: [{ tingkat: 'galat', kode: 'BUKAN_PRODUK', tabel: null, pesan: 'Bukan objek produk.' }] };
    if (!Array.isArray(p.gizi) || p.gizi.length === 0) {
      out.push({ tingkat: 'info', kode: 'TANPA_GIZI', tabel: null, pesan: 'Tidak ada data gizi (null). Lengkapi dari foto label.' });
      return { hasil: out };
    }
    p.gizi.forEach((t, i) => { if (isObj(t)) cekTabel(p, t, i, out); });
    return { hasil: out };
  }

  function ringkas(hasil) {
    const r = { galat: 0, peringatan: 0, info: 0, ok: 0 };
    for (const x of hasil) r[x.tingkat]++;
    return r;
  }

  return { cekProduk, ringkas, ACUAN_AKG_2150, AMBANG };
});
