/* PilahGizi Web — antarmuka berbasis porsi.
   Perhitungan ada di nutrition.js (window.PGNutrition).
   Identitas produk selalu dikonfirmasi pengguna, dengan atau tanpa galeri foto referensi. */
(() => {
  'use strict';
  const N = window.PGNutrition;
  const M = window.PGMigrasi;
  const RW = window.PGRiwayat;
  const B = window.PGBelanja;
  const SDT = window.PGSendok;
  const NAV = window.PGNavigasi;
  const UX = window.PGUx;
  const SKEMA = window.PGCatalogSchema, PEMECAH = window.PGIngredientParser, KAMUS = window.PGKamus, KONSIST = window.PGConsistency;
  const META = N.NUTRIENTS;
  const VERSION = '0.7.0';
  const UJI_RILIS = Object.freeze({ unit: 241, browser: 63, audit: 68 });
  const P = window.PGProfil, A = window.PGAcuan, H = window.PGHarian, PK = window.PGPaket;
  const L = window.PGLorong;
  const storageApp = { getItem: key => localStorage.getItem(key), setItem: (key, raw) => localStorage.setItem(key, raw) };
  let penyimpanan, profilAktif = '', jejak = {};
  let institusiTamu = '', hariTren = 7, hariBerat = 30, lanjutPaket = false;
  let nutrienTren = '';
  const opsiTren = [...new Set(['sugar', 'sodium', 'energy', 'fat', ...N.FOCUS_KEYS])];
  let fokusLorong = null;
  let rondeGula = [], nomorGula = 0, tebakanGula = [], skorTerbaik = 0;
  let offline = 'menyiapkan', tawaranInstal;
  let asalDemo = '', langkahDemo = 0;
  const ruangAktif = () => profilAktif ? penyimpanan.data.profil[profilAktif] : penyimpanan.data.tamu;
  /* Katalog contoh label asli (Mode Peneliti): disimpan TERPISAH dari katalog utama, tidak pernah ikut
     keranjang, catatan, bandingkan, alternatif, atau galeri. */
  const CONTOH_KEY = 'pilahgizi_contoh_v1';
  /* Riwayat "Terakhir dilihat" (v0.5.1): hanya di perangkat, key terpisah, tidak ikut ekspor. */
  const RIWAYAT_KEY = 'pilahgizi_riwayat_v1';
  const CONTOH_URL = 'data/contoh/contoh_label_asli.v2.json'; // salinan; data/contoh_label_asli/ tidak dideploy
  const katalogBawaan = Object.fromEntries(window.PGKatalogBawaan.produk.map(p => [p.id, p]));
  const produkBawaan = Object.values(katalogBawaan).map(p => M.keTampilanV04(p).produk);
  const sidikDemoLama = {
    'demo-teh-lemon': 'ce18bff448d099a6', 'demo-teh-hijau': 'cfa5cb05e5ae1320',
    'demo-biskuit-gandum': '24cad71f62e72ee9', 'demo-biskuit-oat': '3a8b363bdaaab23e',
    'demo-keripik-kentang': '300977721350c12', 'demo-keripik-panggang': 'eab55719c60b3065',
    'demo-mi-instan': 'f4366b4f7e699d0d', 'demo-air-mineral': '16ee96d82125223e'
  };

  // Kamus bahan awal. Belum ditinjau ahli; penjelasan dibuat netral dan tidak menilai keamanan.
  const glossary = [
    { terms: ['sukrosa', 'sakarosa', 'gula pasir', 'gula'], title: 'Gula (sukrosa)', fn: 'Pemanis', text: 'Gula pasir pada umumnya adalah sukrosa. Jumlah gula di produk dibaca dari tabel gizi, bukan dari daftar bahan.' },
    { terms: ['sirup glukosa', 'glucose syrup'], title: 'Sirup glukosa', fn: 'Pemanis / tekstur', text: 'Sirup dari pemecahan pati yang dipakai sebagai pemanis atau pembentuk tekstur.' },
    { terms: ['maltodekstrin', 'maltodextrin'], title: 'Maltodekstrin', fn: 'Karbohidrat / pembawa', text: 'Karbohidrat hasil pemecahan pati, sering dipakai sebagai bahan pembawa atau pengental.' },
    { terms: ['natrium klorida', 'garam'], title: 'Garam (natrium klorida)', fn: 'Pemberi rasa', text: 'Salah satu sumber natrium. Kadar natrium produk dibaca dari tabel gizi.' },
    { terms: ['natrium bikarbonat', 'sodium bicarbonate', 'bahan pengembang'], title: 'Bahan pengembang', fn: 'Pengembang', text: 'Membuat adonan mengembang. Beberapa jenis (misalnya natrium bikarbonat) ikut menyumbang natrium.' },
    { terms: ['laktosa', 'lactose'], title: 'Laktosa', fn: 'Gula susu', text: 'Gula yang secara alami ada pada susu dan olahannya.' },
    { terms: ['minyak kelapa sawit', 'minyak sawit', 'palm oil', 'minyak nabati'], title: 'Minyak nabati', fn: 'Sumber lemak', text: 'Minyak dari tumbuhan. Jenisnya saja tidak cukup untuk mengetahui jumlah lemak jenuh; lihat tabel gizi.' },
    { terms: ['pengatur keasaman', 'asam sitrat', 'citric acid'], title: 'Pengatur keasaman', fn: 'Pengatur keasaman', text: 'Mengatur tingkat asam dan rasa produk.' },
    { terms: ['perisa', 'flavour', 'flavor'], title: 'Perisa', fn: 'Pemberi aroma/rasa', text: 'Bahan tambahan untuk memberi atau menguatkan aroma dan rasa tertentu.' },
    { terms: ['antioksidan'], title: 'Antioksidan', fn: 'Pengawet mutu', text: 'Bahan tambahan untuk memperlambat kerusakan akibat oksidasi, misalnya perubahan warna atau rasa.' }
  ];

  const state = {
    page: 'scan', products: [], katalogV2: {}, contoh: null, belanja: [], keranjangLama: null, consumption: [], focus: 'sugar', theme: 'light',
    scan: drafScan(), scanBandingkan: drafScan(),
    productId: '', portion: { mode: 'package', custom: '' },
    catalog: { q: '', cat: 'Semua', multiSajian: false },
    compare: { a: '', b: '', basis: '100', dari: '' },
    dailyDate: todayLocal(), belanjaDate: todayLocal(), sheet: null, riwayat: [],
    /* Varian tampilan (v0.5.1): disiapkan untuk uji A/B Mode Uji Pengguna (v0.8). gula: 'gram' (bawaan) | 'gram+sendok'. */
    varian: { gula: 'gram' }
  };
  const page = document.getElementById('page');
  const sheetBackdrop = document.getElementById('sheet-backdrop');
  const sheet = document.getElementById('sheet');

  /* ---------- utilitas ---------- */
  function todayLocal(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function shiftDate(iso, days) { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + days); return todayLocal(d); }
  function longDate(iso) {
    const d = new Date(`${iso}T12:00:00`);
    const label = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    return iso === todayLocal() ? `Hari ini · ${label}` : label;
  }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function num(v) {
    if (v === null || v === undefined) return null;
    const s = String(v).trim(); if (!s) return null;
    // Terima "1.234,5" maupun "1234.5"
    const norm = /,\d+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    const n = Number(norm); return Number.isFinite(n) ? n : null;
  }
  function fmt(v, max = 1) {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
    const n = Number(v);
    return new Intl.NumberFormat('id-ID', { maximumFractionDigits: Math.abs(n) < 10 ? Math.max(max, 1) : max }).format(n);
  }
  function val(v, key) { return v === null || v === undefined ? '—' : `${fmt(v)} ${META[key].unit}`; }
  function byId(id) { return state.products.find(p => p.id === id); }
  /** Katalog utama dulu, lalu katalog contoh (hanya untuk halaman produk). */
  function byIdSemua(id) { return byId(id) || (state.contoh ? state.contoh.produk.find(p => p.id === id) : undefined); }
  function unit(p) { return N.unitOf(p) || 'g'; }
  function fullName(p) { return `${p.name} · ${p.variant}`; }
  function ikon(nama) { return `<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><use href="#ikon-${nama}"/></svg>`; }
  let waktuToast;
  function bersihkanToast() {
    clearTimeout(waktuToast);
    const r = document.getElementById('toast-region');
    while (r.firstElementChild) r.firstElementChild.remove();
  }
  /** Notifikasi singkat. opsi.aksi = { label, fn } menambah satu tombol (mis. "Urungkan", "Lihat Harian"). */
  function toast(msg, type = '', opsi = {}) {
    const r = document.getElementById('toast-region');
    bersihkanToast();
    const el = document.createElement('div'); el.className = `toast ${type}${opsi.aksi ? ' ada-aksi' : ''}`;
    const t = document.createElement('span'); t.textContent = msg; el.appendChild(t);
    if (opsi.aksi) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-aksi'; b.textContent = opsi.aksi.label;
      b.addEventListener('click', () => { bersihkanToast(); opsi.aksi.fn(); });
      el.appendChild(b);
    }
    r.appendChild(el); waktuToast = setTimeout(() => el.remove(), opsi.durasi || (opsi.aksi ? UX.DURASI_URUNGKAN : 3500));
    return el;
  }
  /** Hapus entri dari daftar state (consumption/belanja) dengan notifikasi "Dihapus · Urungkan". */
  function hapusDenganUrungkan(kunci, id, pesan) {
    const ruang = profilAktif;
    const r = UX.hapus(state[kunci], id); if (!r) return;
    state[kunci] = r.daftar; const tersimpan = persist(); render();
    if (tersimpan) toast(pesan, '', { aksi: { label: 'Urungkan', fn: () => {
      if (profilAktif !== ruang) return toast('Pilih kembali profil asal untuk mengubah catatan ini.', 'error');
      state[kunci] = UX.urungkan(state[kunci], r.terhapus); const ok = persist(); render(); if (ok) toast('Dikembalikan.');
    } } });
  }
  function seg(name, options, current) {
    return `<div class="seg" role="radiogroup">${options.map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === current}" class="${v === current ? 'on' : ''}" data-seg="${esc(name)}" data-value="${esc(v)}">${l}</button>`).join('')}</div>`;
  }
  function badge(p) {
    if (p.contoh) return '<span class="badge contoh">Contoh dari web · belum diverifikasi</span>';
    if (p.status === 'imported') return '<span class="badge warn">Data impor · belum diperiksa</span>';
    if (p.status === 'verified') return '<span class="badge ok">Terverifikasi</span>';
    if (p.status === 'demo') return '<span class="badge sim">Data simulasi</span>';
    return '<span class="badge warn">Belum diverifikasi</span>';
  }
  /* Gula dalam sendok teh (fitur penelitian, default mati). Hanya tampil untuk varian 'gram+sendok'. */
  const IKON_SDT = '<svg viewBox="0 0 24 48" class="sdt-i" aria-hidden="true"><ellipse cx="12" cy="11" rx="7.5" ry="10"/><rect x="10" y="20" width="4" height="26" rx="2"/></svg>';
  const IKON_SDT_SETENGAH = '<svg viewBox="0 0 24 48" class="sdt-i" aria-hidden="true"><ellipse cx="12" cy="11" rx="6.7" ry="9.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 11 A7.5 10 0 0 0 19.5 11 Z"/><rect x="10" y="20" width="4" height="26" rx="2"/></svg>';
  function sendokMarkup(gram, kurangDari = false, kecil = false) {
    if (!SDT || state.varian.gula !== 'gram+sendok') return '';
    const r = SDT.hitung(gram, { kurangDari });
    if (!r) return '';
    const ikon = IKON_SDT.repeat(r.penuh) + (r.setengah ? IKON_SDT_SETENGAH : '') + (r.lebih ? '<span class="sdt-lebih">…</span>' : '');
    return `<div class="sdt ${kecil ? 'kecil' : ''}" role="img" aria-label="${esc(r.teks.replace('sdt', 'sendok teh'))}">${kecil ? '' : `<span class="sdt-ikon">${ikon}</span>`}<span class="sdt-teks">${esc(r.teks)}</span> <small class="muted">(${esc(SDT.ASUMSI)})</small></div>`;
  }
  function refBar(key, value, label = 'long') {
    const share = N.referenceShare(key, value), ref = N.DAILY_REFERENCE[key];
    if (share === null) return '';
    const w = Math.min(100, share);
    const tone = share >= 50 ? 'high' : share >= 20 ? 'mid' : 'low';
    return `<div class="refbar ${tone}" title="Acuan ${fmt(ref.value, 0)} ${ref.unit}/hari (${ref.source})"><div class="refbar-track"><span style="width:${w}%"></span></div><small>${label === 'short' ? `≈ ${fmt(share, 0)}% acuan harian` : `≈ ${fmt(share, 0)}% dari acuan harian ${fmt(ref.value, 0)} ${ref.unit}`}</small></div>`;
  }

  /* ---------- penyimpanan ---------- */
  /* Belanja (v0.5.1): catatan per tanggal di `belanja`, terpisah dari `consumption`.
     Keranjang lama {productId: qty} dipindahkan sekali menjadi entri bertanggal hari migrasi; isi mentahnya
     tetap disimpan di `keranjang_lama` (tidak dibuang). Mengembalikan jumlah entri yang dipindahkan. */
  function siapkanBelanja(s, products) {
    if (Array.isArray(s.belanja)) {
      return { belanja: s.belanja, keranjang_lama: s.keranjang_lama && typeof s.keranjang_lama === 'object' ? s.keranjang_lama : null };
    }
    const lama = s.basket && typeof s.basket === 'object' && !Array.isArray(s.basket) && Object.keys(s.basket).length ? s.basket : null;
    if (!lama) return { belanja: [], keranjang_lama: null };
    const tanggal = todayLocal(), r = B.migrasiKeranjang(lama, products, tanggal);
    return { belanja: r.entri, keranjang_lama: { isi: copy(lama), dipindahkan: tanggal, tidakDipindah: r.tidakDipindah } };
  }
  function muatBelanja(s) {
    const { belanja, keranjang_lama } = siapkanBelanja(s, state.products);
    state.belanja = belanja;
    state.keranjangLama = keranjang_lama;
    return Array.isArray(s.belanja) ? 0 : belanja.length;
  }
  function belanjaSah() { return B.bersihkan(state.belanja); }
  function focusFromLegacyProfile(profile) {
    if (!profile || typeof profile !== 'object') return 'sugar';
    if (N.FOCUS_KEYS.includes(profile.priority)) return profile.priority;
    const c = Array.isArray(profile.conditions) ? profile.conditions : [];
    if (c.includes('diabetes')) return 'carbs';
    if (c.includes('hypertension')) return 'sodium';
    return 'sugar';
  }
  /* Skema katalog v2 (v0.5.0): setiap produk v0.4 di state.products punya catatan v2 di state.katalogV2.
     state.products tetap bentuk v0.4 (dipakai nutrition.js); data lama tidak dibuang (asal_v04). */
  function lengkapiKatalogV2(lama) {
    const r = M.migrasiKatalog(state.products, lama, todayLocal());
    state.katalogV2 = r.katalog;
    return r.ditambah.length;
  }
  function sidikProdukLama(p) {
    const data = JSON.stringify([p.brand, p.name, p.variant, p.category, p.packageSize, p.packageUnit,
      p.servingSize, p.servingUnit, p.servingsPerPackage, N.KEYS.map(k => p.nutrients?.[k] ?? null), p.ingredients, p.nutriLevel]);
    let hash = 0xcbf29ce484222325n;
    for (let i = 0; i < data.length; i++) {
      hash = BigInt.asUintN(64, (hash ^ BigInt(data.charCodeAt(i))) * 0x100000001b3n);
    }
    return hash.toString(16);
  }
  function load() {
    let migrated = false, pindahBelanja = 0;
    let katalogLama = null;
    try {
      penyimpanan = P.baca(storageApp);
      const { data, sumber, legacy } = penyimpanan;
      try {
        const sesi = P.bacaObjek(sessionStorage, P.SESI);
        if (sesi.profilAktif && Object.hasOwn(data.profil, sesi.profilAktif)) profilAktif = sesi.profilAktif;
        if (PK.kode(sesi.institusi)) institusiTamu = PK.KODE;
      } catch { /* tanpa sesi */ }
      const s = penyimpanan.raw === null ? sumber : { ...data.katalog, ...data.perangkat, ...ruangAktif() };
      if (s) {
        katalogLama = s.katalog_v2 && typeof s.katalog_v2 === 'object' ? s.katalog_v2 : null;
        state.products = Array.isArray(s.products) && s.products.length ? s.products : copy(produkBawaan);
        state.consumption = catatanSah(s.consumption);
        state.focus = legacy ? focusFromLegacyProfile(s.profile) : N.FOCUS_KEYS.includes(s.focus) ? s.focus : 'sugar';
        state.theme = s.theme === 'dark' ? 'dark' : 'light';
        state.varian = { gula: SDT.varianSah(s.varian_tampilan?.gula), teksBesar: s.varian_tampilan?.teksBesar === true };
        pindahBelanja = muatBelanja(s);
        migrated = legacy;
      } else state.products = copy(produkBawaan);
    } catch { state.products = copy(produkBawaan); }
    const tanpaDemo = state.products.filter(p => {
      if (!p || typeof p.id !== 'string') return false;
      const verifikasi = katalogLama?.[p.id]?.verifikasi?.status;
      return !(Object.hasOwn(sidikDemoLama, p.id) && p.status === 'demo' &&
        typeof p.sourceNote === 'string' && p.sourceNote.startsWith('DATA SIMULASI/FIKTIF untuk pengujian fungsi PilahGizi.') &&
        (!verifikasi || verifikasi === 'fiktif') && sidikProdukLama(p) === sidikDemoLama[p.id]);
    });
    if (migrated || tanpaDemo.length !== state.products.length) {
      const ids = new Set(tanpaDemo.map(p => p.id));
      state.products = [...copy(produkBawaan).filter(p => !ids.has(p.id)), ...tanpaDemo];
    }
    const catatanV2 = Object.fromEntries(state.products
      .map(p => [p.id, katalogLama?.[p.id] || katalogBawaan[p.id]])
      .filter(([, p]) => p));
    const buavitaLama = katalogLama?.['buavita-mangga-245ml'];
    const tabelBuavita = buavitaLama?.gizi?.[0];
    if (buavitaLama?.versi_label?.kode === 'fisik-2026-12-07' &&
        tabelBuavita?.takaran_saji?.tercetak === 'Jumlah per kemasan: 245 ml' &&
        tabelBuavita.sajian_per_kemasan?.nilai === 1 && tabelBuavita.sajian_per_kemasan.kira_kira === false) {
      tabelBuavita.sajian_per_kemasan = null;
    }
    try { lengkapiKatalogV2(catatanV2); } catch { state.katalogV2 = catatanV2; }
    applyTheme(state.theme); terapkanTeksBesar(); persist();
    if (migrated) toast('Data versi lama dipindahkan. Profil kondisi kesehatan tidak lagi disimpan; fokus nutrien dipertahankan.');
    if (pindahBelanja) toast(`Keranjang lama dipindahkan ke catatan belanja hari ini (${pindahBelanja} entri, tanggal beli tidak diketahui).`);
  }
  function persist() {
    const { data } = penyimpanan;
    data.katalog = { products: state.products, katalog_v2: state.katalogV2, skema_katalog: 2 };
    Object.assign(data.perangkat, { version: VERSION, theme: state.theme, varian_tampilan: state.varian });
    Object.assign(ruangAktif(), { belanja: state.belanja, skema_belanja: 1, keranjang_lama: state.keranjangLama, consumption: state.consumption, focus: state.focus });
    perbaruiLencanaBelanja();
    return tulisData(data);
  }
  function tulisData(data) {
    const { raw, gagal, memori } = penyimpanan;
    if (memori) return true;
    const hasil = gagal ? { gagal } : P.tulis(storageApp, raw, data);
    if (hasil.gagal || hasil.konflik) {
      toast(hasil.konflik ? 'Data berubah di tab lain. Muat ulang sebelum menyimpan perubahan.' : 'Perubahan belum disimpan. Penyimpanan tidak tersedia, penuh, atau rusak.', 'error');
    } else penyimpanan.raw = hasil.raw;
    return !hasil.gagal && !hasil.konflik;
  }
  function perbaruiLencanaBelanja() {
    // Lencana tab: jumlah kemasan yang dicatat dibeli hari ini.
    const count = B.total(B.diTanggal(belanjaSah(), todayLocal())).count;
    const el = document.getElementById('basket-count'); el.textContent = count; el.hidden = !count;
  }
  function muatRiwayat() {
    if (penyimpanan.memori) {
      state.riwayat = RW.bersihkan(jejak[profilAktif || 'tamu']);
      return;
    }
    try {
      jejak = P.bacaObjek(localStorage, P.RIWAYAT);
      if (!Object.hasOwn(jejak, 'tamu')) jejak.tamu = RW.bersihkan(JSON.parse(localStorage.getItem(RIWAYAT_KEY) || '[]'));
      state.riwayat = RW.bersihkan(jejak[profilAktif || 'tamu']);
    } catch { state.riwayat = []; }
  }
  function simpanRiwayat() {
    if (penyimpanan.memori) {
      jejak[profilAktif || 'tamu'] = state.riwayat;
      return;
    }
    try {
      jejak = { ...P.bacaObjek(localStorage, P.RIWAYAT), tamu: jejak.tamu, [profilAktif || 'tamu']: state.riwayat };
      localStorage.setItem(P.RIWAYAT, JSON.stringify(jejak));
    } catch { /* tetap di memori */ }
  }
  /** Catat produk yang dibuka lewat Scan atau Katalog. Produk contoh (Mode Peneliti) tidak dicatat. */
  function catatRiwayat(productId, via) {
    if (!byId(productId)) return;
    state.riwayat = RW.catat(state.riwayat, productId, via); simpanRiwayat();
  }
  function applyTheme(t) {
    state.theme = t === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = state.theme;
    const b = document.getElementById('theme-toggle'); b.innerHTML = ikon(state.theme === 'dark' ? 'sun' : 'moon');
    document.querySelector('meta[name="theme-color"]').content = state.theme === 'dark' ? '#111914' : '#1c4939';
  }
  function terapkanTeksBesar() {
    document.documentElement.dataset.teksBesar = state.varian.teksBesar ? 'ya' : 'tidak';
  }
  function tandaOffline() {
    const label = { siap: 'Siap offline', menyiapkan: 'Menyiapkan akses offline', gagal: 'Belum siap offline' }[offline];
    return `${ikon(offline === 'siap' ? 'check' : offline === 'gagal' ? 'flag' : 'downfile')}${label}`;
  }
  function statusOffline(status) {
    offline = status;
    for (const id of ['status-offline', 'status-offline-pengaturan']) {
      const el = document.getElementById(id);
      if (el) el.innerHTML = tandaOffline();
    }
  }
  function periksaOffline() {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return;
    statusOffline('menyiapkan');
    const saluran = new MessageChannel();
    const timeout = setTimeout(() => { saluran.port1.close(); if (worker === navigator.serviceWorker.controller) statusOffline('gagal'); }, 5000);
    saluran.port1.onmessage = e => {
      clearTimeout(timeout); saluran.port1.close();
      if (worker === navigator.serviceWorker.controller) statusOffline(e.data === true ? 'siap' : 'gagal');
    };
    worker.postMessage('periksa-offline', [saluran.port2]);
  }

  /* ---------- navigasi (v0.5.2) ----------
     Logika murni ada di navigasi.js. Setiap entri history.state menyimpan halaman + keadaan yang dipulihkan saat
     Kembali (porsi, pasangan Bandingkan, posisi gulir, bagian lipat yang terbuka). Keadaan Scan (foto, kandidat,
     kata kunci) dan kata kunci Katalog tetap di memori sehingga tidak hilang saat berpindah halaman.
     Lembar (sheet) yang terbuka punya entri sendiri: tombol back browser menutup lembar, bukan pindah halaman. */
  const TABS = { scan: 'scan', product: 'scan', catalog: 'catalog', compare: 'compare', basket: 'basket', daily: 'daily', settings: 'settings', research: 'settings', 'tebak-gula': 'catalog', 'nutri-level': 'catalog', 'scan-bandingkan': 'compare', metodologi: 'settings' };
  let navIdx = 0;               // idx entri riwayat saat ini (0 = entri pertama di situs ini)
  let tabProduk = 'catalog';    // tab yang menyala di halaman produk = tab asal (Scan/Katalog/…); link langsung → Katalog
  let produkDikonfirmasi = false;
  let lembarDiRiwayat = false;  // lembar terbuka punya entri riwayat sendiri
  let abaikanPop = 0;           // popstate yang dipicu history.back() milik aplikasi sendiri (menutup lembar)
  let setelahPop = null;        // dijalankan setelah popstate tersebut tiba
  function lokasiKini() {
    return { page: state.page, productId: state.page === 'product' ? state.productId : undefined, dari: state.page === 'compare' ? state.compare.dari || undefined : state.page === 'scan-bandingkan' ? state.scanBandingkan.dari : undefined };
  }
  function scrollKini() { return Math.max(0, Math.round(window.scrollY || window.pageYOffset || 0)); }
  function lipatKini() { return [...page.querySelectorAll('details')].map(d => !!d.open); }
  function entriKini(tambahan = {}) {
    const lipat = lipatKini();
    return NAV.entri(lokasiKini(), navIdx, {
      portion: state.page === 'product' ? copy(state.portion) : undefined,
      compare: state.page === 'compare' ? { ...state.compare } : undefined,
      tab: state.page === 'product' ? tabProduk : undefined,
      dikonfirmasi: state.page === 'product' && produkDikonfirmasi ? true : undefined,
      scroll: scrollKini(), lipat: lipat.some(Boolean) ? lipat : undefined, ...tambahan
    });
  }
  /** Simpan keadaan halaman yang sedang dibuka ke entri riwayatnya (dipanggil sebelum pindah). */
  function simpanEntriKini() {
    try { history.replaceState(entriKini({ lembar: lembarDiRiwayat || undefined }), ''); } catch { /* abaikan */ }
  }
  function go(pageName, opts = {}) {
    if (state.sheet) closeSheet({ tanpaRiwayat: true });
    const sebelum = lokasiKini();
    const tujuan = { page: pageName, productId: pageName === 'product' ? opts.productId || state.productId : undefined, dari: ['compare', 'scan-bandingkan'].includes(pageName) ? opts.dari || undefined : undefined };
    const sama = NAV.samaLokasi(sebelum, tujuan);
    if (!sama) bersihkanToast();
    // Simpan keadaan halaman lama (porsi, gulir, …) SEBELUM state diubah ke halaman tujuan.
    if (!opts.replace && !sama) simpanEntriKini();
    if (opts.productId) { state.productId = opts.productId; state.portion = { mode: 'package', custom: '' }; }
    if (pageName === 'compare') {
      state.compare.dari = opts.dari || '';
      state.compare.nutrien = N.FOCUS_KEYS.includes(opts.nutrien) ? opts.nutrien : '';
    }
    if (pageName === 'scan-bandingkan') siapkanScanBandingkan(tujuan.dari);
    if (pageName === 'product' && sebelum.page !== 'product') tabProduk = TABS[sebelum.page] && sebelum.page !== 'research' ? TABS[sebelum.page] : 'catalog';
    produkDikonfirmasi = pageName === 'product' && opts.dikonfirmasi === true;
    state.page = pageName;
    if (!opts.replace && sama) { render(); window.scrollTo({ top: 0 }); return; }
    try {
      const tambahan = pageName === 'compare' ? { compare: { ...state.compare } } : produkDikonfirmasi ? { dikonfirmasi: true, tab: tabProduk } : {};
      if (opts.replace) history.replaceState(NAV.entri(tujuan, navIdx, tambahan), '', NAV.hashDari(tujuan));
      else { navIdx += 1; history.pushState(NAV.entri(tujuan, navIdx, tambahan), '', NAV.hashDari(tujuan)); }
    } catch { /* riwayat tidak tersedia; tetap tampilkan halaman */ }
    render(); window.scrollTo({ top: 0 });
  }
  /** Tombol "← Kembali" di layar: sama dengan back browser bila ada entri sebelumnya di situs ini; selain itu ke induk. */
  function kembali() {
    const t = NAV.tujuanKembali(history.state, lokasiKini());
    if (t.jenis === 'mundur' && typeof history.back === 'function') history.back();
    else if (t.jenis === 'ganti' || t.jenis === 'mundur') {
      const ke = t.ke || NAV.induk(lokasiKini()) || { page: 'scan' };
      go(ke.page, { productId: ke.productId, replace: true });
    }
  }
  function readHash() {
    const lok = NAV.bacaHash(location.hash);
    produkDikonfirmasi = false;
    if (lok.page === 'product' && byIdSemua(lok.productId)) {
      const produkBaru = state.productId !== lok.productId;
      state.page = 'product'; state.productId = lok.productId;
      if (lok.portion || produkBaru) state.portion = lok.portion || { mode: 'package', custom: '' };
    }
    else if (lok.page === 'scan-bandingkan' && byId(lok.dari)) { siapkanScanBandingkan(lok.dari); state.page = lok.page; }
    else { state.page = ['product', 'scan-bandingkan'].includes(lok.page) ? 'scan' : lok.page; if (state.page === 'compare') { state.compare.dari = ''; state.compare.nutrien = ''; } }
  }
  function pulihkanTampilan(st) {
    const lipat = Array.isArray(st.lipat) ? st.lipat : null;
    if (lipat) page.querySelectorAll('details').forEach((d, i) => { if (i < lipat.length) d.open = !!lipat[i]; });
    const y = Number(st.scroll) || 0;
    window.scrollTo({ top: y });
    // Gambar/isi bisa menggeser tinggi halaman setelah render; ulangi sekali di frame berikutnya.
    if (y && typeof requestAnimationFrame === 'function') requestAnimationFrame(() => window.scrollTo({ top: y }));
  }
  /** Terapkan entri riwayat (back/forward, atau muat ulang). Entri tanpa state (hash diketik manual) → baca hash. */
  function terapkanEntri(st) {
    if (!NAV.samaLokasi(lokasiKini(), NAV.sah(st) ? NAV.lokasiDari(st) : NAV.bacaHash(location.hash))) bersihkanToast();
    if (NAV.sah(st) && (st.page !== 'product' || byIdSemua(st.productId)) && (st.page !== 'scan-bandingkan' || byId(st.dari))) {
      navIdx = st.idx;
      state.page = st.page;
      if (st.page === 'scan-bandingkan') siapkanScanBandingkan(st.dari);
      if (st.page === 'product') {
        state.productId = st.productId;
        const m = st.portion && ['serving', 'half', 'package', 'custom'].includes(st.portion.mode) ? st.portion.mode : 'package';
        state.portion = { mode: m, custom: st.portion && typeof st.portion.custom === 'string' ? st.portion.custom : '' };
        if (typeof st.tab === 'string' && st.tab) tabProduk = st.tab;
        produkDikonfirmasi = st.dikonfirmasi === true;
      }
      if (st.page === 'compare') {
        state.compare.dari = st.dari || '';
        state.compare.nutrien = N.FOCUS_KEYS.includes(st.compare?.nutrien) ? st.compare.nutrien : '';
        if (st.compare) { for (const k of ['a', 'b', 'c', 'd']) if (byId(st.compare[k])) state.compare[k] = st.compare[k]; if (['package', 'serving', '100'].includes(st.compare.basis)) state.compare.basis = st.compare.basis; }
      }
      if (st.lembar) { try { history.replaceState({ ...st, lembar: undefined }, ''); } catch { /* abaikan */ } }
      render(); pulihkanTampilan(st);
      return;
    }
    readHash();
    navIdx += 1;
    try { history.replaceState(NAV.entri(lokasiKini(), navIdx, { portion: state.page === 'product' ? copy(state.portion) : undefined }), ''); } catch { /* abaikan */ }
    render(); window.scrollTo({ top: 0 });
  }
  window.addEventListener('popstate', e => {
    if (abaikanPop > 0) { abaikanPop -= 1; const f = setelahPop; setelahPop = null; if (f) f(); return; }
    const st = e && 'state' in e ? e.state : history.state;
    if (state.sheet) {
      // Tombol back browser saat lembar terbuka: tutup lembarnya saja.
      closeSheet({ dariPop: true });
      if (NAV.sah(st) && NAV.samaLokasi(NAV.lokasiDari(st), lokasiKini())) { navIdx = st.idx; return; }
    }
    terapkanEntri(st);
  });

  function backMarkup() {
    return NAV.adalahSubhalaman(lokasiKini()) ? `<div class="backbar"><button type="button" class="back" data-act="back">${ikon('back')} Kembali</button></div>` : '';
  }
  function render() {
    const active = state.page === 'product' ? tabProduk : TABS[state.page];
    document.querySelectorAll('.tab').forEach(t => {
      const kini = t.dataset.go === active;
      t.classList.toggle('active', kini);
      if (kini) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    const views = { scan: renderScan, product: renderProduct, catalog: renderCatalog, compare: renderCompare, basket: renderBasket, daily: renderDaily, settings: renderSettings, research: renderResearch, masuk: renderMasuk, profil: renderProfil, paket: renderPaket, gabung: renderGabung, privasi: renderPrivasi, 'tebak-gula': renderTebakGula, 'nutri-level': renderNutriLevel, 'scan-bandingkan': renderScan, metodologi: renderMetodologi };
    // Kolom teks yang sedang diketik tetap fokus (dan kursornya tetap) setelah render ulang, mis. saat hasil model tiba.
    const a = document.activeElement;
    const fokus = a && a.id && typeof a.tagName === 'string' && /^(INPUT|TEXTAREA)$/.test(a.tagName) && page.contains(a) ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null;
    const pemberitahuan = penyimpanan.memori ? '<p class="card" role="status">Penyimpanan diblokir. Perubahan hanya tersedia sampai halaman dimuat ulang atau ditutup.</p>' : '';
    page.innerHTML = pemberitahuan + backMarkup() + (ruangAktif().demoReviewer ? demoMarkup() : '') + (views[state.page] || renderScan)() + sponsorMarkup();
    const tombolProfil = document.getElementById('profil-nav');
    tombolProfil.textContent = profilAktif ? P.inisial(ruangAktif().nama) : 'Masuk';
    tombolProfil.setAttribute('aria-label', profilAktif ? `Pilih profil; aktif: ${ruangAktif().nama}` : 'Masuk');
    if (fokus) {
      const b = document.getElementById(fokus.id);
      if (b && b !== a && b.focus) { b.focus({ preventScroll: true }); try { if (fokus.s !== null && fokus.s !== undefined) b.setSelectionRange(fokus.s, fokus.e); } catch { /* jenis input tanpa seleksi */ } }
    }
    document.title = `${{ scan: 'Scan', product: byIdSemua(state.productId)?.name || 'Produk', catalog: 'Katalog', compare: 'Bandingkan', basket: 'Keranjang', daily: 'Harian', settings: 'Pengaturan', research: 'Mode peneliti', masuk: 'Masuk', profil: 'Profil', paket: 'Paket', gabung: 'Gabung institusi', privasi: 'Privasi', 'tebak-gula': 'Tebak Gula', 'nutri-level': 'Kenali Nutri-Level', 'scan-bandingkan': 'Foto produk kedua', metodologi: 'Tentang & Metodologi' }[state.page]} — PilahGizi`;
  }
  function head(title, sub = '', action = '') {
    return `<div class="head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${action}</div>`;
  }
  function empty(icon, title, text, action = '') {
    return `<div class="empty"><div class="empty-ico">${ikon(icon)}</div><strong>${title}</strong><p>${text}</p>${action}</div>`;
  }
  function avatarMarkup(id, nama) {
    const warna = Array.from(id).reduce((sum, c) => sum + c.codePointAt(0), 0) % 4;
    return `<span class="avatar avatar-${warna}" aria-hidden="true">${esc(P.inisial(nama))}</span>`;
  }
  function simpanSesi() {
    try { sessionStorage.setItem(P.SESI, JSON.stringify({ profilAktif, institusi: institusiTamu })); } catch { /* sesi tetap di memori */ }
  }
  function pindahProfil(id, simpan = true) {
    if (id && !Object.hasOwn(penyimpanan.data.profil, id)) return;
    profilAktif = id;
    const r = ruangAktif();
    muatBelanja(r);
    state.consumption = catatanSah(r.consumption);
    state.focus = N.FOCUS_KEYS.includes(r.focus) ? r.focus : 'sugar';
    state.dailyDate = state.belanjaDate = todayLocal();
    state.compare = { a: '', b: '', basis: '100', dari: '' };
    tanggalBeratEdit = '';
    bersihkanToast();
    kosongkanScan(true);
    hariTren = 7;
    nutrienTren = '';
    hariBerat = 30;
    muatRiwayat();
    simpanSesi();
    if (simpan) return persist();
    perbaruiLencanaBelanja();
  }
  function renderMasuk() {
    const daftar = Object.entries(penyimpanan.data.profil).map(([id, p]) => `<button class="profil-pilih" data-act="pilih-profil" data-id="${esc(id)}">${avatarMarkup(id, p.nama)}<span><strong>${esc(p.nama)}</strong><small>${id === profilAktif ? 'Profil aktif' : 'Profil di perangkat ini'}</small></span>${ikon('right')}</button>`).join('');
    return `<section class="pg-hero pg-account"><span class="pg-kicker">RUANG PRIBADI</span><h1>Catatanmu, di perangkatmu.</h1><p>Pilih profil untuk melanjutkan catatanmu, atau gunakan Scan tanpa profil.</p>
      <div class="row"><button class="btn primary" data-act="profil-baru">${ikon('plus')} Buat profil</button><button class="btn ghost" data-act="mode-tamu">Lanjut tanpa profil</button></div>
      <small>${ikon('shield')} Profil tidak tersinkron. Orang lain yang memakai browser ini dapat melihatnya.</small></section>
      <section class="card profil-panel"><h2>Profil tersimpan</h2>${daftar ? `<div class="pg-profile-grid">${daftar}</div>` : empty('person', 'Belum ada profil', 'Buat satu profil untuk menyimpan catatan konsumsi, berat, dan preferensimu.')}
      ${profilAktif ? '<button class="text-btn" data-act="profil-edit">Edit profil aktif</button>' : ''}</section>
      <section class="card profil-links"><button class="btn ghost" data-go="paket">Lihat paket</button><button class="btn ghost" data-go="privasi">Privasi dan data</button><button class="btn ghost" data-act="demo-mulai">Mode Demo Reviewer</button></section>`;
  }
  const demoTahap = [
    ['Buka label ABC Mangga', 'Lihat bagaimana 18 g per sajian menjadi estimasi untuk satu kemasan.'],
    ['Lihat Kilas Mingguan', 'Kenali perbedaan antara gula tercatat dan data yang tidak tersedia.'],
    ['Coba Tebak Gula', 'Tebak gula dari lima kemasan, lalu lihat basis dan sumber angkanya.']
  ];
  function demoMarkup() {
    const tahap = demoTahap[langkahDemo];
    return `<aside class="card lorong-demo"><span class="pg-kicker">TUR 3 LANGKAH</span><h2>Demo Reviewer · data contoh</h2>
      <ol class="demo-stepper" aria-label="Kemajuan tur">${['Baca label', 'Lihat catatan', 'Main kuis'].map((nama, i) => `<li ${i === langkahDemo ? 'aria-current="step"' : ''}><span>${i < langkahDemo ? ikon('check') : i + 1}</span>${nama}${i < langkahDemo ? '<small>Selesai</small>' : ''}</li>`).join('')}</ol>
      ${tahap ? `<p>${tahap[1]}</p><button class="btn primary" data-act="demo-lanjut">${tahap[0]}</button>` : '<p>Tur selesai. Kamu masih memakai profil data contoh.</p>'}
      <button class="btn ghost" data-act="demo-reset">Reset dan keluar dari demo</button></aside>`;
  }
  function mulaiDemo() {
    const data = penyimpanan.data;
    const bentuk = Object.entries(data.profil).find(([, p]) => p.demoReviewer === true);
    if (bentuk?.[0] === profilAktif) { langkahDemo = 0; return render(); }
    const id = bentuk?.[0] || idProfil();
    const contoh = { ...P.ruang(), nama: 'Demo Reviewer', demoReviewer: true, kelompokAkg: '0-1',
      consumption: L.mingguDemo(produkBawaan.map(p => snapshotGizi(p, katalogBawaan[p.id])),
        [-6, -5, -4, -3, -2, 0].map(n => shiftDate(todayLocal(), n))) };
    if (!bentuk) {
      const berikut = { ...data, profil: { ...data.profil, [id]: contoh } };
      if (!tulisData(berikut)) return;
      penyimpanan.data = berikut;
    }
    asalDemo = profilAktif; langkahDemo = 0; pindahProfil(id, false); go('daily');
  }
  function resetDemo() {
    const data = penyimpanan.data, id = profilAktif;
    if (!data.profil[id]?.demoReviewer) return;
    const profil = { ...data.profil }; delete profil[id];
    const berikut = { ...data, profil };
    if (!tulisData(berikut)) return;
    penyimpanan.data = berikut;
    delete jejak[id];
    try { const semua = P.bacaObjek(localStorage, P.RIWAYAT); delete semua[id]; localStorage.setItem(P.RIWAYAT, JSON.stringify(semua)); } catch { /* mode memori */ }
    pindahProfil(Object.hasOwn(profil, asalDemo) ? asalDemo : '', false);
    go('masuk');
  }
  let buatProfil = false, tanggalBeratEdit = '';
  function renderProfil() {
    const p = !buatProfil && profilAktif ? ruangAktif() : {};
    const opt = A.pilihan.map(g => `<option value="${g.id}" ${g.id === p.kelompokAkg ? 'selected' : ''}>${esc(g.label)}</option>`).join('');
    const berat = Array.isArray(p.berat) ? p.berat : [], terbaru = berat.at(-1), edit = berat.find(b => b.tanggal === tanggalBeratEdit);
    const beratDalamRentang = berat.filter(b => b.tanggal >= shiftDate(todayLocal(), 1 - hariBerat));
    const kelompok = A.cari(p.kelompokAkg), imt = P.imt(p.tinggiCm, terbaru?.kg);
    const aktivitas = p.aktivitas && !P.AKTIVITAS.includes(p.aktivitas) ? [p.aktivitas, ...P.AKTIVITAS] : P.AKTIVITAS;
    return `${head(p.nama ? 'Profilku' : 'Buat profil', 'Nama panggilan saja cukup. Isian tubuh tidak wajib dan tersimpan hanya di browser ini.')}
      ${p.nama ? `<section class="pg-hero pg-summary"><div class="pg-profile-id">${avatarMarkup(profilAktif, p.nama)}<div><h2>${esc(p.nama)}</h2><p>${esc(kelompok?.label || 'Acuan AKG belum dipilih')}</p></div></div>
      <dl>${[['Tinggi', p.tinggiCm ? fmt(p.tinggiCm) + ' cm' : 'Belum diisi'], ['Berat terakhir', terbaru ? fmt(terbaru.kg) + ' kg' : 'Belum diisi'], ['IMT', imt === null ? 'Belum tersedia' : fmt(imt, 1) + ' kg/m²']].map(([k,v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <small>IMT dihitung dari tinggi dan berat terakhir; bukan penilaian kesehatan.</small></section>` : ''}
      <div class="grid-2"><section class="card profil-panel"><h2>Pengaturan profil</h2>
      <form id="profil-form" class="pg-form">
        <label>Nama panggilan<input class="input" name="nama" required maxlength="60" value="${esc(p.nama)}"></label>
        <label>Acuan kelompok AKG<select class="input" name="kelompok"><option value="">Jangan tampilkan acuan</option>${opt}</select></label>
        <small class="muted">Acuan untuk usia 18+. Bukan target pribadi atau hasil perhitungan dari tinggi dan berat.</small>
        <label>Tinggi badan (cm)<input class="input" name="tinggi" inputmode="decimal" value="${esc(p.tinggiCm)}"></label>
        <label>Aktivitas (opsional)<select class="input" name="aktivitas"><option value="">Tidak diisi</option>${aktivitas.map(a => `<option ${a === p.aktivitas ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
        <fieldset class="pg-chips"><legend>Bahan yang ingin kuhindari</legend><div class="row">${Object.entries(P.BAHAN).map(([k, nama]) => `<label><input type="checkbox" name="kategori" value="${k}" ${p.kategoriHindari?.includes(k) ? 'checked' : ''}><span>${ikon('check')}${nama}</span></label>`).join('')}</div></fieldset>
        <label>Bahan lain (opsional)<input class="input" name="preferensi" maxlength="240" placeholder="Misalnya: kayu manis, madu" value="${esc(p.preferensi)}"></label>
        <small class="muted">Pisahkan bahan lain dengan koma. Selalu periksa label kemasan, meski tidak ada tanda.</small>
        ${!p.nama ? '<label>Berat awal (kg), opsional<input class="input" name="awal" inputmode="decimal"></label>' : ''}
        <button class="btn primary">Simpan profil</button>
      </form>${p.nama ? '<button class="btn ghost" data-act="hindari-bagikan">Bagikan kartu bahan yang kuhindari</button><button class="text-btn danger" data-act="hapus-profil">Hapus profil</button>' : ''}
      </section><section class="card profil-panel"><h2>Riwayat berat badan</h2>
      ${p.nama ? `${terbaru ? `<p class="pg-jumbo">${fmt(terbaru.kg)} <small>kg</small></p><p class="muted">Terakhir dicatat ${esc(terbaru.tanggal)}</p>` : '<p class="muted">Belum ada pengukuran.</p>'}
        <div class="row">${[7, 30].map(h => `<button class="btn ghost" data-act="tren-berat" data-id="${h}" aria-pressed="${hariBerat === h}">${h} hari</button>`).join('')}</div>
        ${grafik(beratDalamRentang.map(e => ({ tanggal: e.tanggal, nilai: e.kg, lengkap: true })), 'Berat badan', 'kg')}
        <form id="berat-form" class="pg-form"><label>Tanggal pengukuran<input class="input" type="date" name="tanggal" max="${todayLocal()}" value="${esc(edit?.tanggal || todayLocal())}" ${edit ? 'readonly' : ''} required></label><label>Berat badan (kg)<input class="input" name="kg" inputmode="decimal" value="${esc(edit?.kg)}" required></label><button class="btn primary">${edit ? 'Simpan perubahan' : 'Catat berat'}</button></form>
        ${[...berat].reverse().map(e => `<div class="entry"><span>${esc(e.tanggal)} · ${fmt(e.kg)} kg</span><div class="row"><button class="text-btn" data-act="edit-berat" data-id="${esc(e.tanggal)}">Edit</button><button class="text-btn danger" data-act="hapus-berat" data-id="${esc(e.tanggal)}">Hapus</button></div></div>`).join('')}`
        : '<p class="muted">Simpan profil dulu untuk mulai mencatat pengukuran.</p>'}</section></div>`;
  }
  function renderPrivasi() {
    return `${head('Privasi dan data', 'Kamu bisa Scan tanpa membuat profil atau mengisi data tubuh.')}
      <section class="card profil-panel"><h2>Tetap di browser ini</h2><p>Foto Scan diproses di perangkat, bukan dikirim. Catatan dan profil tidak tersinkron. Orang lain yang memakai browser ini dapat melihatnya.</p><p>Menghapus data situs dari pengaturan browser dapat menghapus profil dan catatan. Cadangan tidak terenkripsi; simpan dengan hati-hati. Galeri Mode Peneliti memiliki ekspor terpisah.</p>
      <div class="row"><button class="btn ghost" data-act="export">Ekspor cadangan JSON</button><button class="btn ghost" data-act="import">Impor cadangan</button><button class="btn ghost" data-go="masuk">Kelola profil</button></div></section>`;
  }
  function hakAkses() { return PK.akses(profilAktif ? ruangAktif().simulasi : { institusi: institusiTamu }); }
  function setSimulasi(key, value) {
    if (!profilAktif && key === 'institusi') { institusiTamu = value; simpanSesi(); return; }
    if (!profilAktif) return;
    ruangAktif().simulasi = { ...ruangAktif().simulasi, [key]: value };
    persist();
  }
  let paketTahunan = false;
  function renderPaket() {
    const a = hakAkses();
    const cek = daftar => `<ul class="pg-price-check">${daftar.map(teks => `<li>${ikon('check')} ${teks}</li>`).join('')}</ul>`;
    const fitur = [['Scan, hitung porsi, dan peringatan label','Termasuk','Termasuk'],['Tren Harian','7 hari','7 atau 30 hari'],['Bandingkan','2 produk','Hingga 4 produk'],['Laporan konsumsi CSV','Tidak termasuk','Termasuk'],['Sponsor contoh','Ditampilkan','Disembunyikan']];
    return `<section class="pg-hero pg-account"><span class="pg-kicker">PILIH PAKET</span><h1>Gratis untuk baca label.<br>Plus untuk mencatat lebih jauh.</h1><p>Harga contoh simulasi. Tidak ada pembayaran atau tagihan.</p>
      <div class="row" role="group" aria-label="Periode harga contoh">${[['bulan','Bulanan'],['tahun','Tahunan']].map(([id, label]) => `<button class="btn ghost" data-act="periode-paket" data-id="${id}" aria-pressed="${paketTahunan === (id === 'tahun')}">${label}</button>`).join('')}</div></section>
      <div class="pg-paket"><section class="card pg-price"><h2>Gratis</h2><p class="pg-jumbo">Rp0</p>${cek(['Foto, katalog, dan hitung porsi','Semua peringatan dari label','Tren 7 hari dan perbandingan dua produk'])}<button class="btn ghost" data-go="scan">Gunakan Scan</button></section>
      <section class="card pg-price pg-plus"><div class="pg-ribbon">Paling lengkap</div><h2>PilahGizi Plus ${a.plus ? '<span class="badge ok">Simulasi aktif</span>' : ''}</h2><p class="pg-jumbo">${paketTahunan ? 'Rp150.000 <small>/ tahun</small>' : 'Rp15.000 <small>/ bulan</small>'}</p>${paketTahunan ? '<p class="pg-saving">Hemat setara 2 bulan · harga simulasi</p>' : ''}
      ${cek(['Tren 30 hari dan laporan CSV','Bandingkan hingga empat produk','Bebas iklan'])}
      <button class="btn primary" data-act="${a.plus ? 'akhir-plus' : 'coba-plus'}">${a.plus ? 'Akhiri simulasi Plus' : 'Coba Plus demo'}</button></section></div>
      <section class="card pg-price pg-institusi"><span class="pg-kicker">UNTUK SEKOLAH, KAMPUS, DAN KANTOR</span><h2>Institusi</h2><p class="pg-jumbo">Rp300.000 <small>/ institusi / bulan</small></p>
      <ol class="pg-institusi-steps"><li>Bagikan QR atau kode</li><li>Anggota bergabung</li><li>Gunakan Gratis tanpa iklan</li></ol>
      <p>${ikon('shield')} Institusi tidak melihat data pribadi. Demo ini menyediakan kode dan tautan, belum QR yang dapat dipindai.</p>
      <div class="row"><button class="btn ghost" data-go="gabung">${a.institusi ? 'Kelola institusi demo' : 'Coba kode institusi'}</button><a class="btn ghost" href="#gabung">Tautan distribusi demo</a></div></section>
      <section class="card pg-plan-features"><h2>Bandingkan fitur</h2><div class="table-wrap"><table class="table"><thead><tr><th scope="col">Fitur</th><th scope="col">Gratis</th><th scope="col">Plus</th></tr></thead><tbody>${fitur.map(([label,...nilai]) => `<tr><th scope="row">${label}</th>${nilai.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
      <section class="card fold"><summary>Apakah peringatan alergen berbayar? ${ikon('down')}</summary><p>Tidak. Peringatan dari label dan preferensi bahan tetap gratis, termasuk saat kamu tidak memakai Plus.</p></section>`;
  }
  function renderGabung() {
    return `${head('Gabung institusi', 'Simulasi distribusi. Kode demo dapat dibagikan dan tidak memberi akses ke catatan.')}
      <section class="card profil-panel">${hakAkses().institusi ? '<h2>Kampus Contoh</h2><p>Kamu sedang mencoba akses institusi demo.</p><button class="btn ghost" data-act="keluar-institusi">Keluar dari simulasi</button>' :
        `<form id="institusi-form" class="pg-form"><label>Kode institusi<input class="input" name="kode" required autocomplete="off"></label><small>Contoh kode: <code>${PK.KODE}</code></small><button class="btn primary">Gabung institusi demo</button></form>`}</section>`;
  }
  function sponsorMarkup() {
    const s = PK.SPONSOR;
    if (!PK.tampil(state.page, hakAkses().bebasIklan, ruangAktif().iklanDisembunyikan, todayLocal())) return '';
    return `<aside class="pg-sponsor" aria-label="Iklan contoh"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="7" width="30" height="34" rx="4"/><path d="M17 7v34m6-23h9m-9 7h9m-9 7h6"/></svg><div><span class="badge">Iklan</span><b>${esc(s.judul)}</b><p>${esc(s.teks)}</p></div><button class="text-btn" data-act="sembunyi-iklan">Sembunyikan iklan ini</button></aside>`;
  }
  function unduhLaporan() {
    if (!hakAkses().laporan) return;
    const awal = sheet.querySelector('[name=awal]')?.value, akhir = sheet.querySelector('[name=akhir]')?.value;
    if (!P.tanggalSah(awal) || !P.tanggalSah(akhir) || awal > akhir) return toast('Periksa rentang tanggal.', 'error');
    const data = state.consumption.filter(e => P.tanggalSah(e.date) && e.date >= awal && e.date <= akhir);
    const tanggal = [...new Set(data.map(e => e.date))].sort();
    const grup = A.cari(ruangAktif().kelompokAkg);
    const laporan = [['Tanggal awal', awal, 'Tanggal akhir', akhir], ['Tanggal', 'Nutrien', 'Tercatat', 'Satuan', 'Kelengkapan', 'Acuan kelompok', 'Sumber']];
    for (const d of tanggal) {
      const entries = data.filter(e => e.date === d);
      for (const [key, label] of Object.entries({ ...Object.fromEntries(N.KEYS.map(k => [k, META[k].label])), ...A.NUTRIEN })) {
        const t = H.rekap(entries, key);
        laporan.push([d, label, t.nilai, META[key]?.unit || 'g', t.lengkap ? 'Lengkap' : 'Data tidak lengkap', grup?.nilai[key], grup?.nilai[key] ? A.SUMBER : '']);
      }
    }
    const url = URL.createObjectURL(new Blob(['\uFEFF', H.csv(laporan)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `pilahgizi-laporan-${awal}-${akhir}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    closeSheet();
  }
  const IKON_TAMBAH = ikon('plus');

  /* ---------- GALERI & PENGENALAN VISUAL ---------- */
  const R = window.PGRecognition;
  const GALLERY_KEY = 'pilahgizi_gallery_local_v1';
  state.gallery = { shipped: null, local: null, useLocal: true, shippedNote: '' };
  function visiKosong() { return { status: 'idle', message: '', result: null, timing: null }; }
  function drafScan(dari = '') {
    return { dari, fileUrl: null, fileName: '', quality: null, query: '', selectedId: '', manualPick: false, vision: visiKosong() };
  }
  function scanAktif() { return state.page === 'scan-bandingkan' ? state.scanBandingkan : state.scan; }
  function sedangScan(s) { return ['scan', 'scan-bandingkan'].includes(state.page) && scanAktif() === s; }
  function siapkanScanBandingkan(id, baru = false) {
    if (!baru && state.scanBandingkan.dari === id) return;
    if (state.scanBandingkan.fileUrl) URL.revokeObjectURL(state.scanBandingkan.fileUrl);
    state.scanBandingkan.fileUrl = null;
    state.scanBandingkan = drafScan(id);
  }
  function kandidatScan(p, s = scanAktif()) {
    if (!p) return false;
    if (!s.dari) return true;
    const asal = byId(s.dari);
    return !!asal && p.id !== asal.id && unit(p) === unit(asal);
  }
  state.research = { productId: '', unitId: 'kemasan-1', sessionId: todayLocal(), busy: false, progress: '', cv: null, suggestion: null, lastTiming: null };

  function loadLocalGallery() {
    try {
      const raw = localStorage.getItem(GALLERY_KEY);
      if (!raw) return;
      const o = JSON.parse(raw);
      state.gallery.local = R.parseGallery(o);
      state.gallery.useLocal = o.useLocal !== false;
    } catch { state.gallery.local = null; }
  }
  function saveLocalGallery() {
    try {
      if (!state.gallery.local) localStorage.removeItem(GALLERY_KEY);
      else localStorage.setItem(GALLERY_KEY, JSON.stringify({ ...R.serializeGallery(state.gallery.local), useLocal: state.gallery.useLocal }));
      return true;
    } catch { toast('Penyimpanan browser penuh. Ekspor galeri, lalu kurangi jumlah foto.', 'error'); return false; }
  }
  async function loadShippedGallery() {
    try {
      const res = await fetch('models/gallery.json', { cache: 'no-cache' });
      if (!res.ok) { state.gallery.shippedNote = 'Belum ada models/gallery.json.'; return; }
      state.gallery.shipped = R.parseGallery(await res.json(), { productIds: state.products.map(p => p.id) });
    } catch (err) { state.gallery.shipped = null; state.gallery.shippedNote = `Galeri bawaan tidak terbaca: ${err.message}`; }
  }
  /** Galeri yang dipakai scan: lokal (Mode Peneliti) bila aktif & berisi, selain itu bawaan. */
  function activeGallery() {
    const { local, shipped, useLocal } = state.gallery;
    const cocok = g => g?.references.some(r => byId(r.productId));
    if (useLocal && cocok(local)) return { g: local, source: 'lokal' };
    if (cocok(shipped)) return { g: shipped, source: 'bawaan' };
    return null;
  }
  function groupSiblings(p) {
    return p?.visualGroup ? state.products.filter(x => x.visualGroup === p.visualGroup) : [p].filter(Boolean);
  }
  async function runRecognition(file) {
    const ag = activeGallery(); if (!ag || !window.PGVision) return;
    const s = scanAktif(), token = s.fileUrl;
    // Status/progres hanya mengganti kotak ML (#ml-area), bukan seluruh halaman: kolom pencarian tidak terganggu.
    const setMsg = (msg, progres = null) => { if (s.fileUrl !== token) return; s.vision.message = msg; s.vision.progres = progres; if (sedangScan(s)) perbaruiMl(); };
    s.vision = { status: 'loading', message: 'Menyiapkan…', progres: null, result: null, timing: null };
    if (sedangScan(s)) render();
    try {
      await PGVision.load(setMsg);
      if (s.fileUrl !== token) return;
      s.vision.status = 'running'; setMsg('Mengenali kemasan…');
      const { vector, timing } = await PGVision.embed(file, { thumbSize: 0 });
      if (s.fileUrl !== token) return;
      const refs = ag.g.references.filter(r => byId(r.productId));
      const ranked = R.scoreProducts(vector, refs);
      const decision = R.decide(ranked, ag.g.thresholds);
      let needSize = false;
      if (decision.accepted) needSize = groupSiblings(byId(decision.top[0].productId)).length > 1;
      // Pilihan manual pengguna selalu menang atas hasil model.
      if (!s.manualPick) s.selectedId = decision.accepted && !needSize && kandidatScan(byId(decision.top[0].productId), s) ? decision.top[0].productId : '';
      s.vision = { status: 'done', message: '', result: { decision, refs, source: ag.source, needSize }, timing };
      state.research.lastTiming = timing;
    } catch (err) {
      if (s.fileUrl !== token) return;
      s.vision = { status: 'error', message: err?.message || 'Model gagal dijalankan.', result: null, timing: null };
    }
    if (sedangScan(s)) { render(); if (s.vision.status === 'done') gulirKeKandidat(); }
  }
  function perbaruiMl() {
    const el = document.getElementById('ml-area');
    if (el) el.innerHTML = mlMarkup(); else render();
  }
  /** Di ponsel (satu kolom) daftar kandidat ada di bawah foto dan mudah terlewat: gulir ke sana begitu hasil keluar. */
  function gulirKeKandidat() {
    try {
      if (!window.matchMedia || !window.matchMedia('(max-width: 760px)').matches) return;
      const el = document.getElementById('kandidat'); if (!el || !el.scrollIntoView) return;
      const pelan = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'start', behavior: pelan ? 'auto' : 'smooth' });
    } catch { /* abaikan */ }
  }

  /* ---------- SCAN ---------- */
  function matches(p, q) { return `${p.brand} ${p.name} ${p.variant} ${p.packageSize} ${p.packageUnit}`.toLowerCase().includes(q.toLowerCase().trim()); }
  function pickRow(p, extra = '', thumb = '') {
    const on = scanAktif().selectedId === p.id;
    return `<button type="button" class="pick ${on ? 'on' : ''}" data-pick="${esc(p.id)}" aria-pressed="${on}">
      ${thumb ? `<img class="pick-thumb" src="${thumb}" alt="">` : '<span class="pick-dot" aria-hidden="true"></span>'}<span class="pick-main"><strong>${esc(fullName(p))}</strong><small>${esc(p.brand)} · ${fmt(p.packageSize, 0)} ${esc(unit(p))}</small>${extra}${preferensiMarkup(p)}</span></button>`;
  }
  function preferensiMarkup(p) {
    const ruang = ruangAktif();
    if (!(ruang.preferensi || ruang.kategoriHindari?.length)) return '';
    const { mengandung = [], mungkin = [], terkait = [] } = P.kecocokan(v2Of(p.id)?.lapis1, ruang, KAMUS.cocokkanTeks);
    const pasti = new Set([...mengandung, ...mungkin].map(t => t.toLowerCase()));
    const hasil = [['Tercetak: mengandung', mengandung], ['Tercetak: dapat mengandung / peralatan bersama', mungkin],
      ['Istilah terkait (kamus belum ditinjau)', terkait.filter(t => !pasti.has(t.toLowerCase()))]]
      .filter(([, daftar]) => daftar.length);
    if (!hasil.length) return '';
    return `<span class="pg-preferensi">${ikon('flag')} <strong>Cocok dengan preferensimu</strong>
      ${hasil.map(([judul, daftar]) => `<small>${judul}: ${esc(daftar.join(', '))}</small>`).join('')}<small>Periksa label kemasan.</small></span>`;
  }
  function candidatesMarkup() {
    const s = scanAktif();
    const list = state.products.filter(p => kandidatScan(p, s) && matches(p, s.query));
    if (!list.length && s.dari) return empty('search', 'Tidak ada kandidat', 'Pilih produk berbeda dengan satuan yang sama. Coba ganti kata kunci.');
    if (!list.length) return empty('search', 'Produk tidak ditemukan', 'Coba kata kunci lain, atau tambahkan produknya ke katalog.', `<button type="button" class="btn primary" data-act="tambah-produk">${IKON_TAMBAH} Tambah produk ke katalog</button>`);
    return list.map(p => pickRow(p)).join('');
  }
  function mlMarkup() {
    const s = scanAktif(), v = s.vision, ag = activeGallery();
    if (!ag) return `<div class="ml-box idle">Pengenalan otomatis belum aktif karena galeri foto referensi masih kosong. Pilih produk secara manual.</div>`;
    if (!s.fileUrl) return `<div class="ml-box idle">Foto kemasan untuk mengisi kandidat otomatis, atau langsung pilih di bawah.</div>`;
    if (v.status === 'loading' || v.status === 'running') {
      const pr = v.progres, pc = pr ? UX.persen(pr.diterima, pr.total) : 0;
      const bar = pr ? `<div class="unduh" role="progressbar" aria-label="Unduhan model pengenal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><div class="unduh-bar"><i style="width:${pc}%"></i></div><small>${esc(UX.teksProgres(pr.diterima, pr.total))}</small></div>` : '';
      return `<div class="ml-box busy"><span class="spinner" aria-hidden="true"></span><span>${esc(v.message)}${bar}</span></div><p class="hint">Sambil menunggu, kamu bisa langsung memilih produk di bawah.</p>`;
    }
    if (v.status === 'error') return `<div class="ml-box bad">Pengenalan gagal: ${esc(v.message)} Pilih produk secara manual.</div>`;
    if (v.status !== 'done' || !v.result) return '';
    const { decision, refs, needSize } = v.result;
    const top = decision.top.map(c => ({ c, p: byId(c.productId) })).filter(x => x.p);
    if (decision.accepted && !kandidatScan(top[0]?.p, s)) return '<p class="ml-box warn">Hasil foto bukan pasangan untuk Produk A. Cocokkan kemasan kedua atau pilih manual.</p>';
    let banner;
    if (decision.accepted && needSize) banner = `<div class="ml-box ok"><b>Paling mirip: ${esc(top[0].p.name)}.</b> Produk ini punya beberapa ukuran yang tampak sama. Pilih ukuran sesuai kemasanmu.</div>`;
    else if (decision.accepted) banner = `<div class="ml-box ok"><b>Paling mirip: ${esc(fullName(top[0].p))}.</b> Pastikan merek, varian, dan ukuran sama dengan kemasanmu, lalu konfirmasi.</div>`;
    else if (decision.reason === 'ambiguous') banner = `<div class="ml-box warn">Foto ini mirip dengan lebih dari satu produk. Pilih yang sesuai dengan kemasanmu.</div>`;
    else banner = `<div class="ml-box warn">Foto ini kurang mirip dengan produk di galeri. Mungkin produknya belum terdaftar. Coba foto ulang (terang, kemasan memenuhi bingkai) atau pilih manual.</div>`;
    const rows = needSize
      ? groupSiblings(top[0].p).filter(p => kandidatScan(p, s)).map(p => pickRow(p, '<span class="tag">pilih ukuran</span>')).join('')
      : top.filter(({ p }) => kandidatScan(p, s)).map(({ c, p }) => pickRow(p, `<span class="sim"><span class="sim-bar"><i style="width:${Math.max(0, Math.min(100, c.score * 100))}%"></i></span>kemiripan ${fmt(c.score, 2)}</span>`, refs[c.refIndex]?.thumb || '')).join('');
    return `${banner}<div class="pick-list ml-list">${rows}</div><p class="hint">Kemiripan bukan peluang kebenaran. Gambar kecil = foto referensi yang paling mirip.</p>`;
  }
  function qualityChips() {
    const q = scanAktif().quality; if (!q) return '';
    const light = q.mean < 60 ? ['warn', 'Terlalu gelap'] : q.mean > 215 ? ['warn', 'Terlalu terang'] : ['ok', 'Cahaya cukup'];
    const sharp = q.sharp < 40 ? ['warn', 'Mungkin buram'] : ['ok', 'Cukup tajam'];
    const tip = light[0] === 'warn' || sharp[0] === 'warn' ? '<small class="muted">Pertimbangkan foto ulang. Pemeriksaan ini hanya perkiraan otomatis.</small>' : '';
    return `<div class="chips"><span class="chip ${light[0]}">${light[1]}</span><span class="chip ${sharp[0]}">${sharp[1]}</span></div>${tip}`;
  }
  function renderScan() {
    const s = scanAktif(), ag = activeGallery(), asal = byId(s.dari);
    const photo = s.fileUrl
      ? `<div class="photo"><img src="${s.fileUrl}" alt="Foto kemasan yang diunggah"><div class="photo-meta"><span>${esc(s.fileName)}</span>${qualityChips()}<div class="row"><button class="btn sm ghost" data-act="choose-photo">Foto ulang</button><button class="btn sm ghost" data-act="clear-photo">Hapus</button></div></div></div>`
      : `<button type="button" class="drop" id="drop" data-act="choose-photo"><span class="drop-ico">${IKON_TAMBAH}</span><strong>Ambil atau unggah foto</strong><small>Bagian depan, satu produk, memenuhi bingkai, terang</small></button>`;
    const dipilih = byId(s.selectedId), sel = kandidatScan(dipilih, s) ? dipilih : null;
    const hasMl = s.vision.status === 'done' && s.vision.result;
    return `${asal ? head('Foto produk kedua', `Produk A: ${esc(fullName(asal))} · pilih produk B dengan satuan ${esc(unit(asal))}.`) : onboardingMarkup() || head('Kenali produkmu', 'Foto kemasan, periksa kandidatnya, lalu lihat berapa gizi yang benar-benar kamu konsumsi.')}
      <div class="grid-2">
        <section class="card pg-scan-card"><div class="step"><span>1</span>Foto kemasan</div>
          <input id="photo-input" type="file" accept="image/png,image/jpeg,image/webp" capture="environment" hidden>${photo}
          <p class="hint">${ag ? 'Foto dikenali langsung di perangkatmu dan tidak dikirim ke mana pun.' : 'Foto tidak dikirim ke mana pun.'}</p>
          ${!ag ? `<div class="scan-setup"><p>Galeri referensi belum aktif. Kamu tetap bisa memilih produk secara manual.</p><button class="btn ghost" data-act="wizard-referensi">${ikon('scan')} Aktifkan saran otomatis</button></div>` : ''}</section>
        <section class="card" id="kandidat"><label class="step" for="scan-search"><span aria-hidden="true">2</span>Produk apa ini?</label>
          <div id="ml-area">${mlMarkup()}</div>
          ${hasMl ? '<div class="sub-head">Atau cari manual</div>' : ''}
          <input class="input" id="scan-search" type="search" placeholder="Cari nama, merek, atau ukuran…" value="${esc(s.query)}" autocomplete="off">
          <div class="pick-list" id="pick-list">${candidatesMarkup()}</div>
          <button class="btn primary block konfirmasi-scan" data-act="confirm-scan" ${sel ? '' : 'disabled'}>${sel ? `Ya, ini ${esc(sel.name)} ${fmt(sel.packageSize, 0)} ${esc(unit(sel))} ` : 'Pilih produk dulu'}${sel ? ikon('next') : ''}</button>
          <p class="hint">Cocokkan merek, varian, <b>dan ukuran</b> dengan kemasan di tanganmu.</p></section>
      </div>${asal ? '' : riwayatMarkup()}`;
  }
  function riwayatMarkup() {
    const daftar = RW.yangAda(state.riwayat, id => !!byId(id));
    if (!daftar.length) return '';
    return `<section class="recent" aria-label="Terakhir dilihat"><div class="recent-head"><h2>Terakhir dilihat</h2><button class="text-btn danger" data-act="riwayat-hapus">Hapus riwayat</button></div>
      <div class="recent-row">${daftar.map(e => { const p = byId(e.productId); return `<button type="button" class="recent-item" data-act="riwayat-buka" data-id="${esc(p.id)}"><strong>${esc(p.name)}</strong><small>${esc(p.variant)} · ${fmt(p.packageSize, 0)} ${esc(unit(p))}</small></button>`; }).join('')}</div>
      <p class="hint">Disimpan di perangkat ini saja (maks. ${RW.MAKS} produk).</p></section>`;
  }
  function onboardingMarkup() {
    if (penyimpanan.data.perangkat.onboardingSelesai) return '';
    return `<section class="pg-hero pg-intro">
      <button class="icon-btn intro-close" data-act="tutup-intro" aria-label="Tutup panduan">${ikon('close')}</button>
      <div class="pg-welcome"><div><span class="pg-kicker">SELAMAT DATANG DI PILAHGIZI</span><h1>Label kemasan,<br>lebih mudah dibaca.</h1><p>Dari foto kemasan ke angka gizi sesuai porsi yang kamu makan atau minum.</p></div>
      <svg viewBox="0 0 180 140" aria-hidden="true" class="pg-welcome-art"><circle cx="95" cy="70" r="62" fill="#ddebd2"/><path d="M28 43V22h24m80 0h24v21m0 57v20h-24m-80 0H28v-20" fill="none" stroke="#508061" stroke-width="3" stroke-linecap="round"/><g transform="rotate(-10 89 70)"><rect x="57" y="21" width="70" height="100" rx="12" fill="#fffdf1" stroke="#1c4939" stroke-width="3"/><path d="M68 41h47M68 53h47M68 90h47M69 101h26" stroke="#1c4939" stroke-width="3" stroke-linecap="round"/><path d="M82 80c1-14 12-20 24-20-1 14-10 21-24 20Z" fill="#6e9e56"/><path d="m79 84 19-16" stroke="#1c4939" stroke-width="2" stroke-linecap="round"/></g><circle cx="137" cy="102" r="18" fill="#1c4939"/><path d="m130 102 5 5 9-11" fill="none" stroke="#f7fce6" stroke-width="3" stroke-linecap="round"/></svg></div>
      <ol>${[['scan','Foto kemasan','Ambil bagian depan.'],['check','Konfirmasi produk','Cocokkan varian dan ukuran.'],['scale','Pilih porsi','Baca hasil hitung dari label.']].map(([ico, judul, desc]) => `<li>${ikon(ico)}<div><b>${judul}</b><span>${desc}</span></div></li>`).join('')}</ol>
      <div class="row"><button class="btn primary" data-act="mulai-foto">${ikon('scan')} Mulai foto produk</button><button class="btn ghost" data-act="profil-baru">Buat profil</button></div>
      <small class="pg-privacy">${ikon('shield')} Foto tidak dikirim. Profil tidak wajib.</small></section>`;
  }
  function analyzePhoto(s, url) {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, 320 / Math.max(img.width, img.height));
        const w = Math.max(3, Math.round(img.width * scale)), h = Math.max(3, Math.round(img.height * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0, w, h);
        const d = ctx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
        let sum = 0;
        for (let i = 0; i < w * h; i++) { g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; sum += g[i]; }
        // Variansi Laplacian sebagai ukuran ketajaman sederhana.
        let lsum = 0, lsq = 0, n = 0;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
          const i = y * w + x, l = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
          lsum += l; lsq += l * l; n++;
        }
        const mean = sum / (w * h), lm = lsum / n;
        if (s.fileUrl === url) { s.quality = { mean, sharp: lsq / n - lm * lm }; if (sedangScan(s)) render(); }
      } catch { /* abaikan; pemeriksaan bersifat opsional */ }
    };
    img.src = url;
  }
  /** Kosongkan foto, hasil pengenalan, dan pilihan kandidat (kata kunci pencarian tetap kecuali diminta). */
  function kosongkanScan(jugaKataKunci = false) {
    if (state.scan.fileUrl) URL.revokeObjectURL(state.scan.fileUrl);
    state.scan.fileUrl = null; state.scan.fileName = ''; state.scan.quality = null;
    state.scan.selectedId = ''; state.scan.manualPick = false;
    if (jugaKataKunci) state.scan.query = '';
    state.scan.vision = visiKosong();
  }
  function handlePhoto(file) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast('Format foto harus JPG, PNG, atau WEBP.', 'error');
    if (file.size > 10 * 1024 * 1024) return toast('Ukuran foto maksimal 10 MB.', 'error');
    const s = scanAktif();
    if (s.fileUrl) URL.revokeObjectURL(s.fileUrl);
    s.fileUrl = URL.createObjectURL(file); s.fileName = file.name; s.quality = null;
    s.selectedId = ''; s.manualPick = false; s.vision = visiKosong();
    render(); analyzePhoto(s, s.fileUrl); runRecognition(file);
  }

  /* ---------- PRODUK ---------- */
  function portionAmount(p) {
    const m = state.portion.mode;
    if (m === 'serving') return Number(p.servingSize) > 0 ? Number(p.servingSize) : null;
    if (m === 'half') return Number(p.packageSize) > 0 ? Number(p.packageSize) / 2 : null;
    if (m === 'custom') { const v = num(state.portion.custom); return v > 0 ? v : null; }
    return Number(p.packageSize) > 0 ? Number(p.packageSize) : null;
  }
  function portionLabel(p, amount) {
    const u = unit(p), m = state.portion.mode;
    if (m === 'package') return `1 kemasan (${fmt(amount, 0)} ${u})`;
    if (m === 'half') return `½ kemasan (${fmt(amount)} ${u})`;
    if (m === 'serving') return `1 sajian label (${fmt(amount)} ${u})`;
    return `${fmt(amount)} ${u}`;
  }
  function servingInsight(p) {
    const k = state.focus, sv = N.perServing(p, k), pk = N.perPackage(p, k), n = N.servingsInPackage(p);
    if (sv === null || pk === null || n === null || Math.abs(n - 1) < 0.05) return '';
    return `<div class="insight"><strong>Perhatikan:</strong> label menulis <b>${val(sv, k)}</b> ${META[k].label.toLowerCase()} per sajian (${fmt(p.servingSize)} ${esc(p.servingUnit)}). Satu kemasan berisi <b>${fmt(n)} sajian</b>, jadi totalnya <b>${val(pk, k)}</b>.</div>`;
  }
  const rujukanGGL = 'https://jdih.kemkes.go.id/storage/documents/pdfs/2014permenkes041.pdf';
  function basisKemasanJelas(p) {
    return N.validSizes(p) && M.keTampilanV04(v2Of(p.id) || {}).tabelDipakai?.kondisi !== 'setelah_disajikan';
  }
  function bedaSajianKemasan(p) {
    return basisKemasanJelas(p) ? L.bedaSajian(p) : null;
  }
  function pratinjauGGL(p, jumlah) {
    const bisaDihitung = jumlah > 0 && basisKemasanJelas(p);
    const nilai = L.pratinjau({ ...p, nutrients: { ...p.nutrients, ...nutrienTambahan(p) } }, bisaDihitung ? jumlah : null,
      state.consumption.filter(e => e.date === todayLocal()));
    const baris = nilai.map(({ key, acuan, tercatat, tambahan, selisih }) => {
      const satuan = N.DAILY_REFERENCE[key].unit, label = key === 'fat' ? 'Lemak total' : META[key].label;
      const sdt = key === 'sugar' && tambahan !== null ? ` · ${esc(SDT.hitung(tambahan)?.teks || '')}` : '';
      return `<div class="lorong-angka"><strong>${label}</strong><span>Catatan: ${tercatat === null ? 'tidak lengkap' : `${fmt(tercatat)} ${satuan}`}</span>
        <span>Porsi: ${tambahan === null ? bisaDihitung ? 'tidak tercantum sebagai angka pasti' : 'tidak dapat dihitung' : `+${fmt(tambahan)} ${satuan}${sdt}`}</span>
        <b>${selisih === null ? 'Selisih belum diketahui' : selisih === 0 ? 'Setara acuan' : `${fmt(Math.abs(selisih))} ${satuan} di ${selisih < 0 ? 'atas' : 'bawah'} acuan`}</b><small>Acuan: ${fmt(acuan)} ${satuan}</small></div>`;
    }).join('');
    return `<section class="lorong-porsi" aria-labelledby="lorong-porsi-judul"><span class="pg-kicker">PRATINJAU PORSI</span><h3 id="lorong-porsi-judul">Masih muat hari ini?</h3>
      <div class="lorong-grid">${baris}</div><p class="hint">Berdasarkan porsi ini dan catatan hari ini saja. Bukan jatah pribadi. ${esc(SDT.ASUMSI)}. <a href="${rujukanGGL}">Acuan GGL Kemenkes</a>.</p></section>`;
  }
  function pitaSajian(p) {
    if (N.validSizes(p) && !basisKemasanJelas(p)) return '<section class="card lorong-sajian"><span class="pg-kicker">BACA BASIS LABEL</span><h2>Takaran setelah disajikan</h2><p>Ekuivalen sajian per kemasan tidak dapat dihitung dari isi bersih. Tabel gizi memakai takaran setelah disajikan, bukan isi kemasan sebelum disajikan.</p></section>';
    const data = bedaSajianKemasan(p);
    if (!data) return '';
    const angka = data.key ? `<strong>${META[data.key].label} per kemasan ≈ ${val(data.nilai, data.key)}</strong><p class="muted">${val(data.perSajian, data.key)} × (${fmt(p.packageSize)} ${esc(unit(p))} ÷ ${fmt(p.servingSize)} ${esc(unit(p))})</p>` : '';
    return `<section class="card lorong-sajian"><span class="pg-kicker">BACA BASIS LABEL</span><h2>Satu kemasan ≠ satu sajian</h2>
      <p>Takaran label ${fmt(p.servingSize)} ${esc(unit(p))} · Isi bersih ${fmt(p.packageSize)} ${esc(unit(p))} (≈ ${fmt(data.faktor, 2)} sajian).</p>${angka}
      ${N.servingsMismatch(p) ? `<p class="hint">Tercetak ${fmt(p.servingsPerPackage)} sajian per kemasan. Estimasi memakai isi bersih, bukan angka sajian tercetak.</p>` : ''}</section>`;
  }
  function pilihanLorong(p) {
    const kondisi = c => M.keTampilanV04(v2Of(c.id) || {}).tabelDipakai?.kondisi;
    const opsi = [['sugar', 'Gula total'], ['sodium', 'Natrium']].map(([key, label]) => [key, label, L.pilihan(p, state.products, key, kondisi)])
      .filter(([, , daftar]) => daftar.length);
    if (!opsi.length) return '';
    const [k, , daftar] = opsi.find(([key]) => key === (fokusLorong || state.focus)) || opsi[0];
    const ukuran = `per 100 ${esc(unit(p))}`;
    const baris = daftar.slice(0, 3).map(({ p: c, beda }) => `<div class="alt"><div class="alt-main"><strong>${esc(fullName(c))}</strong>
      <span>${val(beda.a, k)} ${ikon('next')} <b>${val(beda.b, k)}</b> ${ukuran}</span></div>
      <div class="row"><button class="btn sm ghost" data-act="compare-pair" data-a="${esc(p.id)}" data-b="${esc(c.id)}" data-nutrien="${k}">Bandingkan</button><button class="btn sm ghost" data-act="open-product" data-id="${esc(c.id)}">Lihat</button></div></div>`).join('');
    return `<section class="card lorong-pilihan"><span class="pg-kicker">${produkDikonfirmasi ? 'SETELAH KONFIRMASI · ' : ''}ANGKA PADA BASIS SAMA</span><h2>Pilihan serupa</h2>
      ${seg('lorong-nutrien', opsi.map(([key, label]) => [key, label]), k)}
      ${baris}
      <p class="hint">Lebih rendah hanya untuk nutrien yang dipilih, bukan penilaian produk secara keseluruhan.</p></section>`;
  }
  function altMarkup(p) {
    const k = state.focus;
    const r = N.alternatives(p, state.products, k);
    const title = `<h3>Pilihan seukuran dengan ${META[k].label.toLowerCase()} lebih rendah</h3>`;
    if (!r.poolSize) return `<section class="card">${title}<p class="muted">Belum ada produk lain di katalog dengan kategori, satuan, dan isi kemasan yang sama (${fmt(p.packageSize, 0)} ${esc(unit(p))}). Tidak ada alternatif yang dipaksakan.</p></section>`;
    if (!r.lower.length) return `<section class="card">${title}<p class="muted">Ada ${r.poolSize} produk seukuran, tetapi tidak ada yang ${META[k].label.toLowerCase()}-nya jelas lebih rendah atau datanya lengkap.</p>${r.others.slice(0, 2).map(x => `<button class="text-btn" data-act="compare-pair" data-a="${esc(p.id)}" data-b="${esc(x.product.id)}">Bandingkan dengan ${esc(x.product.name)} ${ikon('next')}</button>`).join(' ')}</section>`;
    const rows = r.lower.slice(0, 3).map(({ product: c, cmp }) => {
      const worse = N.KEYS.filter(key => key !== k && N.compare(p, c, key).status === 'higher').map(key => META[key].label.toLowerCase());
      return `<div class="alt"><div class="alt-main"><strong>${esc(fullName(c))}</strong>
        <span>${val(N.perPackage(p, k), k)} ${ikon('next')} <b>${val(N.perPackage(c, k), k)}</b> per kemasan${cmp.pct !== null ? ` · <span class="down">${ikon('down')} ${fmt(cmp.pct, 0)}%</span>` : ''}</span>
        ${worse.length ? `<small class="trade">Tapi lebih tinggi: ${esc(worse.join(', '))}</small>` : ''}</div>
        <div class="row"><button class="btn sm ghost" data-act="compare-pair" data-a="${esc(p.id)}" data-b="${esc(c.id)}">Bandingkan</button><button class="btn sm ghost" data-act="open-product" data-id="${esc(c.id)}">Lihat</button></div></div>`;
    }).join('');
    return `<section class="card">${title}${rows}<p class="hint">Dibandingkan per 100 ${esc(unit(p))}. "Lebih rendah" hanya untuk nutrien yang disebut, bukan berarti lebih sehat secara keseluruhan.</p></section>`;
  }
  function ingredientsMarkup(p) {
    const parts = String(p.ingredients || '').split(/[,;]/).map(s => s.trim().replace(/\.$/, '')).filter(Boolean);
    if (!parts.length) return '<p class="muted">Komposisi belum dicatat di katalog.</p>';
    const known = [], unknown = [];
    for (const item of parts) {
      const lower = item.toLowerCase();
      const entry = glossary.find(g => g.terms.some(t => lower === t || lower.startsWith(`${t} `) || lower.includes(t)));
      (entry ? known : unknown).push({ item, entry });
    }
    return `<p class="ingredients-raw">${esc(p.ingredients)}</p>
      ${known.map(({ item, entry }) => `<div class="term"><strong>${esc(item)}</strong> <span class="chip">${esc(entry.fn)}</span><p>${esc(entry.text)}</p></div>`).join('')}
      ${unknown.length ? `<p class="hint">Belum ada di kamus: ${esc(unknown.map(x => x.item).join(', '))}. PilahGizi tidak membuat penjelasan otomatis.</p>` : ''}
      <p class="hint">Kamus awal, belum ditinjau ahli gizi. Bukan penilaian keamanan bahan atau alergen.</p>`;
  }
  /* ---------- v0.5.0: nilai "<", jejak hitung, jenis gula ---------- */
  function v2Of(id) {
    if (state.katalogV2 && state.katalogV2[id] && byId(id)) return state.katalogV2[id];
    return state.contoh && state.contoh.katalog[id] ? state.contoh.katalog[id] : null;
  }
  function kurangDariOf(p) { const r = v2Of(p.id); try { return r ? M.keTampilanV04(r).kurangDari : {}; } catch { return {}; } }
  /** Teks nilai untuk jumlah tertentu. Nilai "<X" di label tetap batas atas, tidak pernah menjadi angka pasti. */
  function nilaiPorsi(p, key, amount) {
    if (amount === null) return { v: null, teks: '—' };
    const v = N.forAmount(p, key, amount);
    if (v !== null) return { v, teks: val(v, key) };
    const kd = kurangDariOf(p)[key];
    const t = kd !== undefined ? N.trace(p, key, amount, kd) : null;
    if (t && t.ok && t.kurangDari) return { v: null, kd: t.hasil, teks: `&lt; ${fmt(t.hasil)} ${META[key].unit}` };
    return { v: null, teks: '—' };
  }
  function jejakMarkup(p, key, amount) {
    if (amount === null) return '';
    const t = N.trace(p, key, amount, kurangDariOf(p)[key]);
    const u = META[key].unit;
    if (!t.ok) return `<p class="jejak">${t.alasan === 'tidak_tercantum' ? `${META[key].label} tidak tercantum di label/katalog, jadi tidak dihitung.` : 'Ukuran sajian atau isi kemasan belum lengkap, jadi jumlahnya tidak dihitung.'}</p>`;
    const f2 = Math.round(t.faktor * 100) / 100, pas = Math.abs(f2 - t.faktor) < 1e-9;
    const lt = t.kurangDari ? '&lt; ' : '';
    return `<p class="jejak"><span class="muted">Cara hitung:</span> ${lt}${fmt(t.perSajian)} ${u} per sajian (${fmt(t.ukuranSajian)} ${esc(t.satuan)}) × ${fmt(f2, 2)} sajian ${pas ? '=' : '≈'} <b>${lt}${fmt(t.hasil)} ${u}</b></p>`;
  }
  function komposisiUntuk(p) {
    const r = v2Of(p.id);
    if (r && r.lapis2 && Array.isArray(r.lapis2.komposisi)) {
      const usulan = Array.isArray(r.lapis2.usulan_kurator) && r.lapis2.usulan_kurator.includes('komposisi');
      return { komposisi: r.lapis2.komposisi, otomatis: usulan };
    }
    const teks = (r && r.lapis1 && r.lapis1.komposisi_tercetak) || p.ingredients;
    if (!teks || !PEMECAH) return { komposisi: null, otomatis: false };
    return { komposisi: PEMECAH.parse(teks).komposisi, otomatis: true };
  }
  function gulaBoxMarkup(p, amount) {
    const judul = '<h3>Jenis gula yang ditemukan</h3>';
    if (!KAMUS) return '';
    const { komposisi, otomatis } = komposisiUntuk(p);
    if (!komposisi) return `<section class="card sugar-box">${judul}<p class="muted">Komposisi belum dicatat, jadi nama gula belum bisa dicari.</p></section>`;
    const jg = KAMUS.jenisGula(komposisi, v2Of(p.id));
    const item = x => `<li><span>${esc(x.teks)}</span> <small class="muted">urutan ${esc(x.urutan)}</small>${x.keterangan ? ' <span class="chip">disebut sebagai keterangan</span>' : ''}</li>`;
    const sv = N.perServing(p, 'sugar'), kini = amount === null ? null : N.forAmount(p, 'sugar', amount), kd = kurangDariOf(p).sugar;
    let total;
    if (sv !== null) total = `Gula total di tabel gizi: <b>${val(sv, 'sugar')}</b> per sajian${kini !== null ? ` · <b>${val(kini, 'sugar')}</b> untuk ${esc(portionLabel(p, amount))}` : ''}.${jg.gula.length ? ' Angka gula total ini sudah mencakup gula dari semua bahan di atas.' : ''}`;
    else if (kd !== undefined) total = `Gula total di tabel gizi: <b>&lt; ${fmt(kd)} g</b> per sajian.`;
    else total = 'Gula total tidak tercantum di label/katalog.';
    return `<section class="card sugar-box">${judul}
      ${jg.gula.length ? `<p class="muted">${jg.gula.length} nama di komposisi termasuk gula:</p><ul class="sugar-list">${jg.gula.map(item).join('')}</ul>` : '<p class="muted">Tidak ada nama gula yang dikenali kamus di komposisi. Ini tidak berarti produk tanpa gula; lihat angka gula total.</p>'}
      <p class="sugar-total">${total}</p>
      ${jg.ragu.length ? `<p class="hint">Perlu dicek, belum pasti termasuk gula: ${jg.ragu.map(x => `${esc(x.teks)} (${esc(x.ragu)})`).join('; ')}.</p>` : ''}
      ${jg.karbo.length ? `<p class="hint">Karbohidrat cepat cerna yang biasanya tidak dihitung sebagai gula: ${esc(jg.karbo.map(x => x.teks).join(', '))}.</p>` : ''}
      ${jg.pemanisLain.length ? `<p class="hint">Pemanis yang bukan gula (poliol/pemanis buatan): ${esc(jg.pemanisLain.map(x => x.teks).join(', '))}.</p>` : ''}
      <p class="hint">Urutan = posisi dalam daftar bahan${otomatis ? '; dibaca otomatis dari teks komposisi, belum diperiksa kurator' : ''}. Kamus nama lain belum ditinjau ahli gizi.</p></section>`;
  }
  const LABEL_NUTRIEN_V2 = { energy: 'Energi', energyFromFat: 'Energi dari lemak', fat: 'Lemak total', satFat: 'Lemak jenuh', transFat: 'Lemak trans',
    cholesterol: 'Kolesterol', protein: 'Protein', carbs: 'Karbohidrat total', fiber: 'Serat pangan', sugar: 'Gula total', addedSugar: 'Gula tambahan', sodium: 'Natrium', salt: 'Garam' };
  const LABEL_BASIS = { per_sajian: 'Per sajian', per_100g: 'Per 100 g', per_100ml: 'Per 100 ml', tidak_jelas: 'Basis tidak jelas' };
  const LABEL_KONDISI = { sebagaimana_dijual: 'sebagaimana dijual', setelah_disajikan: 'setelah disajikan', tidak_disebut: 'kondisi tidak disebut' };
  /** Tabel gizi skema v2 apa adanya: null/tidak tercantum → "—", "<" tetap "<". Tidak ada hitungan. */
  function tabelV2Markup(r) {
    if (!r || !Array.isArray(r.gizi) || !r.gizi.length) return '<p class="muted">Tabel gizi belum ada di data ini. Semua nilai ditampilkan —.</p>';
    const dasar = ['energy', 'fat', 'satFat', 'protein', 'carbs', 'sugar', 'sodium'];
    return r.gizi.map(t => {
      const kunci = [...dasar, ...Object.keys(t.nilai || {}).filter(k => !dasar.includes(k))];
      const sel = v => {
        if (!v) return '—';
        const angka = Number.isFinite(v.nilai) ? `${v.kualifier === '<' ? '&lt; ' : ''}${fmt(v.nilai, 3)} ${esc(v.satuan)}` : '';
        const akg = v.akg ? `${v.akg.kualifier === '<' ? '&lt; ' : ''}${fmt(v.akg.nilai)}% AKG` : '';
        return angka ? angka + (akg ? ` <small class="muted">(${akg})</small>` : '') : akg || '—';
      };
      const basis = t.kolom_tercetak || LABEL_BASIS[t.basis] || t.basis;
      const tercetak = t.takaran_saji?.tercetak;
      const takaran = tercetak || (t.takaran_saji ? `takaran ${fmt(t.takaran_saji.nilai)} ${t.takaran_saji.satuan}` : 'takaran —');
      const judul = tercetak?.startsWith(`${basis}:`) ? tercetak : `${basis} · ${takaran}`;
      const spk = t.sajian_per_kemasan ? ` · ${t.sajian_per_kemasan.kira_kira ? 'sekitar ' : ''}${fmt(t.sajian_per_kemasan.nilai)} sajian per kemasan` : '';
      return `<p class="muted"><b>${esc(judul)}</b> · ${esc(LABEL_KONDISI[t.kondisi] || t.kondisi)}${spk}</p>
        <div class="table-wrap"><table class="table"><tbody>${kunci.map(k => `<tr><th>${esc(LABEL_NUTRIEN_V2[k] || k)}</th><td>${sel(t.nilai?.[k])}</td></tr>`).join('')}
        ${(t.nutrien_tambahan || []).map(v => `<tr><th>${esc(v.nama_tercetak)}</th><td>${sel(v)}</td></tr>`).join('')}</tbody></table></div>
        ${t.acuan_akg_kkal ? `<p class="hint">Acuan %AKG label: ${fmt(t.acuan_akg_kkal)} kkal.</p>` : ''}`;
    }).join('') + '<p class="hint">— berarti tidak tercantum di sumber, bukan nol.' +
      (r.verifikasi?.status === 'terverifikasi' ? '' : ' Angka belum dicocokkan dengan kemasan fisik.') + '</p>';
  }
  function catatanKualitasMarkup(r) {
    if (!r || !Array.isArray(r.catatan_kualitas) || !r.catatan_kualitas.length) return '';
    return `<p class="hint">Catatan kualitas data:</p><ul class="warn-list">${r.catatan_kualitas.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`;
  }
  /** Bangun katalog contoh dari dokumen skema v2. Produk bergalat dilewati (tidak ditebak). */
  function bangunContoh(doc, dimuat) {
    if (!doc || !Array.isArray(doc.produk) || doc.versi_skema !== 2) throw new Error('Berkas contoh bukan skema katalog v2.');
    const katalog = {}, produk = [];
    let dilewati = 0;
    for (const r of doc.produk) {
      if (!r || typeof r.id !== 'string' || (SKEMA && SKEMA.validateProduct(r).galat.length)) { dilewati++; continue; }
      katalog[r.id] = r;
      const v = M.keTampilanV04(r).produk;
      v.contoh = true; v.status = 'contoh';
      produk.push(v);
    }
    return { dimuat, sumber: CONTOH_URL, katalog, produk, dilewati };
  }
  function muatContohTersimpan() {
    try {
      const raw = localStorage.getItem(CONTOH_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      state.contoh = bangunContoh({ versi_skema: 2, produk: Object.values(s.katalog || {}) }, s.dimuat);
    } catch { state.contoh = null; }
  }
  async function muatContoh() {
    try {
      const res = await fetch(CONTOH_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const c = bangunContoh(await res.json(), todayLocal());
      state.contoh = c;
      try { localStorage.setItem(CONTOH_KEY, JSON.stringify({ dimuat: c.dimuat, sumber: c.sumber, katalog: c.katalog })); } catch { /* tetap di memori */ }
      toast(`${c.produk.length} produk contoh dimuat (terpisah dari katalog utama)${c.dilewati ? `; ${c.dilewati} dilewati karena galat` : ''}.`);
    } catch (err) { toast(`Contoh tidak bisa dimuat: ${err.message}`, 'error'); }
    render();
  }
  function hapusContoh() {
    state.contoh = null;
    try { localStorage.removeItem(CONTOH_KEY); } catch { /* abaikan */ }
    toast('Katalog contoh dihapus. Katalog utama tidak berubah.');
    render();
  }
  function contohMarkup() {
    const c = state.contoh;
    const isi = c ? `<p class="muted">${c.produk.length} produk dimuat ${esc(c.dimuat || '')}.</p>
        <ul class="contoh-list">${c.produk.map(p => `<li><span class="badge contoh">Contoh dari web · belum diverifikasi</span> <strong>${esc(fullName(p))}</strong> <button class="text-btn" data-act="open-product" data-id="${esc(p.id)}">Lihat ${ikon('next')}</button></li>`).join('')}</ul>
        <button class="btn ghost danger" data-act="contoh-hapus">Hapus katalog contoh</button>`
      : '<button class="btn ghost" data-act="contoh-muat">Muat contoh label asli (belum diverifikasi)</button>';
    return `<section class="card"><h3>Contoh label asli</h3>
      <p class="muted">16 label dari web (Open Food Facts, toko daring, artikel) untuk mencoba tampilan skema v0.5. Dimuat sebagai katalog contoh <b>terpisah</b>: tidak mengubah katalog utama, keranjang, catatan, atau galeri. Angka belum dicocokkan dengan kemasan fisik dan bisa salah.</p>
      ${isi}</section>`;
  }
  function renderProduct() {
    const p = byIdSemua(state.productId);
    if (!p) return `${head('Produk tidak ditemukan')}<button class="btn primary" data-go="catalog">Buka katalog</button>`;
    const rekaman = v2Of(p.id), label = rekaman?.lapis1;
    const peringatan = label?.peringatan_tercetak || [];
    const k = state.focus, amount = portionAmount(p), u = unit(p);
    const fokus = nilaiPorsi(p, k, amount), focusVal = fokus.v;
    const tiles = N.KEYS.filter(key => key !== k).map(key => {
      const n = nilaiPorsi(p, key, amount);
      return `<div class="tile"><small>${META[key].label}</small><strong>${n.teks}</strong>${key === 'sugar' ? sendokMarkup(n.v ?? n.kd ?? null, n.v === null && n.kd !== undefined, true) : ''}${key === 'sodium' || key === 'sugar' ? refBar(key, n.v, 'short') : ''}</div>`;
    }).join('');
    const table = N.KEYS.map(key => `<tr><th>${META[key].label}</th><td>${val(N.perServing(p, key), key)}</td><td>${val(N.perPackage(p, key), key)}</td><td>${val(N.per100(p, key), key)}</td></tr>`).join('');
    const tabelLabel = rekaman ? M.keTampilanV04(rekaman).tabelDipakai : null;
    const takaranLabel = tabelLabel?.takaran_saji;
    const sajianLabel = tabelLabel?.sajian_per_kemasan;
    const beda = sajianLabel && N.servingsMismatch(p);
    const basisLabel = tabelLabel?.kolom_tercetak === 'Jumlah per kemasan' && takaranLabel
      ? `Basis label: 1 kemasan (${fmt(takaranLabel.nilai, 3)} ${takaranLabel.satuan})`
      : takaranLabel ? `Takaran label: ${takaranLabel.tercetak || `${fmt(takaranLabel.nilai, 3)} ${takaranLabel.satuan}`}` : '';
    const jumlahLabel = sajianLabel ? `${sajianLabel.kira_kira ? 'sekitar ' : ''}${fmt(sajianLabel.nilai, 3)} sajian` : '';
    const kondisiLabel = tabelLabel?.kondisi === 'setelah_disajikan' ? ' · setelah disajikan' : '';
    const mismatch = beda ? '<p class="hint warn-text">Estimasi per kemasan dihitung dari isi bersih, bukan jumlah sajian tercetak.</p>' : '';
    return `<section class="product-head"><div><div class="row">${badge(p)}${p.nutriLevel ? `<span class="badge nl nl-${esc(p.nutriLevel)}">Nutri-Level di label: ${esc(p.nutriLevel)}</span>` : ''}</div>
        <h1>${esc(fullName(p))}</h1><p class="muted">${esc(p.brand)} · ${esc(p.category)} · Isi bersih: ${fmt(p.packageSize, 3)} ${esc(u)}</p>
        ${basisLabel ? `<p class="muted">${esc(basisLabel)}${kondisiLabel}${jumlahLabel && !beda ? ` · ${jumlahLabel} per kemasan` : ''}</p>` : ''}
        ${beda ? `<p class="hint warn-text">Label: ${jumlahLabel} · Ekuivalen hitungan: ${fmt(N.servingsInPackage(p), 2)}</p>` : ''}</div></section>
      ${preferensiMarkup(p)}
      ${peringatanTeratas(label)}
      ${p.contoh ? '' : pitaSajian(p)}

      <section class="card focus-card">
        <div class="focus-top"><label>Berapa yang kamu konsumsi?</label>
          ${seg('portion', [['serving', '1 sajian'], ['half', '½ kemasan'], ['package', '1 kemasan'], ['custom', 'Atur']], state.portion.mode)}
          ${state.portion.mode === 'custom' ? `<div class="custom-amount"><input class="input" id="custom-amount" inputmode="decimal" placeholder="Jumlah" value="${esc(state.portion.custom)}" aria-label="Jumlah dalam ${esc(u)}"><span>${esc(u)}</span></div>` : ''}
        </div>
        <div class="focus-body" data-porsi="fokus">
          <div class="focus-label">${META[k].label} dalam ${amount === null ? 'jumlah yang diatur' : esc(portionLabel(p, amount))}</div>
          <div class="focus-value">${fokus.teks}</div>
          ${k === 'sugar' ? sendokMarkup(fokus.v ?? fokus.kd ?? null, fokus.v === null && fokus.kd !== undefined) : ''}
          ${jejakMarkup(p, k, amount)}
          ${refBar(k, focusVal)}
          ${N.DAILY_REFERENCE[k] ? '' : `<small class="muted">Tidak ada acuan harian umum yang dipakai untuk ${META[k].label.toLowerCase()}.</small>`}
        </div>
        <div class="focus-switch"><span>Sorot:</span>${seg('focus', N.FOCUS_KEYS.map(key => [key, key === 'carbs' ? 'Karbo' : META[key].label.replace(' total', '')]), k)}</div>
        <div class="tiles" data-porsi="tiles">${tiles}</div>
        <div data-porsi="insight">${state.portion.mode !== 'serving' && (p.contoh || !L.bedaSajian(p)) ? servingInsight(p) : ''}</div>
        ${!p.contoh && produkDikonfirmasi ? pilihanLorong(p) : ''}
        ${p.contoh ? '' : `<div data-porsi="ggl">${pratinjauGGL(p, amount)}</div>`}
        ${p.contoh ? '<p class="hint warn-text">Produk contoh dari web (belum diverifikasi): tidak bisa dicatat, dimasukkan keranjang, atau dibandingkan.</p>' : `<div class="row actions">
          <button class="btn primary" data-act="log" data-id="${esc(p.id)}">Catat yang kumakan</button>
          <button class="btn ghost" data-act="add-basket" data-id="${esc(p.id)}">${IKON_TAMBAH} Keranjang</button>
          <button class="btn ghost" data-act="compare-from" data-id="${esc(p.id)}">${ikon('compare')} Bandingkan dengan produk lain</button>
          <button class="btn ghost" data-act="scan-lain">${ikon('scan')} Scan produk lain</button>
          <button class="btn ghost" data-act="bagikan-produk">${ikon('upfile')} Bagikan produk</button>
        </div>`}
        ${p.contoh ? `<div class="row actions"><button class="btn ghost" data-act="scan-lain">${ikon('scan')} Scan produk lain</button></div>` : ''}
        <p class="hint">Rujukan edukasi dewasa (Permenkes 41/2014): gula total 50 g, natrium 2.000 mg, lemak total 67 g per hari. Bukan target pribadi.</p>
      </section>

      <div data-porsi="gula">${gulaBoxMarkup(p, amount)}</div>

      ${p.contoh ? `<details class="card fold" open><summary>Tabel gizi seperti tercatat di sumber${ikon('down')}</summary>${tabelV2Markup(v2Of(p.id))}</details>` : (produkDikonfirmasi ? '' : pilihanLorong(p)) + (!['sugar', 'sodium'].includes(k) ? altMarkup(p) : '')}

      <details class="card fold"><summary>Tabel gizi lengkap${ikon('down')}</summary>
        <div class="table-wrap"><table class="table"><thead><tr><th>Nutrien</th><th>Per sajian<br><small>${fmt(p.servingSize)} ${esc(p.servingUnit)}</small></th><th>Per kemasan<br><small>${fmt(p.packageSize, 0)} ${esc(u)}</small></th><th>Per 100 ${esc(u)}</th></tr></thead><tbody>${table}</tbody></table></div>
        ${mismatch}<p class="hint">— berarti tidak tercantum di label/katalog, bukan nol.</p></details>
      ${!p.contoh && (p.status === 'verified' || p.status === 'imported' && rekaman?.gizi?.length) ? `<details class="card fold"><summary>${p.status === 'verified' ? 'Tabel gizi seperti tercetak di label' : 'Tabel gizi dari data impor'}${ikon('down')}</summary>${tabelV2Markup(rekaman)}</details>` : ''}
      <section class="card" aria-labelledby="judul-alergen"><h3 id="judul-alergen">Pernyataan alergen pada kemasan</h3>
        ${label?.pernyataan_alergen ? `<p><strong>Mengandung:</strong> ${esc(label.pernyataan_alergen)}</p>` : ''}
        ${label?.dapat_mengandung ? `<p><strong>Dapat mengandung / peralatan bersama:</strong> ${esc(label.dapat_mengandung)}</p>` : ''}
        ${label?.pernyataan_alergen || label?.dapat_mengandung ? '' : '<p>Belum dicatat; periksa kemasan.</p>'}
      </section>
      <details class="card fold"><summary>Komposisi & kamus bahan${ikon('down')}</summary>${ingredientsMarkup(p)}
        ${peringatan.length ? `<h3>Klaim & peringatan pada label</h3><ul>${peringatan.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</details>
      <details class="card fold"><summary>Sumber data${ikon('down')}</summary><p>${esc(p.sourceNote || 'Sumber belum dicatat.')}</p>
        ${rekaman?.nomor_bpom ? `<p>BPOM ${esc(rekaman.nomor_bpom)}</p>` : ''}${rekaman?.barcode ? `<p>Barcode: ${esc(rekaman.barcode)}</p>` : ''}
        ${catatanKualitasMarkup(rekaman)}</details>`;
  }
  function peringatanTeratas(label) {
    const teks = L.peringatan(label);
    return teks.length ? `<section class="card lorong-sajian lorong-peringatan"><h2>Peringatan tercetak pada kemasan</h2><ul>${teks.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '';
  }

  /** Ganti isi elemen ber-[data-porsi] dengan versi terbaru tanpa merender ulang seluruh halaman. */
  function perbaruiBagianPorsi() {
    const t = document.createElement('template');
    t.innerHTML = renderProduct();
    page.querySelectorAll('[data-porsi]').forEach(el => {
      const baru = t.content && t.content.querySelector(`[data-porsi="${el.dataset.porsi}"]`);
      if (baru) el.innerHTML = baru.innerHTML;
    });
  }

  /* ---------- KATALOG ---------- */
  function catalogList() {
    let items = state.products.filter(p => matches(p, state.catalog.q));
    if (state.catalog.cat !== 'Semua') items = items.filter(p => p.category === state.catalog.cat);
    if (state.catalog.multiSajian) items = items.filter(bedaSajianKemasan);
    const k = state.focus;
    if (!state.products.length) return empty('catalog', 'Katalog kosong', 'Tambahkan produk dari label kemasan.', `<button type="button" class="btn primary" data-act="tambah-produk">${IKON_TAMBAH} Tambah produk</button>`);
    if (!items.length) return empty('search', 'Tidak ada hasil', 'Tidak ada produk yang cocok dengan pencarian dan filter ini.', '<button type="button" class="btn primary" data-act="katalog-reset">Tampilkan semua produk</button>');
    return `<div class="list">${items.map(p => `<button type="button" class="list-row" data-act="open-product" data-id="${esc(p.id)}">
      <span class="list-main"><strong>${esc(fullName(p))}</strong><small>${esc(p.brand)} · ${fmt(p.packageSize, 0)} ${esc(unit(p))}${p.status === 'verified' ? '' : p.status === 'imported' ? ' · Data impor · belum diperiksa' : p.status === 'demo' ? ' · simulasi' : ' · belum diverifikasi'}</small>${bedaSajianKemasan(p) ? '<small class="pita-rak">Lebih dari 1 sajian per kemasan</small>' : ''}</span>
      <span class="list-val"><b>${val(N.perPackage(p, k), k)}</b><small>${META[k].label.toLowerCase()}/kemasan</small></span></button>`).join('')}</div>`;
  }
  function renderCatalog() {
    return `${head('Katalog', `${state.products.length} produk. Angka di kanan = ${META[state.focus].label.toLowerCase()} untuk satu kemasan penuh.`)}
      <div class="row lorong-tautan"><button class="btn ghost" data-go="tebak-gula">Main Tebak Gula</button><button class="btn ghost" data-go="nutri-level">Kenali Nutri-Level</button></div>
      <label class="catalog-label" for="catalog-search">Cari produk</label><div class="toolbar"><input class="input" id="catalog-search" type="search" placeholder="Nama, merek, atau varian" value="${esc(state.catalog.q)}">
      ${seg('cat', [['Semua', 'Semua'], ['Minuman', 'Minuman'], ['Makanan', 'Makanan']], state.catalog.cat)}</div>
      <label class="check catalog-sajian"><input type="checkbox" id="catalog-multi" ${state.catalog.multiSajian ? 'checked' : ''}> Hanya kemasan dengan lebih dari 1 sajian</label>
      <div id="catalog-list">${catalogList()}</div>`;
  }

  function renderMetodologi() {
    const tanggal = katalogBawaan[produkBawaan[0].id].versi_label.diamati;
    const difoto = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(tanggal));
    return `<article class="metodologi">
      <header class="card metode-buka"><div><h1>Tentang &amp; Metodologi</h1><p>PilahGizi membantu membaca label kemasan sesuai porsi yang dikonsumsi. Angka berasal dari label, bukan dari tebakan AI.</p></div>
        <div class="metode-sumber"><strong>${produkBawaan.length} label fisik</strong><span>Foto diambil ${difoto}</span><span>Transkripsi katalog bawaan</span></div></header>
      <section class="card"><h2>Dari mana angkanya?</h2><p>Label kemasan ditranskripsi ke katalog. Teks, takaran, dan satuan asli bisa diperiksa di <strong>Tabel gizi seperti tercetak di label</strong> dan <strong>Sumber data</strong> di halaman Produk. Contoh dari web dan data impor ditandai terpisah.</p></section>
      <section class="card"><h2>Cara menghitung porsi</h2><p><code>nutrition.js</code> menghitung dari nilai dan takaran pada tabel yang dipakai. Untuk basis per sajian: <strong>nilai label × (jumlah dikonsumsi ÷ takaran label)</strong>. Contoh ABC Mangga: 18 g per 200 ml × (250 ÷ 200) ≈ <strong>22,5 g per kemasan</strong>.</p>
        <p>Basis per 100 memakai satuan yang sama (g dengan g, ml dengan ml). Takaran setelah disajikan tidak disamakan dengan isi konsentrat. Saran hanya memakai angka per 100 dari jenis yang sebanding dan basis sebagaimana dijual. Nilai tidak tercantum tetap <code>null</code> (ditampilkan sebagai “—”), bukan 0. Nilai bertanda &lt; tidak dipakai sebagai angka pasti.</p></section>
      <section class="card"><h2>AI mengenali kemasan, bukan kandungannya</h2><p>MobileNetV3-Small mengubah foto bagian depan kemasan menjadi vektor untuk dicocokkan dengan galeri referensi. Hasilnya hanya kandidat identitas yang harus dikonfirmasi. AI tidak membaca angka gizi, menghitung porsi, atau menentukan Nutri-Level. Tanpa galeri aktif, pilih produk secara manual.</p>
        <p>Foto diproses di perangkat, tidak diunggah. Catatan, profil, dan galeri lokal disimpan di browser; ekspor atau pembagian data hanya dilakukan bila kamu memilihnya.</p></section>
      <section class="card"><h2>Verifikasi dan batasan</h2><p>Hasil pengujian rilis ini, bukan pengukuran langsung di perangkatmu:</p>
        <dl class="metode-uji"><div><dt>Uji unit</dt><dd>${UJI_RILIS.unit}</dd></div><div><dt>Cek browser</dt><dd>${UJI_RILIS.browser}</dd></div><div><dt>Kombinasi audit axe</dt><dd>${UJI_RILIS.audit}</dd></div></dl>
        <p>Katalog belum mencakup semua produk atau perubahan formula. Cocokkan label dengan kemasan di tanganmu. Uji dengan data sintetis bukan bukti akurasi pengenalan pada foto kemasan fisik. Informasi ini untuk edukasi, bukan diagnosis atau saran gizi pribadi.</p></section>
      <section class="card lorong-sumber"><h2>Rujukan regulasi</h2><ul>
        <li><a href="${A.SUMBER}">Permenkes 28/2019</a> — angka kecukupan gizi menurut kelompok, bukan target pribadi.</li>
        <li><a href="${rujukanGGL}">Permenkes 41/2014</a> — Pedoman Gizi Seimbang dan acuan edukasi gula, natrium, serta lemak.</li>
        <li><a href="#nutri-level" data-go="nutri-level">BPOM: Kenali Nutri-Level</a> — PilahGizi hanya menampilkan tingkat yang tercetak, tidak menetapkan tingkat sendiri.</li></ul></section>
    </article>`;
  }
  function renderNutriLevel() {
    return `${head('Kenali Nutri-Level', 'Cara membaca label depan kemasan, bukan cara memberi nilai sendiri.')}
      <section class="card"><h2>A, B, C, atau D?</h2><ul class="lorong-level" aria-label="Tingkat pada label">${[['A','Hijau tua'],['B','Hijau muda'],['C','Kuning'],['D','Merah']].map(([huruf, warna]) => `<li><b>${huruf}</b><span>${warna}</span></li>`).join('')}</ul>
      <p>PerBPOM 10/2026 menerapkan Nutri-Level pada minuman siap konsumsi, minuman bubuk, dan konsentrat cair atau padat. Kriterianya mencakup gula, natrium, dan lemak total per 100 ml siap konsumsi serta penggunaan pemanis. Huruf bukan penilaian seluruh komposisi produk.</p>
      <p><strong>PilahGizi tidak menghitung Nutri-Level.</strong> Jika tidak tercetak atau belum ditranskripsi, periksa kemasan; ketiadaan huruf tidak berarti produk berada di level tertentu.</p></section>
      <section class="card lorong-sumber"><h2>Sumber BPOM</h2><ul>
      <li><a href="https://www.pom.go.id/siaran-pers/nutri-level-hadir-di-indonesia-permudah-konsumen-pilih-pangan-lebih-sehat">Penjelasan PerBPOM 10/2026</a> — informasi aturan yang terbit.</li>
      <li><a href="https://www.pom.go.id/siaran-pers/dukung-upaya-pemerintah-batasi-konsumsi-gula-garam-dan-lemak-kepala-bpom-setujui-kebijakan-pencantuman-nutri-level">Siaran pers persiapan kebijakan</a> — konteks sebelumnya, bukan teks aturan.</li>
      </ul></section>`;
  }
  function skorGula() {
    return tebakanGula.filter((v, i) => tebakanDekat(v, rondeGula[i].gram)).length;
  }
  function tebakanDekat(tebakan, gram) {
    return Math.abs(tebakan - gram / SDT.GRAM_PER_SDT) <= 0.5;
  }
  function barisSendok(judul, gram, teks) {
    const r = SDT.hitung(gram);
    const gambar = IKON_SDT.repeat(r.penuh) + (r.setengah ? IKON_SDT_SETENGAH : '') + (r.lebih ? '…' : '');
    return `<div><strong>${judul}</strong><p>${esc(teks ?? r.teks)}</p><span class="sdt-ikon" aria-hidden="true">${gambar}</span></div>`;
  }
  function renderTebakGula() {
    const awal = head('Tebak Gula', 'Lima kemasan, lima tebakan. Satu poin jika selisihnya paling banyak ½ sendok teh.');
    const r = rondeGula[nomorGula];
    const terbaik = Math.max(skorTerbaik, Number(penyimpanan.data.perangkat.skorGula) || 0);
    if (!r) {
      const rampung = rondeGula.length > 0;
      return `${awal}<section class="card lorong-kuis">${rampung ? `<div class="lorong-stage"><div><span class="pg-kicker">HASIL KUIS</span><h2>${skorGula()} dari 5 tebakan mendekati</h2></div>${ikon('cup')}</div>` : '<h2>Berapa sendok teh dalam satu kemasan?</h2>'}
        <p>Skor terbaik di perangkat ini: ${terbaik}/5 · ${esc(SDT.ASUMSI)}</p>
        <div class="row"><button class="btn primary" data-act="kuis-mulai">${rampung ? 'Main lagi' : 'Mulai kuis'}</button>${rampung ? `<button class="btn ghost" data-act="kuis-bagikan">${ikon('downfile')} Bagikan PNG</button>` : ''}</div>
        ${rampung ? `<details class="lorong-ulasan"><summary>Tinjau lima tebakan</summary><ol>${rondeGula.map(({ p, gram }, i) => `<li><a href="${NAV.hashDari({ page: 'product', productId: p.id })}">${esc(fullName(p))}</a><span>${fmt(tebakanGula[i])} sdt (tebakan) · ${val(gram, 'sugar')} per kemasan · ${tebakanDekat(tebakanGula[i], gram) ? 'Mendekati' : 'Di luar toleransi'}</span></li>`).join('')}</ol></details>` : ''}</section>`;
    }
    const { p, gram } = r, jawaban = tebakanGula[nomorGula], sudah = jawaban !== undefined;
    return `${awal}<section class="card lorong-kuis"><div class="lorong-stage"><div><p class="muted">Ronde ${nomorGula + 1} dari 5</p><progress value="${nomorGula + (sudah ? 1 : 0)}" max="5" aria-label="Ronde dijawab"></progress><h2>${esc(fullName(p))}</h2></div>${ikon('spoon')}</div>
      <p>Isi bersih ${fmt(p.packageSize)} ${esc(unit(p))} · ${esc(SDT.ASUMSI)}</p>
      ${sudah ? `<div class="lorong-hasil"><strong>${val(gram, 'sugar')} gula per kemasan · ${esc(SDT.hitung(gram).teks)}</strong>
      <div class="lorong-sendok">${barisSendok('Tebakanmu', Math.min(jawaban, 21) * SDT.GRAM_PER_SDT, `${fmt(jawaban)} sdt`)}${barisSendok('Dari label', gram)}</div>
      <p>${tebakanDekat(jawaban, gram) ? 'Mendekati · 1 poin.' : 'Di luar toleransi ½ sdt.'} Basis: ${val(N.perServing(p, 'sugar'), 'sugar')} per ${fmt(p.servingSize)} ${esc(p.servingUnit)}; dihitung untuk ${fmt(p.packageSize)} ${esc(unit(p))}.</p>
      <p class="hint">Sumber: ${esc(L.sumberKuis(v2Of(p.id)))}</p><a href="${NAV.hashDari({ page: 'product', productId: p.id })}">Lihat produk</a></div>
      <button class="btn primary" data-act="kuis-lanjut">${nomorGula === 4 ? 'Lihat skor' : 'Ronde berikutnya'}</button>` :
      `<form id="tebak-form" class="pg-form"><label>Perkiraan gula (sdt)<input class="input" type="number" min="0" step="0.5" inputmode="decimal" name="tebak" aria-describedby="tebak-petunjuk" required></label><small id="tebak-petunjuk">Isi 0 atau kelipatan ½ sdt, misalnya 2,5.</small><button class="btn primary">Lihat jawaban</button></form>`}</section>`;
  }

  /* ---------- BANDINGKAN ---------- */
  function ensureCompare() {
    const c = state.compare;
    if (!byId(c.a)) c.a = state.products[0]?.id || '';
    const a = byId(c.a), b = byId(c.b);
    if (a && (!b || b.id === a.id || unit(b) !== unit(a))) c.b = (N.comparableProducts(a, state.products)[0] || state.products.find(p => p.id !== a.id && unit(p) === unit(a)))?.id || '';
  }
  function fokusBandingkan() { return state.compare.nutrien || state.focus; }
  function renderCompare() {
    ensureCompare();
    const a = byId(state.compare.a), b = byId(state.compare.b), basis = state.compare.basis, k = fokusBandingkan();
    const opt = (p, sel) => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(fullName(p))} · ${fmt(p.packageSize, 0)} ${esc(unit(p))}</option>`;
    const selA = `<select class="input" id="compare-a" aria-label="Produk A">${state.products.map(p => opt(p, a?.id)).join('')}</select>`;
    const partners = a ? state.products.filter(p => p.id !== a.id && unit(p) === unit(a)) : [];
    const selB = `<select class="input" id="compare-b" aria-label="Produk B" ${partners.length ? '' : 'disabled'}>${partners.length ? partners.map(p => opt(p, b?.id)).join('') : '<option>Tidak ada produk dengan satuan sama</option>'}</select>`;
    const tukar = a && b ? `<button type="button" class="btn ghost tukar" data-act="compare-swap">${ikon('compare')} <span>Tukar A dan B</span></button>` : '<span class="vs">vs</span>';
    const pickers = `<div class="vs-pick"><div><label for="compare-a">Produk A</label>${selA}</div>${tukar}<div><label for="compare-b">Produk B</label>${selB}</div></div>`;
    if (!a || !b) return `${head('Bandingkan', 'Dua produk dengan satuan yang sama (g dengan g, ml dengan ml).')}<section class="card">${pickers}${empty('compare', 'Belum bisa dibandingkan', 'Pilih produk A yang punya pasangan dengan satuan sama, atau tambahkan produk seukuran ke katalog.', '<button type="button" class="btn primary" data-go="catalog">Buka katalog</button>')}</section>`;
    const u = unit(a);
    const pick = (p, key) => basis === '100' ? N.per100(p, key) : basis === 'serving' ? N.perServing(p, key) : N.perPackage(p, key);
    const cId = state.compare.c, dId = state.compare.d;
    const tambahan = hakAkses().plus ? [cId, dId].map(byId).filter((p, i, all) => p && p.id !== a.id && p.id !== b.id && unit(p) === u && all.indexOf(p) === i) : [];
    const ekstra = hakAkses().plus ? `<div class="pg-extra">${['c','d'].map((key, i) => {
      const other = state.compare[key === 'c' ? 'd' : 'c'];
      const opts = partners.filter(p => p.id !== b.id && p.id !== other);
      return `<label>Produk ${'CD'[i]}<select class="input" id="compare-${key}"><option value="">Tidak dipilih</option>${opts.map(p => opt(p, state.compare[key])).join('')}</select></label>`;
    }).join('')}</div>` : (cId || dId) ? '<p class="hint">Plus demo telah berakhir. Perbandingan ini memakai pilihan A dan B; produk tambahan tidak dihapus.</p>' : '<p class="hint"><button class="text-btn" data-go="paket">Bandingkan hingga empat produk dengan Plus</button></p>';
    const rows = N.KEYS.map(key => {
      const c = N.compare(a, b, key), va = pick(a, key), vb = pick(b, key);
      const aLow = !tambahan.length && basis === '100' && c.status === 'higher', bLow = !tambahan.length && basis === '100' && c.status === 'lower';
      return `<tr class="${key === k ? 'hl' : ''}"><th>${META[key].label}</th><td class="${aLow ? 'win' : ''}">${val(va, key)}${aLow ? ` <span class="tick" role="img" aria-label="Lebih rendah">${ikon('check')}</span>` : ''}</td><td class="${bLow ? 'win' : ''}">${val(vb, key)}${bLow ? ` <span class="tick" role="img" aria-label="Lebih rendah">${ikon('check')}</span>` : ''}</td>${tambahan.map(p => `<td>${val(pick(p, key), key)}</td>`).join('')}</tr>`;
    }).join('');
    const c = N.compare(a, b, k);
    let verdict;
    if (c.status === 'unknown') verdict = `Data ${META[k].label.toLowerCase()} salah satu produk belum lengkap.`;
    else if (c.status === 'similar') verdict = `${META[k].label} keduanya hampir sama per 100 ${u}.`;
    else {
      const lo = c.status === 'lower' ? b : a, hi = lo === a ? b : a;
      const pct = N.compare(hi, lo, k).pct;
      verdict = `<b>${esc(lo.name)}</b> punya ${META[k].label.toLowerCase()} lebih rendah${pct !== null ? ` (${fmt(pct, 0)}% lebih rendah)` : ''} per 100 ${u} dibanding ${esc(hi.name)}.`;
    }
    const pa = N.perPackage(a, k), pb = N.perPackage(b, k);
    const notes = [];
    if (Number(a.packageSize) !== Number(b.packageSize)) notes.push(`Isi kemasan berbeda (${fmt(a.packageSize, 0)} vs ${fmt(b.packageSize, 0)} ${u}); total per kemasan tidak setara.`);
    if (Number(a.servingSize) !== Number(b.servingSize)) notes.push(`Ukuran sajian berbeda (${fmt(a.servingSize)} vs ${fmt(b.servingSize)} ${u}); jangan membandingkan per sajian.`);
    if (a.category !== b.category) notes.push('Kategori berbeda.');
    return `${head('Bandingkan', 'Tanda centang menandai nilai yang lebih rendah per 100 g/ml (selisih sangat kecil dianggap setara).')}
      <section class="card">${pickers}${ekstra}
        <div class="duel"><div><small>${esc(a.name)} · 1 kemasan</small><strong>${val(pa, k)}</strong>${k === 'sugar' ? sendokMarkup(pa, false, true) : ''}${refBar(k, pa, 'short')}</div><div><small>${esc(b.name)} · 1 kemasan</small><strong>${val(pb, k)}</strong>${k === 'sugar' ? sendokMarkup(pb, false, true) : ''}${refBar(k, pb, 'short')}</div></div>
        ${tambahan.length ? '' : `<div class="insight">${verdict}</div>`}
        <div class="focus-switch"><span>Sorot:</span>${seg('focus', N.FOCUS_KEYS.map(key => [key, key === 'carbs' ? 'Karbo' : META[key].label.replace(' total', '')]), k)}</div>
        <div class="row share-row"><button class="btn ghost" data-act="bagikan-gambar">Bagikan gambar</button><small class="muted">PNG per kemasan, dibuat di perangkat ini. Tanpa data pribadi.</small></div>
      </section>
      <section class="card"><div class="row between"><h3>Semua nutrien</h3>${seg('basis', [['100', `Per 100 ${u}`], ['serving', 'Per sajian'], ['package', 'Per kemasan']], basis)}</div>
        <div class="table-wrap" ${tambahan.length ? 'tabindex="0" role="region" aria-label="Tabel perbandingan produk"' : ''}><table class="table compare"><thead><tr><th>Nutrien</th><th>${esc(a.name)}</th><th>${esc(b.name)}</th>${tambahan.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
        ${notes.map(n => `<p class="hint warn-text">${esc(n)}</p>`).join('')}<p class="hint">— berarti tidak tercantum, bukan nol. Perbandingan satu nutrien bukan penilaian kesehatan keseluruhan.</p></section>`;
  }

  /* ---------- BAGIKAN PERBANDINGAN SEBAGAI GAMBAR (v0.5.1) ----------
     Gambar PNG 1080 px dibuat dengan canvas di perangkat; tidak ada yang dikirim ke server. */
  const FONT = (berat, ukuran) => `${berat} ${ukuran}px "DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif`;
  /** Gambar (atau hanya ukur bila !gambar) isi perbandingan. Mengembalikan tinggi total. */
  function tataGambar(ctx, isi, gambar) {
    const W = PGBagikan.LEBAR, P = 72, GAP = 40, KOL = (W - 2 * P - GAP) / 2;
    const C = { bg: '#f5f7f3', kartu: '#ffffff', hutan: '#1c4939', daun: '#b9d28c', teks: '#22322a', redup: '#5c6b61', garis: '#dfe7dc', sorot: '#e8f1df', warn: '#7a5410' };
    const teks = (t, x, y, font, warna, align = 'left') => { if (!gambar) return; ctx.font = font; ctx.fillStyle = warna; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillText(t, x, y); };
    const kotak = (x, y, w, h, warna, r = 24) => { if (!gambar) return; ctx.fillStyle = warna; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill(); };
    const bungkus = (t, font, maks) => { ctx.font = font; return PGBagikan.bungkus(t, maks, s => ctx.measureText(s).width); };
    let y = 0;
    // Kepala
    kotak(0, 0, W, 170, C.hutan, 0);
    teks('PilahGizi', P, 40, FONT(800, 50), C.daun);
    teks(isi.judul, P, 104, FONT(600, 34), '#ffffff');
    y = 210;
    // Dua produk
    const tinggiProduk = isi.produk.map(pr => bungkus(pr.nama, FONT(700, 42), KOL).length * 52 + bungkus(pr.sub, FONT(400, 30), KOL).length * 40);
    const hProduk = Math.max(...tinggiProduk) + 56;
    isi.produk.forEach((pr, i) => {
      const x = P + i * (KOL + GAP);
      teks(i === 0 ? 'Produk A' : 'Produk B', x, y, FONT(700, 28), C.redup);
      let yy = y + 44;
      for (const l of bungkus(pr.nama, FONT(700, 42), KOL)) { teks(l, x, yy, FONT(700, 42), C.teks); yy += 52; }
      for (const l of bungkus(pr.sub, FONT(400, 30), KOL)) { teks(l, x, yy, FONT(400, 30), C.redup); yy += 40; }
    });
    y += hProduk + 20;
    // Nutrien yang disorot
    const hSorot = 210;
    kotak(P - 24, y, W - 2 * P + 48, hSorot, C.sorot);
    teks(`${isi.sorot.label} · per kemasan`, P, y + 26, FONT(700, 32), C.hutan);
    isi.produk.forEach((_, i) => teks(i === 0 ? isi.sorot.a : isi.sorot.b, P + i * (KOL + GAP), y + 82, FONT(800, 80), C.teks));
    y += hSorot + 40;
    // Nutrien lain
    const KL = 360, KV = (W - 2 * P - KL) / 2;
    teks('Nutrien lain · per kemasan', P, y, FONT(700, 32), C.redup);
    teks('A', P + KL + KV - 24, y + 4, FONT(700, 28), C.redup, 'right');
    teks('B', W - P, y + 4, FONT(700, 28), C.redup, 'right');
    y += 56;
    for (const r of isi.lain) {
      if (gambar) { ctx.fillStyle = C.garis; ctx.fillRect(P, y, W - 2 * P, 2); }
      teks(r.label, P, y + 20, FONT(500, 34), C.teks);
      teks(r.a, P + KL + KV - 24, y + 20, FONT(700, 34), C.teks, 'right');
      teks(r.b, W - P, y + 20, FONT(700, 34), C.teks, 'right');
      y += 78;
    }
    y += 24;
    // Catatan wajib, peringatan data, tanggal
    if (gambar) { ctx.fillStyle = C.garis; ctx.fillRect(P, y, W - 2 * P, 2); }
    y += 30;
    for (const l of bungkus(isi.catatan, FONT(700, 32), W - 2 * P)) { teks(l, P, y, FONT(700, 32), C.hutan); y += 44; }
    for (const c of [...isi.catatanLain, isi.status].filter(Boolean)) for (const l of bungkus(c, FONT(400, 28), W - 2 * P)) { teks(l, P, y, FONT(400, 28), c === isi.status ? C.warn : C.redup); y += 38; }
    teks(`Dibuat ${isi.tanggal} · PilahGizi`, P, y + 8, FONT(400, 28), C.redup);
    return y + 8 + 38 + 56;
  }
  function gambarPerbandingan(isi) {
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = PGBagikan.LEBAR; c.height = 10;
    const h = Math.ceil(tataGambar(ctx, isi, false));
    c.height = h;
    ctx.fillStyle = '#f5f7f3'; ctx.fillRect(0, 0, c.width, h);
    tataGambar(ctx, isi, true);
    return c;
  }
  async function bagikanProduk() {
    const p = byId(state.productId);
    if (!p) return;
    const mode = state.portion.mode, jumlah = portionAmount(p);
    if (mode === 'custom' && jumlah === null) return toast('Isi jumlah porsi dulu.', 'error');
    const url = new URL(location.pathname, location.origin);
    url.hash = NAV.hashDari({ page: 'product', productId: p.id, portion: { mode, custom: mode === 'custom' ? String(jumlah) : '' } });
    const data = { title: fullName(p), url: url.href };
    if (navigator.share) {
      try { await navigator.share(data); return; }
      catch (err) { if (err.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(data.url); toast('Tautan produk disalin.'); }
    catch { toast('Tautan tidak bisa disalin di browser ini.', 'error'); }
  }
  async function bagikanGambar() {
    const a = byId(state.compare.a), b = byId(state.compare.b);
    if (!a || !b || !window.PGBagikan) return toast('Pilih dua produk dulu.', 'error');
    try {
      const tanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
      const isi = PGBagikan.isiPerbandingan(a, b, fokusBandingkan(), N, (v, k) => val(v, k), tanggal);
      try { await document.fonts?.ready; } catch { /* abaikan */ }
      const kanvas = gambarPerbandingan(isi);
      const blob = await new Promise((res, rej) => kanvas.toBlob(x => (x ? res(x) : rej(new Error('Gambar gagal dibuat.'))), 'image/png'));
      const nama = PGBagikan.namaBerkas(todayLocal());
      const file = typeof File === 'function' ? new File([blob], nama, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Perbandingan PilahGizi' }); return; }
        catch (err) { if (err && err.name === 'AbortError') return; /* lanjut unduh */ }
      }
      const url = URL.createObjectURL(blob);
      const el = document.createElement('a'); el.href = url; el.download = nama; document.body.appendChild(el); el.click(); el.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('Gambar diunduh.');
    } catch (err) { toast(`Gambar tidak bisa dibuat: ${err.message}`, 'error'); }
  }
  async function bagikanKartu(judul, baris, nama) {
    try {
      const c = document.createElement('canvas'), ctx = c.getContext('2d');
      c.width = PGBagikan.LEBAR;
      const lebar = c.width - 144;
      ctx.font = FONT(500, 35);
      const teks = baris.flatMap(t => PGBagikan.bungkus(t, lebar, s => ctx.measureText(s).width));
      c.height = 256 + teks.length * 52;
      ctx.fillStyle = '#f5f7f3'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#1c4939'; ctx.font = FONT(800, 54); ctx.fillText(judul, 72, 100, lebar);
      ctx.fillStyle = '#22322a'; ctx.font = FONT(500, 35);
      teks.forEach((t, i) => ctx.fillText(t, 72, 182 + i * 52, lebar));
      ctx.fillStyle = '#526257'; ctx.font = FONT(600, 28); ctx.fillText('PilahGizi', 72, c.height - 42);
      const blob = await new Promise((res, rej) => c.toBlob(x => x ? res(x) : rej(new Error('Gambar kosong.')), 'image/png'));
      const file = typeof File === 'function' ? new File([blob], nama, { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: judul }); return; }
        catch (err) { if (err?.name === 'AbortError') return; }
      }
      const url = URL.createObjectURL(blob), el = document.createElement('a');
      el.href = url; el.download = nama; document.body.appendChild(el); el.click(); el.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('Gambar diunduh.');
    } catch { toast('Gambar tidak bisa dibuat.', 'error'); }
  }

  /* ---------- KERANJANG = catatan belanja per tanggal (v0.5.1) ---------- */
  function totalLines(r) {
    return N.KEYS.map(key => `<div class="sum-line ${key === state.focus ? 'hl' : ''}"><span>${META[key].label}</span><strong>${r.totals[key] === null ? 'Tidak lengkap' : val(r.totals[key], key)}</strong></div>${r.totals[key] === null ? `<small class="hint">Tanpa data: ${esc(r.missing[key].join(', '))}</small>` : ''}`).join('');
  }
  function belanjaRow(e) {
    const k = state.focus, ada = byId(e.productId);
    const perKemasan = e.nutrients[k] === null || e.nutrients[k] === undefined ? null : e.nutrients[k] / e.qty;
    const nama = ada ? `<button class="link" data-act="open-product" data-id="${esc(e.productId)}"><strong>${esc(e.productName)}</strong></button>` : `<strong>${esc(e.productName)}</strong> <small class="muted">(tidak ada lagi di katalog)</small>`;
    return `<div class="beli-row"><div class="beli-main">${nama}
        <small>${e.packageSize ? `${fmt(e.packageSize, 0)} ${esc(e.unit || '')}` : 'isi —'} · ${val(perKemasan, k)} ${META[k].label.toLowerCase()}/kemasan${e.habis ? ' · <span class="chip">habis/tidak dipakai</span>' : ''}</small>
        ${e.catatan ? `<small class="beli-note">${esc(e.catatan)}</small>` : ''}
</div>
      <div class="beli-ctrl"><div class="qty"><button data-act="beli-qty" data-id="${esc(e.id)}" data-d="-1" aria-label="Kurangi" ${e.qty <= 1 ? 'disabled' : ''}>${ikon('minus')}</button><span>${e.qty}</span><button data-act="beli-qty" data-id="${esc(e.id)}" data-d="1" aria-label="Tambah">${ikon('plus')}</button></div>
        <label class="beli-tgl">Tanggal beli<input class="input" type="date" data-beli-tgl="${esc(e.id)}" value="${esc(e.date)}"></label>
        <div class="row">${e.habis ? `<button class="text-btn" data-act="beli-habis" data-id="${esc(e.id)}" data-v="0">Batalkan "habis"</button>` : ''}<button class="text-btn danger" data-act="beli-del" data-id="${esc(e.id)}">Hapus</button></div></div></div>`;
  }
  function ringkasanMarkup() {
    const hari = todayLocal(), daftar = belanjaSah();
    const r7 = B.totalRentang(daftar, '7hari', hari), rb = B.totalRentang(daftar, 'bulan', hari);
    const sel = (r, key) => r.totals[key] === null ? 'Tidak lengkap' : val(r.totals[key], key);
    const tgl = iso => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00`));
    const tanpa = Math.max(r7.tanpaTanggal, rb.tanpaTanggal);
    return `<section class="card"><h3>Ringkasan belanja</h3>
      <div class="table-wrap"><table class="table ringkas"><thead><tr><th>Nutrien</th><th>7 hari terakhir<br><small>${tgl(r7.awal)}–${tgl(r7.akhir)}</small></th><th>Bulan ini<br><small>${tgl(rb.awal)}–${tgl(rb.akhir)}</small></th></tr></thead>
      <tbody><tr><th>Kemasan</th><td>${r7.count}</td><td>${rb.count}</td></tr>${N.KEYS.map(key => `<tr class="${key === state.focus ? 'hl' : ''}"><th>${META[key].label}</th><td>${sel(r7, key)}</td><td>${sel(rb, key)}</td></tr>`).join('')}</tbody></table></div>
      ${tanpa ? `<p class="hint warn-text">Termasuk ${tanpa} entri dari keranjang lama yang tanggal belinya tidak diketahui (dicatat pada tanggal pemindahan). Ubah tanggalnya bila ingat.</p>` : ''}
      <p class="hint">Total isi yang dibeli, bukan yang dimakan. "Tidak lengkap" = ada produk yang tidak mencantumkan nutrien itu; tidak dianggap nol.</p></section>`;
  }
  function renderBasket() {
    const d = state.belanjaDate, entries = B.diTanggal(belanjaSah(), d), r = B.total(entries);
    const kl = state.keranjangLama;
    const catatanLama = kl && kl.tidakDipindah && kl.tidakDipindah.length ? `<p class="hint warn-text">${kl.tidakDipindah.length} isi keranjang lama tidak dipindahkan karena produknya tidak ada di katalog: ${esc(kl.tidakDipindah.map(x => x.productId).join(', '))}. Data aslinya tetap tersimpan.</p>` : '';
    const list = entries.length ? entries.map(belanjaRow).join('') : empty('basket', 'Belum ada belanja di tanggal ini', 'Catat belanja dari halaman produk dengan tombol Keranjang.', '<button class="btn primary" data-go="catalog">Buka katalog</button>');
    return `${head('Keranjang', 'Catatan belanja per tanggal: yang kamu beli, bukan yang kamu makan.', `<button class="btn primary" data-go="catalog">${IKON_TAMBAH} Catat belanja</button>`)}
      <div class="date-nav"><button class="icon-btn" data-act="beli-day" data-d="-1" aria-label="Hari sebelumnya">${ikon('left')}</button><input type="date" id="belanja-date" value="${esc(d)}" aria-label="Pilih tanggal belanja"><span>${esc(longDate(d))}</span><button class="icon-btn" data-act="beli-day" data-d="1" aria-label="Hari berikutnya">${ikon('right')}</button><button type="button" class="btn ghost sm hari-ini" data-act="beli-today" ${d === todayLocal() ? 'disabled' : ''}>Hari ini</button></div>
      <div class="grid-2"><section class="card"><h3>${entries.length ? `${r.count} kemasan` : 'Belanja'}</h3>${list}${catatanLama}</section>
      <section class="card"><h3>Total belanja tanggal ini</h3>${totalLines(r)}<p class="hint">Dihitung dari data katalog saat belanja dicatat. Kalau ada produk yang tidak mencantumkan suatu nutrien, totalnya ditandai tidak lengkap, bukan dianggap nol.</p></section></div>
      ${ringkasanMarkup()}`;
  }

  /* ---------- HARIAN ---------- */
  function renderDaily() {
    const d = state.dailyDate;
    const entries = state.consumption.filter(e => e.date === d).sort((x, y) => String(y.createdAt || '').localeCompare(String(x.createdAt || '')));
    const t = N.dailyTotals(entries);
    const tile = key => `<div class="tile ${key === state.focus ? 'hl' : ''}"><small>${META[key].label}</small><strong>${!entries.length ? 'Belum dicatat' : t[key] === null ? 'Tidak lengkap' : val(t[key], key)}</strong>${entries.length && key === 'sugar' ? sendokMarkup(t[key], false, true) : ''}${entries.length ? refBar(key, t[key], 'short') : ''}</div>`;
    const list = entries.length ? entries.map(e => `<div class="entry"><div><strong>${esc(e.productName || 'Produk')}</strong><small>${fmt(e.amount)} ${esc(e.unit)}${e.belanjaId ? ' · dari keranjangku' : ''}</small></div><div class="entry-val"><span>${META[state.focus].label} ${val(e.nutrients?.[state.focus] ?? null, state.focus)}</span><button class="text-btn danger" data-act="del-entry" data-id="${esc(e.id)}">Hapus</button></div></div>`).join('')
      : empty('daily', 'Belum ada catatan', 'Catat makanan atau minuman yang benar-benar kamu konsumsi.', `<button type="button" class="btn primary" data-act="log">${IKON_TAMBAH} Catat yang kumakan</button>`);
    return `${head('Catatan harian', 'Yang benar-benar kamu makan atau minum. Terpisah dari keranjang.', `<button class="btn primary" data-act="log">${IKON_TAMBAH} Catat</button>`)}
      <div class="date-nav"><button class="icon-btn" data-act="day" data-d="-1" aria-label="Hari sebelumnya">${ikon('left')}</button><input type="date" id="daily-date" value="${esc(d)}" aria-label="Pilih tanggal"><span>${esc(longDate(d))}</span><button class="icon-btn" data-act="day" data-d="1" aria-label="Hari berikutnya">${ikon('right')}</button><button type="button" class="btn ghost sm hari-ini" data-act="day-today" ${d === todayLocal() ? 'disabled' : ''}>Hari ini</button></div>
      ${dashboardMarkup(entries)}
      ${kilasMarkup()}
      ${hakAkses().plus ? '<section class="card"><h2>Laporan tanggal terpilih</h2><p>Tanpa nama, tinggi, berat, atau profil. Periksa pratinjau sebelum dibagikan.</p><button class="btn ghost" data-act="harian-cetak">Cetak / Simpan PDF</button></section>' : ''}
      <section class="card"><div class="tiles">${N.KEYS.map(tile).join('')}</div><p class="hint">Bilah gula dan natrium menggunakan rujukan edukasi dewasa (Pedoman Gizi Seimbang, Permenkes 41/2014). Bukan target pribadi.</p></section>
      <section class="card"><h3>${entries.length} catatan</h3>${list}</section>`;
  }
  function cetakHarian() {
    if (!hakAkses().plus) return;
    const semua = state.consumption.filter(e => e.date === state.dailyDate);
    const laporan = document.createElement('section'); laporan.id = 'laporan-cetak';
    laporan.innerHTML = `<h1>PilahGizi · Catatan harian</h1><p>${esc(longDate(state.dailyDate))} · ${semua.length} catatan</p>
      <p>${ruangAktif().demoReviewer ? 'Data contoh. ' : ''}Ringkasan catatan, bukan rekam medis atau total asupan sebenarnya.</p>
      ${semua.length ? `<table class="table"><thead><tr><th scope="col">Produk dan porsi</th><th scope="col">Energi</th><th scope="col">Gula total</th><th scope="col">Natrium</th></tr></thead><tbody>
      ${semua.map(e => `<tr><th scope="row">${esc(e.productName)} · ${fmt(e.amount)} ${esc(e.unit)}</th>${['energy','sugar','sodium'].map(k => `<td>${val(e.nutrients?.[k], k)}</td>`).join('')}</tr>`).join('')}</tbody></table><p>— berarti angka tidak diketahui, bukan nol.</p>` : '<p>Belum ada catatan pada tanggal ini.</p>'}`;
    document.getElementById(laporan.id)?.remove();
    document.body.appendChild(laporan);
    try { window.print(); } finally { laporan.remove(); }
  }
  function bukaCariCepat() {
    if (state.sheet) return;
    state.sheet = { kind: 'cari-cepat', pemicu: document.activeElement };
    sheet.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">Cari cepat</h2><button class="icon-btn" data-close aria-label="Tutup">${ikon('close')}</button></div>
      <label for="cari-cepat-input">Produk, halaman, atau bahan</label><input class="input" type="search" id="cari-cepat-input" autocomplete="off"><div id="hasil-cari-cepat" class="lorong-cari"></div>`;
    hasilCariCepat(''); bukaLembar(); document.getElementById('cari-cepat-input')?.focus();
  }
  function hasilCariCepat(kata) {
    const halaman = [['scan','Scan'],['catalog','Katalog'],['compare','Bandingkan'],['basket','Keranjang'],['daily','Harian'],['settings','Pengaturan'],['tebak-gula','Tebak Gula'],['nutri-level','Kenali Nutri-Level'],['metodologi','Tentang & Metodologi'],['masuk','Masuk'],['profil','Profil'],['paket','Paket']]
      .map(([id, nama]) => ({ id, nama, jenis: 'Halaman' }));
    const produk = state.products.map(p => ({ id: p.id, nama: fullName(p), cari: `${p.brand} ${fullName(p)}`, jenis: 'Produk' }));
    const bahan = KAMUS.ENTRI.filter(x => !x.penghalang).map(e => ({ id: e.id, nama: e.nama_baku, cari: [e.nama_baku, ...e.frasa].join(' '), jenis: 'Kamus', penjelasan: e.penjelasan }));
    const hasil = document.getElementById('hasil-cari-cepat');
    if (!hasil) return;
    const daftar = (kata.trim() ? [produk, halaman, bahan] : [halaman]).flatMap(k => L.cari(k, kata).slice(0, 5));
    hasil.innerHTML = daftar.map(x => x.jenis === 'Kamus' ? `<details><summary>${esc(x.nama)} <small>Kamus</small></summary><p>${esc(x.penjelasan)} <small>Belum ditinjau ahli.</small></p></details>` :
      `<button class="btn ghost" data-cari-jenis="${x.jenis}" data-cari-id="${esc(x.id)}">${esc(x.nama)} <small>${x.jenis}</small></button>`).join('') || '<p>Tidak ada hasil. Coba istilah lain.</p>';
  }
  function kilasMingguan() {
    const akhir = todayLocal(), awal = shiftDate(akhir, -6), r = L.rekap(state.consumption, awal, akhir);
    return { tanggal: `${longDate(awal)} – ${longDate(akhir)}`, r,
      gula: r.gula === null ? 'Belum ada angka gula' : `${fmt(r.gula)} g gula tercatat · ${SDT.hitung(r.gula).teks}`,
      populer: r.teratas.length ? `${r.teratas.length > 1 ? 'Seri: ' : ''}${r.teratas.slice(0, 2).map(x => x.nama).join(', ')}${r.teratas.length > 2 ? ` + ${r.teratas.length - 2} produk lain` : ''}` : 'Belum ada produk',
      tidakLengkap: r.tidakDiketahui ? `${r.tidakDiketahui} catatan belum punya angka gula` : '' };
  }
  function kilasMarkup() {
    const k = kilasMingguan();
    return `<section class="card lorong-kilas"><div class="row between"><div><h2>Kilas Mingguan</h2><p class="muted">${esc(k.tanggal)}</p></div>
      <button class="btn ghost" data-act="kilas-bagikan" ${k.r.hari ? '' : 'disabled'}>Bagikan PNG</button></div>
      <div class="lorong-grid"><div class="lorong-angka"><strong>${esc(k.gula)}</strong>${k.tidakLengkap ? `<span>${esc(k.tidakLengkap)}</span>` : ''}</div><div class="lorong-angka"><strong>${k.r.hari} dari 7 hari</strong><span>memiliki catatan</span></div><div class="lorong-angka"><strong>${esc(k.populer)}</strong><span>paling sering dicatat</span></div></div>
      <p class="hint">Hanya catatan yang tersedia. Hari tanpa catatan tidak dianggap nol konsumsi.</p></section>`;
  }
  function grafik(data, judul, satuan) {
    const values = data.map(e => e.nilai).filter(Number.isFinite);
    const lo = Math.min(...values), hi = Math.max(...values), rentang = hi - lo;
    const awal = Date.parse(data[0]?.tanggal), rentangWaktu = Date.parse(data.at(-1)?.tanggal) - awal;
    const pts = data.map(e => Number.isFinite(e.nilai) ?
      [rentangWaktu ? 12 + (Date.parse(e.tanggal) - awal) * 336 / rentangWaktu : 180, rentang ? 96 - (e.nilai - lo) * 76 / rentang : 58] : null);
    return `<figure class="pg-chart"><figcaption>${esc(judul)} (${esc(satuan)})</figcaption>
      ${values.length >= 2 ? `<svg viewBox="0 0 360 110" preserveAspectRatio="none" aria-hidden="true"><path class="pg-gridline" d="M12 20h336M12 58h336M12 96h336"/>
      ${pts.map((p, i) => p && i && pts[i-1] ? `<path d="M${pts[i-1].join(' ')}L${p.join(' ')}"/>` : '').join('')}
      ${pts.map(p => p ? `<path class="pg-point" d="M${p.join(' ')}h0"/>` : '').join('')}</svg>
      <p class="pg-axis"><span>${esc(data[0].tanggal)}</span><span>${esc(data.at(-1).tanggal)}</span></p>${pts.includes(null) ? `<p class="hint">${data.at(-1).nilai === null ? `${esc(longDate(data.at(-1).tanggal))}: ${data.at(-1).ada ? 'ada catatan, tetapi tanpa angka' : 'belum ada catatan'}. ` : ''}Garis tidak menyambung melewati tanggal tanpa angka. Rinciannya ada di data grafik.</p>` : ''}` : `<p class="pg-trend-empty">${ikon('daily')} ${values.length ? 'Baru ada satu tanggal dengan angka. Tambahkan catatan di tanggal lain untuk melihat tren.' : 'Belum ada angka pada rentang ini. Tren muncul setelah ada angka pada dua tanggal.'}</p>`}
      ${data.length ? `<details><summary>Lihat data grafik</summary><table class="table"><thead><tr><th scope="col">Tanggal</th><th scope="col">Nilai</th></tr></thead><tbody>
      ${data.map(e => `<tr><th scope="row">${esc(e.tanggal)}</th><td>${e.nilai === null ? (e.ada ? 'Data tidak lengkap' : 'Belum dicatat') : `${fmt(e.nilai)} ${esc(satuan)}${e.lengkap ? '' : ' (subtotal)'}`}</td></tr>`).join('')}</tbody></table></details>` : ''}</figure>`;
  }
  function dashboardMarkup(entries) {
    const r = ruangAktif(), grup = A.cari(r.kelompokAkg), akses = hakAkses();
    const hari = Math.min(hariTren, akses.hari), hariDicatat = new Set(state.consumption.map(e => e.date)).size;
    const unitAcuan = key => key === 'energy' ? 'kkal' : 'g';
    const k = nutrienTren || state.focus;
    const meta = key => META[key] || { label: A.NUTRIEN[key], unit: unitAcuan(key) };
    return `<section class="pg-dashboard"><div class="row between"><div><h2>Yang kamu catat</h2><p>${profilAktif ? esc(r.nama) : 'Mode tamu'}</p></div>
      ${grup ? '' : `<button class="btn ghost" data-go="${profilAktif ? 'profil' : 'masuk'}">Atur acuan</button>`}</div>
      ${grup ? `<p>Acuan kelompok: ${esc(grup.label)} · <a href="${A.SUMBER}">Permenkes 28/2019</a></p><div class="pg-rings">
      ${Object.entries(grup.nilai).map(([key, nilai]) => {
        const t = H.rekap(entries, key), persen = t.lengkap ? 100 * t.nilai / nilai : null;
        return `<div class="pg-ring ${key === 'energy' ? 'pg-ring-main' : ''}"><div class="pg-ring-dial"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" /><circle class="pg-ring-fill" cx="22" cy="22" r="17" pathLength="100" stroke-dasharray="${Math.min(100, persen ?? 0)} 100" transform="rotate(-90 22 22)" /></svg><span>${persen === null ? '—' : fmt(persen, 0) + '%'}</span></div><div><b>${A.NUTRIEN[key]}</b><span>${t.nilai === null ? (entries.length ? 'Data tidak lengkap' : 'Belum dicatat') : `${fmt(t.nilai)} / ${fmt(nilai)} ${unitAcuan(key)}${persen === null ? ' (subtotal)' : ''}`}</span></div></div>`;
      }).join('')}</div>` : '<p>Pilih acuan kelompok dari profil jika ingin melihat perbandingan. Gula dan natrium tetap tersedia di bawah.</p>'}
      <p class="hint">Ini ringkasan yang kamu catat, bukan kecukupan pangan atau sasaran pribadi.</p>
      ${hariDicatat >= 7 && !r.sembunyikanTonggak ? '<p class="lorong-tonggak">Tonggak: sudah mencatat pada 7 hari berbeda. Hari-harinya tidak perlu berurutan.</p>' : ''}</section>
      <section class="card profil-panel"><div class="row between"><h2>Tren catatan</h2><div class="row"><button class="btn ghost" data-act="tren" data-id="7" aria-pressed="${hari === 7}">7 hari</button>
      ${akses.plus ? `<button class="btn ghost" data-act="tren" data-id="30" aria-pressed="${hari === 30}">30 hari</button>` : '<button class="btn ghost" data-go="paket">30 hari dengan Plus</button>'}</div></div>
      <label class="tren-nutrien">Nutrien pada grafik<select class="input" id="tren-nutrien">${opsiTren.map(key => `<option value="${key}" ${key === k ? 'selected' : ''}>${meta(key).label}</option>`).join('')}</select></label>
      ${grafik(H.tren(state.consumption, state.dailyDate, hari, k), meta(k).label, meta(k).unit)}
      ${akses.laporan ? '<button class="btn ghost" data-act="laporan">Ekspor laporan CSV</button>' : ''}</section>`;
  }

  /* ---------- SHEET: catat konsumsi ---------- */
  function openLogSheet(productId, pemicu) {
    const p = byId(productId) || byId(state.productId) || state.products[0];
    if (!p) return toast('Katalog kosong.', 'error');
    const amount = state.page === 'product' && p.id === state.productId ? portionAmount(p) : Number(p.servingSize);
    state.sheet = { kind: 'log', pemicu, sumber: 'katalog', hari: 14, belanjaId: null, productId: p.id, amount: amount || Number(p.servingSize), date: state.page === 'daily' ? state.dailyDate : todayLocal(), lockProduct: state.page === 'product' };
    renderSheet(); bukaLembar();
    sheet.querySelector('#log-amount')?.focus();
  }
  /** Entri belanja yang dipilih di tab "Dari keranjangku" (null bila tidak ada). */
  function belanjaSheet() { const s = state.sheet; return s && s.belanjaId ? belanjaSah().find(e => e.id === s.belanjaId) || null : null; }
  /** Produk untuk lembar catat: snapshot entri belanja bila dipilih dari keranjang, selain itu katalog. */
  function produkSheet() { const e = belanjaSheet(); return e ? e.catalogSnapshot : byId(state.sheet.productId); }
  function sisaTeks(r) {
    if (!r.ok) return `Sisa (perkiraan): — <small class="muted">${r.alasan === 'isi_tidak_diketahui' ? 'isi bersih tidak diketahui' : 'ada catatan dengan satuan berbeda'}</small>`;
    return `Sisa (perkiraan): <b>${fmt(r.sisa)} ${esc(r.satuan)}</b> dari ${fmt(r.isi)} ${esc(r.satuan)}${r.lebih ? `<br><small class="warn-text">Yang dicatat (${fmt(r.terpakai)} ${esc(r.satuan)}) melebihi isi yang dibeli; sisa ditulis 0.</small>` : ''}`;
  }
  function keranjangkuMarkup(s) {
    const daftar = B.keranjangku(state.belanja, state.consumption, todayLocal(), s.hari);
    const pilihHari = `<div class="row between"><span class="muted">Belanja ${s.hari} hari terakhir</span>${seg('sheet-hari', [['14', '14 hari'], ['30', '30 hari']], String(s.hari))}</div>`;
    if (!daftar.length) return `${pilihHari}${empty('basket', 'Belum ada belanja', `Tidak ada belanja yang belum habis dalam ${s.hari} hari terakhir. Catat belanja dari halaman produk (tombol Keranjang).`, '<button type="button" class="btn primary" data-seg="sheet-sumber" data-value="katalog">Pilih dari katalog</button>')}`;
    return `${pilihHari}<div class="pick-list">${daftar.map(({ entri: e, sisa }) => `<div class="kk-row">
        <div class="kk-main"><strong>${esc(e.productName)}</strong><small>${e.qty} kemasan · dibeli ${esc(longDate(e.date))}${e.tanggalTidakDiketahui ? ' (tanggal tidak diketahui)' : ''}</small><small>${sisaTeks(sisa)}</small></div>
        <div class="kk-act"><button type="button" class="btn sm primary" data-pilih-beli="${esc(e.id)}">Pilih</button><button type="button" class="text-btn" data-habis-beli="${esc(e.id)}">Habis/tidak dipakai</button></div></div>`).join('')}</div>
      <p class="hint">Sisa = isi yang dibeli − yang sudah dicatat dari belanja itu. Ini perkiraan; yang dibagi atau terbuang tidak tercatat.</p>`;
  }
  /* ---------- SHEET: konfirmasi (v0.5.2, pengganti confirm() bawaan browser) ----------
     Mengembalikan Promise<boolean>. Ditutup dengan Batal, ×, Esc, ketuk latar, atau tombol back = false. */
  function konfirmasi({ judul, teks = '', ya = 'Lanjutkan', bahaya = false }) {
    return new Promise(selesai => {
      if (state.sheet) closeSheet({ tanpaRiwayat: true });
      state.sheet = { kind: 'konfirmasi', judul, teks, ya, bahaya, selesai };
      renderSheet(); bukaLembar();
      setTimeout(() => sheet.querySelector('[data-konfirmasi="tidak"]')?.focus(), 50);
    });
  }
  function renderKonfirmasi() {
    const s = state.sheet;
    sheet.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">${esc(s.judul)}</h2><button class="icon-btn" data-close aria-label="Tutup">${ikon('close')}</button></div>
      ${s.teks ? `<p class="muted">${esc(s.teks)}</p>` : ''}
      <div class="row end konfirmasi-aksi"><button type="button" class="btn ghost" data-konfirmasi="tidak">Batal</button><button type="button" class="btn ${s.bahaya ? 'danger-solid' : 'primary'}" data-konfirmasi="ya">${esc(s.ya)}</button></div>`;
  }
  function renderSheet() {
    const s = state.sheet; if (!s) return;
    if (s.kind === 'konfirmasi') return renderKonfirmasi();
    if (s.kind === 'laporan') {
      sheet.innerHTML = `<h2 id="sheet-title">Ekspor laporan CSV</h2><p>Laporan tidak menyertakan nama, usia, tinggi, atau berat.</p>
        <form class="pg-form"><label>Tanggal awal<input class="input" name="awal" type="date" value="${shiftDate(state.dailyDate, -6)}" required></label>
        <label>Tanggal akhir<input class="input" name="akhir" type="date" value="${state.dailyDate}" required></label>
        <button class="btn primary">Unduh CSV</button><button class="btn ghost" type="button" data-close>Batal</button></form>`;
      sheetBackdrop.hidden = false;
      return;
    }
    if (s.kind === 'qris') {
      sheet.innerHTML = `<h2 id="sheet-title">Coba Plus dengan QRIS tiruan</h2><p class="pg-simulasi">SIMULASI — tidak ada pembayaran sungguhan</p>
      <div class="pg-qr" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M18 35V18H35m30 0h17v17m0 30v17H65m-30 0H18V65M38 50h24M50 38v24"/></svg><b>DEMO</b></div>
      <p>${paketTahunan ? 'Rp150.000/tahun' : 'Rp15.000/bulan'} adalah harga contoh. Ilustrasi ini tidak bisa dipindai.</p>
      <div class="row"><button class="btn ghost" data-close>Batal</button><button class="btn primary" data-plus-aktif>${profilAktif ? 'Aktifkan Plus demo' : 'Pilih profil untuk aktivasi'}</button></div>`;
      sheetBackdrop.hidden = false;
      return;
    }
    if (s.kind === 'belanja') return renderBelanjaSheet();
    const tabs = seg('sheet-sumber', [['katalog', 'Dari katalog'], ['keranjang', 'Dari keranjangku']], s.sumber);
    if (s.sumber === 'keranjang' && !belanjaSheet()) {
      sheet.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">Catat yang kumakan</h2><button class="icon-btn" data-close aria-label="Tutup">${ikon('close')}</button></div>${tabs}${keranjangkuMarkup(s)}`;
      return;
    }
    const e = s.sumber === 'keranjang' ? belanjaSheet() : null;
    const p = produkSheet(), u = unit(p), k = state.focus;
    const quick = [['½ sajian', p.servingSize / 2], ['1 sajian', p.servingSize], ['½ kemasan', p.packageSize / 2], ['1 kemasan', p.packageSize]];
    const preview = s.amount > 0 ? N.KEYS.filter(key => N.forAmount(p, key, s.amount) !== null).slice(0, 6).map(key => `<span class="chip ${key === k ? 'strong' : ''}">${META[key].label}: ${val(N.forAmount(p, key, s.amount), key)}</span>`).join('') : '';
    const kepala = e ? `<div class="kk-chosen"><p><strong>${esc(e.productName)}</strong> <span class="muted">· dari belanja ${esc(longDate(e.date))}</span></p><p class="muted">${sisaTeks(B.sisa(e, state.consumption))}</p><button type="button" class="text-btn" data-ganti-beli>Ganti barang</button></div>` : '';
    sheet.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">Catat yang kumakan</h2><button class="icon-btn" data-close aria-label="Tutup">${ikon('close')}</button></div>${tabs}
      <form id="log-form">
        ${e ? kepala : s.lockProduct ? `<p><strong>${esc(fullName(p))}</strong> <span class="muted">· ${fmt(p.packageSize, 0)} ${esc(u)}</span></p>` : `<label for="log-product">Produk</label><select class="input" id="log-product">${state.products.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(fullName(x))} · ${fmt(x.packageSize, 0)} ${esc(unit(x))}</option>`).join('')}</select>`}
        <label>Jumlah</label><div class="chips">${quick.map(([l, v]) => `<button type="button" class="chip btn-chip ${Math.abs(v - s.amount) < 1e-9 ? 'on' : ''}" data-amount="${v}">${l}</button>`).join('')}</div>
        <div class="custom-amount"><input class="input" id="log-amount" inputmode="decimal" value="${esc(fmt(s.amount, 2).replace(/\./g, ''))}" aria-label="Jumlah dalam ${esc(u)}" required><span>${esc(u)}</span></div>
        <div class="chips preview">${preview}</div>
        <label for="log-date">Tanggal</label><input class="input" type="date" id="log-date" value="${esc(s.date)}" required>
        <div class="row end"><button type="button" class="btn ghost" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>
      </form>`;
  }
  /** Tampilkan lembar dan beri entri riwayat sendiri, agar tombol back browser menutup lembar. */
  function bukaLembar() {
    sheetBackdrop.hidden = false;
    document.body.classList.add('lembar-terbuka');   // notifikasi pindah ke atas agar tidak menutupi isi lembar
    if (lembarDiRiwayat) return;
    try {
      simpanEntriKini();
      history.pushState(entriKini({ idx: navIdx + 1, lembar: true }), '');
      if (history.state && history.state.lembar) { navIdx += 1; lembarDiRiwayat = true; }
    } catch { /* tanpa riwayat: lembar tetap bisa ditutup dengan × / Batal / Esc */ }
  }
  /** Tutup lembar. opsi.dariPop: dipanggil karena tombol back (entri lembar sudah hilang).
      opsi.lalu: dijalankan setelah entri lembar dilepas dari riwayat (aman untuk pindah halaman). */
  function closeSheet(opsi = {}) {
    const s = state.sheet;
    state.sheet = null; sheetBackdrop.hidden = true; sheet.innerHTML = '';
    document.body.classList.remove('lembar-terbuka');
    const selesai = () => {
      if (s?.kind === 'konfirmasi' && typeof s.selesai === 'function') s.selesai(!!opsi.ya);
      if (opsi.lalu) opsi.lalu();
      if (s?.pemicu && !state.sheet) {
        const tujuan = s.pemicu.isConnected ? s.pemicu : page.querySelector('[data-act="log"]');
        tujuan?.focus();
      }
    };
    const adaEntri = lembarDiRiwayat; lembarDiRiwayat = false;
    if (adaEntri && !opsi.dariPop) navIdx = Math.max(0, navIdx - 1);
    if (adaEntri && !opsi.dariPop && !opsi.tanpaRiwayat && typeof history.back === 'function') {
      abaikanPop += 1; setelahPop = selesai; history.back();
      return;
    }
    selesai();
  }
  /* ---------- SHEET: catat belanja (v0.5.1) ---------- */
  function openBelanjaSheet(productId) {
    const p = byId(productId); if (!p) return;
    state.sheet = { kind: 'belanja', productId: p.id, qty: 1, date: todayLocal() };
    renderSheet(); bukaLembar();
  }
  function renderBelanjaSheet() {
    const s = state.sheet, p = byId(s.productId), k = state.focus;
    const pk = N.perPackage(p, k);
    sheet.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">Catat belanja</h2><button class="icon-btn" data-close aria-label="Tutup">${ikon('close')}</button></div>
      <form id="beli-form">
        <p><strong>${esc(fullName(p))}</strong> <span class="muted">· ${fmt(p.packageSize, 0)} ${esc(unit(p))}</span></p>
        <label>Jumlah kemasan</label>
        <div class="qty big"><button type="button" data-beli-d="-1" aria-label="Kurangi" ${s.qty <= 1 ? 'disabled' : ''}>${ikon('minus')}</button><span id="beli-qty">${s.qty}</span><button type="button" data-beli-d="1" aria-label="Tambah">${ikon('plus')}</button></div>
        <p class="muted">${META[k].label}: ${pk === null ? '—' : `${val(pk * s.qty, k)} untuk ${s.qty} kemasan`}</p>
        <label for="beli-date">Tanggal beli</label><input class="input" type="date" id="beli-date" value="${esc(s.date)}" required>
        <p class="hint">Ini catatan belanja, terpisah dari catatan makan harian.</p>
        <div class="row end"><button type="button" class="btn ghost" data-close>Batal</button><button class="btn primary" type="submit">Simpan</button></div>
      </form>`;
  }

  /* ---------- MODE PENELITI: galeri referensi & evaluasi ---------- */
  function pct(v) { return v === null || v === undefined ? '—' : `${fmt(v * 100, 1)}%`; }
  function rcSvg(cv) {
    const pts = R.riskCoverage(cv); if (pts.length < 2) return '';
    const maxRisk = Math.max(0.05, ...pts.map(p => p.risk));
    const path = pts.map(p => `${(p.coverage * 300).toFixed(1)},${(120 - p.risk / maxRisk * 110).toFixed(1)}`).join(' ');
    return `<figure class="rc"><svg viewBox="-34 -6 344 150" role="img" aria-label="Kurva risk-coverage"><line x1="0" y1="120" x2="300" y2="120" class="ax"/><line x1="0" y1="10" x2="0" y2="120" class="ax"/>
      <polyline points="0,120 ${path}" class="ln"/><text x="-4" y="14" text-anchor="end">${fmt(maxRisk * 100, 0)}%</text><text x="-4" y="122" text-anchor="end">0%</text><text x="150" y="138" text-anchor="middle">cakupan (prediksi diterima) →</text></svg>
      <figcaption>Kurva risk–coverage: makin ke kanan, makin banyak prediksi diterima; tinggi garis = proporsi salah di antaranya.</figcaption></figure>`;
  }
  function evalMarkup(g) {
    const rs = state.research, cv = rs.cv;
    if (!cv) return '<p class="muted">Belum dijalankan. Butuh minimal 2 produk; idealnya ≥ 3 kemasan fisik per produk dan foto produk di luar katalog.</p>';
    const strat = Object.values(cv.strategies).reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {});
    const stratText = [['unit', 'per kemasan fisik'], ['session', 'per sesi'], ['image', 'per foto (optimistis)']].filter(([k]) => strat[k]).map(([k, l]) => `${strat[k]} produk ${l}`).join(', ');
    const cur = R.operatingPoint(cv, g.thresholds.tau, g.thresholds.margin);
    const errors = cv.known.filter(k => k.top1 !== k.truth).slice(0, 8).map(k => `<li>${esc(byId(k.truth)?.name || k.truth)} → terbaca <b>${esc(byId(k.top1)?.name || k.top1)}</b> (${fmt(k.s1, 2)})</li>`).join('');
    const s = rs.suggestion;
    const sug = !s ? '' : s.ok
      ? `<div class="ml-box ok"><b>Saran: τ = ${fmt(s.best.tau, 2)}, margin = ${fmt(s.best.margin, 2)}</b><br>Cakupan ${pct(s.best.coverage)} · salah di antara yang diterima ${pct(s.best.errorAmongAccepted)} · produk asing diterima ${pct(s.best.unknownFalseAccept)}
         <div class="row" style="margin-top:8px"><button class="btn sm primary" data-act="g-apply">Pakai ambang ini</button></div></div>${s.warnings.map(w => `<p class="hint warn-text">${esc(w)}</p>`).join('')}`
      : `<div class="ml-box warn">${esc(s.message)}</div>`;
    return `<div class="stats"><div><small>Foto dievaluasi</small><strong>${cv.n}</strong></div><div><small>Top-1</small><strong>${pct(cv.top1)}</strong></div><div><small>Top-3</small><strong>${pct(cv.top3)}</strong></div><div><small>Foto produk asing</small><strong>${cv.nUnknown}</strong></div></div>
      <p class="hint">Pemisahan: ${esc(stratText)}. Foto uji tidak pernah dibandingkan dengan foto dari kemasan/sesi yang sama.</p>
      <h4>Ambang saat ini (τ ${fmt(g.thresholds.tau, 2)}, margin ${fmt(g.thresholds.margin, 2)})</h4>
      <p>Diterima ${pct(cur.coverage)} · salah di antara yang diterima ${pct(cur.errorAmongAccepted)} (${cur.wrongAccepted}) · produk asing diterima ${pct(cur.unknownFalseAccept)}</p>
      ${sug}${rcSvg(cv)}${errors ? `<h4>Contoh salah kenali (top-1)</h4><ul class="errs">${errors}</ul>` : ''}`;
  }
  function renderResearch() {
    const rs = state.research, g = state.gallery.local || R.emptyGallery(), ag = activeGallery();
    if (!byId(rs.productId)) rs.productId = state.products[0]?.id || '';
    const sum = R.gallerySummary(g);
    const rows = state.products.map(p => {
      const s = sum[p.id], th = g.references.filter(r => r.productId === p.id).slice(-5).map(r => r.thumb ? `<img src="${r.thumb}" alt="">` : '').join('');
      return `<tr><th>${esc(fullName(p))}<br><small>${fmt(p.packageSize, 0)} ${esc(unit(p))}</small></th><td>${s?.count || 0}</td><td>${s?.units || 0}</td><td>${s?.sessions || 0}</td><td class="thumbs">${th}</td><td>${s ? `<button class="text-btn danger" data-act="g-del-product" data-id="${esc(p.id)}">Hapus</button>` : ''}</td></tr>`;
    }).join('');
    const orphan = [...new Set(g.references.map(r => r.productId))].filter(id => !byId(id));
    const t = rs.lastTiming, sh = state.gallery.shipped;
    return `${head('Mode peneliti', 'Kelola foto referensi, ukur kinerja pengenalan, dan ekspor galeri untuk dirilis. Semua diproses di perangkat ini.')}
      <section class="card wizard-referensi" aria-labelledby="wizard-judul">
        <span class="pg-kicker">SARAN OTOMATIS · GALERI LOKAL</span><h2 id="wizard-judul" tabindex="-1">Siapkan foto referensi</h2>
        <p>Pilih produk, cocokkan varian dan ukurannya, lalu tambah foto di bagian pendaftaran. Mulai dengan 5 foto dari sudut dan cahaya berbeda. Ini bukan target validasi model.</p>
        <div class="wizard-produk">${produkBawaan.map(p => {
          const jumlah = sum[p.id]?.count || 0;
          return `<button class="btn ghost" data-act="wizard-pilih" data-id="${esc(p.id)}" ${!byId(p.id) || rs.busy ? 'disabled' : ''}><span>${esc(fullName(p))} · ${fmt(p.packageSize)} ${esc(unit(p))}</span><strong>${jumlah}/5 foto</strong></button>`;
        }).join('')}</div>
        <p class="hint">Untuk dipakai di Scan, centang “Pakai galeri lokal” di bagian Status. Foto referensi tidak dikirim.</p>
      </section>
      ${contohMarkup()}
      <section class="card"><h3>Varian tampilan (uji A/B, v0.8)</h3>
        <p class="muted">Tampilan gula di perangkat ini. Nanti dipakai Mode Uji Pengguna untuk membandingkan dua kelompok.</p>
        ${seg('varian-gula', SDT.VARIAN.map(v => [v, v === 'gram' ? 'Gram saja (bawaan)' : 'Gram + sendok teh']), state.varian.gula)}
        <p class="hint">Asumsi ${esc(SDT.ASUMSI)}; dibulatkan ke ½ sendok; nilai "&lt;" ditulis "&lt; … sdt".</p></section>
      <section class="card"><h3>Status</h3>
        <p>Galeri yang dipakai scan: <b>${ag ? (ag.source === 'lokal' ? 'lokal (perangkat ini)' : 'bawaan (models/gallery.json)') : 'tidak ada'}</b>${ag ? ` · ${ag.g.references.length} foto · τ ${fmt(ag.g.thresholds.tau, 2)} · margin ${fmt(ag.g.thresholds.margin, 2)}` : ''}</p>
        <p class="muted">Galeri bawaan: ${sh ? `${sh.references.length} foto, ${Object.keys(R.gallerySummary(sh)).length} produk${sh.thresholds.calibration?.note ? ` · ${esc(sh.thresholds.calibration.note)}` : ''}` : esc(state.gallery.shippedNote || 'memuat…')}</p>
        <label class="check"><input type="checkbox" id="g-uselocal" ${state.gallery.useLocal ? 'checked' : ''}> Pakai galeri lokal untuk scan di perangkat ini (bila berisi)</label>
        <p class="muted">Model: MobileNetV3-Small (ImageNet, timm) → vektor 1024 · ${PGVision.isLoaded() ? 'termuat' : 'belum dimuat'}${t ? ` · terakhir: praproses ${fmt(t.preprocessMs, 0)} ms, inferensi ${fmt(t.inferenceMs, 0)} ms` : ''}</p></section>

      <section class="card"><h3>1. Daftarkan foto referensi</h3>
        <p class="muted">Foto bagian depan produk dari berbagai sudut, jarak, dan cahaya. Gunakan beberapa kemasan fisik berbeda dan catat ID-nya, agar evaluasi tidak bocor.</p>
        <div class="form-grid tight">
          <label class="full">Produk<select class="input" id="r-product">${state.products.map(p => `<option value="${esc(p.id)}" ${p.id === rs.productId ? 'selected' : ''}>${esc(fullName(p))} · ${fmt(p.packageSize, 0)} ${esc(unit(p))}</option>`).join('')}</select></label>
          <label>ID kemasan fisik<input class="input" id="r-unit" value="${esc(rs.unitId)}" placeholder="kemasan-1"></label>
          <label>ID sesi foto<input class="input" id="r-session" value="${esc(rs.sessionId)}"></label>
        </div>
        <input type="file" id="enroll-input" accept="image/jpeg,image/png,image/webp" multiple hidden>
        <input type="file" id="enroll-camera" accept="image/*" capture="environment" hidden>
        <input type="file" id="unknown-input" accept="image/jpeg,image/png,image/webp" multiple hidden>
        <div class="row"><button class="btn primary" data-act="g-camera" ${rs.busy ? 'disabled' : ''}>${ikon('scan')} Ambil foto referensi</button>
          <button class="btn ghost" data-act="g-enroll" ${rs.busy ? 'disabled' : ''}>${IKON_TAMBAH} Tambah foto produk ini</button>
          <button class="btn ghost" data-act="g-unknown" ${rs.busy ? 'disabled' : ''}>${IKON_TAMBAH} Foto produk di luar katalog (${g.unknowns.length})</button>
          ${g.unknowns.length ? '<button class="text-btn danger" data-act="g-clear-unknown">Hapus foto luar katalog</button>' : ''}</div>
        ${rs.progress ? `<div class="ml-box busy"><span class="spinner" aria-hidden="true"></span>${esc(rs.progress)}</div>` : ''}
        <div class="table-wrap" tabindex="0" role="region" aria-label="Ringkasan foto referensi"><table class="table gtable"><thead><tr><th>Produk</th><th>Foto</th><th>Kemasan</th><th>Sesi</th><th>Contoh</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        ${orphan.length ? `<p class="hint warn-text">Ada foto untuk produk yang tidak ada di katalog: ${esc(orphan.join(', '))}. Foto ini diabaikan saat scan.</p>` : ''}
        <p class="hint">Target awal per produk: ≥ 20 foto dari ≥ 3 kemasan fisik. Foto disimpan sebagai vektor + gambar kecil 96 px, bukan foto asli.</p></section>

      <section class="card"><h3>2. Evaluasi & kalibrasi ambang</h3>
        <div class="row"><button class="btn primary" data-act="g-eval" ${g.references.length ? '' : 'disabled'}>Jalankan evaluasi</button></div>
        ${evalMarkup(g)}
        <p class="hint">Ambang dipilih dari data ini (validasi). Untuk laporan penelitian, ukur ulang pada set uji terpisah yang tidak dipakai memilih ambang.</p></section>

      <section class="card"><h3>3. Rilis galeri</h3>
        <p class="muted">Ekspor menghasilkan <code>gallery.json</code>. Simpan di folder <code>models/</code> proyek lalu deploy, agar semua pengguna memakai galeri ini.</p>
        <input type="file" id="gallery-import" accept="application/json,.json" hidden>
        <div class="row"><button class="btn primary" data-act="g-export" ${g.references.length ? '' : 'disabled'}>${ikon('downfile')} Ekspor gallery.json</button>
          <button class="btn ghost" data-act="g-import">${ikon('upfile')} Impor galeri</button>
          ${sh?.references.length ? '<button class="btn ghost" data-act="g-from-shipped">Salin galeri bawaan ke lokal</button>' : ''}
          <button class="btn ghost danger" data-act="g-clear" ${state.gallery.local ? '' : 'disabled'}>Hapus galeri lokal</button></div></section>`;
  }
  async function enrollFiles(files, kind) {
    const list = [...(files || [])].filter(f => /^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= 15 * 1024 * 1024);
    if (!list.length) return toast('Pilih foto JPG, PNG, atau WEBP (maks. 15 MB).', 'error');
    const rs = state.research;
    if (kind !== 'unknown' && !byId(rs.productId)) return toast('Pilih produk dulu.', 'error');
    rs.busy = true;
    if (!state.gallery.local) state.gallery.local = { ...R.emptyGallery(), references: [], unknowns: [] };
    const g = state.gallery.local; let ok = 0, failed = 0;
    for (const f of list) {
      rs.progress = `${ok + failed === 0 ? 'Memuat model & memproses' : 'Memproses'} foto ${ok + failed + 1}/${list.length}…`; render();
      try {
        const { vector, thumb, timing } = await PGVision.embed(f, { thumbSize: 96 });
        const v = R.encodeVector(vector);
        const entry = { v, vec: R.decodeVector(v), thumb, unitId: rs.unitId.trim() || 'kemasan-1', sessionId: rs.sessionId.trim() || todayLocal(), file: f.name.slice(0, 80), addedAt: new Date().toISOString() };
        if (kind === 'unknown') g.unknowns.push(entry); else g.references.push({ productId: rs.productId, ...entry });
        rs.lastTiming = timing; ok++;
      } catch { failed++; }
    }
    g.createdAt = new Date().toISOString();
    rs.busy = false; rs.progress = ''; rs.cv = null; rs.suggestion = null;
    saveLocalGallery(); render();
    toast(`${ok} foto ditambahkan${failed ? `, ${failed} gagal` : ''}.`, failed ? 'error' : '');
  }
  function runEval() {
    const g = state.gallery.local; if (!g?.references.length) return;
    const refs = g.references.filter(r => byId(r.productId));
    if (new Set(refs.map(r => r.productId)).size < 2) return toast('Evaluasi butuh foto dari minimal 2 produk.', 'error');
    state.research.cv = R.crossValidate(refs, g.unknowns);
    state.research.suggestion = R.suggestThresholds(state.research.cv);
    render();
  }
  function applySuggestion() {
    const s = state.research.suggestion, cv = state.research.cv, g = state.gallery.local;
    if (!s?.ok || !g) return;
    g.thresholds = { tau: s.best.tau, margin: s.best.margin, calibration: { at: new Date().toISOString(), n: cv.n, nUnknown: cv.nUnknown, coverage: s.best.coverage, errorAmongAccepted: s.best.errorAmongAccepted, unknownFalseAccept: s.best.unknownFalseAccept, strategies: cv.strategies, note: `dikalibrasi pada ${cv.n} foto + ${cv.nUnknown} foto luar katalog` } };
    saveLocalGallery(); render(); toast('Ambang diperbarui untuk galeri lokal.');
  }
  function exportGallery() {
    const g = state.gallery.local; if (!g) return;
    const data = R.serializeGallery(g);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'gallery.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('gallery.json dibuat. Simpan ke folder models/ lalu deploy.');
  }
  async function importGallery(file) {
    if (!file) return;
    try {
      const g = R.parseGallery(JSON.parse(await file.text()), { productIds: state.products.map(p => p.id) });
      if (state.gallery.local?.references.length && !(await konfirmasi({ judul: 'Ganti galeri lokal?', teks: 'Galeri lokal di perangkat ini akan diganti dengan berkas yang diimpor.', ya: 'Ganti galeri', bahaya: true }))) return;
      state.gallery.local = g; state.research.cv = null; state.research.suggestion = null;
      saveLocalGallery(); render();
      toast(`Galeri diimpor: ${g.references.length} foto${g.missingProducts.length ? `, ${g.missingProducts.length} produk tidak ada di katalog` : ''}.`);
    } catch (err) { toast(err.message || 'File galeri tidak valid.', 'error'); }
    finally { document.getElementById('gallery-import').value = ''; }
  }

  /* ---------- PENGATURAN & KELOLA KATALOG ---------- */
  function renderSettings() {
    return `${head('Pengaturan')}
      <section class="card"><h2>Coba dengan data contoh</h2><p class="muted">Mode Reviewer menyiapkan catatan terpisah dan tur singkat tanpa mengubah profil asli.</p><button class="btn ghost" data-act="demo-mulai">Mode Demo Reviewer</button></section>
      <section class="card"><h2>Akses dan offline</h2>
        <label class="check"><input type="checkbox" data-teks-besar ${state.varian.teksBesar ? 'checked' : ''}> Mode teks besar</label>
        <label class="check"><input type="checkbox" data-tonggak ${ruangAktif().sembunyikanTonggak ? '' : 'checked'}> Tampilkan tonggak pencatatan</label>
        <p><strong id="status-offline-pengaturan" class="status-offline">${tandaOffline()}</strong></p>
        <p class="hint">Katalog dan halaman utama tersedia setelah disiapkan. Pengunduhan pertama model foto dan tautan sumber eksternal tetap perlu internet.</p>
        <button class="btn ghost" data-act="instal-app" ${tawaranInstal ? '' : 'hidden'}>Pasang PilahGizi</button>
        <p class="hint">Jika tombol tidak muncul, coba opsi pasang atau tambahkan ke layar utama dari menu browser.</p>
        <button class="btn ghost" data-go="nutri-level">Kenali Nutri-Level</button>
      </section>
      <section class="card"><h3>Nutrien yang disorot</h3><p class="muted">Dipakai di semua halaman untuk angka utama dan pencarian alternatif. Bisa diganti kapan saja.</p>
        ${seg('focus', N.FOCUS_KEYS.map(key => [key, META[key].label]), state.focus)}</section>
      <section class="card"><h3>Gula dalam sendok teh <span class="badge sim">fitur penelitian</span></h3>
        <label class="check"><input type="checkbox" data-sendok ${state.varian.gula === 'gram+sendok' ? 'checked' : ''}> Tampilkan gula juga sebagai sendok teh (${esc(SDT.ASUMSI)})</label>
        <p class="hint">Bawaan: mati. Angka gram tetap jadi acuan; sendok teh dibulatkan ke ½ sendok. Penelitian menunjukkan visual gula bisa membuat orang menaksir gula berlebihan, jadi fitur ini sedang diuji.</p></section>
      ${formKatalogMarkup()}
      <section class="card"><h3>Pengenalan kemasan (ML)</h3><p class="muted">${activeGallery() ? `Aktif · galeri ${activeGallery().source} · ${activeGallery().g.references.length} foto referensi.` : 'Belum aktif: galeri foto referensi kosong.'} Model berjalan di perangkat; foto tidak dikirim ke server.</p>
        <button class="btn ghost" data-go="research">Buka mode peneliti ${ikon('next')}</button></section>
      <section class="card"><h3>Data</h3><p class="muted">Semua data tersimpan di browser ini saja. ${state.products.length} produk · ${state.consumption.length} catatan.</p>
        <div class="row"><button class="btn ghost" data-act="export">${ikon('downfile')} Ekspor JSON</button><button class="btn ghost" data-act="import">${ikon('upfile')} Impor JSON</button><button class="btn ghost danger" data-act="reset">Reset ke katalog bawaan</button></div>
        <p class="hint">Impor menerima array produk, objek dengan <code>products</code>, atau file backup PilahGizi. Impor mengganti katalog yang ada.</p></section>
      <section class="card"><div class="row"><button class="btn ghost" data-go="masuk">Kelola profil</button><button class="btn ghost" data-go="paket">Lihat paket</button><button class="btn ghost" data-go="privasi">Privasi dan data</button></div></section>
      <section class="card"><h3>Tentang angka acuan</h3><p class="muted">Rujukan edukasi dari Pedoman Gizi Seimbang (Permenkes 41/2014): gula total 50 g, natrium 2.000 mg, lemak total 67 g per hari. Bukan target pribadi. Gula total pada label mencakup gula alami.</p>
        <p class="muted">Nutri-Level hanya ditampilkan bila tercetak di label (PerBPOM 10/2026). PilahGizi tidak menghitung Nutri-Level sendiri.</p>
        <a class="btn ghost metode-tautan" href="#metodologi" data-go="metodologi">Tentang &amp; Metodologi</a></section>`;
  }
  /* ---------- FORM KATALOG v2 (v0.5.0) ----------
     Teks label disimpan persis (lapis 1). Komposisi dipecah otomatis menjadi usulan lapis 2 dan ditandai
     usulan_kurator. Validator skema & cek konsistensi berjalan langsung di pratinjau. Produk baru selalu
     "belum diverifikasi". */
  const GIZI_FORM = [['energy', 'Energi', 'kkal'], ['fat', 'Lemak total', 'g'], ['satFat', 'Lemak jenuh', 'g'], ['protein', 'Protein', 'g'],
    ['carbs', 'Karbohidrat total', 'g'], ['sugar', 'Gula total', 'g'], ['fiber', 'Serat pangan', 'g'], ['sodium', 'Natrium', 'mg']];
  const JENIS_LABEL = { bahan: 'bahan', majemuk: 'campuran', komponen: 'komponen', BTP: 'BTP', BTP_kelompok: 'kelompok BTP' };
  function formKatalogMarkup() {
    return `<details class="card fold" id="form-katalog"><summary>Tambah produk ke katalog${ikon('down')}</summary>
        <form id="product-form" class="form-grid" novalidate>
          <p class="full muted">Salin teks <b>persis seperti di label</b>, termasuk huruf besar dan salah ketik. Kosongkan bila tidak ada di label (jangan isi 0).</p>
          <label>Merek<input class="input" id="f-brand" required></label><label>Nama produk<input class="input" id="f-name" required></label>
          <label>Varian (kosongkan bila tidak disebut)<input class="input" id="f-variant" placeholder="Original, rasa…"></label>
          <label>Kategori<select class="input" id="f-category"><option>Minuman</option><option>Makanan</option></select></label>
          <label>Jenis produk untuk Pilihan serupa (opsional)<select class="input" id="f-subkategori"><option value="">Tidak ditentukan</option>${Object.entries(L.JENIS).map(([kategori, jenis]) => `<optgroup label="${kategori}">${Object.entries(jenis).map(([id, nama]) => `<option value="${id}">${nama}</option>`).join('')}</optgroup>`).join('')}</select></label>
          <label>Isi bersih<input class="input" id="f-package-size" inputmode="decimal" placeholder="350"></label>
          <label>Satuan isi<select class="input" id="f-unit"><option value="ml">ml</option><option value="g">g</option></select></label>
          <label>Bahasa label<select class="input" id="f-bahasa"><option value="id">Indonesia</option><option value="en">Inggris</option></select></label>
          <label>Nutri-Level di label<select class="input" id="f-nl"><option value="">Tidak ada / belum dicatat</option><option>A</option><option>B</option><option>C</option><option>D</option></select></label>
          <label class="full">Komposisi (salin dari label)<textarea class="input" id="f-ingredients" rows="3" placeholder="Air, gula, ekstrak teh (2%), pengatur keasaman (asam sitrat)…"></textarea></label>
          <label class="full">Pernyataan alergen di label<input class="input" id="f-alergen" placeholder="Mengandung susu dan kedelai."></label>
          <label class="full">"Dapat mengandung" di label<input class="input" id="f-mungkin"></label>
          <label class="full">Peringatan di label (satu per baris)<textarea class="input" id="f-peringatan" rows="2"></textarea></label>
          <label class="full check"><input type="checkbox" id="f-tanpa-peringatan"> Label sudah dicek dan tidak memuat peringatan</label>
          <h4 class="full form-sub">Informasi nilai gizi (kolom per sajian)</h4>
          <label>Takaran saji<input class="input" id="f-serving-size" inputmode="decimal" placeholder="175"></label>
          <label>Satuan takaran<select class="input" id="f-serving-unit"><option value="">sama dengan isi</option><option value="ml">ml</option><option value="g">g</option></select></label>
          <label>Takaran tertulis (opsional)<input class="input" id="f-serving-text" placeholder="1 botol (175 ml)"></label>
          <label>Sajian per kemasan<input class="input" id="f-servings" inputmode="decimal" placeholder="2"></label>
          <label class="full check"><input type="checkbox" id="f-sekitar"> Label menulis "sekitar" untuk jumlah sajian</label>
          <label>Nilai berlaku untuk<select class="input" id="f-kondisi"><option value="tidak_disebut">Tidak disebut di label</option><option value="sebagaimana_dijual">Produk sebagaimana dijual</option><option value="setelah_disajikan">Setelah disajikan</option></select></label>
          <label>Cara penyajian tertulis<input class="input" id="f-penyajian" placeholder="1 sachet dilarutkan dalam 200 ml air"></label>
          ${GIZI_FORM.map(([k, l, u]) => `<label class="gizi-row">${l} (${u})<span class="gizi-in"><select class="input" id="f-q-${k}" aria-label="Kualifier ${l}"><option value="=">=</option><option value="&lt;">&lt;</option></select><input class="input" id="f-${k}" inputmode="decimal"></span></label>`).join('')}
          <h4 class="full form-sub">Sumber</h4>
          <label>Jenis sumber<select class="input" id="f-sumber-jenis"><option value="foto_kemasan">Foto kemasan</option><option value="situs_produsen">Situs produsen</option><option value="toko_daring">Toko daring</option><option value="openfoodfacts">Open Food Facts</option><option value="artikel">Artikel</option><option value="lainnya">Lainnya</option></select></label>
          <label>Tautan (opsional)<input class="input" id="f-url" placeholder="https://…"></label>
          <label class="full">Catatan sumber<input class="input" id="f-source" placeholder="Mis. foto label, tanggal pemeriksaan"></label>
          <div class="full preview" id="form-preview" aria-live="polite">${pratinjauMarkup()}</div>
          <label class="full check"><input type="checkbox" id="f-confirm"> Produk ini berstatus <b>belum diverifikasi</b> sampai dicocokkan dengan kemasan fisik.</label>
          <div class="full"><button class="btn primary" type="submit">Simpan produk</button></div>
        </form></details>`;
  }
  /** Rakit catatan skema v2 dan jenis pembanding opsional dari form. */
  function rakitDariForm() {
    const g = id => document.getElementById(id)?.value ?? '';
    const cek = id => !!document.getElementById(id)?.checked;
    const teks = id => { const v = g(id).trim(); return v === '' ? null : v; };
    const masalah = [];
    const angkaPositif = (id, label) => { const raw = g(id).trim(); if (raw === '') return null; const n = num(raw); if (!(n > 0)) { masalah.push(`${label} harus angka lebih dari 0.`); return null; } return n; };
    const hari = todayLocal();
    const u = g('f-unit'), isi = angkaPositif('f-package-size', 'Isi bersih');
    const ts = angkaPositif('f-serving-size', 'Takaran saji'), tsU = g('f-serving-unit') || u;
    const spk = angkaPositif('f-servings', 'Sajian per kemasan');
    const nilai = {};
    for (const [k, l, sat] of GIZI_FORM) {
      const raw = g(`f-${k}`).trim(); if (raw === '') continue;
      const n = num(raw);
      if (n === null || n < 0) { masalah.push(`Nilai ${l} tidak valid.`); continue; }
      nilai[k] = { nilai: n, satuan: sat, kualifier: g(`f-q-${k}`) === '<' ? '<' : '=' };
    }
    const kompos = teks('f-ingredients');
    const pemecah = kompos && PEMECAH ? PEMECAH.parse(kompos) : { komposisi: null, peringatan: [] };
    const baris = g('f-peringatan').split('\n').map(x => x.trim()).filter(Boolean);
    const jenisSumber = g('f-sumber-jenis') || 'lainnya';
    const adaGizi = Object.keys(nilai).length > 0;
    const rekaman = {
      id: 'user-baru', merek: g('f-brand').trim(), nama: g('f-name').trim(), varian: teks('f-variant'), kategori: g('f-category'),
      isi_bersih: isi !== null ? { nilai: isi, satuan: u } : null,
      lapis1: { bahasa: g('f-bahasa') || 'id', komposisi_tercetak: kompos, pernyataan_alergen: teks('f-alergen'), dapat_mengandung: teks('f-mungkin'),
        peringatan_tercetak: baris.length ? baris : (cek('f-tanpa-peringatan') ? [] : null), nutri_level: g('f-nl') || null },
      lapis2: pemecah.komposisi ? { komposisi: pemecah.komposisi, alergen: null, tag_peringatan: null, usulan_kurator: ['komposisi'] } : null,
      gizi: adaGizi || ts !== null ? [{
        basis: 'per_sajian', kondisi: g('f-kondisi') || 'tidak_disebut', penyajian_tercetak: teks('f-penyajian'),
        takaran_saji: ts !== null ? { nilai: ts, satuan: tsU, tercetak: teks('f-serving-text') } : null,
        sajian_per_kemasan: spk !== null ? { nilai: spk, kira_kira: cek('f-sekitar') } : null,
        nilai
      }] : null,
      sumber: [{ jenis: jenisSumber, url: teks('f-url'), diakses: hari, keterangan: teks('f-source') }],
      verifikasi: { status: 'belum_diverifikasi', oleh: null, tanggal: null, metode: null },
      versi_label: { kode: `form-${hari}`, diamati: hari, catatan: null },
      catatan_kualitas: []
    };
    const jenis = g('f-subkategori');
    const subkategori = L.subkategoriSah(rekaman.kategori, jenis);
    if (jenis && !subkategori) masalah.push('Jenis untuk Pilihan serupa harus sesuai dengan kategori.');
    return { rekaman, masalah, pemecah, subkategori };
  }
  function pohonMarkup(arr) {
    return `<ol class="tree">${arr.map(n => `<li><span class="tree-name">${esc(n.tercetak)}</span> <small class="chip">${esc(JENIS_LABEL[n.jenis] || n.jenis)}</small>${n.persen ? ` <small>${n.persen.kualifier === '>=' ? '≥ ' : ''}${fmt(n.persen.nilai, 3)}%</small>` : ''}${n.ins ? ` <small>INS ${esc(n.ins)}</small>` : ''}${n.kadar ? ` <small>kadar ${esc(n.kadar.tercetak)}</small>` : ''}${n.keterangan_tercetak ? ` <small class="muted">keterangan: ${esc(n.keterangan_tercetak)}</small>` : ''}${n.isi ? pohonMarkup(n.isi) : ''}</li>`).join('')}</ol>`;
  }
  function pratinjauMarkup() {
    if (!document.getElementById('product-form')) return '<p class="muted">Pratinjau muncul saat form diisi.</p>';
    const { rekaman, masalah, pemecah } = rakitDariForm();
    const bagian = [];
    const teks = rekaman.lapis1.komposisi_tercetak;
    if (!teks) bagian.push('<p class="muted">Isi komposisi untuk melihat hasil pemecah.</p>');
    else if (!pemecah.komposisi) bagian.push('<p class="warn-text">Komposisi tidak bisa diurai (kurung tidak seimbang?). Teks tetap disimpan apa adanya.</p>');
    else {
      bagian.push(`<h4>Hasil pemecah (usulan, perlu diperiksa)</h4>${pohonMarkup(pemecah.komposisi)}`);
      if (pemecah.peringatan.length) bagian.push(`<ul class="warn-list">${pemecah.peringatan.map(w => `<li><code>${esc(w.kode)}</code> ${esc(w.pesan)}${w.posisi.akhir > w.posisi.awal ? ` — “${esc(teks.slice(w.posisi.awal, w.posisi.akhir))}”` : ''}</li>`).join('')}</ul>`);
      if (KAMUS) {
        const a = KAMUS.analisis(pemecah.komposisi);
        const per = {};
        for (const t of a.temuan) {
          const kel = t.kelompok ? KAMUS.KELOMPOK[t.kelompok] : `Alergen (usulan): ${t.alergen}`;
          (per[kel] = per[kel] || []).push(`${t.sumber === 'keterangan' ? t.teks_cocok : t.tercetak}${t.ragu ? ' (perlu dicek)' : ''}`);
        }
        const isiKamus = Object.entries(per).map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc([...new Set(v)].join(', '))}</li>`).join('');
        bagian.push(`<h4>Kamus nama lain (belum ditinjau)</h4>${isiKamus ? `<ul class="plain">${isiKamus}</ul>` : '<p class="muted">Tidak ada yang dikenali.</p>'}`);
        if (a.peringatan.some(w => w.kode === 'KATA_TERPECAH')) bagian.push(`<ul class="warn-list">${a.peringatan.filter(w => w.kode === 'KATA_TERPECAH').map(w => `<li>${esc(w.pesan)}</li>`).join('')}</ul>`);
      }
    }
    if (SKEMA) {
      const r = SKEMA.validateProduct(rekaman);
      const galat = r.galat.map(x => `${x.field}: ${x.pesan}`).concat(masalah);
      const per = r.peringatan.filter(x => !/usulan kurator|usulan pemecah/.test(x.pesan));
      bagian.push(`<h4>Pemeriksaan data</h4>${galat.length ? `<ul class="bad-list">${galat.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="ok-text">Tidak ada galat. Bisa disimpan.</p>'}${per.length ? `<ul class="warn-list">${per.map(x => `<li>${esc(x.field)}: ${esc(x.pesan)}</li>`).join('')}</ul>` : ''}`);
    }
    if (KONSIST && rekaman.gizi) {
      const hasil = KONSIST.cekProduk(rekaman).hasil.filter(x => x.tingkat !== 'ok' && x.tingkat !== 'info');
      if (hasil.length) bagian.push(`<h4>Cek konsistensi angka</h4><ul class="${hasil.some(x => x.tingkat === 'galat') ? 'bad-list' : 'warn-list'}">${hasil.map(x => `<li>${esc(x.pesan)}</li>`).join('')}</ul>`);
    }
    return bagian.join('');
  }
  let pratinjauTimer = null;
  function jadwalPratinjau() {
    clearTimeout(pratinjauTimer);
    pratinjauTimer = setTimeout(() => { const el = document.getElementById('form-preview'); if (el) el.innerHTML = pratinjauMarkup(); }, 150);
  }
  function saveProduct() {
    if (!SKEMA || !M) return toast('Modul katalog belum termuat.', 'error');
    if (!document.getElementById('f-confirm')?.checked) return toast('Centang pernyataan status "belum diverifikasi" dulu.', 'error');
    const { rekaman, masalah, subkategori } = rakitDariForm();
    rekaman.id = `user-${Date.now()}`;
    const r = SKEMA.validateProduct(rekaman);
    const el = document.getElementById('form-preview'); if (el) el.innerHTML = pratinjauMarkup();
    if (masalah.length || r.galat.length) return toast(`Belum bisa disimpan: ${masalah.length + r.galat.length} galat. Lihat bagian Pemeriksaan data.`, 'error');
    const tampilan = M.keTampilanV04(rekaman).produk;
    if (subkategori) tampilan.subkategori = subkategori;
    state.katalogV2[rekaman.id] = rekaman;
    state.products.unshift(tampilan); persist();
    toast(N.servingsMismatch(tampilan) ? 'Tersimpan (belum diverifikasi). Jumlah sajian tidak cocok dengan isi ÷ takaran.' : 'Produk tersimpan (belum diverifikasi).');
    go('product', { productId: rekaman.id });
  }
  function validateProduct(p, i, adaV2) {
    const fail = m => { throw new Error(`Produk ke-${i + 1}: ${m}`); };
    if (!p || typeof p !== 'object' || Array.isArray(p)) fail('bukan objek.');
    for (const key of ['id', 'brand', 'name', 'variant']) if (typeof p[key] !== 'string' || !p[key].trim()) fail(`${key} wajib berupa teks.`);
    if (!['Makanan', 'Minuman'].includes(p.category)) fail('kategori harus Makanan atau Minuman.');
    const satuanSah = u => ['g', 'ml'].includes(u);
    if ((!satuanSah(p.packageUnit) && (!adaV2 || p.packageSize != null || p.packageUnit != null)) ||
        (p.servingSize != null ? !satuanSah(p.servingUnit) || (!adaV2 && p.servingUnit !== p.packageUnit) : p.servingUnit != null)) fail('satuan kemasan atau sajian tidak valid.');
    for (const key of ['packageSize', 'servingSize', 'servingsPerPackage']) {
      if ((adaV2 || key !== 'packageSize') && p[key] == null) continue;
      if (!Number.isFinite(Number(p[key])) || !(Number(p[key]) > 0)) fail(`${key} harus lebih dari nol.`);
    }
    if (!adaV2 && Number(p.servingSize) > Number(p.packageSize)) fail('ukuran sajian melebihi isi kemasan.');
    if (!p.nutrients || typeof p.nutrients !== 'object') fail('objek nutrients tidak ada.');
    const nutrients = {};
    for (const k of N.KEYS) {
      const raw = p.nutrients[k];
      if (raw === null || raw === undefined || raw === '') { nutrients[k] = null; continue; }
      const v = Number(raw); if (!Number.isFinite(v) || v < 0) fail(`nilai ${k} harus ≥ 0 atau null.`); nutrients[k] = v;
    }
    const nl = ['A', 'B', 'C', 'D'].includes(p.nutriLevel) ? p.nutriLevel : null;
    const subkategori = L.subkategoriSah(p.category, p.subkategori);
    return { id: p.id.trim(), brand: p.brand.trim(), name: p.name.trim(), variant: p.variant.trim(), category: p.category, packageSize: p.packageSize == null ? null : Number(p.packageSize), packageUnit: p.packageUnit ?? null, servingSize: p.servingSize == null ? null : Number(p.servingSize), servingUnit: p.servingUnit ?? null, servingsPerPackage: p.servingsPerPackage == null ? null : Number(p.servingsPerPackage), nutrients, ingredients: typeof p.ingredients === 'string' ? p.ingredients : '', nutriLevel: nl, sourceNote: typeof p.sourceNote === 'string' ? p.sourceNote : 'Sumber belum dicatat.', status: 'imported', subkategori, ...(typeof p.visualGroup === 'string' && p.visualGroup ? { visualGroup: p.visualGroup } : {}) };
  }
  function catatanSah(daftar) {
    return Array.isArray(daftar) ? daftar.filter(e => e && P.tanggalSah(e.date) && e.nutrients &&
      typeof e.nutrients === 'object' && !Array.isArray(e.nutrients)) : [];
  }
  async function importFile(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const data = Array.isArray(parsed) ? { products: parsed } : parsed;
      if (!data || !Array.isArray(data.products) || !data.products.length) throw new Error('JSON harus berisi daftar produk yang tidak kosong.');
      const products = data.products.map((p, i) => validateProduct(p, i, data.katalog_v2 !== undefined)), ids = new Set();
      for (const p of products) { if (ids.has(p.id)) throw new Error(`ID duplikat: ${p.id}`); ids.add(p.id); }
      const katalog = M.periksaCadangan(products, data.katalog_v2, SKEMA.validateProduct);
      const katalogV2 = katalog ?? Object.fromEntries(products.map(p => [p.id, M.migrasiProdukV04(p, todayLocal())]));
      let profilImpor;
      if (data.profilLokal !== undefined) {
        const p = data.profilLokal;
        const isian = p && P.isian({ ...p, kelompokAkg: A.cari(p.kelompokAkg)?.id });
        if (!isian || !Array.isArray(p.berat)) throw new Error('Profil cadangan tidak valid.');
        let berat = [];
        for (const b of p.berat) {
          if (!b || berat.some(e => e.tanggal === b.tanggal)) throw new Error('Riwayat berat cadangan tidak valid.');
          berat = P.catatBerat(berat, b.tanggal, b.kg, todayLocal());
          if (!berat) throw new Error('Riwayat berat cadangan tidak valid.');
        }
        if (!Array.isArray(data.consumption) || !Array.isArray(data.belanja) ||
          catatanSah(data.consumption).length !== data.consumption.length ||
          B.bersihkan(data.belanja).length !== data.belanja.length) throw new Error('Catatan cadangan tidak valid.');
        profilImpor = { ...P.ruang(), ...isian, berat, consumption: data.consumption, belanja: data.belanja, keranjang_lama: data.keranjang_lama, focus: data.focus };
      }
      const dampak = profilImpor
        ? `Membuat profil baru “${profilImpor.nama}” dengan ${profilImpor.consumption.length} catatan konsumsi, ${profilImpor.belanja.length} catatan belanja, dan ${profilImpor.berat.length} pengukuran berat.`
        : 'Catatan ruang Tamu akan diganti. Profil tersimpan tidak berubah.';
      if (!(await konfirmasi({ judul: `Impor ${products.length} produk?`, teks: `${dampak} Katalog bersama akan diganti. Ekspor dulu bila ingin menyimpan salinannya.`, ya: 'Impor & ganti', bahaya: true }))) return;
      const lama = penyimpanan.data;
      const berikut = { ...lama, katalog: { products, katalog_v2: katalogV2, skema_katalog: 2 } };
      let id = '';
      if (profilImpor) {
        id = idProfil();
        berikut.profil = { ...lama.profil, [id]: { ...profilImpor, skema_belanja: 1, keranjang_lama: profilImpor.keranjang_lama ?? null,
          focus: N.FOCUS_KEYS.includes(profilImpor.focus) ? profilImpor.focus : 'sugar' } };
      } else {
        berikut.tamu = { ...lama.tamu, ...siapkanBelanja(data, products), skema_belanja: 1, consumption: catatanSah(data.consumption),
          focus: N.FOCUS_KEYS.includes(data.focus) ? data.focus : data.profile ? focusFromLegacyProfile(data.profile) : lama.tamu.focus };
      }
      if (!tulisData(berikut)) return;
      penyimpanan.data = berikut;
      state.products = products;
      state.katalogV2 = katalogV2;
      pindahProfil(id, false);
      go(id ? 'profil' : 'catalog');
      if (!id) toast(`${products.length} produk diimpor.`);
    } catch (err) { toast(err.message || 'File tidak dapat dibaca.', 'error'); }
    finally { document.getElementById('import-input').value = ''; }
  }
  function exportData() {
    const products = state.products.map(p => ({ ...p, subkategori: L.subkategori(p) }));
    const data = { application: 'PilahGizi Web', version: VERSION, exportedAt: new Date().toISOString(), products, skema_katalog: 2, katalog_v2: state.katalogV2, skema_belanja: 1, belanja: state.belanja, ...(state.keranjangLama ? { keranjang_lama: state.keranjangLama } : {}), consumption: state.consumption, focus: state.focus };
    if (profilAktif) {
      const { nama, tinggiCm, kelompokAkg, preferensi, kategoriHindari, aktivitas, berat } = ruangAktif();
      Object.assign(data, { profilLokal: { nama, tinggiCm, kelompokAkg, preferensi, kategoriHindari, aktivitas, berat } });
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `pilahgizi-backup-${todayLocal()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast('Backup JSON dibuat.');
  }
  function idProfil() { return crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-'); }
  function nutrienTambahan(p, rekaman = v2Of(p.id)) {
    const tabel = rekaman ? M.keTampilanV04(rekaman).tabelDipakai : null;
    return Object.fromEntries(['fat', 'fiber'].map(key => {
      const n = tabel?.nilai?.[key];
      return [key, n?.kualifier === '=' && n.satuan === 'g' && Number.isFinite(n.nilai) &&
        tabel.takaran_saji?.nilai === p.servingSize && tabel.takaran_saji?.satuan === p.servingUnit ? n.nilai : null];
    }));
  }
  function snapshotGizi(p, rekaman) {
    return { ...p, nutrients: { ...p.nutrients, ...nutrienTambahan(p, rekaman) } };
  }

  /** Ganti satu entri belanja lewat fungsi murni; hasil null = perubahan ditolak. */
  function ubahBelanja(id, fn) {
    const i = state.belanja.findIndex(x => x && x.id === id); if (i < 0) return false;
    const baru = fn(state.belanja[i]);
    if (!baru) { toast('Perubahan tidak valid.', 'error'); return false; }
    state.belanja[i] = baru; persist(); render();
    return true;
  }
  /* ---------- event ---------- */
  document.addEventListener('click', e => {
    const goEl = e.target.closest('[data-go]');
    if (goEl) { e.preventDefault(); return go(goEl.dataset.go); }
    const segEl = e.target.closest('[data-seg]');
    if (segEl && page.contains(segEl)) {
      const v = segEl.dataset.value, name = segEl.dataset.seg;
      if (name === 'focus') {
        if (state.page === 'compare' && state.compare.nutrien) {
          state.compare.nutrien = v;
          simpanEntriKini();
        }
        else { state.focus = v; persist(); }
      }
      else if (name === 'portion') state.portion.mode = v;
      else if (name === 'cat') state.catalog.cat = v;
      else if (name === 'basis') state.compare.basis = v;
      else if (name === 'lorong-nutrien') fokusLorong = v;
      else if (name === 'varian-gula') { state.varian.gula = SDT.varianSah(v); persist(); }
      render();
      if (name === 'portion' && v === 'custom') document.getElementById('custom-amount')?.focus();
      return;
    }
    const pickEl = e.target.closest('[data-pick]');
    if (pickEl && kandidatScan(byId(pickEl.dataset.pick))) {
      const s = scanAktif(); s.selectedId = pickEl.dataset.pick; s.manualPick = true;
      return render();
    }
    const el = e.target.closest('[data-act]'); if (!el || !page.contains(el)) return;
    const act = el.dataset.act, id = el.dataset.id;
    if (act === 'wizard-referensi') { go('research'); return document.getElementById('wizard-judul')?.focus(); }
    if (act === 'wizard-pilih' && byId(id) && !state.research.busy) {
      state.research.productId = id;
      render();
      return document.getElementById('r-product')?.focus();
    }
    if (act === 'bagikan-produk') return bagikanProduk();
    if (act === 'demo-mulai') return mulaiDemo();
    if (act === 'harian-cetak') return cetakHarian();
    if (act === 'demo-reset') return resetDemo();
    if (act === 'demo-lanjut') {
      const tahap = langkahDemo++;
      if (tahap === 0 && byId('abc-minuman-buah-mangga-250ml')) return go('product', { productId: 'abc-minuman-buah-mangga-250ml' });
      return go(tahap === 0 ? 'catalog' : tahap === 1 ? 'daily' : 'tebak-gula');
    }
    if (act === 'hindari-bagikan') {
      const r = ruangAktif();
      const bahan = [...(r.kategoriHindari || []).map(k => P.BAHAN[k]).filter(Boolean), ...String(r.preferensi || '').split(',').map(t => t.trim()).filter(Boolean)];
      if (!bahan.length) return toast('Belum ada bahan yang disimpan untuk kartu ini.', 'error');
      return bagikanKartu('Bahan yang kuhindari', [...new Set(bahan), 'Selalu periksa komposisi dan pernyataan alergen pada kemasan.'], 'pilahgizi-kartu-bahan.png');
    }
    if (act === 'instal-app' && tawaranInstal) {
      const prompt = tawaranInstal; tawaranInstal = undefined; el.hidden = true;
      return prompt.prompt().catch(() => toast('Pemasangan belum tersedia dari browser ini.', 'error'));
    }
    if (act === 'kuis-mulai') {
      const pilihan = L.kuis(state.products);
      if (!pilihan.length) return toast('Dibutuhkan lima produk terverifikasi dengan angka gula per kemasan.', 'error');
      rondeGula = pilihan; nomorGula = 0; tebakanGula = []; render();
      return document.querySelector('#tebak-form input')?.focus();
    }
    if (act === 'kuis-lanjut') {
      nomorGula++;
      if (nomorGula === 5) {
        skorTerbaik = Math.max(skorTerbaik, skorGula(), Number(penyimpanan.data.perangkat.skorGula) || 0);
        penyimpanan.data.perangkat.skorGula = skorTerbaik; persist();
      }
      render(); return (document.querySelector('#tebak-form input') || document.querySelector('[data-act="kuis-mulai"]'))?.focus();
    }
    if (act === 'kuis-bagikan') return bagikanKartu('Tebak Gula', [`${skorGula()} dari 5 tebakan mendekati.`, 'Toleransi ½ sendok teh.', SDT.ASUMSI], 'pilahgizi-tebak-gula.png');
    if (act === 'kilas-bagikan') {
      const k = kilasMingguan();
      return bagikanKartu('Kilas Mingguan', [k.tanggal, k.gula, `${k.r.hari} hari dengan catatan`, k.tidakLengkap, `Paling sering dicatat: ${k.populer}`, 'Ringkasan catatan, bukan total asupan sebenarnya.'].filter(Boolean), 'pilahgizi-kilas-mingguan.png');
    }
    if (act === 'tutup-intro' || act === 'mulai-foto') {
      penyimpanan.data.perangkat.onboardingSelesai = true; persist(); render(); document.getElementById('drop')?.focus();
      if (act === 'mulai-foto') document.getElementById('photo-input')?.click();
    }
    else if (act === 'profil-baru' || act === 'profil-edit') { buatProfil = act === 'profil-baru'; tanggalBeratEdit = ''; go('profil'); }
    else if (act === 'pilih-profil' || act === 'mode-tamu') {
      penyimpanan.data.perangkat.onboardingSelesai = true;
      pindahProfil(act === 'pilih-profil' ? id : ''); buatProfil = false; tanggalBeratEdit = '';
      if (lanjutPaket && profilAktif) { lanjutPaket = false; go('paket'); }
      else { lanjutPaket = false; go(act === 'pilih-profil' ? 'daily' : 'scan'); }
    }
    else if (act === 'hapus-profil' && profilAktif) {
      const aktif = profilAktif;
      konfirmasi({ judul: 'Hapus profil aktif?', teks: 'Catatan konsumsi, belanja, berat dan preferensi profil ini akan dihapus. Katalog dan data tamu tetap ada.', ya: 'Hapus profil', bahaya: true }).then(ok => {
        if (!ok || aktif !== profilAktif) return;
        const lama = ruangAktif();
        delete penyimpanan.data.profil[aktif];
        if (!pindahProfil('')) { penyimpanan.data.profil[aktif] = lama; pindahProfil(aktif, false); return render(); }
        if (penyimpanan.memori) delete jejak[aktif];
        try { const semua = P.bacaObjek(localStorage, P.RIWAYAT); delete semua[aktif]; localStorage.setItem(P.RIWAYAT, JSON.stringify(semua)); } catch { /* penyimpanan tidak tersedia */ }
        go('masuk');
      });
    }
    else if (act === 'edit-berat') { tanggalBeratEdit = id; render(); page.querySelector('#berat-form [name=kg]')?.focus(); }
    else if (act === 'hapus-berat' && profilAktif) {
      konfirmasi({ judul: 'Hapus pengukuran ini?', teks: id, ya: 'Hapus', bahaya: true }).then(ok => {
        if (ok) { ruangAktif().berat = ruangAktif().berat.filter(b => b.tanggal !== id); tanggalBeratEdit = ''; persist(); render(); }
      });
    }
    else if (act === 'tren') { hariTren = id === '30' && hakAkses().plus ? 30 : 7; render(); page.querySelector(`[data-act="tren"][data-id="${hariTren}"]`)?.focus(); }
    else if (act === 'tren-berat') { hariBerat = id === '7' ? 7 : 30; render(); page.querySelector(`[data-act="tren-berat"][data-id="${hariBerat}"]`)?.focus(); }
    else if (act === 'sembunyi-iklan') {
      ruangAktif().iklanDisembunyikan = { ...ruangAktif().iklanDisembunyikan, [PK.SPONSOR.id]: todayLocal() };
      persist(); render(); const h = page.querySelector('h1'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true });
    }
    else if (act === 'keluar-institusi') { setSimulasi('institusi', ''); render(); }
    else if (act === 'periode-paket') { paketTahunan = id === 'tahun'; render(); page.querySelector(`[data-act="periode-paket"][data-id="${id}"]`)?.focus(); }
    else if (act === 'akhir-plus' && hakAkses().plus) { setSimulasi('plus', false); render(); }
    else if (act === 'coba-plus' || (act === 'laporan' && hakAkses().laporan)) {
      state.sheet = { kind: act === 'coba-plus' ? 'qris' : 'laporan', pemicu: el };
      renderSheet(); bukaLembar(); sheet.querySelector('input,button')?.focus();
    }
    else if (act === 'choose-photo') document.getElementById('photo-input')?.click();
    else if (act === 'clear-photo') {
      const s = scanAktif();
      if (s.fileUrl) URL.revokeObjectURL(s.fileUrl);
      s.fileUrl = null; s.fileName = ''; s.quality = null; s.vision = visiKosong(); render();
    }
    else if (act === 'confirm-scan') {
      const s = scanAktif(), p = byId(s.selectedId);
      if (!kandidatScan(p, s)) return;
      catatRiwayat(p.id, 'scan');
      if (!s.dari) return go('product', { productId: p.id, dikonfirmasi: true });
      Object.assign(state.compare, { a: s.dari, b: p.id, c: '', d: '', basis: '100' });
      go('compare', { dari: s.dari });
    }
    else if (act === 'open-product') { if (state.page === 'catalog') catatRiwayat(id, 'katalog'); go('product', { productId: id }); }
    else if (act === 'riwayat-buka') { catatRiwayat(id, 'scan'); go('product', { productId: id }); }
    else if (act === 'riwayat-hapus') konfirmasi({ judul: 'Hapus riwayat?', teks: 'Daftar "Terakhir dilihat" di perangkat ini akan dikosongkan. Katalog dan catatan tidak berubah.', ya: 'Hapus riwayat', bahaya: true })
      .then(ok => { if (ok) { state.riwayat = []; simpanRiwayat(); render(); toast('Riwayat dihapus.'); } });
    else if (act === 'contoh-muat') muatContoh();
    else if (act === 'contoh-hapus') konfirmasi({ judul: 'Hapus katalog contoh?', teks: 'Katalog utama tidak berubah.', ya: 'Hapus', bahaya: true }).then(ok => { if (ok) hapusContoh(); });
    else if (act === 'back') kembali();
    else if (act === 'scan-lain') {
      // Mulai dari awal: foto lama, kandidat, dan pilihan dikosongkan, lalu kamera/berkas langsung dibuka.
      kosongkanScan(true); go('scan');
      document.getElementById('photo-input')?.click();
    }
    else if (act === 'add-basket') openBelanjaSheet(id);
    else if (act === 'bagikan-gambar') bagikanGambar();
    else if (act === 'beli-qty') ubahBelanja(id, e => B.ubahJumlah(e, e.qty + Number(el.dataset.d)));
    else if (act === 'beli-habis') ubahBelanja(id, e => B.tandaiHabis(e, el.dataset.v !== '0'));
    else if (act === 'beli-del') hapusDenganUrungkan('belanja', id, 'Entri belanja dihapus. Catatan makan tidak ikut terhapus.');
    else if (act === 'beli-day') { state.belanjaDate = shiftDate(state.belanjaDate, Number(el.dataset.d)); render(); }
    else if (act === 'beli-today') { state.belanjaDate = todayLocal(); render(); }
    else if (act === 'day-today') { state.dailyDate = todayLocal(); render(); }
    else if (act === 'katalog-reset') { state.catalog = { q: '', cat: 'Semua', multiSajian: false }; render(); document.getElementById('catalog-search')?.focus(); }
    else if (act === 'tambah-produk') {
      go('settings');
      const f = document.getElementById('form-katalog');
      if (f) { f.open = true; f.scrollIntoView?.({ block: 'start' }); document.getElementById('f-brand')?.focus({ preventScroll: true }); }
    }
    else if (act === 'log') openLogSheet(id, el);
    else if (act === 'compare-from' && byId(id)) { siapkanScanBandingkan(id, true); go('scan-bandingkan', { dari: id }); }
    else if (act === 'compare-swap') {
      const c = state.compare, a = byId(c.a), b = byId(c.b);
      if (a && b && unit(a) === unit(b)) { [c.a, c.b] = [c.b, c.a]; render(); }
    }
    else if (act === 'compare-pair') { state.compare.a = el.dataset.a; state.compare.b = el.dataset.b; go('compare', { dari: state.page === 'product' ? state.productId : '', nutrien: el.dataset.nutrien }); }
    else if (act === 'day') { state.dailyDate = shiftDate(state.dailyDate, Number(el.dataset.d)); render(); }
    else if (act === 'del-entry') hapusDenganUrungkan('consumption', id, 'Catatan dihapus.');
    else if (act === 'g-enroll') document.getElementById('enroll-input').click();
    else if (act === 'g-camera') document.getElementById('enroll-camera').click();
    else if (act === 'g-unknown') document.getElementById('unknown-input').click();
    else if (act === 'g-eval') runEval();
    else if (act === 'g-apply') applySuggestion();
    else if (act === 'g-export') exportGallery();
    else if (act === 'g-import') document.getElementById('gallery-import').click();
    else if (act === 'g-from-shipped') {
      const salin = () => {
        state.gallery.local = JSON.parse(JSON.stringify(R.serializeGallery(state.gallery.shipped))); state.gallery.local = R.parseGallery(state.gallery.local);
        state.research.cv = null; saveLocalGallery(); render(); toast('Galeri bawaan disalin ke perangkat ini.');
      };
      if (!state.gallery.local?.references.length) salin();
      else konfirmasi({ judul: 'Ganti galeri lokal?', teks: 'Galeri lokal akan diganti dengan salinan galeri bawaan.', ya: 'Ganti galeri', bahaya: true }).then(ok => { if (ok) salin(); });
    }
    else if (act === 'g-clear') konfirmasi({ judul: 'Hapus galeri lokal?', teks: 'Semua foto referensi lokal di perangkat ini akan dihapus.', ya: 'Hapus semua', bahaya: true })
      .then(ok => { if (ok) { state.gallery.local = null; state.research.cv = null; saveLocalGallery(); render(); } });
    else if (act === 'g-del-product') {
      if (state.gallery.local) konfirmasi({ judul: 'Hapus foto referensi?', teks: `Semua foto referensi ${byId(id)?.name || id} akan dihapus dari galeri lokal.`, ya: 'Hapus', bahaya: true })
        .then(ok => { const g = state.gallery.local; if (ok && g) { g.references = g.references.filter(r => r.productId !== id); state.research.cv = null; saveLocalGallery(); render(); } });
    }
    else if (act === 'g-clear-unknown') { const g = state.gallery.local; if (g) { g.unknowns = []; state.research.cv = null; saveLocalGallery(); render(); } }
    else if (act === 'export') {
      if (profilAktif) konfirmasi({ judul: 'Ekspor cadangan profil?', teks: `Cadangan memuat “${ruangAktif().nama}”, isian profil dan berat, ${state.consumption.length} catatan konsumsi, ${state.belanja.length} catatan belanja, serta katalog bersama. JSON tidak terenkripsi; simpan di tempat yang hanya kamu bisa akses.`, ya: 'Unduh JSON' }).then(ok => { if (ok) exportData(); });
      else exportData();
    }
    else if (act === 'import') document.getElementById('import-input').click();
    else if (act === 'reset') konfirmasi({ judul: 'Reset ke katalog bawaan?', teks: 'Produk tambahan di katalog bersama dan catatan belanja, konsumsi, serta riwayat ruang aktif akan dihapus. Profil lain dan cadangan versi lama tetap ada.', ya: 'Reset', bahaya: true })
      .then(ok => {
        if (!ok) return;
        state.products = copy(produkBawaan); lengkapiKatalogV2(copy(katalogBawaan)); state.belanja = []; state.keranjangLama = null; state.consumption = []; state.riwayat = []; simpanRiwayat(); persist(); toast('Katalog bawaan dikembalikan.'); go('scan');
      });
  });
  page.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'scan-search') { scanAktif().query = t.value; document.getElementById('pick-list').innerHTML = candidatesMarkup(); }
    else if (t.id === 'r-unit') state.research.unitId = t.value;
    else if (t.id === 'r-session') state.research.sessionId = t.value;
    else if (t.id === 'catalog-search') { state.catalog.q = t.value; document.getElementById('catalog-list').innerHTML = catalogList(); }
    else if (t.closest && t.closest('#product-form')) jadwalPratinjau();
    else if (t.id === 'custom-amount') {
      // Hanya bagian yang bergantung pada porsi yang diganti; kolom input tidak dirender ulang (kursor tidak melompat).
      state.portion.custom = t.value;
      perbaruiBagianPorsi();
    }
  });
  page.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'photo-input') { handlePhoto(t.files?.[0]); t.value = ''; }
    else if (t.id === 'enroll-input' || t.id === 'enroll-camera') { enrollFiles(t.files, 'ref'); t.value = ''; }
    else if (t.id === 'unknown-input') { enrollFiles(t.files, 'unknown'); t.value = ''; }
    else if (t.id === 'gallery-import') importGallery(t.files?.[0]);
    else if (t.id === 'r-product') state.research.productId = t.value;
    else if (t.id === 'catalog-multi') {
      state.catalog.multiSajian = t.checked;
      document.getElementById('catalog-list').innerHTML = catalogList();
    }
    else if (t.id === 'tren-nutrien') { nutrienTren = t.value; render(); document.getElementById(t.id)?.focus(); }
    else if (t.dataset && 'sendok' in t.dataset) { state.varian.gula = t.checked ? 'gram+sendok' : 'gram'; persist(); render(); }
    else if (t.dataset && 'teksBesar' in t.dataset) {
      state.varian.teksBesar = t.checked;
      if (!persist()) { state.varian.teksBesar = !t.checked; t.checked = !t.checked; }
      terapkanTeksBesar();
    }
    else if (t.dataset && 'tonggak' in t.dataset) {
      ruangAktif().sembunyikanTonggak = !t.checked;
      if (!persist()) { t.checked = !t.checked; ruangAktif().sembunyikanTonggak = !t.checked; }
    }
    else if (t.id === 'g-uselocal') { state.gallery.useLocal = t.checked; saveLocalGallery(); render(); }
    else if (t.id === 'compare-a') { state.compare.a = t.value; state.compare.b = ''; state.compare.c = ''; state.compare.d = ''; render(); }
    else if (t.id === 'compare-b') { state.compare.b = t.value; render(); }
    else if ((t.id === 'compare-c' || t.id === 'compare-d') && hakAkses().plus) { state.compare[t.id.at(-1)] = t.value; render(); document.getElementById(t.id)?.focus(); }
    else if (t.id === 'daily-date' && t.value) { state.dailyDate = t.value; render(); }
    else if (t.id === 'belanja-date' && t.value) { state.belanjaDate = t.value; render(); }
    else if (t.dataset && t.dataset.beliTgl && t.value) { if (ubahBelanja(t.dataset.beliTgl, e => B.ubahTanggal(e, t.value))) toast(`Tanggal beli diubah ke ${longDate(t.value)}.`); }
    else if (t.closest && t.closest('#product-form')) jadwalPratinjau();
  });
  page.addEventListener('submit', e => {
    if (e.target.id === 'tebak-form') {
      e.preventDefault();
      const nilai = e.target.elements.tebak.valueAsNumber;
      if (!Number.isFinite(nilai) || nilai < 0 || !rondeGula[nomorGula]) return;
      tebakanGula[nomorGula] = nilai; render(); page.querySelector('[data-act="kuis-lanjut"]')?.focus();
    }
    else if (e.target.id === 'product-form') { e.preventDefault(); saveProduct(); }
    else if (e.target.id === 'institusi-form') {
      e.preventDefault();
      if (!PK.kode(e.target.elements.kode.value)) return toast('Kode tidak dikenali. Coba KAMPUS-DEMO.', 'error');
      setSimulasi('institusi', PK.KODE); render();
    }
    else if (e.target.id === 'profil-form') {
      e.preventDefault();
      const f = e.target.elements;
      const isian = P.isian({ nama: f.nama.value, tinggiCm: f.tinggi.value.trim() ? num(f.tinggi.value) ?? NaN : null,
        kelompokAkg: A.cari(f.kelompok.value)?.id, aktivitas: f.aktivitas.value, preferensi: f.preferensi.value,
        kategoriHindari: Array.from(e.target.querySelectorAll('[name=kategori]:checked'), input => input.value) });
      if (!isian) return toast('Periksa nama dan tinggi badan.', 'error');
      let tersimpan;
      if (buatProfil || !profilAktif) {
        const tanggal = todayLocal(), kg = f.awal.value.trim() ? P.catatBerat([], tanggal, num(f.awal.value), tanggal) : [];
        if (!kg) return toast('Isi berat badan dengan angka positif.', 'error');
        const id = idProfil();
        penyimpanan.data.profil[id] = { ...P.ruang(), ...isian, berat: kg };
        penyimpanan.data.perangkat.onboardingSelesai = true;
        tersimpan = pindahProfil(id);
      } else { Object.assign(ruangAktif(), isian); tersimpan = persist(); }
      buatProfil = false; render();
      if (tersimpan) toast(penyimpanan.memori ? 'Profil tersedia untuk sesi ini.' : 'Profil disimpan di perangkat ini.');
      if (lanjutPaket && profilAktif) { lanjutPaket = false; go('paket'); }
    }
    else if (e.target.id === 'berat-form' && profilAktif) {
      e.preventDefault();
      const f = e.target.elements, r = ruangAktif(), awal = r.berat, tanggal = f.tanggal.value;
      const berat = P.catatBerat(awal, tanggal, num(f.kg.value), todayLocal());
      if (!berat) return toast('Gunakan tanggal yang sah dan berat positif.', 'error');
      const simpan = () => { r.berat = berat; tanggalBeratEdit = ''; persist(); render(); };
      if (awal.some(x => x.tanggal === tanggal)) konfirmasi({ judul: 'Ganti pengukuran tanggal ini?', teks: tanggal, ya: 'Ganti' }).then(ok => { if (ok) simpan(); });
      else simpan();
    }
  });
  ['dragover', 'dragleave', 'drop'].forEach(type => page.addEventListener(type, e => {
    const z = e.target.closest('#drop'); if (!z) return; e.preventDefault();
    z.classList.toggle('over', type === 'dragover');
    if (type === 'drop') handlePhoto(e.dataTransfer.files?.[0]);
  }));

  sheet.addEventListener('click', e => {
    const hasil = e.target.closest('[data-cari-id]');
    if (hasil && state.sheet?.kind === 'cari-cepat') {
      const id = hasil.dataset.cariId;
      return closeSheet({ lalu: () => hasil.dataset.cariJenis === 'Produk' ? go('product', { productId: id }) : go(id) });
    }
    if (e.target.closest('[data-plus-aktif]') && state.sheet?.kind === 'qris') {
      if (!profilAktif) { lanjutPaket = true; return closeSheet({ lalu: () => go('masuk') }); }
      setSimulasi('plus', true);
      return closeSheet({ lalu: render });
    }
    if (e.target.closest('[data-close]')) return closeSheet();
    const kf = e.target.closest('[data-konfirmasi]');
    if (kf && state.sheet?.kind === 'konfirmasi') return closeSheet({ ya: kf.dataset.konfirmasi === 'ya' });
    const sg = e.target.closest('[data-seg]');
    if (sg && state.sheet?.kind === 'log') {
      if (sg.dataset.seg === 'sheet-sumber') { state.sheet.sumber = sg.dataset.value; state.sheet.belanjaId = null; }
      else if (sg.dataset.seg === 'sheet-hari') state.sheet.hari = Number(sg.dataset.value) === 30 ? 30 : 14;
      return renderSheet();
    }
    const pb = e.target.closest('[data-pilih-beli]');
    if (pb && state.sheet) {
      const en = belanjaSah().find(x => x.id === pb.dataset.pilihBeli); if (!en) return;
      state.sheet.belanjaId = en.id; state.sheet.amount = Number(en.catalogSnapshot?.servingSize) || 0;
      return renderSheet();
    }
    const hb = e.target.closest('[data-habis-beli]');
    if (hb && state.sheet) {
      const i = state.belanja.findIndex(x => x && x.id === hb.dataset.habisBeli);
      if (i >= 0) {
        const bid = state.belanja[i].id;
        state.belanja[i] = B.tandaiHabis(state.belanja[i], true); persist();
        toast('Ditandai habis/tidak dipakai.', '', { aksi: { label: 'Urungkan', fn: () => {
          const j = state.belanja.findIndex(x => x && x.id === bid);
          if (j >= 0) { state.belanja[j] = B.tandaiHabis(state.belanja[j], false); persist(); if (state.sheet) renderSheet(); else render(); }
        } } });
      }
      return renderSheet();
    }
    if (e.target.closest('[data-ganti-beli]') && state.sheet) { state.sheet.belanjaId = null; return renderSheet(); }
    const bd = e.target.closest('[data-beli-d]');
    if (bd && state.sheet?.kind === 'belanja') { state.sheet.qty = Math.max(1, Math.min(999, state.sheet.qty + Number(bd.dataset.beliD))); state.sheet.date = document.getElementById('beli-date').value || state.sheet.date; return renderSheet(); }
    const q = e.target.closest('[data-amount]');
    if (q) { state.sheet.amount = Number(q.dataset.amount); state.sheet.date = document.getElementById('log-date').value || state.sheet.date; renderSheet(); }
  });
  sheet.addEventListener('change', e => {
    if (e.target.id === 'log-product') { const p = byId(e.target.value); state.sheet.productId = p.id; state.sheet.amount = Number(p.servingSize); state.sheet.date = document.getElementById('log-date').value || state.sheet.date; renderSheet(); }
  });
  sheet.addEventListener('input', e => {
    if (e.target.id === 'cari-cepat-input') return hasilCariCepat(e.target.value);
    if (e.target.id === 'log-amount') {
      state.sheet.amount = num(e.target.value) || 0;
      const p = produkSheet(), k = state.focus;
      sheet.querySelector('.preview').innerHTML = state.sheet.amount > 0 ? N.KEYS.filter(key => N.forAmount(p, key, state.sheet.amount) !== null).map(key => `<span class="chip ${key === k ? 'strong' : ''}">${META[key].label}: ${val(N.forAmount(p, key, state.sheet.amount), key)}</span>`).join('') : '';
      sheet.querySelectorAll('[data-amount]').forEach(b => b.classList.toggle('on', Math.abs(Number(b.dataset.amount) - state.sheet.amount) < 1e-9));
    }
  });
  sheet.addEventListener('submit', e => {
    e.preventDefault();
    if (state.sheet?.kind === 'laporan') return unduhLaporan();
    if (state.sheet?.kind === 'belanja') {
      const p = byId(state.sheet.productId), date = document.getElementById('beli-date').value;
      const entri = B.buatEntri(p && { ...p, nutrients: { ...p.nutrients, ...nutrienTambahan(p) } }, state.sheet.qty, date);
      if (!entri) return toast('Periksa jumlah dan tanggal beli.', 'error');
      state.belanja.push(entri); state.belanjaDate = date; const tersimpan = persist(); closeSheet();
      if (!tersimpan) return;
      return toast(`Belanja dicatat: ${entri.qty} × ${p.name}${date === todayLocal() ? ' (hari ini)' : ` (${longDate(date)})`}.`);
    }
    const p = produkSheet(), beli = state.sheet.sumber === 'keranjang' ? belanjaSheet() : null;
    const amount = num(document.getElementById('log-amount').value), date = document.getElementById('log-date').value;
    if (!(amount > 0)) return toast('Isi jumlah yang dikonsumsi.', 'error');
    const snapshot = !p || beli ? p : snapshotGizi(p);
    const entry = N.makeConsumptionEntry(snapshot, amount, date);
    if (!entry) return toast('Tidak dapat menghitung: periksa satuan dan tanggal.', 'error');
    // Catatan konsumsi tetap terpisah dengan snapshot sendiri; belanjaId hanya referensi.
    if (beli) entry.belanjaId = beli.id;
    state.consumption.push(entry);
    if (!persist()) { state.consumption.pop(); return; }
    state.dailyDate = date;
    // Tetap di halaman yang sedang dibuka; Harian bisa dibuka dari tombol di notifikasi.
    closeSheet({ lalu: () => {
      if (state.page === 'daily') { render(); toast(`Tercatat: ${fmt(amount)} ${p.servingUnit} ${p.name}.`); }
      else {
        if (state.page === 'product' && date === todayLocal()) perbaruiBagianPorsi();
        toast(`Tercatat: ${fmt(amount)} ${p.servingUnit} ${p.name}.`, '', { aksi: { label: 'Lihat Harian', fn: () => go('daily') }, durasi: 3500 });
      }
    } });
  });
  sheetBackdrop.addEventListener('click', e => { if (e.target === sheetBackdrop) closeSheet(); });
  document.addEventListener('keydown', e => {
    if (!state.sheet) {
      const mengetik = e.target?.closest?.('input,textarea,select,[contenteditable]');
      if (!e.isComposing && ((e.key === '/' && !mengetik && !e.ctrlKey && !e.metaKey && !e.altKey) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)))) {
        e.preventDefault(); bukaCariCepat();
      }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const kontrol = Array.from(sheet.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, a[href]'))
      .filter(el => el.tabIndex >= 0 && el.getClientRects().length);
    const awal = kontrol[0], akhir = kontrol.at(-1), aktif = document.activeElement;
    if (!sheet.contains(aktif) || (e.shiftKey ? aktif === awal : aktif === akhir)) {
      e.preventDefault();
      (e.shiftKey ? akhir : awal)?.focus();
    }
  });
  document.getElementById('theme-toggle').addEventListener('click', () => { applyTheme(state.theme === 'dark' ? 'light' : 'dark'); persist(); });
  document.getElementById('cari-cepat').addEventListener('click', bukaCariCepat);
  document.getElementById('import-input').addEventListener('change', e => importFile(e.target.files?.[0]));

  load(); muatRiwayat(); muatContohTersimpan(); loadLocalGallery();
  loadShippedGallery().then(() => { if (['scan', 'scan-bandingkan', 'research', 'settings'].includes(state.page)) render(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    navigator.serviceWorker.addEventListener('controllerchange', periksaOffline);
    navigator.serviceWorker.register('sw.js').catch(() => statusOffline('gagal'));
    periksaOffline();
  } else statusOffline('gagal');
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); tawaranInstal = e;
    const b = page.querySelector('[data-act="instal-app"]'); if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    tawaranInstal = undefined;
    const b = page.querySelector('[data-act="instal-app"]'); if (b) b.hidden = true;
  });
  /* Riwayat awal: muat ulang → pulihkan entri; link langsung (mis. #compare, #product/…) → isi rantai induk
     (Scan → Katalog → Produk) agar Kembali pertama tetap di dalam situs. */
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch { /* abaikan */ }
  readHash();
  const rencana = NAV.rencanaAwal(history.state, { ...lokasiKini(), portion: NAV.bacaHash(location.hash).portion });
  if (rencana.pulihkan) terapkanEntri(rencana.pulihkan);
  else {
    try {
      rencana.isi.forEach((en, i) => history[i === 0 ? 'replaceState' : 'pushState'](en, '', NAV.hashDari(en)));
      navIdx = rencana.isi[rencana.isi.length - 1].idx;
    } catch { navIdx = 0; }
    render();
  }
})();
