/* Uji asap UI: menjalankan app.js di Node dengan DOM tiruan minimal.
   Ini BUKAN pengganti uji browser (tata letak, CSS, 390/1280 px tetap dicek manual, lihat TEST_PLAN.md).
   Yang ditangkap: galat runtime, migrasi tersimpan, isi HTML halaman produk & form katalog v0.5.0.
   Data produk baru di test ini FIKTIF. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { webcrypto } = require('node:crypto');
const M = require('../catalog-migrate.js');

const ROOT = path.join(__dirname, '..');
const BERKAS = ['nutrition.js', 'navigasi.js', 'ux-bantu.js', 'riwayat.js', 'belanja.js', 'bagikan.js', 'gula-sendok.js', 'catalog-schema.js', 'catalog-migrate.js', 'katalog-bawaan.js', 'ingredient-parser.js', 'ingredient-dictionary.js', 'consistency-check.js', 'recognition.js', 'vision.js', 'profil.js', 'acuan-gizi.js', 'ringkasan-harian.js', 'paket.js', 'lorong.js', 'app.js'];
const fixtureV04 = require('./fixtures/katalog-v04-fiktif.json').products;
const galeriBawaan = require('../models/gallery.json');

function bootApp(simpananAwal = { products: fixtureV04.map(p => ({ ...p, id: p.id.replace('demo-', 'fixture-') })) }, opsi = {}) {
  class El {
    constructor(id) {
      this.id = id; this.innerHTML = ''; this.textContent = ''; this.hidden = false; this.value = ''; this.checked = false;
      this.dataset = {}; this.style = {}; this.children = []; this.listeners = {};
      this.classList = { toggle() {}, add() {}, remove() {}, contains() { return false; } };
    }
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
    querySelector() { return new El(); } querySelectorAll() { return []; } setAttribute() {} getAttribute() { return null; }
    appendChild(c) { this.children.push(c); c.parent = this; return c; }
    remove() { if (this.parent) { this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; } }
    focus() {} click() {} closest() { return null; } contains() { return false; }
    get firstElementChild() { return this.children[0] || null; }
  }
  const els = {}, store = new Map();
  if (simpananAwal) store.set('pilahgizi_v3', JSON.stringify(simpananAwal));
  for (const [k, v] of Object.entries(opsi.store || {})) store.set(k, v);
  const document = {
    documentElement: new El('html'), body: new El('body'), title: '',
    getElementById: id => (els[id] = els[id] || new El(id)), querySelector: () => new El(), querySelectorAll: () => [],
    createElement: () => new El(), _doc: {}, addEventListener(t, f) { (this._doc[t] = this._doc[t] || []).push(f); }
  };
  const ctx = {
    console, document, setTimeout, clearTimeout, URL, Blob: class {}, Intl, structuredClone, atob, btoa, crypto: webcrypto,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    location: { hash: '', pathname: '/', origin: 'http://localhost:8000' }, history: { pushState() {}, replaceState() {} },
    navigator: {}, fetch: opsi.fetch || (() => Promise.reject(new Error('offline'))), confirm: () => true,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    _win: {}, addEventListener(t, f) { (this._win[t] = this._win[t] || []).push(f); }, scrollTo() {}, requestAnimationFrame: f => setTimeout(f, 0)
  };
  if (opsi.storageDiblokir) Object.defineProperty(ctx, 'localStorage', { get() { throw new Error('SecurityError'); } });
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of BERKAS) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  const pindah = hash => { ctx.location.hash = hash; for (const f of ctx._win.popstate || []) f(); return els.page.innerHTML; };
  els.page.contains = () => true;
  const aksi = (act, id) => { for (const f of document._doc.click || []) f({ target: { closest: sel => (sel === '[data-act]' ? { dataset: { act, id } } : null) }, preventDefault() {} }); };
  const pilihKandidat = id => { for (const f of document._doc.click || []) f({ target: { closest: sel => (sel === '[data-pick]' ? { dataset: { pick: id } } : null) }, preventDefault() {} }); };
  const simpanan = () => { const s = JSON.parse(store.get('pilahgizi_v4')); return { ...s.katalog, ...s.perangkat, ...s.tamu }; };
  return { ctx, els, store, document, pindah, aksi, pilihKandidat, simpanan };
}
const teksSaja = html => html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/\s+/g, ' ').trim();
const tunggu = ms => new Promise(r => setTimeout(r, ms));

test('migrasi v3 mempertahankan konsumsi, pengaturan perangkat, dan salinan rollback', () => {
  const fixture = { products: fixtureV04.slice(0, 1).map(p => ({ ...p, id: 'produk-fiktif' })), theme: 'dark', focus: 'sodium',
    consumption: [{ id: 'catatan-fiktif', date: '2026-11-01', nutrients: { sugar: 0, sodium: null } }] };
  const app = bootApp(fixture);
  const s = app.simpanan();
  assert.equal(s.products[0].id, 'produk-fiktif');
  assert.equal(s.theme, 'dark');
  assert.equal(s.focus, 'sodium');
  assert.deepEqual(s.consumption, fixture.consumption);
  assert.equal(app.store.get('pilahgizi_v3'), JSON.stringify(fixture));
  const raw = app.store.get('pilahgizi_v4');
  const ulang = bootApp(fixture, { store: { pilahgizi_v4: raw } });
  assert.equal(ulang.store.get('pilahgizi_v4'), raw);
  assert.equal(ulang.store.get('pilahgizi_v3'), JSON.stringify(fixture));
});
test('akses localStorage diblokir: Scan dan Katalog terbuka dalam mode sementara', () => {
  const app = bootApp(null, { storageDiblokir: true });
  assert.match(app.els.page.innerHTML, /role="status">Penyimpanan diblokir/);
  assert.match(app.els.page.innerHTML, /id="drop"/);
  app.aksi('tutup-intro');
  assert.doesNotMatch(app.els.page.innerHTML, /Label kemasan, lebih mudah dibaca/);
  assert.match(app.pindah('#catalog'), /Penyimpanan diblokir[\s\S]*Buavita/);
  assert.equal(app.store.has('pilahgizi_v4'), false);
});
test('mode sementara menyimpan riwayat Tamu dan profil secara terpisah saat berpindah', async () => {
  const app = bootApp(null, { storageDiblokir: true });
  const buka = id => { app.pindah('#catalog'); app.aksi('open-product', id); };
  const tamu = 'buavita-mangga-245ml', profil = 'abc-minuman-buah-mangga-250ml';
  buka(tamu);
  assert.match(app.pindah('#scan'), new RegExp(`data-act="riwayat-buka" data-id="${tamu}"`));
  app.aksi('profil-baru');
  const elements = Object.fromEntries(Object.entries({ nama: 'Profil', tinggi: '', kelompok: '', aktivitas: '', preferensi: '', awal: '' })
    .map(([key, value]) => [key, { value }]));
  app.els.page.listeners.submit[0]({ target: { id: 'profil-form', elements, querySelectorAll: () => [] }, preventDefault() {} });
  const id = app.pindah('#masuk').match(/data-act="pilih-profil" data-id="([^"]+)"/)[1];
  assert.doesNotMatch(app.pindah('#scan'), /Terakhir dilihat/);
  buka(profil);
  app.aksi('mode-tamu');
  assert.match(app.els.page.innerHTML, new RegExp(`data-act="riwayat-buka" data-id="${tamu}"`));
  assert.doesNotMatch(app.els.page.innerHTML, new RegExp(`data-act="riwayat-buka" data-id="${profil}"`));
  app.aksi('pilih-profil', id);
  assert.match(app.pindah('#scan'), new RegExp(`data-act="riwayat-buka" data-id="${profil}"`));
  app.aksi('riwayat-hapus');
  await jawabKonfirmasi(app);
  app.aksi('mode-tamu');
  assert.match(app.els.page.innerHTML, new RegExp(`data-act="riwayat-buka" data-id="${tamu}"`));
  app.aksi('pilih-profil', id);
  assert.doesNotMatch(app.pindah('#scan'), /Terakhir dilihat/);
});
/** v0.5.2: confirm() diganti lembar konfirmasi; tekan tombolnya (ya/tidak). */
async function jawabKonfirmasi(app, jawab = 'ya') {
  assert.match(app.els.sheet.innerHTML, /data-konfirmasi="ya"/, 'lembar konfirmasi terbuka');
  for (const f of app.els.sheet.listeners.click) f({ target: { closest: sel => (sel === '[data-konfirmasi]' ? { dataset: { konfirmasi: jawab } } : null) } });
  await tunggu(0);
}

