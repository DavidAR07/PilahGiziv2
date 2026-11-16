/* PilahGizi — catatan belanja per tanggal (v0.5.1). Logika murni, UMD (browser: window.PGBelanja; Node: require).
   Prinsip (brief §2.5): belanja (yang dibeli) ≠ konsumsi (yang dimakan). Disimpan terpisah (`belanja` vs
   `consumption`); catatan konsumsi boleh menyimpan `belanjaId` sebagai referensi saja.
   - Setiap entri menyimpan snapshot katalog saat dicatat; nilai gizi dihitung dari snapshot itu.
   - Nilai kosong tetap null; total yang memuat null = "tidak lengkap" (null), tidak pernah dianggap 0.
   - Sisa (langkah 4) adalah PERKIRAAN; data kurang → null ("—"), konsumsi melebihi isi → 0 + peringatan. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./nutrition.js') : root.PGNutrition);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGBelanja = api;
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  const CATATAN_MIGRASI = 'dipindahkan dari keranjang lama, tanggal beli tidak diketahui';
  const RE_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

  function tanggalSah(d) {
    if (!RE_TANGGAL.test(String(d || ''))) return false;
    const x = new Date(`${d}T12:00:00`);
    return !Number.isNaN(x.getTime()) && tanggalLokal(x) === d;
  }
  function tanggalLokal(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function geserTanggal(iso, hari) { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + hari); return tanggalLokal(d); }
  function jumlahSah(q) { const n = Number(q); return Number.isInteger(n) && n > 0 && n <= 999 ? n : null; }

  /** Gizi untuk `qty` kemasan dari snapshot. Ukuran tidak sah / nilai kosong → null. */
  function giziUntuk(snapshot, qty) {
    const out = {};
    for (const key of N.KEYS) {
      const v = snapshot ? N.perPackage(snapshot, key) : null;
      out[key] = v === null ? null : v * qty;
    }
    return out;
  }
  function id(now) { return `beli-${now.getTime()}-${Math.random().toString(16).slice(2, 6)}`; }

  /** Entri belanja baru: id, tanggal, productId, jumlah kemasan, snapshot katalog, waktu dibuat. */
  function buatEntri(p, qty, date, now = new Date(), opsi = {}) {
    const n = jumlahSah(qty);
    if (!p || typeof p.id !== 'string' || !n || !tanggalSah(date)) return null;
    const snapshot = JSON.parse(JSON.stringify(p));
    return {
      id: id(now), date, productId: p.id, productName: `${p.name} · ${p.variant}`,
      qty: n, packageSize: Number(p.packageSize) > 0 ? Number(p.packageSize) : null, unit: N.unitOf(p) || null,
      nutrients: giziUntuk(snapshot, n), catalogSnapshot: snapshot, createdAt: now.toISOString(),
      catatan: typeof opsi.catatan === 'string' ? opsi.catatan : null,
      tanggalTidakDiketahui: opsi.tanggalTidakDiketahui === true, habis: false
    };
  }
  /** Salinan entri dengan jumlah kemasan baru; gizi dihitung ulang dari snapshot entri (bukan katalog kini). */
  function ubahJumlah(e, qty) {
    const n = jumlahSah(qty);
    if (!e || !n) return null;
    return { ...e, qty: n, nutrients: giziUntuk(e.catalogSnapshot, n) };
  }
  /** Salinan entri dengan tanggal baru. Mengubah tanggal = tanggal beli kini diketahui. */
  function ubahTanggal(e, date) {
    if (!e || !tanggalSah(date)) return null;
    return { ...e, date, tanggalTidakDiketahui: false };
  }

  /** Bersihkan data tersimpan: entri tanpa id/tanggal/jumlah sah dibuang dari tampilan (data mentah tidak diubah). */
  function bersihkan(daftar) {
    if (!Array.isArray(daftar)) return [];
    return daftar.filter(e => e && typeof e === 'object' && typeof e.id === 'string' && typeof e.productId === 'string'
      && tanggalSah(e.date) && jumlahSah(e.qty) && e.nutrients && typeof e.nutrients === 'object');
  }

  /** Total gizi sekumpulan entri. Tanpa entri → 0. Ada entri tanpa data nutrien itu → null + nama di `missing`. */
  function total(entries) {
    const totals = {}, missing = {};
    for (const key of N.KEYS) {
      missing[key] = [];
      let sum = 0;
      for (const e of entries) {
        const v = e.nutrients ? e.nutrients[key] : null;
        if (v === null || v === undefined || !Number.isFinite(Number(v))) missing[key].push(e.productName || e.productId);
        else sum += Number(v);
      }
      missing[key] = [...new Set(missing[key])];
      totals[key] = missing[key].length ? null : sum;
    }
    return { totals, missing, count: entries.reduce((s, e) => s + e.qty, 0), entries: entries.length,
      tanpaTanggal: entries.filter(e => e.tanggalTidakDiketahui).length };
  }
  function diTanggal(daftar, date) {
    return daftar.filter(e => e.date === date).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }
  /** Entri dengan tanggal di [awal, akhir] (inklusif). */
  function dalamRentang(daftar, awal, akhir) { return daftar.filter(e => e.date >= awal && e.date <= akhir); }
  /** Rentang ringkasan relatif terhadap `hariIni`: 7 hari terakhir (termasuk hari ini) dan bulan ini. */
  function rentang(jenis, hariIni) {
    if (jenis === '7hari') return { awal: geserTanggal(hariIni, -6), akhir: hariIni };
    if (jenis === 'bulan') return { awal: `${hariIni.slice(0, 7)}-01`, akhir: hariIni };
    throw new Error(`rentang tidak dikenal: ${jenis}`);
  }
  function totalRentang(daftar, jenis, hariIni) {
    const r = rentang(jenis, hariIni);
    return { ...r, ...total(dalamRentang(daftar, r.awal, r.akhir)) };
  }

  /** Migrasi keranjang lama {productId: qty} → entri bertanggal `tanggal` (hari migrasi), bercatatan.
      Produk yang tidak ada di katalog atau jumlah tidak sah tidak dibuat entrinya, tetapi dilaporkan
      di `tidakDipindah` (data mentah tetap disimpan pemanggil sebagai `keranjang_lama`). */
  function migrasiKeranjang(basket, products, tanggal, now = new Date()) {
    const entri = [], tidakDipindah = [];
    if (!basket || typeof basket !== 'object' || Array.isArray(basket)) return { entri, tidakDipindah };
    let i = 0;
    for (const [pid, q] of Object.entries(basket)) {
      const p = (products || []).find(x => x && x.id === pid);
      const e = p ? buatEntri(p, q, tanggal, new Date(now.getTime() + i++), { catatan: CATATAN_MIGRASI, tanggalTidakDiketahui: true }) : null;
      if (e) entri.push(e); else tidakDipindah.push({ productId: pid, qty: q, alasan: p ? 'jumlah_tidak_sah' : 'produk_tidak_ada' });
    }
    return { entri, tidakDipindah };
  }

  /* ---------- langkah 4: sisa perkiraan & "Dari keranjangku" ---------- */
  /** Sisa perkiraan = (jumlah kemasan × isi bersih) − total yang sudah dicatat dari entri ini.
      Hasil: { ok, isi, terpakai, sisa, lebih, satuan, alasan }.
      ok=false (sisa null) bila isi bersih/satuan tidak diketahui atau ada catatan dengan satuan berbeda. */
  function sisa(e, consumption) {
    const terkait = (consumption || []).filter(c => c && c.belanjaId === e.id);
    const satuan = e.unit || (e.catalogSnapshot ? N.unitOf(e.catalogSnapshot) : null);
    const per = Number(e.packageSize);
    const terpakaiList = terkait.map(c => Number(c.amount));
    if (!(per > 0) || !satuan) return { ok: false, isi: null, terpakai: null, sisa: null, lebih: false, satuan, alasan: 'isi_tidak_diketahui', jumlahCatatan: terkait.length };
    if (terkait.some(c => String(c.unit || '').toLowerCase() !== satuan) || terpakaiList.some(v => !(v >= 0))) {
      return { ok: false, isi: per * e.qty, terpakai: null, sisa: null, lebih: false, satuan, alasan: 'satuan_berbeda', jumlahCatatan: terkait.length };
    }
    const isi = per * e.qty, terpakai = terpakaiList.reduce((s, v) => s + v, 0);
    const lebih = terpakai > isi + 1e-9;
    return { ok: true, isi, terpakai, sisa: lebih ? 0 : isi - terpakai, lebih, satuan, alasan: null, jumlahCatatan: terkait.length };
  }
  /** Barang belanja untuk tab "Dari keranjangku": `hari` hari terakhir (default 14, termasuk hari ini),
      belum ditandai habis, terbaru dulu, beserta sisa perkiraan. */
  function keranjangku(daftar, consumption, hariIni, hari = 14) {
    const awal = geserTanggal(hariIni, -(hari - 1));
    return bersihkan(daftar)
      .filter(e => !e.habis && e.date >= awal && e.date <= hariIni)
      .sort((a, b) => (b.date + String(b.createdAt || '')).localeCompare(a.date + String(a.createdAt || '')))
      .map(e => ({ entri: e, sisa: sisa(e, consumption) }));
  }
  function tandaiHabis(e, habis = true) { return e ? { ...e, habis: !!habis } : null; }

  return { CATATAN_MIGRASI, tanggalSah, geserTanggal, buatEntri, ubahJumlah, ubahTanggal, bersihkan, total, diTanggal,
    dalamRentang, rentang, totalRentang, migrasiKeranjang, sisa, keranjangku, tandaiHabis };
});
