/* PilahGizi — migrasi data v0.4.0 → skema katalog v2 (langkah 5 v0.5.0).
   Modul murni (browser: window.PGMigrasi; Node: require). Deterministik bila `tanggal` diberikan.

   Prinsip:
   - Data lama TIDAK dibuang: produk v0.4 tetap disimpan apa adanya (state.products, dipakai nutrition.js),
     dan salinan mentahnya ikut disimpan di `asal_v04` pada catatan v2.
   - Tidak menebak: field yang tidak ada di v0.4 → null; teks komposisi v0.4 adalah ketikan pengguna,
     bukan teks label terverifikasi → ditandai usulan_kurator ["lapis1"].
   - Status "verified" v0.4 tidak bisa dibuktikan dengan foto kemasan → diturunkan menjadi
     "belum_diverifikasi" dengan catatan.
   - Nilai gizi v0.4 adalah per sajian, tanpa kualifier → kualifier "=", kondisi "tidak_disebut".

   API:
   - migrasiProdukV04(p, tanggal) → produk v2
   - migrasiKatalog(products, katalogLama, tanggal) → { katalog: {id: produkV2}, ditambah: [id] }
   - keTampilanV04(p2) → { produk (bentuk v0.4 untuk nutrition.js), kurangDari: {kunci: nilai} } */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGMigrasi = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SATUAN = { energy: 'kkal', sugar: 'g', sodium: 'mg', satFat: 'g', carbs: 'g', protein: 'g' };
  const KUNCI_V04 = Object.keys(SATUAN);
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const teksAtauNull = v => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
  const positif = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const satuanSah = u => (u === 'g' || u === 'ml' ? u : null);

  function takaran(nilai, satuan) {
    const n = positif(nilai), s = satuanSah(satuan);
    return n !== null && s !== null ? { nilai: n, satuan: s } : null;
  }

  function migrasiProdukV04(p, tanggal) {
    if (!isObj(p)) throw new Error('produk v0.4 harus objek');
    if (typeof tanggal !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) throw new Error('tanggal migrasi wajib YYYY-MM-DD');
    const catatan = [];
    const asal = JSON.parse(JSON.stringify(p));

    // Gizi: satu tabel per sajian, bila ada setidaknya satu nilai.
    const nilai = {};
    let adaNilai = false;
    for (const k of KUNCI_V04) {
      const raw = isObj(p.nutrients) ? p.nutrients[k] : undefined;
      if (raw === null || raw === undefined || raw === '') continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) { catatan.push(`Nilai ${k} v0.4 tidak sah (${JSON.stringify(raw)}); tidak dibawa.`); continue; }
      nilai[k] = { nilai: n, satuan: SATUAN[k], kualifier: '=' };
      adaNilai = true;
    }
    const ts = takaran(p.servingSize, p.servingUnit);
    let gizi = null;
    if (adaNilai) {
      gizi = [{
        basis: ts ? 'per_sajian' : 'tidak_jelas',
        kondisi: 'tidak_disebut',
        takaran_saji: ts,
        sajian_per_kemasan: positif(p.servingsPerPackage) !== null ? { nilai: positif(p.servingsPerPackage), kira_kira: false } : null,
        nilai
      }];
      if (!ts) catatan.push('Ukuran sajian v0.4 tidak sah; basis dibuat "tidak_jelas".');
    }

    // Status & sumber.
    const st = p.status;
    let verifikasi, sumber;
    const ket = teksAtauNull(p.sourceNote);
    if (st === 'demo') {
      verifikasi = { status: 'fiktif', oleh: null, tanggal: null, metode: null };
      sumber = [{ jenis: 'fiktif', url: null, diakses: tanggal, keterangan: ket || 'data demo v0.4' }];
    } else {
      verifikasi = { status: 'belum_diverifikasi', oleh: null, tanggal: null, metode: null };
      sumber = [{ jenis: 'lainnya', url: null, diakses: tanggal, keterangan: ket ? `dimasukkan manual di v0.4: ${ket}` : 'dimasukkan manual di v0.4; sumber belum dicatat' }];
      if (st === 'verified') catatan.push('Status v0.4 "verified" diturunkan ke "belum_diverifikasi": skema v2 mewajibkan bukti foto kemasan.');
    }
    catatan.push(`Dimigrasikan dari v0.4 pada ${tanggal}; tanggal "diakses"/"diamati" = tanggal migrasi, bukan tanggal pemeriksaan label.`);

    const out = {
      id: String(p.id),
      merek: teksAtauNull(p.brand) || '(merek belum dicatat)',
      nama: teksAtauNull(p.name) || '(nama belum dicatat)',
      varian: teksAtauNull(p.variant),
      kategori: teksAtauNull(p.category) || '(belum dicatat)',
      isi_bersih: takaran(p.packageSize, p.packageUnit)
    };
    if (!teksAtauNull(p.brand) || !teksAtauNull(p.name)) catatan.push('Merek/nama kosong di v0.4; diisi teks pengganti.');
    if (!teksAtauNull(p.category)) catatan.push('Kategori kosong di v0.4; perlu diisi kurator.');
    if (typeof p.visualGroup === 'string' && p.visualGroup) out.visualGroup = p.visualGroup;
    out.lapis1 = {
      bahasa: 'id',
      komposisi_tercetak: teksAtauNull(p.ingredients),
      pernyataan_alergen: null,
      dapat_mengandung: null,
      peringatan_tercetak: null,
      nutri_level: ['A', 'B', 'C', 'D'].includes(p.nutriLevel) ? p.nutriLevel : null
    };
    out.lapis2 = null;
    out.gizi = gizi;
    out.sumber = sumber;
    out.verifikasi = verifikasi;
    out.versi_label = { kode: 'v04-migrasi', diamati: tanggal, catatan: 'dari data v0.4; versi label sebenarnya tidak diketahui' };
    out.catatan_kualitas = catatan;
    out.usulan_kurator = ['lapis1'];
    out.asal_v04 = asal;
    return out;
  }

  /** Lengkapi katalog v2 untuk setiap produk v0.4 yang belum punya catatan v2. Catatan v2 yang sudah ada tidak diubah. */
  function migrasiKatalog(products, katalogLama, tanggal) {
    const katalog = isObj(katalogLama) ? { ...katalogLama } : {};
    const ditambah = [];
    for (const p of Array.isArray(products) ? products : []) {
      if (!isObj(p) || typeof p.id !== 'string' || katalog[p.id]) continue;
      katalog[p.id] = migrasiProdukV04(p, tanggal);
      ditambah.push(p.id);
    }
    return { katalog, ditambah };
  }

  /** Bentuk v0.4 (untuk nutrition.js & halaman lama) dari produk v2.
      Hanya tabel "per_sajian" yang basisnya jelas dipakai. Nilai "<" TIDAK diubah menjadi angka: menjadi null
      di bentuk v0.4 dan dilaporkan di `kurangDari` agar UI bisa menampilkannya bertanda "<". */
  function keTampilanV04(p2) {
    const tabel = (Array.isArray(p2.gizi) ? p2.gizi : []).find(t => isObj(t) && t.basis === 'per_sajian' && isObj(t.takaran_saji));
    const nutrients = {}, kurangDari = {};
    for (const k of KUNCI_V04) {
      const v = tabel && isObj(tabel.nilai) ? tabel.nilai[k] : null;
      if (isObj(v) && v.kualifier === '=' && Number.isFinite(v.nilai)) nutrients[k] = v.nilai;
      else { nutrients[k] = null; if (isObj(v) && v.kualifier === '<') kurangDari[k] = v.nilai; }
    }
    const isi = isObj(p2.isi_bersih) ? p2.isi_bersih : null;
    const ts = tabel ? tabel.takaran_saji : null;
    const spk = tabel && isObj(tabel.sajian_per_kemasan) ? tabel.sajian_per_kemasan.nilai : null;
    const status = p2.verifikasi && p2.verifikasi.status === 'terverifikasi' ? 'verified' : p2.verifikasi && p2.verifikasi.status === 'fiktif' ? 'demo' : 'unverified';
    const sumber = (Array.isArray(p2.sumber) ? p2.sumber : []).map(s => [s.jenis, s.keterangan, s.url].filter(Boolean).join(' · ')).join(' | ');
    const produk = {
      id: p2.id, brand: p2.merek, name: p2.nama, variant: p2.varian || '—', category: p2.kategori,
      packageSize: isi ? isi.nilai : null, packageUnit: isi ? isi.satuan : (ts ? ts.satuan : null),
      servingSize: ts ? ts.nilai : null, servingUnit: ts ? ts.satuan : null,
      servingsPerPackage: spk !== null ? spk : (isi && ts && isi.satuan === ts.satuan ? isi.nilai / ts.nilai : null),
      nutrients, ingredients: p2.lapis1 && p2.lapis1.komposisi_tercetak ? p2.lapis1.komposisi_tercetak : '',
      nutriLevel: p2.lapis1 ? p2.lapis1.nutri_level || null : null,
      sourceNote: sumber || 'Sumber belum dicatat.', status
    };
    if (p2.visualGroup) produk.visualGroup = p2.visualGroup;
    return { produk, kurangDari, tabelDipakai: tabel || null };
  }

  function periksaCadangan(products, katalog, validasi) {
    if (katalog === undefined) return null;
    if (!isObj(katalog)) throw new Error('Katalog v2 pada cadangan harus berupa objek.');
    const produkLama = new Map(products.map(p => [p.id, p]));
    const gagal = id => { throw new Error(`Cadangan tidak konsisten untuk produk ${id}.`); };
    if (Object.keys(katalog).length !== produkLama.size) throw new Error('Jumlah produk katalog dan katalog v2 berbeda.');
    return Object.fromEntries(Object.entries(katalog).map(([id, rekaman]) => {
      const p = produkLama.get(id);
      if (!p || !isObj(rekaman) || rekaman.id !== id) gagal(id);
      const dariV04 = rekaman.versi_label?.kode === 'v04-migrasi' && String(rekaman.asal_v04?.id).trim() === id;
      if (validasi(rekaman).galat.some(g => g.field !== 'id' || !dariV04)) {
        throw new Error(`Rekaman katalog v2 tidak sah untuk produk ${id}.`);
      }
      const { produk: v, tabelDipakai } = keTampilanV04(rekaman);
      const bidang = ['brand', 'name', 'variant', 'category', 'packageSize', 'packageUnit', 'nutriLevel'];
      if (tabelDipakai) {
        bidang.push('servingSize', 'servingUnit');
        if (tabelDipakai.sajian_per_kemasan != null || p.servingsPerPackage != null) bidang.push('servingsPerPackage');
      }
      const tabelTanpaTakaran = dariV04 && p.servingSize == null && rekaman.gizi?.length === 1 &&
        rekaman.gizi[0].basis === 'tidak_jelas' && rekaman.gizi[0].takaran_saji === null ? rekaman.gizi[0] : null;
      const giziSama = KUNCI_V04.every(k => {
        if (!tabelTanpaTakaran) return p.nutrients[k] === v.nutrients[k];
        const nilai = tabelTanpaTakaran.nilai[k];
        return nilai == null ? p.nutrients[k] == null : nilai.kualifier === '=' && p.nutrients[k] === nilai.nilai;
      });
      if (bidang.some(k => p[k] !== v[k]) || p.ingredients.trim() !== v.ingredients.trim() || !giziSama) gagal(id);
      return [id, rekaman.verifikasi.status === 'terverifikasi'
        ? { ...rekaman, verifikasi: { status: 'belum_diverifikasi', oleh: null, tanggal: null, metode: null } }
        : rekaman];
    }));
  }

  return { migrasiProdukV04, migrasiKatalog, keTampilanV04, periksaCadangan };
});