test('cadangan profil memulihkan produk dari form tanpa isi bersih', async () => {
  const asal = bootApp(null);
  asal.pindah('#settings');
  for (const [key, value] of Object.entries({ 'f-brand': 'FIKTIF', 'f-name': 'Tanpa Isi Bersih', 'f-category': 'Makanan', 'f-unit': 'g' })) {
    asal.document.getElementById(key).value = value;
  }
  asal.document.getElementById('f-confirm').checked = true;
  for (const f of asal.els.page.listeners.submit) f({ target: { id: 'product-form' }, preventDefault() {} });
  const { products, katalog_v2 } = asal.simpanan();
  const produk = products[0];
  assert.equal(produk.name, 'Tanpa Isi Bersih');
  assert.equal(produk.packageSize, null);
  assert.equal(produk.packageUnit, null);
  const tujuan = bootApp(null);
  const consumption = [{ id: 'catatan-impor', date: '2026-11-01', nutrients: { sugar: 0 } }];
  const cadangan = { products, katalog_v2, belanja: [], consumption, profilLokal: { nama: 'Profil Impor', berat: [] } };
  tujuan.els['import-input'].listeners.change[0]({ target: { files: [{ text: async () => JSON.stringify(cadangan) }] } });
  await tunggu(0);
  await jawabKonfirmasi(tujuan);
  assert.equal(tujuan.simpanan().products[0].packageSize, null);
  const [profil] = Object.values(JSON.parse(tujuan.store.get('pilahgizi_v4')).profil);
  assert.equal(profil.nama, 'Profil Impor');
  assert.deepEqual(profil.consumption, consumption);
});

test('jenis pembanding opsional dari form disimpan di luar transkripsi dan ikut dipulihkan', async () => {
  const asal = bootApp(null);
  const html = asal.pindah('#settings');
  assert.match(html, /id="f-subkategori"><option value="">Tidak ditentukan/);
  for (const [key, value] of Object.entries({
    'f-brand': 'FIKTIF', 'f-name': 'Susu UHT Rasa Kopi', 'f-variant': 'Kopi', 'f-category': 'Minuman',
    'f-unit': 'ml', 'f-package-size': '125', 'f-serving-size': '125', 'f-servings': '1', 'f-sugar': '30',
    'f-kondisi': 'sebagaimana_dijual', 'f-subkategori': 'susu'
  })) asal.document.getElementById(key).value = value;
  asal.document.getElementById('f-confirm').checked = true;
  for (const f of asal.els.page.listeners.submit) f({ target: { id: 'product-form' }, preventDefault() {} });
  const { products, katalog_v2 } = asal.simpanan();
  const produk = products[0];
  assert.equal(produk.subkategori, 'susu');
  assert.equal(Object.hasOwn(katalog_v2[produk.id], 'subkategori'), false);
  assert.match(asal.pindah(`#product/${produk.id}`), /class="card lorong-pilihan"/);
  const tujuan = bootApp(null);
  tujuan.els['import-input'].listeners.change[0]({ target: { files: [{ text: async () => JSON.stringify({ products, katalog_v2 }) }] } });
  await tunggu(0);
  await jawabKonfirmasi(tujuan);
  assert.equal(tujuan.simpanan().products[0].subkategori, 'susu');
  const tanpaJenis = bootApp({ products: [{ ...produk, subkategori: undefined }, ...products.slice(1)], katalog_v2 });
  assert.doesNotMatch(tanpaJenis.pindah(`#product/${produk.id}`), /class="card lorong-pilihan"/);
});

test('ekspor dan impor katalog bawaan mempertahankan Pilihan serupa Buavita dan ABC', async () => {
  const asal = bootApp(null);
  const buavita = 'buavita-mangga-245ml', abc = 'abc-minuman-buah-mangga-250ml';
  const pasangan = new RegExp(`data-a="${buavita}" data-b="${abc}" data-nutrien="sodium"`);
  assert.match(asal.pindah(`#product/${buavita}`), pasangan);
  let cadangan;
  asal.ctx.Blob = class {
    constructor([json]) { cadangan = JSON.parse(json); }
  };
  asal.ctx.URL = class extends URL {
    static createObjectURL() { return 'blob:cadangan-uji'; }
    static revokeObjectURL() {}
  };
  asal.aksi('export');
  const idJenisAsing = 'diamond-milk-cokelat-125ml';
  cadangan.products.find(p => p.id === idJenisAsing).subkategori = 'jenis-tidak-dikenal';
  const tujuan = bootApp(null);
  tujuan.els['import-input'].listeners.change[0]({ target: { files: [{ text: async () => JSON.stringify(cadangan) }] } });
  await tunggu(0);
  await jawabKonfirmasi(tujuan);
  assert.equal(tujuan.simpanan().products.find(p => p.id === buavita).status, 'imported');
  assert.equal(tujuan.simpanan().products.find(p => p.id === idJenisAsing).subkategori, null);
  assert.ok(pasangan.test(tujuan.pindah(`#product/${buavita}`)), 'setelah impor, Buavita masih menawarkan ABC untuk natrium');
  for (const id of [buavita, abc]) assert.equal(cadangan.products.find(p => p.id === id).subkategori, 'minuman-buah');
});

