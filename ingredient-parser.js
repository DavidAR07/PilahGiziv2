/* PilahGizi — pemecah komposisi (langkah 2 v0.5.0). Acuan: docs/data_dictionary.md §10.
   Modul murni (browser: window.PGIngredientParser; Node: require). Deterministik, tanpa I/O.

   Batas (§10.1):
   - Hanya membaca STRUKTUR teks: kurung, pemisah, angka, pola INS/persen/kadar, huruf kapital.
   - Tidak memakai daftar golongan BTP, kamus bahan, nama produk, atau merek.
   - Tidak mengisi kelompok_kamus, golongan, nama_jenis, catatan, alergen.
   - Tidak menebak diam-diam: setiap keputusan yang tidak pasti → peringatan.

   parse(teks) → { komposisi: Bahan[] | null, peringatan: [{ kode, pesan, posisi: {awal, akhir}, jalur }] }
   Setiap Bahan: { tercetak, posisi, segmen, jenis, persen?, ins?, kadar?, keterangan_tercetak?, isi? }
   dengan teks.slice(posisi.awal, posisi.akhir) === tercetak. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGIngredientParser = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KODE = {
    KURUNG_TIDAK_SEIMBANG: 'kurung ( ) atau [ ] tidak seimbang; struktur tidak diurai',
    JUDUL_BUKAN_KAPITAL: 'judul komponen tidak ditulis huruf kapital',
    KOMPONEN_TANPA_TITIK_DUA: 'dianggap komponen (huruf kapital + kurung isi) walau tanpa titik dua',
    DAN_SATU_SATUNYA_PEMISAH: '"dan/and/&" satu-satunya pemisah di daftar ini; bisa jadi satu nama bahan',
    TITIK_DI_TENGAH: 'titik di tengah daftar dianggap pemisah',
    ELEMEN_KOSONG: 'elemen kosong dibuang',
    ELEMEN_TANPA_NAMA: 'elemen tanpa nama di depan kurung/persen; tidak diurai',
    PEMISAH_HILANG: 'pemisah tampaknya hilang; elemen dipisah di sini',
    PERSEN_TIDAK_DIKENAL: 'bentuk persen tidak dikenal; dibiarkan sebagai teks',
    PERSEN_GANDA: 'lebih dari satu persen; yang pertama dipakai',
    KODE_E: 'kode E (mis. E322) tidak diubah menjadi INS',
    KETERANGAN_DALAM_KURUNG: 'isi kurung "Kata: …" disimpan sebagai keterangan, bukan bahan',
    ISI_SATU_ELEMEN: 'kurung berisi satu nama: bisa nama jenis (anak) atau keterangan',
    KURUNG_MENGANDUNG: 'kurung "contain/mengandung": bisa bahan penyusun (anak) atau keterangan',
    KURUNG_GANDA: 'lebih dari satu kurung isi pada satu elemen; isinya digabung'
  };

  const ROMAWI = /^(i|ii|iii|iv|v|vi)$/;
  const RE_INS = /^(?:ins\s*)?(\d{3,4}[a-z]?(?:\((?:i|ii|iii|iv|v|vi)\))?)$/i;
  const RE_KODE_E = /^E\s?\d{3,4}[a-z]?$/i;
  const RE_PERSEN_SAJA = /^(min(?:imal)?\.?\s*|≥\s*)?(\d+(?:[.,]\d+)?)\s*%$/i;
  const RE_PERSEN = /(min(?:imal)?\.?\s*|≥\s*)?(\d+(?:[.,]\d+)?)\s*%/gi;
  const RE_PERSEN_ASING = /(maks(?:imal)?\.?|<|kurang\s+dari)\s*\d+(?:[.,]\d+)?\s*%/gi;
  const RE_KADAR = /(\d+(?:[.,]\d+)?)\s*(mg|g|µg|mcg)\s*\/\s*([A-Za-z]+)/gi;
  const RE_KETERANGAN = /^[A-Za-z][A-Za-z ]{0,20}:/;
  const RE_MENGANDUNG = /^(contains?|mengandung)\s+/i;
  const RE_JUDUL = /^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ-]*(?:[ \t]+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ-]*){0,3})[ \t]*:/;
  const RE_DAN = /^(dan|and)$/i;

  const isDigit = ch => ch >= '0' && ch <= '9';
  const isSpasi = ch => /\s/.test(ch);
  const angka = s => Number(String(s).replace(',', '.'));

  function parse(teks) {
    const peringatan = [];
    const warn = (kode, awal, akhir, jalur) => peringatan.push({ kode, pesan: KODE[kode], posisi: { awal, akhir }, jalur: jalur ? jalur.slice() : null });
    if (typeof teks !== 'string' || teks.trim() === '') return { komposisi: null, peringatan };

    // ---------- A. kurung ----------
    const pasangan = new Map();   // indeks buka → indeks tutup
    const romawi = new Set();     // indeks '(' yang bagian dari kode INS, mis. 500(i)
    {
      const tumpuk = [];
      for (let i = 0; i < teks.length; i++) {
        const ch = teks[i];
        if (ch === '(' && i > 0 && isDigit(teks[i - 1])) {
          const tutup = teks.indexOf(')', i);
          if (tutup > i && ROMAWI.test(teks.slice(i + 1, tutup))) { romawi.add(i); i = tutup; continue; }
        }
        if (ch === '(' || ch === '[') tumpuk.push(i);
        else if (ch === ')' || ch === ']') {
          const buka = tumpuk.pop();
          if (buka === undefined || (teks[buka] === '(') !== (ch === ')')) { warn('KURUNG_TIDAK_SEIMBANG', buka === undefined ? i : buka, i + 1, null); return { komposisi: null, peringatan }; }
          pasangan.set(buka, i);
        }
      }
      if (tumpuk.length) { warn('KURUNG_TIDAK_SEIMBANG', tumpuk[0], teks.length, null); return { komposisi: null, peringatan }; }
    }

    // ---------- utilitas rentang ----------
    function rapikan(a, b) {
      while (a < b && isSpasi(teks[a])) a++;
      while (b > a && isSpasi(teks[b - 1])) b--;
      return [a, b];
    }
    /** Kelompok (kurung) tingkat teratas di [a, b): [{buka, tutup}] */
    function grupDi(a, b) {
      const out = [];
      for (let i = a; i < b; i++) {
        if (pasangan.has(i)) { out.push({ buka: i, tutup: pasangan.get(i) }); i = pasangan.get(i); }
        else if (romawi.has(i)) i = teks.indexOf(')', i);
      }
      return out;
    }
    /** Lompati kurung: kembalikan indeks setelah kurung bila i adalah pembuka, selain itu i. */
    function lompat(i) {
      if (pasangan.has(i)) return pasangan.get(i);
      if (romawi.has(i)) return teks.indexOf(')', i);
      return i;
    }
    function titikPenutup(i) {
      // Titik di dalam angka (3.95) atau pada singkatan persen "min." / "maks." bukan pemisah.
      if (isDigit(teks[i - 1] || '') && isDigit(teks[i + 1] || '')) return false;
      if (/\b(min|maks)$/i.test(teks.slice(Math.max(0, i - 5), i))) return false;
      return true;
    }

    // ---------- C. pemisah dalam satu daftar ----------
    /** Pecah [a, b) menjadi rentang elemen mentah. Mengembalikan {elemen:[{a,b,sambung}], adaKoma} */
    function pecahDaftar(a, b) {
      const elemen = [];
      let mulai = a, adaKoma = false;
      const tutup = (akhir, sambung, sepAwal, sepAkhir) => { elemen.push({ a: mulai, b: akhir, sambung, sepAwal, sepAkhir }); };
      let sambungBerikut = null;
      for (let i = a; i < b; i++) {
        const j = lompat(i);
        if (j !== i) { i = j; continue; }
        const ch = teks[i];
        if ((ch === ',' && !(isDigit(teks[i - 1] || '') && isDigit(teks[i + 1] || ''))) || ch === ';') {
          adaKoma = true;
          tutup(i, sambungBerikut); sambungBerikut = null; mulai = i + 1; continue;
        }
        if (ch === '&') {
          tutup(i, sambungBerikut); sambungBerikut = { awal: i, akhir: i + 1 }; mulai = i + 1; continue;
        }
        if (isSpasi(ch)) {
          const m = /^\s+(dan|and)\s+/i.exec(teks.slice(i, b));
          if (m && RE_DAN.test(m[1])) {
            const awalKata = i + m[0].indexOf(m[1]);
            tutup(i, sambungBerikut); sambungBerikut = { awal: awalKata, akhir: awalKata + m[1].length };
            mulai = i + m[0].length; i = mulai - 1; continue;
          }
        }
      }
      tutup(b, sambungBerikut);
      return { elemen, adaKoma };
    }

    // ---------- E/F/G. anatomi satu elemen ----------
    /** Cari token persen/kadar di teks di luar kurung pada [a, b). */
    function tokenLuarKurung(re, a, b) {
      const hasil = [];
      // Bangun potongan di luar kurung.
      let i = a;
      const potongan = [];
      for (const g of grupDi(a, b)) { if (g.buka > i) potongan.push([i, g.buka]); i = g.tutup + 1; }
      if (i < b) potongan.push([i, b]);
      for (const [p, q] of potongan) {
        re.lastIndex = 0;
        const s = teks.slice(p, q);
        let m;
        while ((m = re.exec(s))) hasil.push({ awal: p + m.index, akhir: p + m.index + m[0].length, m });
      }
      return hasil.sort((x, y) => x.awal - y.awal);
    }

    /** Urai elemen [a, b). Mengembalikan { simpul | null, sisa: [a, b] | null }. */
    function uraiElemen(a, b, jalur) {
      [a, b] = rapikan(a, b);
      const persenAsing = tokenLuarKurung(RE_PERSEN_ASING, a, b);
      const asingDi = x => persenAsing.some(t => x.awal >= t.awal && x.akhir <= t.akhir);
      const persenTok = tokenLuarKurung(RE_PERSEN, a, b).filter(t => !asingDi(t));
      const kadarTok = tokenLuarKurung(RE_KADAR, a, b);
      const grup = grupDi(a, b);
      for (const t of persenAsing) warn('PERSEN_TIDAK_DIKENAL', t.awal, t.akhir, jalur);

      // Awal ekor = token pertama (persen, kadar, atau kurung).
      const kandidat = [...persenTok.map(t => t.awal), ...kadarTok.map(t => t.awal), ...grup.map(g => g.buka)];
      const awalEkor = kandidat.length ? Math.min(...kandidat) : b;
      const [na, nb] = rapikan(a, awalEkor);
      if (na === nb) {
        warn('ELEMEN_TANPA_NAMA', a, b, jalur);
        return { simpul: { tercetak: teks.slice(a, b), posisi: { awal: a, akhir: b }, segmen: { awal: a, akhir: b }, jenis: 'bahan' }, sisa: null };
      }
      const simpul = { tercetak: teks.slice(na, nb), posisi: { awal: na, akhir: nb }, segmen: { awal: na, akhir: nb } };
      let isiGrup = [];
      let i = awalEkor, akhirSegmen = nb, sisa = null;

      while (i < b) {
        while (i < b && isSpasi(teks[i])) i++;
        if (i >= b) break;
        const pt = persenTok.find(t => t.awal === i);
        const kt = kadarTok.find(t => t.awal === i);
        if (pt) {
          if (simpul.persen) warn('PERSEN_GANDA', pt.awal, pt.akhir, jalur);
          else simpul.persen = { nilai: angka(pt.m[2]), kualifier: pt.m[1] ? '>=' : '=' };
          i = akhirSegmen = pt.akhir; continue;
        }
        if (kt) {
          simpul.kadar = { tercetak: teks.slice(kt.awal, kt.akhir), nilai: angka(kt.m[1]), satuan: kt.m[2] === 'mcg' ? 'µg' : kt.m[2], per: kt.m[3] };
          i = akhirSegmen = kt.akhir; continue;
        }
        if (pasangan.has(i)) {
          const tutup = pasangan.get(i);
          const [ca, cb] = rapikan(i + 1, tutup);
          const isi = teks.slice(ca, cb);
          if (RE_PERSEN_SAJA.test(isi)) {
            const m = RE_PERSEN_SAJA.exec(isi);
            if (simpul.persen) warn('PERSEN_GANDA', i, tutup + 1, jalur);
            else simpul.persen = { nilai: angka(m[2]), kualifier: m[1] ? '>=' : '=' };
          } else if (RE_INS.test(isi) && !simpul.ins && isiGrup.length === 0) {
            simpul.ins = RE_INS.exec(isi)[1];
          } else if (RE_KETERANGAN.test(isi)) {
            simpul.keterangan_tercetak = isi;
            warn('KETERANGAN_DALAM_KURUNG', ca, cb, jalur);
          } else {
            isiGrup.push({ ca, cb });
          }
          i = akhirSegmen = tutup + 1; continue;
        }
        // Teks baru tanpa pemisah (D).
        sisa = [i, b];
        break;
      }
      simpul.segmen = { awal: na, akhir: akhirSegmen };

      if (isiGrup.length > 1) warn('KURUNG_GANDA', isiGrup[1].ca, isiGrup[1].cb, jalur);
      if (isiGrup.length) {
        const anak = [];
        for (const g of isiGrup) {
          let ca = g.ca, mengandung = false;
          const m = RE_MENGANDUNG.exec(teks.slice(ca, g.cb));
          if (m) { warn('KURUNG_MENGANDUNG', ca, ca + m[1].length, jalur); ca += m[0].length; mengandung = true; }
          const sub = uraiDaftar(ca, g.cb, jalur, anak.length);
          if (sub.length === 1 && !sub[0].ins && !mengandung) warn('ISI_SATU_ELEMEN', g.ca, g.cb, jalur);
          anak.push(...sub);
        }
        if (anak.length) {
          simpul.isi = anak;
          simpul.jenis = anak.every(x => x.jenis === 'BTP') ? 'BTP_kelompok' : 'majemuk';
        }
      }
      if (!simpul.jenis) {
        const kodeIns = RE_INS.exec(simpul.tercetak);
        if (!simpul.ins && kodeIns) simpul.ins = kodeIns[1];
        simpul.jenis = simpul.ins ? 'BTP' : 'bahan';
        if (RE_KODE_E.test(simpul.tercetak)) warn('KODE_E', na, nb, jalur);
      }
      return { simpul: urutkan(simpul), sisa };
    }

    /** Urai satu daftar [a, b). `mulaiIndeks` = indeks anak pertama (untuk kurung ganda). */
    function uraiDaftar(a, b, jalurInduk, mulaiIndeks = 0) {
      const { elemen, adaKoma } = pecahDaftar(a, b);
      const out = [];
      const jalurBerikut = () => jalurInduk.concat([mulaiIndeks + out.length]);
      for (const el of elemen) {
        let [ea, eb] = rapikan(el.a, el.b);
        // Titik penutup di akhir daftar bersarang.
        if (eb > ea && teks[eb - 1] === '.' && titikPenutup(eb - 1)) [ea, eb] = rapikan(ea, eb - 1);
        if (ea === eb) { warn('ELEMEN_KOSONG', el.a, Math.max(el.a, el.b), jalurInduk.length ? jalurInduk : null); continue; }
        if (el.sambung && !adaKoma) warn('DAN_SATU_SATUNYA_PEMISAH', el.sambung.awal, el.sambung.akhir, jalurBerikut());
        let rentang = [ea, eb], pertama = true;
        while (rentang) {
          const jalur = jalurBerikut();
          if (!pertama) warn('PEMISAH_HILANG', out[out.length - 1].segmen.akhir, rentang[0], jalur);
          const { simpul, sisa } = uraiElemen(rentang[0], rentang[1], jalur);
          out.push(simpul);
          rentang = sisa; pertama = false;
        }
      }
      return out;
    }

    // ---------- B. tingkat teratas: blok dipisah titik, judul komponen ----------
    const blok = [];
    {
      let mulai = 0;
      for (let i = 0; i < teks.length; i++) {
        const j = lompat(i);
        if (j !== i) { i = j; continue; }
        if (teks[i] === '.' && titikPenutup(i)) { blok.push({ a: mulai, b: i, titik: i }); mulai = i + 1; }
      }
      blok.push({ a: mulai, b: teks.length, titik: null });
    }
    const judulDi = bl => {
      const [a, b] = rapikan(bl.a, bl.b);
      const m = RE_JUDUL.exec(teks.slice(a, b));
      if (!m) return null;
      const titikDua = a + m[0].length - 1;
      if (pasangan.size && [...pasangan].some(([o, c]) => o < titikDua && c > titikDua)) return null;
      return { a, nama: m[1], akhirNama: a + m[1].length, setelah: a + m[0].length, b };
    };
    const adaKomponen = blok.some(bl => judulDi(bl));

    const komposisi = [];
    let blokSebelumnya = null;
    for (const bl of blok) {
      const [a, b] = rapikan(bl.a, bl.b);
      if (a === b) { blokSebelumnya = bl; continue; }
      const jd = judulDi(bl);
      if (jd) {
        const jalur = [komposisi.length];
        const isi = uraiDaftar(jd.setelah, jd.b, jalur);
        const simpul = { tercetak: jd.nama, posisi: { awal: jd.a, akhir: jd.akhirNama }, segmen: { awal: jd.a, akhir: b }, jenis: 'komponen' };
        if (jd.nama !== jd.nama.toUpperCase()) warn('JUDUL_BUKAN_KAPITAL', jd.a, jd.akhirNama, jalur);
        if (isi.length) simpul.isi = isi;
        else { simpul.jenis = 'bahan'; warn('ELEMEN_KOSONG', jd.setelah, jd.b, jalur); }
        komposisi.push(simpul);
      } else {
        const awalIndeks = komposisi.length;
        const daftar = uraiDaftar(a, b, [], awalIndeks);
        const tunggal = daftar.length === 1 ? daftar[0] : null;
        if (blokSebelumnya && adaKomponen && tunggal && tunggal.isi && /[A-Z]/.test(tunggal.tercetak) && tunggal.tercetak === tunggal.tercetak.toUpperCase()) {
          tunggal.jenis = 'komponen';
          warn('KOMPONEN_TANPA_TITIK_DUA', tunggal.posisi.awal, tunggal.posisi.akhir, [awalIndeks]);
        } else if (blokSebelumnya && daftar.length) {
          warn('TITIK_DI_TENGAH', blokSebelumnya.titik, blokSebelumnya.titik + 1, [awalIndeks]);
        }
        komposisi.push(...daftar);
      }
      blokSebelumnya = bl;
    }
    return { komposisi: komposisi.length ? komposisi : null, peringatan };
  }

  const URUTAN = ['tercetak', 'posisi', 'segmen', 'jenis', 'persen', 'ins', 'kadar', 'keterangan_tercetak', 'isi'];
  function urutkan(n) {
    const out = {};
    for (const k of URUTAN) if (n[k] !== undefined) out[k] = n[k];
    return out;
  }

  return { parse, KODE_PERINGATAN: Object.keys(KODE) };
});
