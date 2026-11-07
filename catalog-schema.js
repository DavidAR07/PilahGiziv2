/* PilahGizi — validator skema katalog v2 (lapis 1 = teks label, lapis 2 = struktur dikurasi).
   Modul murni: tanpa DOM, tanpa I/O. Dipakai browser (window.PGCatalogSchema) dan Node (require).
   Acuan: docs/data_dictionary.md.
   Keluaran setiap validasi: { galat: [{field, pesan}], peringatan: [...], info: [...] }.
   - galat      = data tidak boleh dipakai sampai diperbaiki.
   - peringatan = boleh dipakai, tetapi perlu dicek kurator.
   - info       = keterangan yang sudah diketahui/wajar untuk jenis data ini (mis. data web).
   Validator ini hanya memeriksa bentuk, tipe, nilai yang diizinkan, dan aturan antar-field.
   Cek angka (energi vs makro, natrium vs garam, %AKG) ada di modul cek konsistensi. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGCatalogSchema = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSI_SKEMA = 2;
  const FORMAT_KATALOG = 'pilahgizi-katalog';
  const FORMAT_DITERIMA = [FORMAT_KATALOG, 'pilahgizi-contoh-label-asli'];

  const KATEGORI = ['Makanan', 'Minuman'];
  const SATUAN_TAKARAN = ['g', 'ml'];
  const JENIS_BAHAN = ['bahan', 'majemuk', 'komponen', 'BTP', 'BTP_kelompok'];
  const JENIS_BERISI = ['majemuk', 'komponen', 'BTP_kelompok'];

  /* PerBPOM 31/2018 Pasal 49 ayat (3) sebagaimana diubah PerBPOM 20/2021 (dicek David ke teks resmi, 2026-11-07). */
  const ALERGEN_BPOM = ['gluten', 'telur', 'ikan', 'krustase', 'moluska', 'kacang_tanah', 'kedelai', 'susu', 'kacang_pohon', 'sulfit'];
  /* Muncul di label ekspor, tidak ada di daftar BPOM. */
  const ALERGEN_LAIN = ['wijen', 'seledri', 'mustard', 'lupin'];
  const ALERGEN = ALERGEN_BPOM.concat(ALERGEN_LAIN);

  const TAG_PERINGATAN = ['pemanis_buatan', 'fenilalanin', 'laksatif_poliol', 'alkohol', 'kafein', 'babi', 'produk_susu', 'tidak_untuk_bayi', 'lainnya'];

  /* BELUM DICEK ke peraturan BTP. Golongan di luar daftar hanya peringatan. */
  const GOLONGAN_BTP = ['antibuih', 'antikempal', 'antioksidan', 'bahan pengkarbonasi', 'bahan pelapis', 'garam pengemulsi',
    'gas untuk kemasan', 'humektan', 'pembawa', 'pembentuk gel', 'pembuih', 'pemanis', 'pemanis alami', 'pemanis buatan',
    'pengatur keasaman', 'pengawet', 'pengembang', 'pengemulsi', 'pengental', 'pengeras', 'penguat rasa', 'peningkat volume',
    'penstabil', 'peretensi warna', 'perisa', 'perlakuan tepung', 'pewarna', 'pewarna alami', 'pewarna sintetis', 'propelan', 'sekuestran'];

  const KELOMPOK_KAMUS = ['gula', 'karbohidrat_cepat_cerna', 'poliol', 'pemanis_buatan', 'natrium', 'lemak_trans'];

  const NUTRIEN = {
    energy: 'kkal', energyFromFat: 'kkal', fat: 'g', satFat: 'g', transFat: 'g', cholesterol: 'mg',
    protein: 'g', carbs: 'g', fiber: 'g', sugar: 'g', addedSugar: 'g', sodium: 'mg', salt: 'g'
  };
  const BASIS = ['per_sajian', 'per_100g', 'per_100ml', 'tidak_jelas'];
  const KONDISI = ['sebagaimana_dijual', 'setelah_disajikan', 'tidak_disebut'];
  const KUALIFIER_GIZI = ['=', '<'];
  const KUALIFIER_PERSEN = ['=', '>='];
  const SATUAN_KADAR = ['mg', 'g', 'µg', '%'];
  const JENIS_SUMBER = ['foto_kemasan', 'situs_produsen', 'openfoodfacts', 'toko_daring', 'artikel', 'fiktif', 'lainnya'];
  const STATUS_VERIFIKASI = ['belum_diverifikasi', 'terverifikasi', 'fiktif'];

  const POLA_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const POLA_INS = /^\d{3,4}[a-z]?(\((i|ii|iii|iv|v|vi)\))?$/;
  const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
  const POLA_BPOM = /^(MD|ML|SP|PIRT|P-IRT)\b/;
  const POLA_BAHASA = /^[a-z]{2}$/;
  const TOLERANSI_SAJIAN = 0.05;

  const FIELD = {
    produk: ['id', 'merek', 'nama', 'varian', 'kategori', 'isi_bersih', 'visualGroup', 'barcode', 'nomor_bpom', 'lapis1',
      'teks_bukan_label', 'lapis2', 'gizi', 'sumber', 'verifikasi', 'versi_label', 'riwayat_label', 'catatan_kualitas', 'situasi', 'usulan_kurator', 'asal_v04'],
    takaran: ['nilai', 'satuan', 'tercetak'],
    lapis1: ['bahasa', 'komposisi_tercetak', 'pernyataan_alergen', 'dapat_mengandung', 'peringatan_tercetak', 'nutri_level'],
    teks_bukan_label: ['komposisi', 'peringatan', 'alergen', 'dapat_mengandung', 'asal'],
    lapis2: ['komposisi', 'alergen', 'tag_peringatan', 'usulan_kurator'],
    lapis2_alergen: ['mengandung', 'dapat_mengandung', 'usulan_kurator'],
    bahan: ['tercetak', 'posisi', 'segmen', 'jenis', 'isi', 'persen', 'golongan', 'nama_jenis', 'ins', 'kadar', 'keterangan_tercetak', 'alergen', 'kelompok_kamus', 'catatan', 'usulan_kurator'],
    persen: ['nilai', 'kualifier'],
    kadar: ['tercetak', 'nilai', 'satuan', 'per'],
    tabel: ['kolom_tercetak', 'basis', 'kondisi', 'penyajian_tercetak', 'takaran_saji', 'sajian_per_kemasan', 'nilai',
      'nutrien_tambahan', 'acuan_akg_tercetak', 'acuan_akg_kkal', 'usulan_kurator'],
    sajian: ['nilai', 'kira_kira'],
    nilai_gizi: ['nilai', 'satuan', 'kualifier', 'akg'],
    akg: ['nilai', 'kualifier'],
    tambahan: ['nama_tercetak', 'nilai', 'satuan', 'kualifier', 'akg'],
    sumber: ['jenis', 'url', 'berkas', 'diakses', 'keterangan'],
    verifikasi: ['status', 'oleh', 'tanggal', 'metode'],
    versi_label: ['kode', 'diamati', 'catatan'],
    riwayat: ['versi_label', 'lapis1', 'lapis2', 'gizi']
  };

  // ---------- utilitas ----------
  function kolektor() {
    const galat = [], peringatan = [], info = [];
    return {
      galat, peringatan, info,
      g(field, pesan) { galat.push({ field, pesan }); },
      w(field, pesan) { peringatan.push({ field, pesan }); },
      i(field, pesan) { info.push({ field, pesan }); }
    };
  }
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isTeks = v => typeof v === 'string' && v.trim() !== '';
  const isAngka = v => typeof v === 'number' && Number.isFinite(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const normSpasi = s => String(s).replace(/\s+/g, ' ').trim();

  function cekFieldDikenal(obj, daftar, path, c) {
    for (const k of Object.keys(obj)) if (!daftar.includes(k)) c.w(path ? `${path}.${k}` : k, 'field tidak dikenal (salah ketik?)');
  }
  function wajibAda(obj, key, path, c) {
    if (!has(obj, key)) { c.g(path ? `${path}.${key}` : key, 'wajib ada'); return false; }
    return true;
  }
  /** Teks wajib: string tidak kosong, atau null bila bolehNull. String kosong selalu galat (pakai null). */
  function cekTeks(obj, key, path, c, { wajib = true, bolehNull = true } = {}) {
    const f = path ? `${path}.${key}` : key;
    if (!has(obj, key)) { if (wajib) c.g(f, 'wajib ada'); return; }
    const v = obj[key];
    if (v === null) { if (!bolehNull) c.g(f, 'tidak boleh null'); return; }
    if (typeof v !== 'string') { c.g(f, 'harus teks'); return; }
    if (v.trim() === '') c.g(f, 'teks kosong; pakai null bila tidak ada');
  }
  function cekTanggal(v, f, c) {
    if (typeof v !== 'string' || !POLA_TANGGAL.test(v) || Number.isNaN(Date.parse(v))) c.g(f, 'harus tanggal YYYY-MM-DD');
  }
  function cekDaftarTeks(v, f, c) {
    if (v === null || v === undefined) return;
    if (!Array.isArray(v)) { c.g(f, 'harus array teks atau null'); return; }
    v.forEach((x, i) => { if (!isTeks(x)) c.g(`${f}[${i}]`, 'harus teks tidak kosong'); });
  }
  function cekUsulan(obj, path, c) {
    if (!has(obj, 'usulan_kurator')) return;
    const f = path ? `${path}.usulan_kurator` : 'usulan_kurator';
    const u = obj.usulan_kurator;
    if (!Array.isArray(u) || u.length === 0) { c.g(f, 'harus array nama field yang tidak kosong'); return; }
    for (const k of u) {
      if (typeof k !== 'string' || k === 'usulan_kurator' || !has(obj, k)) c.g(f, `"${k}" bukan field yang ada di objek ini`);
    }
    c.w(f, `usulan kurator, belum diperiksa: ${u.join(', ')}`);
  }
  function kurungSeimbang(s) {
    const pasangan = { ')': '(', ']': '[' }, tumpuk = [];
    for (const ch of s) {
      if (ch === '(' || ch === '[') tumpuk.push(ch);
      else if (ch === ')' || ch === ']') { if (tumpuk.pop() !== pasangan[ch]) return false; }
    }
    return tumpuk.length === 0;
  }

  // ---------- bagian-bagian ----------
  function cekTakaran(t, f, c) {
    if (!isObj(t)) { c.g(f, 'harus objek {nilai, satuan} atau null'); return; }
    cekFieldDikenal(t, FIELD.takaran, f, c);
    if (!isAngka(t.nilai) || t.nilai <= 0) c.g(`${f}.nilai`, 'harus angka > 0');
    if (!SATUAN_TAKARAN.includes(t.satuan)) c.g(`${f}.satuan`, `harus salah satu dari ${SATUAN_TAKARAN.join(', ')}`);
    if (has(t, 'tercetak')) cekTeks(t, 'tercetak', f, c, { wajib: false });
  }

  function cekLapis1(l1, c) {
    const f = 'lapis1';
    if (!isObj(l1)) { c.g(f, 'wajib berupa objek'); return; }
    cekFieldDikenal(l1, FIELD.lapis1, f, c);
    if (wajibAda(l1, 'bahasa', f, c)) {
      if (typeof l1.bahasa !== 'string' || !POLA_BAHASA.test(l1.bahasa)) c.g(`${f}.bahasa`, 'harus kode bahasa dua huruf, mis. "id"');
      else if (l1.bahasa !== 'id') c.w(`${f}.bahasa`, `label berbahasa "${l1.bahasa}" (versi ekspor/asing?)`);
    }
    cekTeks(l1, 'komposisi_tercetak', f, c);
    cekTeks(l1, 'pernyataan_alergen', f, c);
    cekTeks(l1, 'dapat_mengandung', f, c);
    if (isTeks(l1.komposisi_tercetak) && !kurungSeimbang(l1.komposisi_tercetak)) c.w(`${f}.komposisi_tercetak`, 'kurung ( ) atau [ ] tidak seimbang');
    if (wajibAda(l1, 'peringatan_tercetak', f, c)) cekDaftarTeks(l1.peringatan_tercetak, `${f}.peringatan_tercetak`, c);
    if (has(l1, 'nutri_level') && l1.nutri_level !== null && !['A', 'B', 'C', 'D'].includes(l1.nutri_level)) c.g(`${f}.nutri_level`, 'harus A, B, C, D, atau null');
  }

  function cekTeksBukanLabel(t, c) {
    const f = 'teks_bukan_label';
    if (t === null) return;
    if (!isObj(t)) { c.g(f, 'harus objek atau null'); return; }
    cekFieldDikenal(t, FIELD.teks_bukan_label, f, c);
    for (const k of ['komposisi', 'peringatan', 'alergen', 'dapat_mengandung']) cekTeks(t, k, f, c, { wajib: false });
    cekTeks(t, 'asal', f, c, { bolehNull: false });
  }

  function cekKodeAlergen(arr, f, c) {
    if (arr === null || arr === undefined) return;
    if (!Array.isArray(arr)) { c.g(f, 'harus array kode alergen atau null'); return; }
    arr.forEach((k, i) => {
      if (typeof k !== 'string') c.g(`${f}[${i}]`, 'harus teks');
      else if (!ALERGEN.includes(k)) c.w(`${f}[${i}]`, `kode alergen "${k}" tidak dikenal (daftar belum final)`);
    });
    if (new Set(arr).size !== arr.length) c.w(f, 'kode alergen ganda');
  }

  function cekBahan(n, f, ctx, c) {
    if (!isObj(n)) { c.g(f, 'harus objek bahan'); return; }
    cekFieldDikenal(n, FIELD.bahan, f, c);
    cekUsulan(n, f, c);

    if (!isTeks(n.tercetak)) c.g(`${f}.tercetak`, 'wajib teks tidak kosong');
    else if (ctx.teksNorm !== null && !ctx.teksNorm.includes(normSpasi(n.tercetak))) {
      c.w(`${f}.tercetak`, `"${n.tercetak}" tidak ditemukan di lapis1.komposisi_tercetak`);
    }

    // posisi/segmen (keluaran pemecah): indeks di teks asli, akhir eksklusif.
    const rentang = (key) => {
      if (!has(n, key) || n[key] === null) return null;
      const r = n[key], fr = `${f}.${key}`;
      if (!isObj(r) || !Number.isInteger(r.awal) || !Number.isInteger(r.akhir) || r.awal < 0 || r.akhir <= r.awal) { c.g(fr, 'harus {awal, akhir} bilangan bulat dengan 0 ≤ awal < akhir'); return null; }
      if (ctx.teks === null) { c.g(fr, 'ada posisi tetapi lapis1.komposisi_tercetak kosong'); return null; }
      if (r.akhir > ctx.teks.length) { c.g(fr, 'melewati panjang teks label'); return null; }
      return r;
    };
    const pos = rentang('posisi'), seg = rentang('segmen');
    if (pos && ctx.teks.slice(pos.awal, pos.akhir) !== n.tercetak) c.g(`${f}.posisi`, `teks pada posisi ini "${ctx.teks.slice(pos.awal, pos.akhir)}" ≠ tercetak`);
    if (pos && seg && (seg.awal > pos.awal || seg.akhir < pos.akhir)) c.g(`${f}.segmen`, 'segmen harus mencakup posisi');

    const jenisSah = JENIS_BAHAN.includes(n.jenis);
    if (!jenisSah) c.g(`${f}.jenis`, `harus salah satu dari ${JENIS_BAHAN.join(', ')}`);

    // isi
    if (jenisSah && JENIS_BERISI.includes(n.jenis)) {
      if (!Array.isArray(n.isi) || n.isi.length === 0) c.g(`${f}.isi`, `wajib array tidak kosong untuk jenis ${n.jenis}`);
    } else if (has(n, 'isi') && n.isi !== null) {
      if (n.jenis === 'bahan') c.g(`${f}.isi`, 'jenis "bahan" tidak boleh punya isi (pakai "majemuk")');
      else if (n.jenis === 'BTP') c.w(`${f}.isi`, 'BTP tunggal dengan isi: periksa apakah seharusnya BTP_kelompok');
    }

    // persen
    if (has(n, 'persen') && n.persen !== null) {
      const p = n.persen;
      if (!isObj(p)) c.g(`${f}.persen`, 'harus objek {nilai, kualifier} atau null');
      else {
        cekFieldDikenal(p, FIELD.persen, `${f}.persen`, c);
        if (!isAngka(p.nilai) || p.nilai <= 0 || p.nilai > 100) c.g(`${f}.persen.nilai`, 'harus angka > 0 dan ≤ 100');
        if (!KUALIFIER_PERSEN.includes(p.kualifier)) c.g(`${f}.persen.kualifier`, `harus salah satu dari ${KUALIFIER_PERSEN.join(', ')}`);
      }
    }

    // golongan BTP
    const golongan = has(n, 'golongan') ? n.golongan : null;
    if (golongan !== null) {
      if (!isTeks(golongan)) c.g(`${f}.golongan`, 'harus teks tidak kosong atau null');
      else {
        if (golongan !== golongan.toLowerCase()) c.w(`${f}.golongan`, 'tulis dengan huruf kecil');
        if (!GOLONGAN_BTP.includes(golongan.toLowerCase())) c.w(`${f}.golongan`, `golongan "${golongan}" tidak ada di daftar (daftar belum dicek ke peraturan)`);
      }
    }
    // Usulan pemecah (lapis2.usulan_kurator berisi "komposisi") boleh belum punya golongan: pemecah dilarang mengisinya.
    const lapor = ctx.usulanKomposisi ? c.w : c.g;
    const akhiran = ctx.usulanKomposisi ? ' (usulan pemecah; diisi kurator)' : '';
    if (n.jenis === 'BTP_kelompok' && golongan === null) lapor(`${f}.golongan`, 'wajib untuk BTP_kelompok' + akhiran);
    if (n.jenis === 'BTP' && golongan === null && !ctx.dalamKelompokBTP) lapor(`${f}.golongan`, 'wajib untuk BTP yang tidak berada di dalam BTP_kelompok' + akhiran);

    if (has(n, 'nama_jenis') && n.nama_jenis !== null) {
      if (!isTeks(n.nama_jenis)) c.g(`${f}.nama_jenis`, 'harus teks tidak kosong atau null');
      else if (n.nama_jenis !== n.nama_jenis.toLowerCase()) c.w(`${f}.nama_jenis`, 'tulis dengan huruf kecil');
    }
    if (has(n, 'ins') && n.ins !== null && (typeof n.ins !== 'string' || !POLA_INS.test(n.ins))) c.g(`${f}.ins`, 'format INS tidak sah (contoh: "319", "500(i)", "150d")');

    if (has(n, 'kadar') && n.kadar !== null) {
      const k = n.kadar, fk = `${f}.kadar`;
      if (!isObj(k)) c.g(fk, 'harus objek atau null');
      else {
        cekFieldDikenal(k, FIELD.kadar, fk, c);
        cekTeks(k, 'tercetak', fk, c, { bolehNull: false });
        if (!isAngka(k.nilai) || k.nilai < 0) c.g(`${fk}.nilai`, 'harus angka ≥ 0');
        if (!SATUAN_KADAR.includes(k.satuan)) c.g(`${fk}.satuan`, `harus salah satu dari ${SATUAN_KADAR.join(', ')}`);
        if (has(k, 'per')) cekTeks(k, 'per', fk, c, { wajib: false });
      }
    }

    if (has(n, 'alergen')) cekKodeAlergen(n.alergen, `${f}.alergen`, c);

    if (has(n, 'kelompok_kamus') && n.kelompok_kamus !== null) {
      const kk = n.kelompok_kamus;
      if (!Array.isArray(kk)) c.g(`${f}.kelompok_kamus`, 'harus array (walau satu nilai) atau null');
      else kk.forEach((k, i) => { if (!KELOMPOK_KAMUS.includes(k)) c.g(`${f}.kelompok_kamus[${i}]`, `kode "${k}" tidak dikenal`); });
    }
    if (has(n, 'keterangan_tercetak')) {
      cekTeks(n, 'keterangan_tercetak', f, c, { wajib: false });
      if (isTeks(n.keterangan_tercetak) && ctx.teksNorm !== null && !ctx.teksNorm.includes(normSpasi(n.keterangan_tercetak))) {
        c.w(`${f}.keterangan_tercetak`, `"${n.keterangan_tercetak}" tidak ditemukan di lapis1.komposisi_tercetak`);
      }
    }
    if (has(n, 'catatan')) cekTeks(n, 'catatan', f, c, { wajib: false });

    if (Array.isArray(n.isi)) cekDaftarBahan(n.isi, `${f}.isi`, { teks: ctx.teks, teksNorm: ctx.teksNorm, usulanKomposisi: ctx.usulanKomposisi, dalamKelompokBTP: n.jenis === 'BTP_kelompok' }, c);
  }

  function cekDaftarBahan(arr, f, ctx, c) {
    arr.forEach((n, i) => cekBahan(n, `${f}[${i}]`, ctx, c));
    const total = arr.reduce((s, n) => s + (isObj(n) && isObj(n.persen) && isAngka(n.persen.nilai) ? n.persen.nilai : 0), 0);
    if (total > 100 + 1e-9) c.g(f, `jumlah persen bahan pada satu tingkat ${total} > 100`);
  }

  function cekLapis2(l2, l1, c) {
    const f = 'lapis2';
    if (l2 === null) return;
    if (!isObj(l2)) { c.g(f, 'harus objek atau null'); return; }
    cekFieldDikenal(l2, FIELD.lapis2, f, c);
    cekUsulan(l2, f, c);
    const teks = isObj(l1) && isTeks(l1.komposisi_tercetak) ? l1.komposisi_tercetak : null;

    if (wajibAda(l2, 'komposisi', f, c) && l2.komposisi !== null) {
      if (!Array.isArray(l2.komposisi) || l2.komposisi.length === 0) c.g(`${f}.komposisi`, 'harus array tidak kosong atau null');
      else {
        if (teks === null) c.g(`${f}.komposisi`, 'ada struktur komposisi tetapi lapis1.komposisi_tercetak kosong (struktur tanpa teks sumber)');
        const usulanKomposisi = Array.isArray(l2.usulan_kurator) && l2.usulan_kurator.includes('komposisi');
        cekDaftarBahan(l2.komposisi, `${f}.komposisi`, { teks, teksNorm: teks === null ? null : normSpasi(teks), usulanKomposisi, dalamKelompokBTP: false }, c);
      }
    }

    if (wajibAda(l2, 'alergen', f, c) && l2.alergen !== null) {
      const a = l2.alergen, fa = `${f}.alergen`;
      if (!isObj(a)) c.g(fa, 'harus objek {mengandung, dapat_mengandung} atau null');
      else {
        cekFieldDikenal(a, FIELD.lapis2_alergen, fa, c);
        cekUsulan(a, fa, c);
        for (const [k, sumberKey] of [['mengandung', 'pernyataan_alergen'], ['dapat_mengandung', 'dapat_mengandung']]) {
          if (!wajibAda(a, k, fa, c)) continue;
          cekKodeAlergen(a[k], `${fa}.${k}`, c);
          const teksSumber = isObj(l1) ? l1[sumberKey] : null;
          if (a[k] !== null && !isTeks(teksSumber)) c.g(`${fa}.${k}`, `ada kode alergen tetapi lapis1.${sumberKey} kosong`);
        }
      }
    }

    if (wajibAda(l2, 'tag_peringatan', f, c) && l2.tag_peringatan !== null) {
      const t = l2.tag_peringatan, ft = `${f}.tag_peringatan`;
      if (!Array.isArray(t)) c.g(ft, 'harus array kode atau null');
      else {
        t.forEach((k, i) => { if (!TAG_PERINGATAN.includes(k)) c.g(`${ft}[${i}]`, `tag "${k}" tidak dikenal`); });
        const pt = isObj(l1) ? l1.peringatan_tercetak : null;
        if (t.length > 0 && !(Array.isArray(pt) && pt.length > 0)) c.g(ft, 'ada tag peringatan tetapi lapis1.peringatan_tercetak kosong (tag harus bersumber dari teks label)');
      }
    }
  }

  function cekNilaiGizi(key, v, f, c) {
    if (v === null) return;
    if (!isObj(v)) { c.g(f, 'harus objek {nilai, satuan, kualifier} atau null'); return; }
    cekFieldDikenal(v, FIELD.nilai_gizi, f, c);
    if (!isAngka(v.nilai) || v.nilai < 0) c.g(`${f}.nilai`, 'harus angka ≥ 0 (bila label tidak mencetak angka, isi seluruh nutrien dengan null)');
    if (v.satuan !== NUTRIEN[key]) c.g(`${f}.satuan`, `satuan ${key} harus "${NUTRIEN[key]}"`);
    if (!KUALIFIER_GIZI.includes(v.kualifier)) c.g(`${f}.kualifier`, `harus salah satu dari ${KUALIFIER_GIZI.join(', ')}`);
    else if (v.kualifier === '<' && v.nilai === 0) c.g(`${f}.kualifier`, '"<0" tidak bermakna');
    if (has(v, 'akg')) cekAkg(v.akg, `${f}.akg`, c);
  }
  function cekAkg(a, f, c) {
    if (a === null) return;
    if (!isObj(a)) { c.g(f, 'harus objek {nilai, kualifier} atau null'); return; }
    cekFieldDikenal(a, FIELD.akg, f, c);
    if (!isAngka(a.nilai) || a.nilai < 0) c.g(`${f}.nilai`, 'harus angka ≥ 0');
    if (!KUALIFIER_GIZI.includes(a.kualifier)) c.g(`${f}.kualifier`, `harus salah satu dari ${KUALIFIER_GIZI.join(', ')}`);
  }

  function cekTabelGizi(t, f, p, c) {
    if (!isObj(t)) { c.g(f, 'harus objek tabel gizi'); return { adaAkg: false }; }
    cekFieldDikenal(t, FIELD.tabel, f, c);
    cekUsulan(t, f, c);
    let adaAkg = false;
    const isi = isObj(p.isi_bersih) ? p.isi_bersih : null;

    if (has(t, 'kolom_tercetak')) cekTeks(t, 'kolom_tercetak', f, c, { wajib: false });
    if (wajibAda(t, 'basis', f, c)) {
      if (!BASIS.includes(t.basis)) c.g(`${f}.basis`, `harus salah satu dari ${BASIS.join(', ')}`);
      else if (t.basis === 'tidak_jelas') c.w(`${f}.basis`, 'basis tidak jelas: nilai tabel ini tidak boleh dipakai mesin hitung');
      else if (isi && ((t.basis === 'per_100g' && isi.satuan === 'ml') || (t.basis === 'per_100ml' && isi.satuan === 'g'))) {
        c.w(`${f}.basis`, `basis ${t.basis} tidak sesuai dengan isi bersih dalam ${isi.satuan}`);
      }
    }
    if (wajibAda(t, 'kondisi', f, c)) {
      if (!KONDISI.includes(t.kondisi)) c.g(`${f}.kondisi`, `harus salah satu dari ${KONDISI.join(', ')}`);
      else if (t.kondisi === 'tidak_disebut') {
        // Data web: kondisi memang tidak bisa diketahui → info. Bila label sudah dilihat langsung (foto kemasan) → peringatan.
        const dariFoto = Array.isArray(p.sumber) && p.sumber.some(s => isObj(s) && s.jenis === 'foto_kemasan');
        if (dariFoto) c.w(`${f}.kondisi`, 'label tidak menyebut kondisi (dijual/disajikan): periksa di kemasan');
        else c.i(`${f}.kondisi`, 'kondisi (dijual/disajikan) tidak disebut di sumber non-kemasan');
      }
    }
    if (has(t, 'penyajian_tercetak')) cekTeks(t, 'penyajian_tercetak', f, c, { wajib: false });
    if (t.kondisi === 'setelah_disajikan' && !isTeks(t.penyajian_tercetak)) c.g(`${f}.penyajian_tercetak`, 'wajib diisi bila kondisi "setelah_disajikan"');

    if (wajibAda(t, 'takaran_saji', f, c)) {
      if (t.takaran_saji === null) {
        if (t.basis === 'per_sajian') c.g(`${f}.takaran_saji`, 'wajib diisi bila basis "per_sajian"');
      } else {
        cekTakaran(t.takaran_saji, `${f}.takaran_saji`, c);
        if (isi && isObj(t.takaran_saji) && SATUAN_TAKARAN.includes(t.takaran_saji.satuan) && t.takaran_saji.satuan !== isi.satuan) {
          c.w(`${f}.takaran_saji.satuan`, `takaran saji dalam ${t.takaran_saji.satuan}, isi bersih dalam ${isi.satuan}: per kemasan tidak bisa dihitung`);
        }
      }
    }
    if (wajibAda(t, 'sajian_per_kemasan', f, c) && t.sajian_per_kemasan !== null) {
      const s = t.sajian_per_kemasan, fs = `${f}.sajian_per_kemasan`;
      if (!isObj(s)) c.g(fs, 'harus objek {nilai, kira_kira} atau null');
      else {
        cekFieldDikenal(s, FIELD.sajian, fs, c);
        if (!isAngka(s.nilai) || s.nilai <= 0) c.g(`${fs}.nilai`, 'harus angka > 0');
        if (typeof s.kira_kira !== 'boolean') c.g(`${fs}.kira_kira`, 'harus true atau false');
        const ts = t.takaran_saji;
        if (s.kira_kira === false && isAngka(s.nilai) && isi && isAngka(isi.nilai) && isObj(ts) && isAngka(ts.nilai) && ts.nilai > 0 && ts.satuan === isi.satuan) {
          const hitung = isi.nilai / ts.nilai;
          if (Math.abs(hitung - s.nilai) / s.nilai > TOLERANSI_SAJIAN) c.w(fs, `isi bersih ÷ takaran saji = ${Math.round(hitung * 100) / 100}, label menulis ${s.nilai} (tanpa "sekitar")`);
        }
      }
    }

    if (wajibAda(t, 'nilai', f, c)) {
      if (!isObj(t.nilai)) c.g(`${f}.nilai`, 'harus objek (boleh kosong)');
      else for (const [k, v] of Object.entries(t.nilai)) {
        if (!has(NUTRIEN, k)) { c.g(`${f}.nilai.${k}`, 'kunci nutrien tidak dikenal (pakai nutrien_tambahan)'); continue; }
        cekNilaiGizi(k, v, `${f}.nilai.${k}`, c);
        if (isObj(v) && isObj(v.akg)) adaAkg = true;
      }
    }

    if (has(t, 'nutrien_tambahan') && t.nutrien_tambahan !== null) {
      const ft = `${f}.nutrien_tambahan`;
      if (!Array.isArray(t.nutrien_tambahan)) c.g(ft, 'harus array atau null');
      else t.nutrien_tambahan.forEach((x, i) => {
        const fx = `${ft}[${i}]`;
        if (!isObj(x)) { c.g(fx, 'harus objek'); return; }
        cekFieldDikenal(x, FIELD.tambahan, fx, c);
        cekTeks(x, 'nama_tercetak', fx, c, { bolehNull: false });
        const adaNilai = x.nilai !== null && x.nilai !== undefined;
        if (adaNilai) {
          if (!isAngka(x.nilai) || x.nilai < 0) c.g(`${fx}.nilai`, 'harus angka ≥ 0 atau null');
          if (!isTeks(x.satuan)) c.g(`${fx}.satuan`, 'wajib bila nilai diisi');
          if (!KUALIFIER_GIZI.includes(x.kualifier)) c.g(`${fx}.kualifier`, 'wajib "=" atau "<" bila nilai diisi');
        }
        if (has(x, 'akg')) cekAkg(x.akg, `${fx}.akg`, c);
        if (isObj(x.akg)) adaAkg = true;
        if (!adaNilai && !isObj(x.akg)) c.w(fx, 'tidak ada nilai maupun %AKG');
      });
    }
    if (has(t, 'acuan_akg_tercetak')) cekTeks(t, 'acuan_akg_tercetak', f, c, { wajib: false });
    if (has(t, 'acuan_akg_kkal') && t.acuan_akg_kkal !== null && (!isAngka(t.acuan_akg_kkal) || t.acuan_akg_kkal <= 0)) c.g(`${f}.acuan_akg_kkal`, 'harus angka > 0 atau null');
    if (adaAkg && !isAngka(t.acuan_akg_kkal)) c.w(`${f}.acuan_akg_kkal`, 'ada %AKG tetapi acuan energi AKG tidak dicatat');
    return { adaAkg };
  }

  function cekGizi(g, p, c) {
    const f = 'gizi';
    if (g === null) return;
    if (!Array.isArray(g) || g.length === 0) { c.g(f, 'harus array tabel yang tidak kosong, atau null bila tabel gizi belum ada'); return; }
    const kunci = new Map();
    g.forEach((t, i) => {
      cekTabelGizi(t, `${f}[${i}]`, p, c);
      if (isObj(t) && BASIS.includes(t.basis) && KONDISI.includes(t.kondisi)) {
        const k = `${t.basis}|${t.kondisi}`;
        if (kunci.has(k)) c.g(`${f}[${i}]`, `basis+kondisi sama dengan gizi[${kunci.get(k)}]`);
        else kunci.set(k, i);
      }
    });
    const takaran = g.filter(t => isObj(t) && t.basis === 'per_sajian' && isObj(t.takaran_saji))
      .map(t => `${t.takaran_saji.nilai} ${t.takaran_saji.satuan}`);
    if (new Set(takaran).size > 1) c.w(f, `takaran saji berbeda antar tabel per sajian: ${[...new Set(takaran)].join(' vs ')}`);
  }

  function cekSumber(s, c) {
    const f = 'sumber';
    if (!Array.isArray(s) || s.length === 0) { c.g(f, 'wajib array dengan minimal satu sumber'); return; }
    s.forEach((x, i) => {
      const fx = `${f}[${i}]`;
      if (!isObj(x)) { c.g(fx, 'harus objek'); return; }
      cekFieldDikenal(x, FIELD.sumber, fx, c);
      if (!JENIS_SUMBER.includes(x.jenis)) c.g(`${fx}.jenis`, `harus salah satu dari ${JENIS_SUMBER.join(', ')}`);
      if (has(x, 'url') && x.url !== null) {
        if (typeof x.url !== 'string' || !/^https?:\/\/\S+$/.test(x.url)) c.g(`${fx}.url`, 'harus URL http(s) atau null');
        else if (x.url.startsWith('http://')) c.w(`${fx}.url`, 'pakai https bila tersedia');
      }
      if (has(x, 'berkas')) cekTeks(x, 'berkas', fx, c, { wajib: false });
      if (wajibAda(x, 'diakses', fx, c)) cekTanggal(x.diakses, `${fx}.diakses`, c);
      if (has(x, 'keterangan')) cekTeks(x, 'keterangan', fx, c, { wajib: false });
    });
  }

  function cekVerifikasi(v, sumber, c) {
    const f = 'verifikasi';
    if (!isObj(v)) { c.g(f, 'wajib berupa objek'); return; }
    cekFieldDikenal(v, FIELD.verifikasi, f, c);
    if (!STATUS_VERIFIKASI.includes(v.status)) { c.g(`${f}.status`, `harus salah satu dari ${STATUS_VERIFIKASI.join(', ')}`); return; }
    const jenis = Array.isArray(sumber) ? sumber.filter(isObj).map(x => x.jenis) : [];
    if (v.status === 'terverifikasi') {
      if (!isTeks(v.oleh)) c.g(`${f}.oleh`, 'wajib bila terverifikasi');
      if (v.tanggal === null || v.tanggal === undefined) c.g(`${f}.tanggal`, 'wajib bila terverifikasi');
      else cekTanggal(v.tanggal, `${f}.tanggal`, c);
      if (!isTeks(v.metode)) c.g(`${f}.metode`, 'wajib bila terverifikasi');
      if (!jenis.includes('foto_kemasan')) c.g(`${f}.status`, 'terverifikasi tanpa sumber berjenis foto_kemasan');
    } else if (v.tanggal !== null && v.tanggal !== undefined) cekTanggal(v.tanggal, `${f}.tanggal`, c);
    const semuaFiktif = jenis.length > 0 && jenis.every(j => j === 'fiktif');
    const adaFiktif = jenis.includes('fiktif');
    if (v.status === 'fiktif' && !semuaFiktif) c.g(`${f}.status`, 'status fiktif tetapi ada sumber yang bukan fiktif');
    if (v.status !== 'fiktif' && adaFiktif) c.g(`${f}.status`, 'ada sumber fiktif tetapi status bukan fiktif');
  }

  function cekVersiLabel(v, f, c) {
    if (!isObj(v)) { c.g(f, 'wajib berupa objek {kode, diamati}'); return; }
    cekFieldDikenal(v, FIELD.versi_label, f, c);
    cekTeks(v, 'kode', f, c, { bolehNull: false });
    if (wajibAda(v, 'diamati', f, c)) cekTanggal(v.diamati, `${f}.diamati`, c);
    if (has(v, 'catatan')) cekTeks(v, 'catatan', f, c, { wajib: false });
  }

  // ---------- API ----------
  /** Validasi satu produk. Mengembalikan { galat, peringatan }. */
  function validateProduct(p) {
    const c = kolektor();
    if (!isObj(p)) { c.g('', 'produk harus berupa objek'); return { galat: c.galat, peringatan: c.peringatan, info: c.info }; }
    cekFieldDikenal(p, FIELD.produk, '', c);
    cekUsulan(p, '', c);

    if (wajibAda(p, 'id', '', c) && (typeof p.id !== 'string' || !POLA_ID.test(p.id))) c.g('id', 'harus huruf kecil/angka dipisah "-", mis. "teh-lemon-350ml"');
    cekTeks(p, 'merek', '', c, { bolehNull: false });
    cekTeks(p, 'nama', '', c, { bolehNull: false });
    cekTeks(p, 'varian', '', c);
    if (typeof p.varian === 'string' && /^\s*(-|\(.*\))\s*$/.test(p.varian)) c.w('varian', `"${p.varian}" tampak seperti teks pengganti; pakai null bila label tidak menyebut varian`);
    cekTeks(p, 'kategori', '', c, { bolehNull: false });
    if (isTeks(p.kategori) && !KATEGORI.includes(p.kategori)) c.w('kategori', `kategori "${p.kategori}" belum dikenal`);

    if (wajibAda(p, 'isi_bersih', '', c)) {
      if (p.isi_bersih === null) c.w('isi_bersih', 'isi bersih belum diketahui: perhitungan per kemasan tidak bisa dilakukan');
      else cekTakaran(p.isi_bersih, 'isi_bersih', c);
    }
    if (has(p, 'visualGroup') && p.visualGroup !== null && (typeof p.visualGroup !== 'string' || !POLA_ID.test(p.visualGroup))) c.g('visualGroup', 'harus berpola seperti id atau null');
    if (has(p, 'barcode') && p.barcode !== null) {
      if (typeof p.barcode !== 'string') c.g('barcode', 'harus teks atau null');
      else if (!/^\d+$/.test(p.barcode) || ![8, 12, 13, 14].includes(p.barcode.length)) c.w('barcode', 'bukan 8/12/13/14 digit');
    }
    if (has(p, 'nomor_bpom') && p.nomor_bpom !== null) {
      if (typeof p.nomor_bpom !== 'string') c.g('nomor_bpom', 'harus teks atau null');
      else if (!POLA_BPOM.test(p.nomor_bpom)) c.w('nomor_bpom', 'tidak diawali MD/ML/SP/PIRT');
    }

    if (wajibAda(p, 'lapis1', '', c)) cekLapis1(p.lapis1, c);
    if (has(p, 'teks_bukan_label')) cekTeksBukanLabel(p.teks_bukan_label, c);
    if (wajibAda(p, 'lapis2', '', c)) cekLapis2(p.lapis2, p.lapis1, c);
    if (wajibAda(p, 'gizi', '', c)) cekGizi(p.gizi, p, c);
    if (wajibAda(p, 'sumber', '', c)) cekSumber(p.sumber, c);
    if (wajibAda(p, 'verifikasi', '', c)) cekVerifikasi(p.verifikasi, p.sumber, c);
    if (wajibAda(p, 'versi_label', '', c)) cekVersiLabel(p.versi_label, 'versi_label', c);

    if (has(p, 'riwayat_label') && p.riwayat_label !== null) {
      if (!Array.isArray(p.riwayat_label)) c.g('riwayat_label', 'harus array atau null');
      else {
        const kode = new Set([isObj(p.versi_label) ? p.versi_label.kode : undefined]);
        p.riwayat_label.forEach((r, i) => {
          const fr = `riwayat_label[${i}]`;
          if (!isObj(r)) { c.g(fr, 'harus objek'); return; }
          cekFieldDikenal(r, FIELD.riwayat, fr, c);
          cekVersiLabel(r.versi_label, `${fr}.versi_label`, c);
          const k = isObj(r.versi_label) ? r.versi_label.kode : undefined;
          if (kode.has(k)) c.g(`${fr}.versi_label.kode`, 'kode versi label ganda');
          kode.add(k);
        });
      }
    }
    if (has(p, 'asal_v04') && !isObj(p.asal_v04)) c.g('asal_v04', 'harus objek (salinan mentah produk v0.4)');
    if (has(p, 'catatan_kualitas')) cekDaftarTeks(p.catatan_kualitas, 'catatan_kualitas', c);
    if (has(p, 'situasi')) {
      cekDaftarTeks(p.situasi, 'situasi', c);
      if (Array.isArray(p.situasi)) p.situasi.forEach((s, i) => { if (typeof s === 'string' && !/^S\d{2}$/.test(s)) c.w(`situasi[${i}]`, 'kode situasi bukan Snn'); });
    }
    if (isObj(p.lapis2) && Array.isArray(p.lapis2.tag_peringatan) && p.lapis2.tag_peringatan.includes('lainnya')
      && !(Array.isArray(p.catatan_kualitas) && p.catatan_kualitas.length > 0)) {
      c.w('lapis2.tag_peringatan', 'tag "lainnya" perlu dijelaskan di catatan_kualitas');
    }
    return { galat: c.galat, peringatan: c.peringatan, info: c.info };
  }

  /** Validasi berkas katalog lengkap. */
  function validateCatalog(doc) {
    const c = kolektor();
    const hasil = { galat: c.galat, peringatan: c.peringatan, produk: [], total: { galat: 0, peringatan: 0, info: 0 } };
    if (!isObj(doc)) { c.g('', 'berkas katalog harus berupa objek'); hasil.total.galat = 1; return hasil; }
    if (!FORMAT_DITERIMA.includes(doc.format)) c.g('format', `harus salah satu dari ${FORMAT_DITERIMA.join(', ')}`);
    if (doc.versi_skema !== VERSI_SKEMA) c.g('versi_skema', `harus ${VERSI_SKEMA}`);
    if (doc.format === FORMAT_KATALOG && !isTeks(doc.versi_katalog)) c.g('versi_katalog', 'wajib untuk berkas katalog');
    if (!Array.isArray(doc.produk)) { c.g('produk', 'wajib array'); hasil.total.galat = c.galat.length; return hasil; }

    const idDilihat = new Map(), grup = new Map();
    doc.produk.forEach((p, i) => {
      const r = validateProduct(p);
      const id = isObj(p) && typeof p.id === 'string' ? p.id : `#${i}`;
      if (isObj(p) && typeof p.id === 'string') {
        if (idDilihat.has(p.id)) r.galat.push({ field: 'id', pesan: `id ganda (sama dengan produk ke-${idDilihat.get(p.id) + 1})` });
        else idDilihat.set(p.id, i);
      }
      if (isObj(p) && typeof p.visualGroup === 'string') grup.set(p.visualGroup, (grup.get(p.visualGroup) || []).concat(r));
      hasil.produk.push({ id, galat: r.galat, peringatan: r.peringatan, info: r.info });
    });
    for (const [g, daftar] of grup) {
      if (daftar.length === 1) daftar[0].peringatan.push({ field: 'visualGroup', pesan: `hanya satu produk di grup "${g}"` });
    }
    hasil.total.galat = c.galat.length + hasil.produk.reduce((s, x) => s + x.galat.length, 0);
    hasil.total.peringatan = c.peringatan.length + hasil.produk.reduce((s, x) => s + x.peringatan.length, 0);
    hasil.total.info = hasil.produk.reduce((s, x) => s + x.info.length, 0);
    return hasil;
  }

  return {
    VERSI_SKEMA, FORMAT_KATALOG, FORMAT_DITERIMA, KATEGORI, SATUAN_TAKARAN, JENIS_BAHAN,
    ALERGEN_BPOM, ALERGEN_LAIN, ALERGEN, TAG_PERINGATAN, GOLONGAN_BTP, KELOMPOK_KAMUS,
    NUTRIEN, BASIS, KONDISI, KUALIFIER_GIZI, KUALIFIER_PERSEN, JENIS_SUMBER, STATUS_VERIFIKASI,
    validateProduct, validateCatalog
  };
});