test('impor Tamu dari profil menyimpan katalog dan catatan dalam satu penulisan', async () => {
  const app = bootApp(null);
  const awal = JSON.parse(app.store.get('pilahgizi_v4'));
  awal.profil.aktif = { ...app.ctx.PGProfil.ruang(), nama: 'Profil Lama', berat: [] };
  const tujuan = bootApp(null, { store: { pilahgizi_v4: JSON.stringify(awal) } });
  tujuan.aksi('pilih-profil', 'aktif');
  const sebelum = tujuan.store.get('pilahgizi_v4');
  const produk = { ...fixtureV04[0], id: 'fiktif-impor' };
  const consumption = [{ id: 'catatan-impor', date: '2026-11-01', nutrients: { sugar: 0 } }];
  const cadangan = { products: [produk], consumption };
  let tersisa = 0, upaya = 0;
  const setItem = tujuan.ctx.localStorage.setItem;
  tujuan.ctx.localStorage.setItem = (key, raw) => {
    if (key === 'pilahgizi_v4') {
      upaya++;
      if (tersisa-- <= 0) throw new Error('QuotaExceededError');
    }
    setItem(key, raw);
  };
  const impor = async () => {
    tujuan.els['import-input'].listeners.change[0]({ target: { files: [{ text: async () => JSON.stringify(cadangan) }] } });
    await tunggu(0);
    await jawabKonfirmasi(tujuan);
  };
  await impor();
  assert.equal(tujuan.store.get('pilahgizi_v4'), sebelum);
  assert.equal(tujuan.els['profil-nav'].textContent, 'PL');
  assert.doesNotMatch(tujuan.pindah('#catalog'), /fiktif-impor/);
  tersisa = 1; upaya = 0;
  await impor();
  assert.equal(upaya, 1);
  assert.equal(tujuan.simpanan().products[0].id, produk.id);
  assert.deepEqual(tujuan.simpanan().consumption, consumption);
  assert.equal(tujuan.els['profil-nav'].textContent, 'Masuk');
});

test('instalasi baru memuat delapan label fisik v2 dan proyeksi v0.4 untuk perhitungan', () => {
  const app = bootApp(null);
  const s = app.simpanan();
  assert.equal(s.version, '0.7.0');
  assert.equal(s.skema_katalog, 2);
  assert.equal(s.products.length, 8);
  assert.equal(Object.keys(s.katalog_v2).length, s.products.length);
  assert.ok(s.products.every(p => typeof p.packageSize === 'number'), 'produk v0.4 tetap utuh');
  assert.ok(s.products.every(p => p.status === 'verified'));
  const abc = s.katalog_v2['abc-minuman-buah-mangga-250ml'];
  assert.equal(abc.isi_bersih.nilai, 250);
  assert.equal(abc.gizi[0].takaran_saji.nilai, 200);
  assert.equal(abc.gizi[0].nilai.sugar.nilai, 18);
  assert.equal(abc.gizi[0].nilai.transFat, null);
  assert.match(teksSaja(app.pindah('#product/abc-minuman-buah-mangga-250ml')), /Vitamin C 100% AKG/);
});

test('Buavita menampilkan jumlah per kemasan tercetak tanpa mengklaim jumlah sajian', () => {
  const app = bootApp(null);
  const id = 'buavita-mangga-245ml';
  const html = teksSaja(app.pindah(`#product/${id}`));
  assert.match(html, /Tabel gizi seperti tercetak di label Jumlah per kemasan: 245 ml/);
  assert.doesNotMatch(html, /1 sajian per kemasan/);
  const s = app.simpanan();
  assert.equal(s.katalog_v2[id].gizi[0].sajian_per_kemasan, null);
  assert.equal(app.ctx.PGNutrition.perPackage(s.products.find(p => p.id === id), 'sugar'), 20);
  s.katalog_v2[id].gizi[0].sajian_per_kemasan = { nilai: 1, kira_kira: false };
  const tersimpan = bootApp(s);
  assert.equal(tersimpan.simpanan().katalog_v2[id].gizi[0].sajian_per_kemasan, null);
  assert.doesNotMatch(teksSaja(tersimpan.pindah(`#product/${id}`)), /1 sajian per kemasan/);
});

test('Produk menampilkan kondisi dan selisih dari tabel yang dipakai untuk hitungan', () => {
  const lama = { ...fixtureV04[0], id: 'fixture-sajian', servingSize: 200, packageSize: 250, servingsPerPackage: 1 };
  const v2 = M.migrasiProdukV04(lama, '2026-11-07');
  Object.assign(v2.gizi[0], { kondisi: 'setelah_disajikan', penyajian_tercetak: 'Sajikan dingin.' });
  const { produk } = M.keTampilanV04(v2);
  const app = bootApp({ products: [produk], katalog_v2: { [lama.id]: v2 } });
  const html = teksSaja(app.pindah(`#product/${lama.id}`));
  assert.match(html, /Isi bersih: 250 ml Takaran label: 200 ml · setelah disajikan Label: 1 sajian · Ekuivalen hitungan: 1,25/);
  assert.equal(app.ctx.PGNutrition.perPackage(produk, 'sugar'), 20);
});

test('konsentrat 250 ml dengan basis 100 ml setelah dilarutkan: GGL dan pita sajian tidak menyamakan keduanya', () => {
  const lama = { ...fixtureV04[0], id: 'fixture-konsentrat', servingSize: 100, packageSize: 250, servingsPerPackage: 5 };
  const v2 = M.migrasiProdukV04(lama, '2026-11-07');
  Object.assign(v2.gizi[0], { kondisi: 'setelah_disajikan', penyajian_tercetak: 'Larutkan dengan air.' });
  const { produk } = M.keTampilanV04(v2);
  const app = bootApp({ products: [produk], katalog_v2: { [lama.id]: v2 } });
  const html = app.pindah(`#product/${lama.id}`);
  const pita = html.match(/class="card lorong-sajian"[\s\S]*?<\/section>/)[0];
  const ggl = html.match(/class="lorong-porsi"[\s\S]*?<\/section>/)[0];
  assert.match(pita, /Takaran setelah disajikan/);
  assert.doesNotMatch(pita, /2,5 sajian|per kemasan ≈/);
  assert.equal([...ggl.matchAll(/Porsi: tidak dapat dihitung/g)].length, 3);
  assert.doesNotMatch(ggl, /[+]\d/);
  assert.doesNotMatch(app.pindah('#catalog'), /class="pita-rak"/);
});

test('katalog demo lama diganti tanpa membuang produk pengguna, snapshot belanja, atau galeri lokal', async () => {
  const demo = fixtureV04[0], custom = { ...demo, id: 'user-lama' };
  const v = Buffer.alloc(1024, 1).toString('base64');
  const galeri = JSON.stringify({ ...galeriBawaan, references: [{ productId: demo.id, v }, { productId: custom.id, v }], useLocal: true });
  const fetch = async () => ({ ok: true, json: async () => galeriBawaan });
  const app = bootApp({ products: [demo, custom], basket: { [demo.id]: 1 } }, { fetch, store: { pilahgizi_gallery_local_v1: galeri } });
  await tunggu(0);
  const s = app.simpanan();
  assert.equal(s.products.length, 9);
  assert.ok(s.products.some(p => p.id === custom.id));
  assert.ok(!s.products.some(p => p.id === demo.id));
  assert.ok(!(demo.id in s.katalog_v2));
  assert.equal(s.belanja[0].catalogSnapshot.id, demo.id);
  assert.equal(app.store.get('pilahgizi_gallery_local_v1'), galeri);
  assert.match(app.pindah('#scan'), /Foto kemasan untuk mengisi kandidat otomatis/);
  const yatim = JSON.stringify({ ...galeriBawaan, references: [{ productId: demo.id, v }], useLocal: true });
  const app2 = bootApp(null, { fetch, store: { pilahgizi_gallery_local_v1: yatim } });
  await tunggu(0);
  assert.match(app2.pindah('#research'), /Galeri yang dipakai scan: <b>bawaan/);
  assert.match(app2.pindah('#scan'), /Foto kemasan untuk mengisi kandidat otomatis/);
  assert.match(app2.els.page.innerHTML, /data-pick="tictac-sapi-panggang-80g"/);
});

test('produk impor dengan ID demo lama dan rekaman v2 tetap tersimpan', () => {
  const demo = fixtureV04[0];
  const impor = { ...fixtureV04[1], brand: 'Merek Impor', status: 'verified', sourceNote: 'Foto kemasan fisik' };
  const imporDariTemplat = { ...fixtureV04[2], nutrients: { ...fixtureV04[2].nutrients, sugar: 5 } };
  const v2 = require('../catalog-migrate.js').migrasiProdukV04(impor, '2026-12-07');
  const s = bootApp({ products: [demo, impor, imporDariTemplat], katalog_v2: { [impor.id]: v2 } }).simpanan();
  assert.ok(!s.products.some(p => p.id === demo.id));
  assert.deepEqual(s.products.find(p => p.id === impor.id), impor);
  assert.deepEqual(s.katalog_v2[impor.id], v2);
  assert.deepEqual(s.products.find(p => p.id === imporDariTemplat.id), imporDariTemplat);
});

test('migrasi data v0.4 yang sudah tersimpan: produk, keranjang, catatan dipertahankan', () => {
  const lama = bootApp().simpanan();
  const v04 = { version: '0.4.0', products: lama.products.concat([{ id: 'user-lama', brand: 'FIKTIF', name: 'Lama', variant: 'X', category: 'Makanan', packageSize: 100, packageUnit: 'g', servingSize: 50, servingUnit: 'g', servingsPerPackage: 2, nutrients: { sugar: 5, sodium: null }, ingredients: 'gula, garam', nutriLevel: null, sourceNote: 'catatan', status: 'verified' }]),
    basket: { 'user-lama': 2 }, consumption: [{ id: 'c1', date: '2026-11-01', productId: 'user-lama', nutrients: { sugar: 5 } }], focus: 'sodium', theme: 'dark' };
  const app = bootApp(v04);
  const s = app.simpanan();
  assert.equal(s.products.length, v04.products.length);
  assert.ok(!('basket' in s), 'keranjang akumulatif tidak dipakai lagi');
  assert.deepEqual(s.keranjang_lama.isi, { 'user-lama': 2 }, 'data keranjang lama tidak dibuang');
  assert.equal(s.belanja.length, 1);
  assert.equal(s.belanja[0].productId, 'user-lama');
  assert.equal(s.belanja[0].qty, 2);
  assert.equal(s.belanja[0].catatan, 'dipindahkan dari keranjang lama, tanggal beli tidak diketahui');
  assert.equal(s.skema_belanja, 1);
  assert.equal(bootApp(s).simpanan().belanja.length, 1, 'migrasi hanya sekali');
  assert.equal(s.consumption.length, 1);
  assert.equal(s.focus, 'sodium');
  assert.equal(s.theme, 'dark');
  assert.equal(s.katalog_v2['user-lama'].verifikasi.status, 'belum_diverifikasi');
  assert.deepEqual(s.katalog_v2['user-lama'].asal_v04, v04.products.at(-1));
});

test('halaman produk: jejak hitung "16 g per sajian × 2 sajian = 32 g" dan kotak jenis gula', () => {
  const app = bootApp();
  const html = app.pindah('#product/fixture-teh-lemon');
  const jejak = teksSaja((html.match(/<p class="jejak">[\s\S]*?<\/p>/) || [''])[0]);
  assert.match(jejak, /16 g per sajian \(175 ml\) × 2 sajian = 32 g/);
  const kotak = teksSaja((html.match(/<section class="card sugar-box">[\s\S]*?<\/section>/) || [''])[0]);
  assert.match(kotak, /Jenis gula yang ditemukan/);
  assert.match(kotak, /gula urutan 2/);
  assert.match(kotak, /16 g per sajian · 32 g untuk 1 kemasan/);
});

test('form katalog: pratinjau pemecah + kamus + pemeriksaan; simpan menghasilkan produk v2 dengan nilai "<"', async () => {
  const app = bootApp();
  const html = app.pindah('#settings');
  assert.match(html, /id="product-form"/);
  const isi = { 'f-brand': 'FIKTIF', 'f-name': 'Serbuk Cokelat', 'f-category': 'Minuman', 'f-package-size': '300', 'f-unit': 'g', 'f-bahasa': 'id',
    'f-ingredients': 'Gula, maltodekstrin, susu bubuk min. 5% (mengandung laktosa), garam, monosodium, glutamat.',
    'f-serving-size': '30', 'f-servings': '10', 'f-kondisi': 'setelah_disajikan', 'f-penyajian': '1 sachet dilarutkan dalam 200 ml air',
    'f-energy': '120', 'f-fat': '1', 'f-q-fat': '<', 'f-protein': '1', 'f-q-protein': '<', 'f-carbs': '28', 'f-sugar': '18', 'f-sodium': '95', 'f-sumber-jenis': 'lainnya' };
  for (const [k, v] of Object.entries(isi)) app.document.getElementById(k).value = v;
  for (const f of app.els.page.listeners.input || []) f({ target: { id: 'f-ingredients', closest: s => (s === '#product-form' ? {} : null) } });
  await tunggu(250);
  const pr = teksSaja(app.els['form-preview'].innerHTML);
  assert.match(pr, /Hasil pemecah/);
  assert.match(pr, /KURUNG_MENGANDUNG/);
  assert.match(pr, /Karbohidrat cepat cerna \(bukan gula\): maltodekstrin/);
  assert.match(pr, /mungkin satu bahan/);
  assert.match(pr, /Tidak ada galat/);

  // Tanpa centang konfirmasi: tidak tersimpan.
  const sebelum = app.simpanan().products.length;
  for (const f of app.els.page.listeners.submit || []) f({ target: { id: 'product-form' }, preventDefault() {} });
  assert.equal(app.simpanan().products.length, sebelum);

  app.document.getElementById('f-confirm').checked = true;
  for (const f of app.els.page.listeners.submit || []) f({ target: { id: 'product-form' }, preventDefault() {} });
  const s = app.simpanan();
  assert.equal(s.products.length, sebelum + 1);
  const baru = s.products[0], v2 = s.katalog_v2[baru.id];
  assert.equal(v2.verifikasi.status, 'belum_diverifikasi');
  assert.deepEqual(v2.lapis2.usulan_kurator, ['komposisi']);
  assert.equal(v2.gizi[0].nilai.protein.kualifier, '<');
  assert.equal(baru.nutrients.protein, null, 'nilai "<" tidak menjadi angka di bentuk v0.4');
  const halaman = app.els.page.innerHTML;
  assert.match(halaman, /Protein<\/small><strong>&lt; 10 g<\/strong>/);
  assert.match(teksSaja(halaman), /18 g per sajian \(30 g\) × 10 sajian = 180 g/);
});

test('form katalog: data dengan galat tidak tersimpan', async () => {
  const app = bootApp();
  app.pindah('#settings');
  app.document.getElementById('f-brand').value = 'FIKTIF';
  app.document.getElementById('f-name').value = 'Rusak';
  app.document.getElementById('f-sugar').value = '5';            // ada nilai gizi tetapi tanpa takaran saji
  app.document.getElementById('f-kondisi').value = 'setelah_disajikan';   // tanpa cara penyajian
  app.document.getElementById('f-confirm').checked = true;
  const sebelum = app.simpanan().products.length;
  for (const f of app.els.page.listeners.submit || []) f({ target: { id: 'product-form' }, preventDefault() {} });
  assert.equal(app.simpanan().products.length, sebelum);
  assert.match(teksSaja(app.els['form-preview'].innerHTML), /takaran_saji/);
});

test('Mode Peneliti: muat contoh label asli sebagai katalog TERPISAH; badge, "—" untuk null, hapus', async () => {
  const isiContoh = fs.readFileSync(path.join(ROOT, 'data/contoh_label_asli/contoh_label_asli.v2.json'), 'utf8');
  const diminta = [];
  const app = bootApp(null, { fetch: url => {
    diminta.push(url);
    if (url !== 'data/contoh/contoh_label_asli.v2.json') return Promise.resolve({ ok: false, status: 404, json: async () => null });
    return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(isiContoh) });
  } });
  const utamaSebelum = app.store.get('pilahgizi_v4');
  const html = app.pindah('#research');
  assert.match(html, /Muat contoh label asli \(belum diverifikasi\)/);

  app.aksi('contoh-muat');
  await tunggu(50);
  assert.ok(diminta.includes('data/contoh/contoh_label_asli.v2.json'));
  const contoh = JSON.parse(app.store.get('pilahgizi_contoh_v1'));
  assert.equal(Object.keys(contoh.katalog).length, 16);
  assert.equal(app.store.get('pilahgizi_v4'), utamaSebelum, 'katalog utama tidak berubah');
  assert.match(app.els.page.innerHTML, /Hapus katalog contoh/);
  assert.equal((app.els.page.innerHTML.match(/Contoh dari web · belum diverifikasi/g) || []).length, 16);

  // Produk contoh dengan gizi null: badge wajib, nilai "—", tidak ada aksi keranjang/catat/bandingkan.
  const koala = app.pindah('#product/real-koala-march-strawberry-37g');
  assert.match(koala, /<span class="badge contoh">Contoh dari web · belum diverifikasi<\/span>/);
  assert.match(koala, /<div class="focus-value">—<\/div>/);
  assert.ok(!/<strong>\d/.test((koala.match(/<div class="tiles">[\s\S]*?<\/section>/) || [''])[0]), 'tidak ada angka karangan di tile');
  assert.ok(!/data-act="add-basket"|data-act="log"|data-act="compare-from"/.test(koala));
  assert.match(koala, /Tabel gizi belum ada di data ini/);
  assert.match(koala, /Jenis gula yang ditemukan/);

  // Produk contoh berbasis per 100 ml: tabel apa adanya; nilai yang tidak tercantum "—".
  const nu = app.pindah('#product/real-nu-green-tea-madu-450ml');
  assert.match(nu, /Per 100 ml/);
  assert.match(nu, /Contoh dari web · belum diverifikasi/);
  const energen = app.pindah('#product/real-energen-sachet');
  assert.match(energen, /Gula tambahan|Gula total/);
  assert.match(energen, /Catatan kualitas data/);

  // Muat ulang aplikasi: contoh tetap ada (kunci terpisah), katalog utama tetap 8 produk.
  const app2 = bootApp(null, { store: { pilahgizi_v4: utamaSebelum, pilahgizi_contoh_v1: app.store.get('pilahgizi_contoh_v1') } });
  assert.match(app2.pindah('#product/real-aqua-600ml'), /Contoh dari web · belum diverifikasi/);
  assert.equal(app2.simpanan().products.length, JSON.parse(utamaSebelum).katalog.products.length);

  // Hapus katalog contoh.
  app.pindah('#research');
  app.aksi('contoh-hapus');
  await jawabKonfirmasi(app, 'tidak');
  assert.ok(app.store.get('pilahgizi_contoh_v1'), 'Batal: tidak dihapus');
  app.aksi('contoh-hapus');
  await jawabKonfirmasi(app, 'ya');
  assert.equal(app.store.get('pilahgizi_contoh_v1'), undefined);
  assert.equal(app.store.get('pilahgizi_v4'), utamaSebelum);
  const setelahHapus = app.pindah('#product/real-koala-march-strawberry-37g');
  assert.ok(!/Contoh dari web/.test(setelahHapus), 'produk contoh tidak bisa dibuka lagi');
  assert.match(setelahHapus, /id="drop"/, 'kembali ke halaman Scan');
});

test('v0.5.1 riwayat: buka dari Scan & Katalog → "Terakhir dilihat" di halaman Scan; hapus riwayat', async () => {
  const app = bootApp();
  assert.ok(!/Terakhir dilihat/.test(app.pindah('#scan')), 'kosong: baris tidak tampil');
  app.ctx.location.hash = '#catalog'; for (const f of app.ctx._win.popstate) f();
  app.aksi('open-product', 'fixture-teh-lemon');
  app.pindah('#catalog');
  app.aksi('open-product', 'fixture-mi-instan');
  const html = app.pindah('#scan');
  assert.match(html, /Terakhir dilihat/);
  const riwayat = html.slice(html.indexOf('class="recent"'));
  assert.ok(riwayat.indexOf('Mi Instan') < riwayat.indexOf('Teh Lemon'), 'terbaru di depan');
  const simpan = JSON.parse(app.store.get('pilahgizi_riwayat_v2')).tamu;
  assert.deepEqual(simpan.map(e => e.productId), ['fixture-mi-instan', 'fixture-teh-lemon']);
  assert.ok(!('riwayat' in app.simpanan()), 'riwayat tidak masuk data app/ekspor');
  app.aksi('riwayat-hapus');
  await jawabKonfirmasi(app);
  assert.deepEqual(JSON.parse(app.store.get('pilahgizi_riwayat_v2')).tamu, []);
  assert.ok(!/Terakhir dilihat/.test(app.els.page.innerHTML));
});

const klik = (app, dataset) => { for (const f of app.document._doc.click || []) f({ target: { closest: sel => (sel === '[data-act]' ? { dataset } : null) }, preventDefault() {} }); };

test('v0.5.1 belanja: ＋ Keranjang → lembar catat belanja → halaman Keranjang per tanggal + ringkasan', () => {
  const app = bootApp();
  const d0 = new Date(), hariIni = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  app.pindah('#product/fixture-teh-lemon');
  app.aksi('add-basket', 'fixture-teh-lemon');
  assert.match(app.els.sheet.innerHTML, /Catat belanja/);
  assert.match(app.els.sheet.innerHTML, /Tanggal beli/);
  app.document.getElementById('beli-date').value = hariIni;
  for (const f of app.els.sheet.listeners.submit) f({ preventDefault() {} });
  let s = app.simpanan();
  assert.equal(s.belanja.length, 1);
  assert.equal(s.belanja[0].qty, 1);
  assert.equal(s.belanja[0].date, hariIni);
  assert.equal(s.belanja[0].catalogSnapshot.id, 'fixture-teh-lemon');
  assert.equal(s.consumption.length, 0, 'belanja tidak masuk catatan konsumsi');
  let html = app.pindah('#basket');
  assert.match(html, /Teh Lemon/);
  assert.match(teksSaja(html), /Total belanja tanggal ini/);
  assert.match(teksSaja(html), /7 hari terakhir/);
  assert.match(teksSaja(html), /Bulan ini/);
  assert.match(teksSaja(html), /Gula total 32 g/);
  const id = s.belanja[0].id;
  klik(app, { act: 'beli-qty', id, d: '1' });
  assert.equal(app.simpanan().belanja[0].qty, 2);
  assert.match(teksSaja(app.els.page.innerHTML), /Gula total 64 g/);
  // Ubah tanggal beli → entri pindah dari tanggal ini.
  for (const f of app.els.page.listeners.change) f({ target: { id: '', dataset: { beliTgl: id }, value: '2026-11-01', closest: () => null } });
  assert.equal(app.simpanan().belanja[0].date, '2026-11-01');
  assert.match(teksSaja(app.els.page.innerHTML), /Belum ada belanja di tanggal ini/);
});

test('v0.5.1 belanja: entri bernilai kosong → "Tidak lengkap", bukan 0', () => {
  const app = bootApp();
  app.pindah('#product/fixture-air-mineral');
  app.aksi('add-basket', 'fixture-air-mineral');
  const d = new Date(), hariIni = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  app.document.getElementById('beli-date').value = hariIni;
  for (const f of app.els.sheet.listeners.submit) f({ preventDefault() {} });
  const t = teksSaja(app.pindah('#basket'));
  assert.match(t, /Lemak jenuh Tidak lengkap/);
  assert.match(t, /Tanpa data: Air Mineral/);
});

test('v0.5.1 Harian: catat dari "Dari keranjangku" → belanjaId tersimpan, sisa berkurang, tandai habis', () => {
  const app = bootApp();
  const d0 = new Date(), hariIni = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  app.pindah('#product/fixture-teh-lemon');
  app.aksi('add-basket', 'fixture-teh-lemon');
  app.document.getElementById('beli-date').value = hariIni;
  for (const f of app.els.sheet.listeners.submit) f({ preventDefault() {} });
  const beliId = app.simpanan().belanja[0].id;
  app.pindah('#daily');
  app.aksi('log');
  const klikSheet = target => { for (const f of app.els.sheet.listeners.click) f({ target: { closest: sel => target(sel) } }); };
  klikSheet(sel => (sel === '[data-seg]' ? { dataset: { seg: 'sheet-sumber', value: 'keranjang' } } : null));
  const t1 = teksSaja(app.els.sheet.innerHTML);
  assert.match(t1, /Dari keranjangku/);
  assert.match(t1, /Teh Lemon/);
  assert.match(t1, /Sisa \(perkiraan\): 350 ml dari 350 ml/);
  klikSheet(sel => (sel === '[data-pilih-beli]' ? { dataset: { pilihBeli: beliId } } : null));
  app.document.getElementById('log-amount').value = '175';
  app.document.getElementById('log-date').value = hariIni;
  for (const f of app.els.sheet.listeners.submit) f({ preventDefault() {} });
  const s = app.simpanan();
  assert.equal(s.consumption.length, 1);
  assert.equal(s.consumption[0].belanjaId, beliId);
  assert.ok(s.consumption[0].catalogSnapshot, 'snapshot konsumsi sendiri');
  assert.equal(s.belanja.length, 1, 'belanja tetap terpisah');
  assert.match(teksSaja(app.els.page.innerHTML), /dari keranjangku/);
  app.aksi('log');
  klikSheet(sel => (sel === '[data-seg]' ? { dataset: { seg: 'sheet-sumber', value: 'keranjang' } } : null));
  assert.match(teksSaja(app.els.sheet.innerHTML), /Sisa \(perkiraan\): 175 ml dari 350 ml/);
  klikSheet(sel => (sel === '[data-habis-beli]' ? { dataset: { habisBeli: beliId } } : null));
  assert.equal(app.simpanan().belanja[0].habis, true);
  assert.match(teksSaja(app.els.sheet.innerHTML), /Belum ada belanja/);
});

test('v0.5.1 Bandingkan: tombol "Bagikan gambar" ada', () => {
  const app = bootApp();
  assert.match(app.pindah('#compare'), /data-act="bagikan-gambar"/);
});

test('v0.5.1 sendok teh: default mati; dinyalakan di Pengaturan → tampil di produk, varian tersimpan', () => {
  const app = bootApp();
  assert.equal(app.simpanan().varian_tampilan.gula, 'gram');
  assert.ok(!/class="sdt/.test(app.pindah('#product/fixture-teh-lemon')), 'mati secara bawaan');
  assert.match(app.pindah('#settings'), /Gula dalam sendok teh/);
  for (const f of app.els.page.listeners.change) f({ target: { id: '', dataset: { sendok: '' }, checked: true, closest: () => null } });
  assert.equal(app.simpanan().varian_tampilan.gula, 'gram+sendok');
  const html = teksSaja(app.pindah('#product/fixture-teh-lemon'));
  assert.match(html, /32 g/);
  assert.match(html, /≈ 8 sdt \(1 sdt ≈ 4 g\)/);
  assert.match(app.pindah('#research'), /Varian tampilan \(uji A\/B, v0\.8\)/);
  assert.equal(bootApp(app.simpanan()).simpanan().varian_tampilan.gula, 'gram+sendok', 'tersimpan setelah muat ulang');
});

test('v0.5.2 navigasi: tombol Kembali di subhalaman saja; Bandingkan dari produk → Kembali ke produk itu', () => {
  const app = bootApp();
  const adaKembali = html => /data-act="back"/.test(html);
  for (const h of ['#scan', '#catalog', '#compare', '#basket', '#daily']) assert.ok(!adaKembali(app.pindah(h)), `tab utama ${h} tanpa Kembali`);
  for (const h of ['#product/fixture-teh-lemon', '#research', '#settings']) assert.ok(adaKembali(app.pindah(h)), `${h} punya Kembali`);
  const produk = app.pindah('#product/fixture-teh-lemon');
  assert.match(produk, /data-act="scan-lain"/, 'tombol Scan produk lain');
  app.aksi('compare-from', 'fixture-teh-lemon');
  assert.match(app.els.page.innerHTML, /Foto produk kedua/);
  app.pilihKandidat('fixture-teh-hijau');
  app.aksi('confirm-scan');
  assert.ok(adaKembali(app.els.page.innerHTML), 'Bandingkan dari produk punya Kembali');
  assert.match(app.els.page.innerHTML, /<option value="fixture-teh-lemon" selected>/, 'produk asal jadi A');
  // Tanpa riwayat di situs (state kosong) → Kembali ke induk = produk asal.
  app.aksi('back');
  assert.match(app.els.page.innerHTML, /class="focus-value"/);
  assert.match(app.els.page.innerHTML, /Teh Lemon/);
  // Produk dibuka lewat link langsung → induk = Katalog.
  app.pindah('#product/fixture-mi-instan');
  app.aksi('back');
  assert.match(teksSaja(app.els.page.innerHTML), /Katalog/);
});

test('v0.5.2 Scan produk lain: foto & kandidat lama dikosongkan, pemilih foto dibuka', () => {
  const app = bootApp();
  app.pindah('#scan');
  let diklik = 0;
  app.document.getElementById('photo-input').click = () => { diklik++; };
  for (const f of app.document._doc.click || []) f({ target: { closest: sel => (sel === '[data-pick]' ? { dataset: { pick: 'fixture-teh-lemon' } } : null) }, preventDefault() {} });
  assert.match(app.els.page.innerHTML, /Ya, ini Teh Lemon/);
  app.aksi('confirm-scan');
  app.aksi('scan-lain');
  assert.equal(diklik, 1);
  assert.match(app.els.page.innerHTML, /id="drop"/);
  assert.match(app.els.page.innerHTML, /Foto kemasan[\s\S]*id="scan-search"/, 'panel foto mendahului pencarian');
  assert.match(app.els.page.innerHTML, /Pilih produk dulu/, 'pilihan lama dikosongkan');
});

const hariIniLokal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Notifikasi terakhir: { teks, tombol } (tombol = elemen tiruan dengan listener click). */
function toastTerakhir(app) {
  const r = app.els['toast-region'], el = r.children[r.children.length - 1];
  return { teks: el.children[0].textContent, tombol: el.children[1] || null };
}

test('v0.5.2 B1: catat dari halaman produk → tetap di produk + notifikasi "Lihat Harian"', () => {
  const app = bootApp();
  app.pindah('#product/fixture-teh-lemon');
  app.aksi('log', 'fixture-teh-lemon');
  app.document.getElementById('log-amount').value = '175';
  app.document.getElementById('log-date').value = hariIniLokal();
  for (const f of app.els.sheet.listeners.submit) f({ preventDefault() {} });
  assert.equal(app.simpanan().consumption.length, 1);
  assert.match(app.els.page.innerHTML, /class="focus-value"/, 'masih di halaman produk');
  const t = toastTerakhir(app);
  assert.match(t.teks, /^Tercatat/);
  assert.equal(t.tombol.textContent, 'Lihat Harian');
  t.tombol.listeners.click[0]();
  assert.match(app.els.page.innerHTML, /Catatan harian/);
});

test('setiap konflik saat mencatat memunculkan notifikasi dan mempertahankan isian', () => {
  const app = bootApp();
  app.pindah('#product/fixture-teh-lemon');
  app.aksi('log', 'fixture-teh-lemon');
  app.document.getElementById('log-amount').value = '175';
  app.document.getElementById('log-date').value = hariIniLokal();
  const raw = app.store.get('pilahgizi_v4');
  const berbeda = JSON.stringify({ ...JSON.parse(raw), perangkat: { dariTabLain: true } });
  app.store.set('pilahgizi_v4', berbeda);
  const kirim = () => app.els.sheet.listeners.submit[0]({ preventDefault() {} });
  const region = app.els['toast-region'];
  let lama;
  for (let i = 0; i < 2; i++) {
    kirim();
    assert.match(toastTerakhir(app).teks, /Data berubah di tab lain/);
    assert.notEqual(region.firstElementChild, lama);
    lama = region.firstElementChild;
    assert.equal(app.els['sheet-backdrop'].hidden, false);
    assert.equal(app.els['log-amount'].value, '175');
    assert.equal(app.store.get('pilahgizi_v4'), berbeda);
  }
  app.store.set('pilahgizi_v4', raw);
  kirim();
  assert.equal(app.els['sheet-backdrop'].hidden, true);
  assert.equal(app.simpanan().consumption.length, 1);
});

test('v0.5.2 B2: hapus catatan harian & belanja tanpa dialog → "Urungkan" mengembalikan', () => {
  const app = bootApp();
  app.pindah('#product/fixture-mi-instan');
  app.aksi('log', 'fixture-mi-instan');
  app.document.getElementById('log-amount').value = '85';
  app.document.getElementById('log-date').value = hariIniLokal();
  for (const f of app.els.sheet.listeners.submit) f({ preventDefault() {} });
  const id = app.simpanan().consumption[0].id;
  app.pindah('#daily');
  app.aksi('del-entry', id);
  assert.equal(app.simpanan().consumption.length, 0, 'langsung terhapus');
  assert.equal(app.els.sheet.innerHTML, '', 'tidak ada dialog/lembar');
  let t = toastTerakhir(app);
  assert.match(t.teks, /dihapus/i);
  assert.equal(t.tombol.textContent, 'Urungkan');
  t.tombol.listeners.click[0]();
  assert.deepEqual(app.simpanan().consumption.map(e => e.id), [id]);
  assert.match(app.els.page.innerHTML, /Mi Instan/);

  app.pindah('#product/fixture-mi-instan');
  app.aksi('add-basket', 'fixture-mi-instan');
  app.document.getElementById('beli-date').value = hariIniLokal();
  for (const f of app.els.sheet.listeners.submit) f({ preventDefault() {} });
  const beli = app.simpanan().belanja[0].id;
  app.pindah('#basket');
  app.aksi('beli-del', beli);
  assert.equal(app.simpanan().belanja.length, 0);
  t = toastTerakhir(app);
  assert.equal(t.tombol.textContent, 'Urungkan');
  t.tombol.listeners.click[0]();
  assert.equal(app.simpanan().belanja[0].id, beli);
});

test('v0.5.2 B6/B7/B10: tukar A ↔ B, tombol "Hari ini", halaman kosong punya tombol tindakan', () => {
  const app = bootApp();
  app.pindah('#product/fixture-teh-lemon');
  app.aksi('compare-from', 'fixture-teh-lemon');
  app.pilihKandidat('fixture-teh-hijau');
  app.aksi('confirm-scan');
  const sel = (html, id) => (html.match(new RegExp(`id="${id}"[\\s\\S]*?</select>`)) || [''])[0].match(/<option value="([^"]+)" selected>/)[1];
  const b0 = sel(app.els.page.innerHTML, 'compare-b');
  assert.equal(sel(app.els.page.innerHTML, 'compare-a'), 'fixture-teh-lemon');
  app.aksi('compare-swap');
  assert.equal(sel(app.els.page.innerHTML, 'compare-a'), b0);
  assert.equal(sel(app.els.page.innerHTML, 'compare-b'), 'fixture-teh-lemon');

  let html = app.pindah('#daily');
  assert.match(html, /data-act="day-today" disabled/, 'hari ini: tombol nonaktif');
  klik(app, { act: 'day', d: '-3' });
  assert.match(app.els.page.innerHTML, /data-act="day-today" >/);
  klik(app, { act: 'day-today' });
  assert.match(app.els.page.innerHTML, /Hari ini ·/);
  html = app.pindah('#basket');
  assert.match(html, /data-act="beli-today"/);

  // Halaman kosong → satu tombol tindakan berikutnya.
  assert.match(app.pindah('#daily'), /Belum ada catatan[\s\S]*data-act="log"/);
  assert.match(app.pindah('#basket'), /Belum ada belanja di tanggal ini[\s\S]*data-go="catalog"/);
  app.pindah('#catalog');
  for (const f of app.els.page.listeners.input) f({ target: { id: 'catalog-search', value: 'zzz' } });
  assert.match(app.els['catalog-list'].innerHTML, /Tidak ada hasil[\s\S]*data-act="katalog-reset"/);
  klik(app, { act: 'katalog-reset' });
  assert.equal((app.els.page.innerHTML.match(/class="list-row"/g) || []).length, 8);
  app.pindah('#scan');
  for (const f of app.els.page.listeners.input) f({ target: { id: 'scan-search', value: 'zzz' } });
  assert.match(app.els['pick-list'].innerHTML, /Produk tidak ditemukan[\s\S]*data-act="tambah-produk"/);
});

test('v0.5.2 B3: tidak ada confirm() bawaan; Batal/× pada lembar konfirmasi tidak menjalankan aksi', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(!/[^.\w]confirm\(\s*['"`]/.test(src), 'confirm() bawaan tidak dipakai lagi');
  const app = bootApp();
  let dipanggil = 0; app.ctx.confirm = () => { dipanggil++; return true; };
  const sebelum = app.simpanan().products.length;
  app.pindah('#settings');
  app.aksi('reset');
  assert.match(app.els.sheet.innerHTML, /Reset ke katalog bawaan\?/);
  for (const f of app.els.sheet.listeners.click) f({ target: { closest: sel => (sel === '[data-close]' ? {} : null) } });
  await tunggu(0);
  assert.equal(app.els.sheet.innerHTML, '');
  assert.equal(dipanggil, 0);
  assert.equal(app.simpanan().products.length, sebelum);
});
