/* Uji browser PilahGizi v0.5.1 (Playwright, Chromium) — alur langkah 2–6 di lebar 390 px dan 1280 px.
   Pakai: npm i && npx playwright install chromium && npm run test:browser
   Menjalankan serve.py (python3) di port acak. Tangkapan layar disimpan di tests-browser/hasil/ (tidak di-commit).
   Di luar `tests/*.test.js` agar `node --test` tetap tanpa dependensi npm. */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HASIL = process.env.PILAHGIZI_SCREEN_DIR || path.join(ROOT, 'tests-browser/hasil');
fs.mkdirSync(HASIL, { recursive: true });
const PORT = 19000 + Math.floor(Math.random() * 900);
const URL0 = `http://127.0.0.1:${PORT}/`;
const LEBAR = [390, 1280];
const fotoUji = path.join(ROOT, 'tests/fixtures/demo_kemasan/demo-teh-lemon.png');
const galeriBawaan = JSON.parse(fs.readFileSync(path.join(ROOT, 'models/gallery.json'), 'utf8'));
const hariIni = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();

const server = spawn('python3', [path.join(ROOT, 'serve.py'), String(PORT)], { env: { ...process.env, PILAHGIZI_SENYAP: '1' }, stdio: 'ignore' });
const hasil = [];
let gagal = 0;
async function langkah(nama, fn) {
  try { await fn(); hasil.push(`✔ ${nama}`); }
  catch (err) { gagal++; hasil.push(`✖ ${nama}\n    ${String(err.message).split('\n').slice(0, 4).join('\n    ')}`); }
}
async function tungguServer() {
  for (let i = 0; i < 60; i++) { try { const r = await fetch(URL0, { method: 'HEAD' }); if (r.ok) return; } catch { /* belum */ } await new Promise(r => setTimeout(r, 100)); }
  throw new Error('serve.py tidak menyala');
}
/** Tidak ada gulir horizontal pada halaman. */
async function tanpaGulirSamping(p, label) {
  const { sw, iw } = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  assert.ok(sw <= iw + 1, `${label}: lebar isi ${sw} px > layar ${iw} px`);
}
/** Teks minimal 13 px untuk elemen baru v0.5.1. */
async function hurufMin(p, selektor, label) {
  const kecil = await p.$$eval(selektor, els => els.flatMap(e => [e, ...e.querySelectorAll('*')])
    .filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length)
    .map(e => [e.textContent.trim().slice(0, 30), parseFloat(getComputedStyle(e).fontSize)]).filter(([, f]) => f < 13));
  assert.deepEqual(kecil, [], `${label}: teks < 13 px`);
}
async function foto(p, nama) {
  if (/-v0[67]-/.test(nama)) await p.evaluate(() => scrollTo(0, 0));
  await p.screenshot({ path: path.join(HASIL, `${nama}.png`), fullPage: true, animations: 'disabled' });
}
async function grafikSelebarKartu(p) {
  const { ruang, plot, selisihKiri, selisihKanan } = await p.locator('.pg-chart').evaluate(fig => {
    const kartu = fig.closest('.card'), gaya = getComputedStyle(kartu);
    const ruang = kartu.clientWidth - parseFloat(gaya.paddingLeft) - parseFloat(gaya.paddingRight);
    const garis = fig.querySelector('.pg-gridline'), kotak = garis.getBBox(), matriks = garis.getScreenCTM();
    const kiri = new DOMPoint(kotak.x, kotak.y).matrixTransform(matriks).x;
    const kanan = new DOMPoint(kotak.x + kotak.width, kotak.y).matrixTransform(matriks).x;
    const label = fig.querySelectorAll('.pg-axis span');
    return { ruang, plot: kanan - kiri, selisihKiri: kiri - label[0].getBoundingClientRect().left,
      selisihKanan: kanan - label[1].getBoundingClientRect().right };
  });
  assert.ok(plot >= ruang * .92, `plot hanya ${plot} dari ${ruang} px`);
  assert.ok(Math.abs(selisihKiri) <= 1 && Math.abs(selisihKanan) <= 1, 'label tanggal sejajar dengan plot');
}
function ukuranPng(buf) { return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; }

await tungguServer();
const browser = await chromium.launch();
try {
  for (const w of LEBAR) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 760 ? 844 : 900 }, acceptDownloads: true, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const galatHalaman = [];
    p.on('pageerror', e => galatHalaman.push(e.message));
    p.on('dialog', d => d.accept());
    const buka = async hash => { await p.goto(URL0 + hash); await p.waitForSelector('#page > *'); };

    await langkah(`[${w}px] L2 riwayat: buka dari Katalog & Scan → "Terakhir dilihat" → hapus`, async () => {
      await buka('#scan');
      await p.getByRole('button', { name: 'Tutup panduan' }).click();
      assert.equal(await p.locator('.recent').count(), 0);
      await buka('#catalog');
      await p.click('.list-row[data-id="tictac-sapi-panggang-80g"]');
      await p.waitForSelector('.focus-value');
      await buka('#scan');
      await p.click('[data-pick="diamond-milk-cokelat-125ml"]');
      await p.click('[data-act="confirm-scan"]');
      await p.waitForSelector('.focus-value');
      await buka('#scan');
      const item = await p.locator('.recent-item strong').allTextContents();
      assert.deepEqual(item, ['Diamond Milk', 'Tic Tac']);
      await tanpaGulirSamping(p, 'scan');
      await hurufMin(p, '.recent', 'riwayat');
      await foto(p, `${w}-l2-scan-riwayat`);
      await p.click('[data-act="riwayat-hapus"]');
      await p.click('#sheet [data-konfirmasi="ya"]');   // v0.5.2: lembar konfirmasi, bukan confirm()
      await p.waitForSelector('.recent', { state: 'detached' });
    });

    await langkah(`[${w}px] L3 belanja: ＋ Keranjang → lembar → halaman Keranjang per tanggal + ringkasan`, async () => {
      await buka('#product/diamond-milk-cokelat-125ml');
      await p.click('[data-act="add-basket"]');
      await p.waitForSelector('#beli-form');
      assert.equal(await p.inputValue('#beli-date'), hariIni);
      await p.click('[data-beli-d="1"]');
      assert.equal(await p.textContent('#beli-qty'), '2');
      await foto(p, `${w}-l3-lembar-belanja`);
      await p.click('#beli-form button[type="submit"]');
      await buka('#basket');
      assert.equal(await p.locator('.beli-row').count(), 1);
      const teks = await p.textContent('#page');
      assert.match(teks, /2 kemasan/);
      assert.match(teks, /7 hari terakhir/);
      assert.match(teks, /Bulan ini/);
      assert.match(teks, /28 g/);
      assert.equal(await p.textContent('#basket-count'), '2');
      await tanpaGulirSamping(p, 'keranjang');
      // Tabel ringkasan muat tanpa gulir di dalam tabel (kolom "Bulan ini" terlihat).
      const geser = await p.$eval('.table.ringkas', t => t.parentElement.scrollWidth - t.parentElement.clientWidth);
      assert.ok(geser <= 1, `tabel ringkasan bergeser ${geser} px`);
      await hurufMin(p, '.beli-row', 'baris belanja');
      await foto(p, `${w}-l3-keranjang`);
    });

    await langkah(`[${w}px] L4 Harian: "Dari keranjangku" → pilih → simpan → sisa berkurang → habis`, async () => {
      await buka('#daily');
      await p.click('[data-act="log"]');
      await p.click('#sheet [data-seg="sheet-sumber"][data-value="keranjang"]');
      await p.waitForSelector('.kk-row');
      assert.match(await p.textContent('.kk-row'), /Sisa \(perkiraan\): 250 ml dari 250 ml/);
      await foto(p, `${w}-l4-keranjangku`);
      await p.click('[data-pilih-beli]');
      await p.fill('#log-amount', '75');
      await p.click('#log-form button[type="submit"]');
      await p.waitForSelector('.entry');
      assert.match(await p.textContent('.entry'), /dari keranjangku/);
      await p.click('[data-act="log"]');
      await p.click('#sheet [data-seg="sheet-sumber"][data-value="keranjang"]');
      assert.match(await p.textContent('.kk-row'), /175 ml dari 250 ml/);
      await tanpaGulirSamping(p, 'lembar keranjangku');
      await hurufMin(p, '#sheet', 'lembar catat');
      await p.click('[data-habis-beli]');
      assert.equal(await p.locator('.kk-row').count(), 0);
      await p.click('#sheet [data-close]');
      const simpan = await p.evaluate(() => JSON.parse(localStorage.getItem('pilahgizi_v4')).tamu);
      assert.equal(simpan.consumption.length, 1);
      assert.equal(simpan.consumption[0].belanjaId, simpan.belanja[0].id);
      assert.equal(simpan.belanja[0].habis, true);
    });

    await langkah(`[${w}px] L5 Bagikan gambar: unduh PNG 1080 px (tanpa Web Share)`, async () => {
      await buka('#compare');
      await tanpaGulirSamping(p, 'bandingkan');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="bagikan-gambar"]')]);
      assert.match(dl.suggestedFilename(), /^pilahgizi-perbandingan-\d{4}-\d{2}-\d{2}\.png$/);
      const berkas = path.join(HASIL, `${w}-l5-${dl.suggestedFilename()}`);
      await dl.saveAs(berkas);
      const { w: lebar, h } = ukuranPng(fs.readFileSync(berkas));
      assert.equal(lebar, 1080); assert.ok(h > 900 && h < 2400, `tinggi ${h}`);
    });

    await langkah(`[${w}px] Bandingkan ABC–Buavita: centang hanya pada basis per 100 ml`, async () => {
      await buka('#compare');
      await p.selectOption('#compare-a', 'abc-minuman-buah-mangga-250ml');
      await p.selectOption('#compare-b', 'buavita-mangga-245ml');
      const gula = p.locator('.table.compare tr').filter({ hasText: 'Gula total' });
      assert.equal(await p.getAttribute('[data-seg="basis"][data-value="100"]', 'aria-checked'), 'true');
      assert.match(await gula.locator('td').nth(1).innerText(), /8,2 g/);
      assert.equal(await gula.locator('td').nth(1).getByRole('img', { name: 'Lebih rendah' }).count(), 1);
      await p.click('[data-seg="basis"][data-value="serving"]');
      assert.deepEqual(await gula.locator('td').allInnerTexts(), ['18 g', '20 g']);
      assert.equal(await p.locator('.table.compare .tick').count(), 0);
      await p.click('[data-seg="basis"][data-value="package"]');
      assert.deepEqual(await gula.locator('td').allInnerTexts(), ['22,5 g', '20 g']);
      assert.equal(await p.locator('.table.compare .tick').count(), 0);
      await p.click('[data-seg="basis"][data-value="100"]');
    });

    await langkah(`[${w}px] Header produk membedakan takaran tercetak dari ekuivalen`, async () => {
      await buka('#product/abc-minuman-buah-mangga-250ml');
      assert.match(await p.textContent('.product-head'), /Isi bersih: 250 ml\s+Takaran label: 200 ml\s+Label: 1 sajian · Ekuivalen hitungan: 1,25/);
      await buka('#product/buavita-mangga-245ml');
      assert.match(await p.textContent('.product-head'), /Basis label: 1 kemasan \(245 ml\)/);
      assert.doesNotMatch(await p.textContent('.product-head'), /Label: 1 sajian/);
    });

    await langkah(`[${w}px] Catat menahan Tab dan Shift+Tab, lalu Esc dan Back memulihkan fokus`, async () => {
      await buka('#product/abc-minuman-buah-mangga-250ml');
      const pemicu = p.locator('.actions [data-act="log"]');
      const aktif = () => p.locator(':focus');
      await pemicu.click();
      assert.equal(await aktif().getAttribute('id'), 'log-amount');
      await p.locator('#log-form [type="submit"]').focus();
      await p.keyboard.press('Tab');
      assert.equal(await aktif().getAttribute('aria-label'), 'Tutup');
      await p.keyboard.press('Shift+Tab');
      assert.equal(await aktif().getAttribute('type'), 'submit');
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => document.activeElement?.matches('.actions [data-act="log"]'));
      await pemicu.click();
      await p.goBack();
      await p.waitForFunction(() => document.activeElement?.matches('.actions [data-act="log"]'));
      assert.equal(await p.locator('.tab[aria-current="page"]').count(), 1);
    });

    await langkah(`[${w}px] Pernyataan alergen memisahkan kandungan, peralatan bersama, dan data kosong`, async () => {
      await buka('#product/garuda-pilus-sapi-panggang-80g');
      const alergen = p.getByRole('region', { name: 'Pernyataan alergen pada kemasan' });
      assert.match(await alergen.innerText(), /Mengandung: Mengandung alergen/);
      assert.match(await alergen.innerText(), /Dapat mengandung \/ peralatan bersama: Dapat mengandung gluten/);
      await buka('#product/buavita-mangga-245ml');
      assert.match(await alergen.innerText(), /Belum dicatat; periksa kemasan/);
    });

    await langkah(`[${w}px] L5 Bagikan gambar: navigator.share dengan file bila didukung`, async () => {
      await buka('#compare');
      await p.evaluate(() => {
        window.__dibagikan = null;
        Object.defineProperty(navigator, 'canShare', { configurable: true, value: d => Array.isArray(d.files) && d.files.length === 1 });
        Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { window.__dibagikan = { nama: d.files[0].name, tipe: d.files[0].type, ukuran: d.files[0].size }; } });
      });
      let unduh = false; p.once('download', () => { unduh = true; });
      await p.click('[data-act="bagikan-gambar"]');
      await p.waitForFunction(() => window.__dibagikan);
      const b = await p.evaluate(() => window.__dibagikan);
      assert.equal(b.tipe, 'image/png'); assert.ok(b.ukuran > 10000);
      assert.equal(unduh, false, 'tidak mengunduh bila share berhasil');
    });

    await langkah(`[${w}px] L6 sendok teh: mati bawaan → nyalakan di Pengaturan → produk/bandingkan/harian`, async () => {
      await buka('#product/diamond-milk-cokelat-125ml');
      assert.equal(await p.locator('.sdt').count(), 0);
      await buka('#settings');
      await p.check('[data-sendok]');
      await buka('#product/diamond-milk-cokelat-125ml');
      assert.match(await p.textContent('.focus-body .sdt'), /≈ 3½ sdt\s*\(1 sdt ≈ 4 g\)/);
      await tanpaGulirSamping(p, 'produk + sendok');
      await hurufMin(p, '.sdt', 'sendok');
      await foto(p, `${w}-l6-produk-sendok`);
      await buka('#compare');
      assert.ok(await p.locator('.duel .sdt').count() >= 2);
      await tanpaGulirSamping(p, 'bandingkan + sendok');
      await buka('#daily');
      await p.locator('.tile .sdt').first().waitFor();
      await buka('#research');
      assert.equal(await p.getAttribute('[data-seg="varian-gula"][data-value="gram+sendok"]', 'aria-checked'), 'true');
      await p.click('[data-seg="varian-gula"][data-value="gram"]');
      await buka('#product/diamond-milk-cokelat-125ml');
      assert.equal(await p.locator('.sdt').count(), 0);
    });

    /* ---------- v0.5.2 Bagian A: navigasi & tombol Kembali ---------- */
    const porsiAktif = () => p.getAttribute('[data-seg="portion"][aria-checked="true"]', 'data-value');
    const pilihProdukKedua = async id => {
      await p.click('.actions [data-act="compare-from"]');
      await p.click(`[data-pick="${id}"]`);
      await p.click('[data-act="confirm-scan"]');
    };
    await langkah(`[${w}px] A scan → produk → foto produk kedua → bandingkan → kembali: keadaan pulih`, async () => {
      await buka('#scan');
      await p.fill('#scan-search', 'cokelat');
      await p.click('[data-pick="diamond-milk-cokelat-125ml"]');
      await p.click('[data-act="confirm-scan"]');
      await p.waitForSelector('.focus-value');
      assert.equal(await p.locator('.backbar .back').count(), 1, 'produk punya Kembali');
      await p.click('[data-seg="portion"][data-value="half"]');
      await p.click('.actions [data-act="compare-from"]');
      await p.waitForSelector('#drop');
      assert.equal(await p.locator('[data-act="confirm-scan"]').isDisabled(), true);
      assert.equal(await p.locator('[data-pick="diamond-milk-cokelat-125ml"]').count(), 0);
      assert.equal(await p.locator('[data-pick="tictac-sapi-panggang-80g"]').count(), 0);
      assert.equal(await p.evaluate(() => !!(document.getElementById('drop').compareDocumentPosition(document.getElementById('scan-search')) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
      await p.setInputFiles('#photo-input', fotoUji);
      await p.waitForSelector('.photo img');
      assert.equal(await p.locator('[data-act="confirm-scan"]').isDisabled(), true);
      await p.fill('#scan-search', 'ultra');
      await p.click('[data-pick="ultra-milk-uht-cokelat-125ml"]');
      assert.match(await p.locator('[data-act="confirm-scan"]').innerText(), /Ya, ini Susu UHT/);
      assert.match(p.url(), /#scan-bandingkan\//);
      await p.click('[data-act="confirm-scan"]');
      await p.waitForSelector('#compare-a');
      assert.equal(await p.inputValue('#compare-a'), 'diamond-milk-cokelat-125ml', 'produk asal = A');
      assert.equal(await p.inputValue('#compare-b'), 'ultra-milk-uht-cokelat-125ml', 'produk kedua = B');
      assert.equal(await p.locator('.backbar .back').count(), 1, 'Bandingkan dari produk punya Kembali');
      await foto(p, `${w}-a-bandingkan-kembali`);
      await p.click('.backbar .back');
      await p.waitForSelector('.photo img');
      assert.equal(await p.inputValue('#scan-search'), 'ultra');
      await p.click('.backbar .back');
      await p.waitForSelector('.focus-value');
      assert.equal(await porsiAktif(), 'half', 'porsi yang dipilih pulih');
      await p.goBack();
      await p.waitForSelector('#scan-search');
      assert.equal(await p.inputValue('#scan-search'), 'cokelat', 'kata kunci pulih');
      assert.equal(await p.getAttribute('[data-pick="diamond-milk-cokelat-125ml"]', 'aria-pressed'), 'true', 'pilihan kandidat pulih');
      assert.match(p.url(), /#scan$/);
    });

    await langkah(`[${w}px] A katalog → produk → alternatif → produk lain → Kembali dua kali; posisi gulir pulih`, async () => {
      await buka('#catalog');
      await p.fill('#catalog-search', 'cokelat');
      await p.click('.list-row[data-id="diamond-milk-cokelat-125ml"]');
      await p.waitForSelector('.alt');
      await p.click('[data-seg="portion"][data-value="custom"]');
      await p.fill('#custom-amount', '100');
      const alternatif = p.locator('.alt [data-act="open-product"][data-id="ultra-milk-uht-cokelat-125ml"]');
      await alternatif.scrollIntoViewIfNeeded();
      const y0 = await p.evaluate(() => window.scrollY);
      await alternatif.click();
      await p.waitForFunction(() => /Susu UHT/.test(document.querySelector('.product-head h1')?.textContent || ''));
      assert.equal(await p.evaluate(() => window.scrollY), 0, 'produk baru mulai dari atas');
      await p.click('.backbar .back');
      await p.waitForFunction(() => /Diamond Milk/.test(document.querySelector('.product-head h1')?.textContent || ''));
      assert.equal(await porsiAktif(), 'custom');
      assert.equal(await p.inputValue('#custom-amount'), '100', 'jumlah "Atur" pulih');
      const y1 = await p.evaluate(() => window.scrollY);
      assert.ok(Math.abs(y1 - y0) <= 2, `gulir pulih: ${y1} vs ${y0}`);
      await p.goBack();
      await p.waitForSelector('#catalog-search');
      assert.equal(await p.inputValue('#catalog-search'), 'cokelat');
      assert.equal(await p.locator('.list-row').count(), 2, 'hasil pencarian tetap');
    });

    await langkah(`[${w}px] A link langsung: #compare dan #product/… → back/Kembali tetap di situs`, async () => {
      await p.goto('about:blank');
      await buka('#compare');
      await p.goBack();
      assert.ok(p.url().startsWith(URL0), `masih di situs: ${p.url()}`);
      assert.match(p.url(), /#scan$/);
      await p.waitForSelector('#scan-search');
      await p.goto('about:blank');
      await buka('#product/tictac-sapi-panggang-80g');
      await p.click('.backbar .back');
      await p.waitForSelector('#catalog-search');
      assert.match(p.url(), /#catalog$/);
      await p.goBack();
      assert.match(p.url(), /#scan$/, 'induk Katalog = Scan, masih di situs');
    });

    await langkah(`[${w}px] A lembar terbuka + back browser → lembar tertutup, halaman tetap`, async () => {
      await buka('#product/diamond-milk-cokelat-125ml');
      await p.click('.actions [data-act="add-basket"]');
      await p.waitForSelector('#beli-form');
      await p.goBack();
      await p.waitForSelector('#sheet-backdrop', { state: 'hidden' });
      assert.match(p.url(), /#product\/diamond-milk-cokelat-125ml$/);
      await p.waitForSelector('.focus-value');
      // Tutup dengan × lalu back → pindah ke halaman sebelumnya, bukan tertahan di entri lembar.
      await p.click('.actions [data-act="log"]');
      await p.waitForSelector('#log-form');
      await p.click('#sheet [data-close]');
      await p.waitForSelector('#sheet-backdrop', { state: 'hidden' });
      await p.waitForFunction(() => !history.state?.lembar);
      assert.match(p.url(), /#product\/diamond-milk-cokelat-125ml$/);
    });

    await langkah(`[${w}px] A Mode Peneliti → Kembali → Pengaturan; Scan produk lain membuka pemilih foto`, async () => {
      await buka('#settings');
      await p.click('[data-go="research"]');
      await p.waitForSelector('#r-product');
      await p.click('.backbar .back');
      await p.waitForSelector('#product-form', { state: 'attached' });
      assert.match(p.url(), /#settings$/);
      await buka('#product/diamond-milk-cokelat-125ml');
      const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.actions [data-act="scan-lain"]')]);
      assert.ok(fc, 'pemilih foto terbuka');
      assert.match(p.url(), /#scan$/);
      assert.equal(await p.locator('#drop').count(), 1, 'foto lama dikosongkan');
      await tanpaGulirSamping(p, 'scan');
    });

    /* ---------- v0.5.2 Bagian B ---------- */
    await langkah(`[${w}px] galeri kosong: foto tampil, model tidak dimuat, produk dikonfirmasi manual`, async () => {
      const scan = await browser.newPage({ viewport: p.viewportSize(), serviceWorkers: 'block' });
      try {
        await scan.route('**/models/gallery.json', r => r.fulfill({ json: { ...galeriBawaan, references: [], unknowns: [] } }));
        await scan.goto(URL0 + '#scan');
        await scan.getByRole('button', { name: 'Tutup panduan' }).click();
        assert.match(await scan.textContent('.footer'), /Katalog bawaan bersumber dari label kemasan/);
        const panelFoto = scan.locator('.grid-2 > section').first();
        const ambil = panelFoto.getByRole('button', { name: /Ambil atau unggah foto/ });
        const cari = scan.locator('#kandidat').getByRole('searchbox', { name: 'Produk apa ini?' });
        assert.match(await panelFoto.locator('.step').innerText(), /Foto kemasan/);
        const fotoAwal = await ambil.boundingBox();
        assert.ok(fotoAwal.y + fotoAwal.height <= (scan.viewportSize()?.height ?? 0), 'tombol foto terlihat tanpa menggulir');
        const posisiCari = await cari.boundingBox();
        assert.ok(w < 760 ? posisiCari.y > fotoAwal.y : posisiCari.x > fotoAwal.x, 'pencarian mengikuti panel foto');
        await foto(scan, `${w}-scan-foto-utama`);
        await scan.setInputFiles('#photo-input', fotoUji);
        await scan.waitForSelector('.photo img');
        await scan.waitForSelector('.photo .chip');
        assert.match(await scan.textContent('#ml-area'), /Pilih produk secara manual/);
        assert.equal(await scan.locator('.ml-list').count(), 0);
        assert.equal(await scan.evaluate(() => PGVision.isLoaded()), false);
        await scan.click('[data-pick="tictac-sapi-panggang-80g"]');
        await scan.click('[data-act="confirm-scan"]');
        await scan.waitForSelector('.focus-value');
        assert.match(await scan.textContent('.product-head h1'), /Tic Tac/);
      } finally {
        await scan.close();
      }
    });

    await langkah(`[${w}px] galeri bawaan → model dimuat, kandidat tampil dan tetap perlu konfirmasi`, async () => {
      const scan = await browser.newPage({ viewport: p.viewportSize(), serviceWorkers: 'block' });
      try {
        await scan.goto(URL0 + '#scan');
        await scan.waitForSelector('#ml-area .idle:has-text("kandidat otomatis")');
        assert.equal(await scan.evaluate(() => PGVision.isLoaded()), false);
        // Asap integrasi dengan thumbnail referensi, bukan uji akurasi foto baru.
        for (const id of ['abc-minuman-buah-mangga-250ml', 'buavita-mangga-245ml', 'wafello-cheddar-gelati-38g']) {
          const { thumb } = galeriBawaan.references.find(f => f.productId === id);
          await scan.setInputFiles('#photo-input', { name: 'referensi.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(thumb.split(',')[1], 'base64') });
          await scan.waitForSelector(`.ml-list [data-pick="${id}"]`, { timeout: 60000 });
          assert.equal(await scan.evaluate(() => PGVision.isLoaded()), true);
        }
        assert.equal(await scan.locator('.focus-value').count(), 0);
        await foto(scan, `${w}-galeri-bawaan-kandidat`);
        await scan.click('.ml-list [data-pick="wafello-cheddar-gelati-38g"]');
        await scan.click('[data-act="confirm-scan"]');
        await scan.waitForSelector('.focus-value');
        assert.match(await scan.textContent('.product-head h1'), /Wafer/);
      } finally {
        await scan.close();
      }
    });

    await langkah(`[${w}px] B9/B4 galeri lokal → progres unduhan model → kandidat (ponsel: digulir ke kandidat); foto tetap ada setelah Kembali`, async () => {
      await buka('#research');
      await p.selectOption('#r-product', 'diamond-milk-cokelat-125ml');
      await p.setInputFiles('#enroll-input', fotoUji);
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('pilahgizi_gallery_local_v1') || '{}').references?.length === 1);
      await buka('#scan');
      await p.reload();
      await p.waitForSelector('#photo-input', { state: 'attached' });
      await p.evaluate(() => {
        // Catat apakah bilah progres sempat tampil (unduhan lokal bisa sangat cepat).
        window.__progres = [];
        new MutationObserver(() => { const el = document.querySelector('.unduh small'); if (el) window.__progres.push(el.textContent); }).observe(document.getElementById('page'), { childList: true, subtree: true });
      });
      await p.setInputFiles('#photo-input', fotoUji);
      await p.waitForSelector('.ml-list .pick', { timeout: 60000 });
      const progres = await p.evaluate(() => window.__progres);
      assert.ok(progres.length > 0, 'bilah progres tampil');
      assert.match(progres[progres.length - 1], /dari 1\d,\d MB · \d+%/);
      if (w < 760) {
        await p.waitForTimeout(800);
        const atas = await p.$eval('#kandidat', el => el.getBoundingClientRect().top);
        assert.ok(atas >= 0 && atas < 140, `kandidat di atas layar (top ${atas})`);
      }
      await foto(p, `${w}-b4-kandidat`);
      await p.click('.ml-list .pick');
      await p.click('[data-act="confirm-scan"]');
      await p.waitForSelector('.focus-value');
      await p.goBack();
      await p.waitForSelector('.ml-list .pick');
      assert.equal(await p.locator('.photo img').count(), 1, 'foto & kandidat tetap ada setelah Kembali');
      // Model sudah dimuat: tidak ada unduhan lagi di sesi ini.
      assert.equal(await p.evaluate(() => PGVision.isLoaded()), true);
      await p.evaluate(() => localStorage.removeItem('pilahgizi_gallery_local_v1'));
      await p.reload();
    });

    await langkah(`[${w}px] B1 catat dari produk → tetap di produk + "Lihat Harian"; B2 hapus → Urungkan`, async () => {
      await buka('#product/tictac-sapi-panggang-80g');
      await p.click('.actions [data-act="log"]');
      await p.click('#log-form button[type="submit"]');
      await p.waitForSelector('.toast-aksi');
      assert.match(p.url(), /#product\/tictac-sapi-panggang-80g$/);
      assert.equal(await p.textContent('.toast-aksi'), 'Lihat Harian');
      await foto(p, `${w}-b1-tercatat`);
      await p.click('.toast-aksi');
      await p.waitForSelector('.entry');
      const n = await p.locator('.entry').count();
      await p.locator('.entry [data-act="del-entry"]').first().click();
      assert.equal(await p.locator('.entry').count(), n - 1, 'langsung terhapus, tanpa dialog');
      await p.click('.toast-aksi:text("Urungkan")');
      assert.equal(await p.locator('.entry').count(), n, 'dikembalikan');
    });

    await langkah(`[${w}px] B5 kolom "Atur": kursor tidak melompat, elemen input tidak diganti`, async () => {
      await buka('#product/diamond-milk-cokelat-125ml');
      await p.click('[data-seg="portion"][data-value="custom"]');
      await p.evaluate(() => { document.getElementById('custom-amount').__lama = true; });
      await p.type('#custom-amount', '250');
      assert.equal(await p.evaluate(() => document.getElementById('custom-amount').__lama === true && document.activeElement.id === 'custom-amount'), true);
      assert.match(await p.textContent('.focus-value'), /28 g/);
      await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.keyboard.type('1');
      assert.equal(await p.inputValue('#custom-amount'), '2150', 'sisipan di tengah tetap di posisi kursor');
    });

    await langkah(`[${w}px] B6 tukar A ↔ B; B7 "Hari ini"; B10 kosong → tombol tindakan`, async () => {
      await buka('#product/diamond-milk-cokelat-125ml');
      await pilihProdukKedua('ultra-milk-uht-cokelat-125ml');
      const b0 = await p.inputValue('#compare-b');
      await p.click('[data-act="compare-swap"]');
      assert.equal(await p.inputValue('#compare-a'), b0);
      assert.equal(await p.inputValue('#compare-b'), 'diamond-milk-cokelat-125ml');
      await tanpaGulirSamping(p, 'bandingkan + tukar');
      await buka('#daily');
      assert.equal(await p.isDisabled('[data-act="day-today"]'), true);
      await p.click('[data-act="day"][data-d="-1"]'); await p.click('[data-act="day"][data-d="-1"]');
      await p.click('[data-act="day-today"]');
      assert.match(await p.textContent('.date-nav span'), /^Hari ini/);
      await tanpaGulirSamping(p, 'harian');
      await p.click('[data-act="day"][data-d="-5"], [data-act="day"][data-d="-1"]');
      await p.waitForSelector('.empty [data-act="log"]');
      await buka('#catalog');
      await p.fill('#catalog-search', 'tidak-ada-xyz');
      await p.click('[data-act="katalog-reset"]');
      assert.equal(await p.locator('.list-row').count(), 8);
    });

    await langkah(`[${w}px] B8 target sentuh ≥ 44×44 px (ponsel)`, async () => {
      if (w >= 760) return;
      const cek = async label => {
        const kecil = await p.$$eval('#page button, #page a[href], footer a[href], #page summary, #page select, #page input:not([type=hidden]):not([type=checkbox]), #page label.check, .tabs .tab, .topbar button, .topbar a, #sheet button, .toast-aksi', els => els
          .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
          .map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 24) || e.id || e.className, Math.round(r.width), Math.round(r.height)]; })
          .filter(([, lw, lh]) => lw < 44 || lh < 44));
        assert.deepEqual(kecil, [], `${label}: target < 44 px`);
      };
      for (const h of ['#scan', '#catalog', '#product/diamond-milk-cokelat-125ml', '#scan-bandingkan/diamond-milk-cokelat-125ml', '#compare', '#basket', '#daily', '#settings', '#research', '#metodologi']) {
        await buka(h);
        await p.$$eval('#page details', ds => ds.forEach(d => { d.open = true; }));
        await cek(h);
      }
      await buka('#product/diamond-milk-cokelat-125ml');
      await p.click('.actions [data-act="log"]');
      await cek('lembar catat');
      await p.click('#sheet [data-seg="sheet-sumber"][data-value="keranjang"]');
      await cek('lembar keranjangku');
    });

    /* ---------- v0.5.2 Bagian C: temuan audit yang diperbaiki ---------- */
    await langkah(`[${w}px] C tab menyala = asal produk; tabel muat di layar; notifikasi tidak menutupi lembar; tombol konfirmasi scan terlihat`, async () => {
      const tabAktif = () => p.getAttribute('.tabs .tab.active', 'data-go');
      await buka('#catalog');
      await p.click('.list-row[data-id="tictac-sapi-panggang-80g"]');
      await p.waitForSelector('.focus-value');
      assert.equal(await tabAktif(), 'catalog', 'produk dari Katalog → tab Katalog');
      await buka('#scan');
      await p.click('[data-pick="ultra-milk-uht-cokelat-125ml"]');
      await p.click('[data-act="confirm-scan"]');
      await p.waitForSelector('.focus-value');
      assert.equal(await tabAktif(), 'scan', 'produk dari Scan → tab Scan');
      // Tabel gizi lengkap & tabel Bandingkan tidak bergeser (kolom B tidak tersembunyi).
      await p.click('summary:text("Tabel gizi lengkap")');
      const geser = sel => p.$eval(sel, t => t.parentElement.scrollWidth - t.parentElement.clientWidth);
      assert.ok(await geser('details[open] .table') <= 1, 'tabel gizi lengkap bergeser');
      await pilihProdukKedua('diamond-milk-cokelat-125ml');
      assert.ok(await geser('.table.compare') <= 1, 'tabel Bandingkan bergeser');
      // Notifikasi saat lembar terbuka berada di atas, tidak menutupi tombol lembar.
      await buka('#product/diamond-milk-cokelat-125ml');
      await p.reload();
      await p.click('.actions [data-act="add-basket"]');
      await p.click('#beli-form button[type="submit"]');
      await p.click('.actions [data-act="log"]');
      await p.waitForSelector('#toast-region .toast');
      const [toastBawah, lembarAtas] = await Promise.all([p.$eval('#toast-region', e => e.getBoundingClientRect().bottom), p.$eval('#sheet', e => e.getBoundingClientRect().top)]);
      if (w < 760) assert.ok(toastBawah <= lembarAtas, `notifikasi (${toastBawah}) di atas lembar (${lembarAtas})`);
      await p.click('#sheet [data-close]');
      // Ponsel: tombol "Ya, ini …" terlihat tanpa menggulir melewati daftar manual.
      await buka('#scan');
      await p.click('[data-pick="abc-minuman-buah-mangga-250ml"]');
      const r = await p.$eval('[data-act="confirm-scan"]', e => e.getBoundingClientRect());
      if (w < 760) assert.ok(r.bottom <= 844 - 70 && r.top > 0, `tombol konfirmasi terlihat (top ${r.top}, bottom ${r.bottom})`);
    });

    await langkah(`[${w}px] tidak ada galat JavaScript`, async () => { assert.deepEqual(galatHalaman, []); });
    await ctx.close();
  }

  await langkah('migrasi keranjang lama di browser: entri bertanggal hari ini + catatan; data lama disimpan', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.goto(URL0 + '#scan');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('pilahgizi_v3', JSON.stringify({ version: '0.5.0', products: [], basket: { 'tictac-sapi-panggang-80g': 3, 'hilang': 1 }, consumption: [] })); });
    const asli = await p.evaluate(() => localStorage.getItem('pilahgizi_v3'));
    await p.goto(URL0 + '#basket'); await p.reload();
    await p.waitForSelector('.beli-row');
    const t = await p.textContent('#page');
    assert.match(t, /dipindahkan dari keranjang lama, tanggal beli tidak diketahui/);
    assert.match(t, /tidak dipindahkan karena produknya tidak ada di katalog: hilang/);
    const s = await p.evaluate(() => JSON.parse(localStorage.getItem('pilahgizi_v4')).tamu);
    assert.deepEqual(s.keranjang_lama.isi, { 'tictac-sapi-panggang-80g': 3, hilang: 1 });
    assert.equal(s.belanja[0].date, hariIni);
    assert.equal(await p.evaluate(() => localStorage.getItem('pilahgizi_v3')), asli);
    await p.reload();
    assert.equal(await p.locator('.beli-row').count(), 1);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('pilahgizi_v4')).tamu), s);
    await ctx.close();
  });

  await langkah('cadangan ekspor dapat diimpor kembali; cadangan tidak konsisten tidak menimpa simpanan', async () => {
    const ctx = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
    try {
      const p = await ctx.newPage();
      await p.goto(URL0 + '#settings');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="export"]')]);
      const data = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      const impor = () => p.setInputFiles('#import-input', { name: 'cadangan.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
      const simpanan = () => p.evaluate(() => localStorage.getItem('pilahgizi_v4'));
      const sebelum = await simpanan();
      const abc = 'abc-minuman-buah-mangga-250ml';
      data.katalog_v2[abc].gizi[0].nilai.sugar.nilai = 9;
      await impor();
      await p.getByText(/Cadangan tidak konsisten/).waitFor();
      assert.equal(await simpanan(), sebelum);
      data.katalog_v2[abc].gizi[0].nilai.sugar.nilai = 18;
      await impor();
      await p.click('[data-konfirmasi="ya"]');
      const baris = p.locator(`[data-act="open-product"][data-id="${abc}"]`);
      assert.match(await baris.innerText(), /Data impor · belum diperiksa/);
      await baris.click();
      assert.match(await p.textContent('.product-head'), /Data impor · belum diperiksa/);
      await p.reload();
      assert.match(await p.textContent('.product-head'), /Data impor · belum diperiksa/);
    } finally { await ctx.close(); }
  });

  await langkah('file repo tertutup (404) & file aplikasi terbuka lewat serve.py', async () => {
    const status = async x => {
      const r = await fetch(URL0 + x);
      await r.arrayBuffer();
      return r.status;
    };
    for (const x of ['CLAUDE.md', 'docs/ROADMAP.md', 'tests/ui-asap.test.js', 'package.json']) assert.equal(await status(x), 404, x);
    for (const x of ['app.js', 'belanja.js', 'gula-sendok.js', 'profil.js', 'paket.js', 'acuan-gizi.js', 'ringkasan-harian.js', 'data/contoh/contoh_label_asli.v2.json']) assert.equal(await status(x), 200, x);
  });

  for (const w of LEBAR) {
    await langkah(`[${w}px] v0.6 tamu → profil dan berat → Harian, Plus, dan institusi`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 760 ? 844 : 900 }, acceptDownloads: true, serviceWorkers: 'block' });
      try {
        const p = await ctx.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        const buka = hash => p.goto(URL0 + hash);
        const act = value => p.locator(`[data-act="${value}"]`).first();
        await buka('#scan');
        await p.locator('.pg-intro').waitFor();
        assert.equal(await p.locator('.pg-sponsor').count(), 0);
        assert.ok((await p.locator('.pg-intro').boundingBox()).y < (await p.locator('#drop').boundingBox()).y);
        assert.equal(await p.locator('.tab svg use').count(), 5);
        assert.equal(await p.locator('.pg-intro li').count(), 3);
        await foto(p, `${w}-v06-scan-onboarding`);
        const [pemilih] = await Promise.all([p.waitForEvent('filechooser'), act('mulai-foto').click()]);
        assert.equal(await pemilih.element().getAttribute('id'), 'photo-input');
        await p.reload();
        assert.equal(await p.locator('.pg-intro').count(), 0);
        assert.ok((await p.locator('#drop').boundingBox()).y < (await p.locator('#kandidat .step').boundingBox()).y || w >= 760);
        await buka('#masuk');
        await foto(p, `${w}-v06-masuk-kosong`);
        await act('mode-tamu').click();
        await buka('#daily');
        assert.match(await p.locator('.pg-dashboard').innerText(), /Mode tamu/);
        assert.doesNotMatch(await p.locator('.tiles').innerText(), /0 (g|kkal|mg)/);
        await foto(p, `${w}-v06-harian-tamu`);
        await buka('#basket');
        await foto(p, `${w}-v06-keranjang-kosong`);
        await buka('#masuk');
        await act('profil-baru').click();
        await p.fill('[name=nama]', 'Ayu Contoh');
        await p.selectOption('[name=kelompok]', '1-1');
        await p.fill('[name=tinggi]', '160,5');
        await p.fill('[name=awal]', '55');
        await p.getByRole('checkbox', { name: 'Susu', exact: true }).check();
        await p.selectOption('[name=aktivitas]', 'Sedang');
        await p.getByRole('button', { name: 'Simpan profil' }).click();
        assert.match(await p.locator('.pg-jumbo').innerText(), /55/);
        assert.match(await p.locator('.pg-summary').innerText(), /160,5 cm[\s\S]*21,4 kg\/m²/);
        await p.fill('#berat-form [name=tanggal]', new Date(Date.now() - 86400000).toLocaleDateString('sv-SE'));
        await p.fill('#berat-form [name=kg]', '54');
        await p.getByRole('button', { name: 'Catat berat' }).click();
        await p.locator('.pg-chart > svg').waitFor();
        await p.getByRole('button', { name: '7 hari', exact: true }).click();
        assert.equal(await p.locator('.pg-chart tbody tr').count(), 2);
        await grafikSelebarKartu(p);
        await p.locator('#toast-region .toast').waitFor({ state: 'hidden' });
        await tanpaGulirSamping(p, 'profil');
        await foto(p, `${w}-v06-profil`);
        await buka('#masuk');
        await foto(p, `${w}-v06-pilihan-profil`);
        await buka('#daily');
        assert.match(await p.locator('.pg-dashboard').innerText(), /Perempuan, 19–29 tahun/);
        await act('log').click();
        assert.equal(await p.locator('#sheet .pg-sponsor').count(), 0);
        await p.fill('#log-amount', '20');
        await p.click('#log-form button[type=submit]');
        assert.match(await p.locator('.pg-trend-empty').innerText(), /satu tanggal/);
        assert.match(await p.locator('.entry-val').innerText(), /Gula total 0 g/);
        await act('log').click();
        await p.selectOption('#log-product', 'abc-minuman-buah-mangga-250ml');
        await p.fill('#log-date', new Date(Date.now() - 86400000).toLocaleDateString('sv-SE'));
        await p.click('#log-form button[type=submit]');
        await p.locator('#sheet-backdrop').waitFor({ state: 'hidden' });
        await p.getByRole('button', { name: 'Hari ini', exact: true }).click();
        await p.locator('.pg-chart > svg').waitFor();
        await grafikSelebarKartu(p);
        assert.match(await p.locator('.pg-rings').innerText(), /2\.250 kkal/);
        assert.equal(await p.locator('#toast-region .toast').count(), 1);
        await p.locator('#toast-region .toast').waitFor({ state: 'hidden', timeout: 4900 });
        await foto(p, `${w}-v06-harian`);
        await buka('#catalog');
        await p.locator('.pg-sponsor').waitFor();
        await foto(p, `${w}-v06-katalog-sponsor`);
        await buka('#scan');
        assert.match(await p.locator('[data-pick="ultra-milk-uht-cokelat-125ml"] .pg-preferensi').innerText(), /Cocok dengan preferensimu/);
        assert.match(await p.locator('[data-pick="abc-minuman-buah-mangga-250ml"] .pg-preferensi').innerText(), /Dapat mengandung|dapat mengandung/);
        assert.equal(await p.locator('[data-pick="buavita-mangga-245ml"] .pg-preferensi').count(), 0);
        await buka('#product/ultra-milk-uht-cokelat-125ml');
        await p.locator('.pg-sponsor').waitFor();
        assert.equal(await p.locator('table .pg-sponsor').count(), 0);
        assert.match(await p.locator('.product-head + .pg-preferensi').innerText(), /Cocok dengan preferensimu/);
        assert.doesNotMatch(await p.locator('.product-head + .pg-preferensi').innerText(), /\bskim\b/i);
        assert.equal(await p.locator('.fold summary svg use[href="#ikon-down"]').count(), 4);
        await foto(p, `${w}-v06-produk-sponsor`);
        await buka('#paket');
        await p.getByRole('button', { name: 'Tahunan' }).click();
        assert.match(await p.locator('.pg-plus').innerText(), /Rp150\.000[\s\S]*Hemat setara 2 bulan/);
        assert.equal(await p.locator('.pg-plus').evaluate(el => getComputedStyle(el).borderTopWidth), '2px');
        assert.equal(await p.locator('.pg-plan-features .table-wrap').evaluate(el => el.scrollWidth <= el.clientWidth), true);
        const kartu = await p.locator('.pg-paket .pg-price').evaluateAll(daftar => daftar.map(el => {
          const kotak = el.getBoundingClientRect(), gaya = getComputedStyle(el);
          const tombol = el.querySelector('.btn').getBoundingClientRect();
          const baris = [...el.querySelectorAll('.pg-price-check li')].map(li => li.getBoundingClientRect());
          return { tinggi: kotak.height, sisa: kotak.bottom - tombol.bottom - parseFloat(gaya.paddingBottom) - parseFloat(gaya.borderBottomWidth),
            jeda: baris.slice(1).map((b, i) => b.top - baris[i].bottom) };
        }));
        if (w >= 760) assert.ok(Math.abs(kartu[0].tinggi - kartu[1].tinggi) <= 1);
        for (const { sisa, jeda } of kartu) {
          assert.ok(Math.abs(sisa) <= 1, 'tombol menempel di bawah kartu');
          assert.deepEqual(jeda, [10, 10], 'jarak daftar ringkas dan seragam');
        }
        await p.getByText('Apakah peringatan alergen berbayar?').click();
        await foto(p, `${w}-v06-paket`);
        await act('coba-plus').click();
        await p.getByText('SIMULASI — tidak ada pembayaran sungguhan').waitFor();
        await foto(p, `${w}-v06-qris-demo`);
        await p.keyboard.press('Shift+Tab');
        assert.equal(await p.evaluate(() => document.activeElement.hasAttribute('data-plus-aktif')), true);
        await p.click('[data-plus-aktif]');
        await act('akhir-plus').waitFor();
        await foto(p, `${w}-v06-paket-aktif`);
        await buka('#catalog');
        assert.equal(await p.locator('.pg-sponsor').count(), 0);
        await buka('#compare');
        await p.selectOption('#compare-a', 'abc-minuman-buah-mangga-250ml');
        await p.selectOption('#compare-b', 'buavita-mangga-245ml');
        await p.selectOption('#compare-c', { index: 1 });
        await p.selectOption('#compare-d', { index: 1 });
        assert.equal(await p.locator('table.compare thead th').count(), 5);
        assert.equal(await p.locator('table.compare .tick').count(), 0);
        await tanpaGulirSamping(p, 'banding 4');
        await foto(p, `${w}-v06-banding-empat`);
        await buka('#daily');
        await p.getByRole('button', { name: '30 hari', exact: true }).click();
        assert.equal(await p.locator('.pg-chart tbody tr').count(), 30);
        await act('laporan').click();
        await foto(p, `${w}-v06-laporan`);
        const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Unduh CSV' }).click()]);
        const laporan = fs.readFileSync(await dl.path(), 'utf8');
        assert.match(laporan, /Acuan kelompok/);
        assert.doesNotMatch(laporan, /Ayu Contoh/);
        await buka('#paket');
        await act('akhir-plus').click();
        await buka('#compare');
        assert.equal(await p.locator('table.compare thead th').count(), 3);
        await buka('#catalog');
        await p.locator('.pg-sponsor').waitFor();
        await buka('#gabung');
        await foto(p, `${w}-v06-gabung`);
        await p.fill('[name=kode]', 'FIKTIF');
        await p.getByRole('button', { name: 'Gabung institusi demo' }).click();
        await p.getByText(/Kode tidak dikenali/).waitFor();
        await p.getByRole('button', { name: 'Gabung institusi demo' }).click();
        assert.equal(await p.locator('#toast-region .toast.error').count(), 1);
        await p.locator('[data-go="daily"].tab').click();
        assert.equal(await p.locator('#toast-region .toast').count(), 0);
        await p.goBack();
        await p.fill('[name=kode]', 'FIKTIF');
        await p.getByRole('button', { name: 'Gabung institusi demo' }).click();
        await p.getByText(/Kode tidak dikenali/).waitFor();
        await p.goBack();
        assert.equal(await p.locator('#toast-region .toast').count(), 0);
        await buka('#gabung');
        await p.fill('[name=kode]', 'KAMPUS-DEMO');
        await p.getByRole('button', { name: 'Gabung institusi demo' }).click();
        await p.getByRole('heading', { name: 'Kampus Contoh' }).waitFor();
        await foto(p, `${w}-v06-institusi-aktif`);
        await buka('#daily');
        assert.equal(await p.locator('.pg-sponsor').count(), 0);
        assert.equal(await act('laporan').count(), 0);
        await p.click('#theme-toggle');
        await foto(p, `${w}-v06-harian-gelap`);
        await buka('#paket');
        await foto(p, `${w}-v06-paket-gelap`);
        await buka('#privasi');
        await p.click('#theme-toggle');
        await foto(p, `${w}-v06-privasi`);
        await buka('#settings');
        await foto(p, `${w}-v06-pengaturan`);
        assert.deepEqual(errors, []);
      } finally { await ctx.close(); }
    });
  }
  for (const w of LEBAR) {
    await langkah(`[${w}px] v0.7 label, porsi, kuis, pencarian, demo, dan cetak`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, acceptDownloads: true });
      try {
        const p = await ctx.newPage(), errors = [];
        p.on('pageerror', e => errors.push(e.message));
        const act = a => p.locator(`[data-act="${a}"]`).first();
        const buka = hash => p.goto(URL0 + hash);
        const cocok = async (sel, re) => assert.match(await p.locator(sel).innerText(), re);
        const duaTema = async (layar, siap = async () => {}) => {
          await siap();
          await tanpaGulirSamping(p, layar);
          await foto(p, `${w}-v07-${layar}`);
          await p.click('#theme-toggle');
          await siap();
          await tanpaGulirSamping(p, layar + ' gelap');
          await foto(p, `${w}-v07-${layar}-gelap`);
          await p.click('#theme-toggle');
        };
        await buka('#catalog');
        await p.waitForFunction(() => document.querySelector('#status-offline')?.textContent.trim() === 'Siap offline');
        await p.check('#catalog-multi');
        assert.ok(await p.locator('#catalog-list .list-row').count() < 8);
        assert.equal(await p.locator('#catalog-list [data-id="abc-minuman-buah-mangga-250ml"]').count(), 1);
        assert.equal(await p.locator('#catalog-list [data-id="buavita-mangga-245ml"]').count(), 0);
        await p.fill('#catalog-search', 'Buavita');
        await act('katalog-reset').click();
        assert.equal(await p.isChecked('#catalog-multi'), false);
        assert.equal(await p.locator('#catalog-list .list-row').count(), 8);
        await duaTema('katalog');
        await buka('#product/abc-minuman-buah-mangga-250ml');
        await cocok('.lorong-sajian', /22,5 g/);
        await cocok('.lorong-sajian', /1,25 sajian/);
        await cocok('.lorong-porsi', /\+22,5 g/);
        await p.click('[data-seg="portion"][data-value="custom"]');
        assert.ok(await p.locator('[data-seg="portion"][data-value="custom"]').evaluate(el => {
          const a = el.getBoundingClientRect(), b = el.parentElement.getBoundingClientRect();
          return a.right <= b.right && a.width >= 44 && a.height >= 44;
        }));
        await p.fill('#custom-amount', '200');
        await cocok('.lorong-porsi', /\+18 g/);
        await p.click('[data-seg="portion"][data-value="package"]');
        await p.locator('[data-act="log"]').click();
        await p.locator('#sheet button[type="submit"], #sheet form .primary').first().click();
        await p.locator('#sheet-backdrop').waitFor({ state: 'hidden' });
        await cocok('.lorong-porsi', /Catatan: 22,5 g/);
        await foto(p, `${w}-v07-produk`);
        await p.click('#theme-toggle');
        await foto(p, `${w}-v07-produk-gelap`);
        await p.click('#theme-toggle');
        await buka('#product/buavita-mangga-245ml');
        await p.click('.lorong-pilihan [data-value="sodium"]');
        await p.locator('.lorong-pilihan [data-act="compare-pair"]').first().click();
        await cocok('.table.compare tr.hl th', /Natrium/);
        await p.click('.focus-switch [data-value="carbs"]');
        await cocok('.table.compare tr.hl th', /Karbohidrat/);
        await p.goBack();
        await cocok('.focus-switch .on', /Gula/);
        await p.goForward();
        await cocok('.table.compare tr.hl th', /Karbohidrat/);
        await buka('#product/nabati-wafer-richeese-keju-35g');
        await cocok('.lorong-sajian', /2,5 sajian/);
        await buka('#product/tictac-sapi-panggang-80g');
        await cocok('section.lorong-peringatan', /Fenilalanin/);
        await p.keyboard.press('/');
        await p.fill('#cari-cepat-input', 'aspartam');
        await cocok('#hasil-cari-cepat', /Aspartam/i);
        await foto(p, `${w}-v07-cari`);
        await p.keyboard.press('Escape');
        await p.locator('#sheet-backdrop').waitFor({ state: 'hidden' });
        await p.click('#theme-toggle');
        await p.keyboard.press('/');
        await p.fill('#cari-cepat-input', 'aspartam');
        await foto(p, `${w}-v07-cari-gelap`);
        await p.keyboard.press('Escape');
        await p.locator('#sheet-backdrop').waitFor({ state: 'hidden' });
        await p.click('#theme-toggle');
        await buka('#nutri-level');
        await cocok('main', /tidak menghitung Nutri-Level/);
        await duaTema('nutri-level');
        await buka('#tebak-gula');
        await act('kuis-mulai').click();
        for (let i = 0; i < 5; i++) {
          await p.fill('#tebak-form input', '0');
          await p.locator('#tebak-form button').click();
          await cocok('.lorong-hasil', /per kemasan.*\n.*Basis:/s);
          await cocok('.lorong-sendok', /Tebakanmu.*Dari label/s);
          const sumber = await p.locator('.lorong-hasil .hint').innerText();
          assert.equal(sumber, 'Sumber: Foto label pada kemasan fisik');
          if (!i) await duaTema('tebak-gula');
          await act('kuis-lanjut').click();
        }
        const unduh = async nama => {
          const [d] = await Promise.all([p.waitForEvent('download'), act(nama).click()]);
          assert.match(d.suggestedFilename(), /\.png$/);
          assert.ok(ukuranPng(fs.readFileSync(await d.path())).w >= 1000);
        };
        await p.locator('.lorong-ulasan summary').click();
        assert.equal(await p.locator('.lorong-ulasan li').count(), 5);
        await duaTema('skor-kuis');
        await unduh('kuis-bagikan');
        const toast = p.locator('#toast-region .toast');
        await toast.waitFor();
        assert.equal(await toast.count(), 1);
        const kotakToast = await toast.boundingBox();
        assert.ok(kotakToast.y + kotakToast.height >= 900 - 85);
        await p.screenshot({ path: path.join(HASIL, `${w}-v07-toast.png`), animations: 'disabled' });
        await buka('#masuk');
        await act('profil-baru').click();
        await p.fill('[name=nama]', 'Profil asli');
        await p.fill('[name=preferensi]', 'madu');
        await p.locator('#profil-form button[type=submit], #profil-form .primary').first().click();
        await unduh('hindari-bagikan');
        const ambilProfilAsli = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('pilahgizi_v4')).profil).find(x => x.nama === 'Profil asli'));
        const asli = await ambilProfilAsli();
        await buka('#settings');
        await act('demo-mulai').click();
        await cocok('.lorong-demo', /data contoh/);
        assert.equal(await p.locator('.demo-stepper li').count(), 3);
        await cocok('.demo-stepper [aria-current="step"]', /Baca label/);
        const catatanDemo = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('pilahgizi_v4')).profil).find(x => x.demoReviewer).consumption);
        assert.equal(catatanDemo.filter(e => e.date === hariIni).length, 4);
        assert.ok(catatanDemo.every(e => Number.isFinite(e.nutrients.fat)));
        const energi = await p.locator('.pg-ring-main .pg-ring-dial span').textContent();
        assert.ok(parseInt(energi, 10) >= 10);
        await cocok('.lorong-kilas', /6 dari 7 hari/);
        assert.doesNotMatch(await p.locator('.lorong-kilas').innerText(), /0 catatan/);
        await buka('#product/abc-minuman-buah-mangga-250ml');
        await p.click('.focus-switch [data-value="satFat"]');
        await buka('#daily');
        await cocok('.pg-chart figcaption', /Lemak jenuh/);
        await p.selectOption('#tren-nutrien', 'sodium');
        await cocok('.pg-chart figcaption', /Natrium \(mg\)/);
        assert.equal(await p.locator('#tren-nutrien').evaluate(el => el === document.activeElement), true);
        await p.selectOption('#tren-nutrien', 'satFat');
        await cocok('.pg-chart figcaption', /Lemak jenuh/);
        await duaTema('demo');
        await unduh('kilas-bagikan');
        assert.equal(await act('harian-cetak').count(), 0);
        await act('demo-lanjut').click();
        await cocok('.lorong-sajian', /22,5 g/);
        await act('demo-reset').click();
        assert.deepEqual(await ambilProfilAsli(), asli);
        await p.evaluate(() => {
          const data = JSON.parse(localStorage.getItem('pilahgizi_v4'));
          Object.values(data.profil)[0].simulasi = { plus: true };
          localStorage.setItem('pilahgizi_v4', JSON.stringify(data));
          window.print = () => {
            const laporan = document.querySelector('#laporan-cetak');
            window.buktiCetak = laporan?.innerText || laporan?.textContent;
          };
        });
        await p.reload();
        await p.evaluate(() => { window.print = () => { window.buktiCetak = document.querySelector('#laporan-cetak')?.textContent; }; });
        await buka('#daily');
        await act('harian-cetak').click();
        assert.match(await p.evaluate(() => window.buktiCetak), /PilahGizi/);
        await tanpaGulirSamping(p, 'Harian');
        assert.deepEqual(errors, []);
      } finally { await ctx.close(); }
    });
    await langkah(`[${w}px] v0.7 cache benar-benar siap, teks besar dan katalog setelah reload offline`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
      try {
        const p = await ctx.newPage();
        await p.goto(URL0 + '#settings');
        await p.waitForFunction(() => navigator.serviceWorker.controller &&
          document.querySelector('#status-offline')?.textContent.trim() === 'Siap offline');
        const ukuran = () => p.locator('#page h1').evaluate(x => parseFloat(getComputedStyle(x).fontSize));
        const awal = await ukuran();
        await p.check('input[data-teks-besar]');
        assert.ok(await ukuran() >= awal * 1.24);
        await foto(p, `${w}-v07-pengaturan`);
        await p.click('#theme-toggle');
        await foto(p, `${w}-v07-pengaturan-gelap`);
        await p.click('#theme-toggle');
        await ctx.setOffline(true);
        await p.reload();
        assert.equal(await p.isChecked('input[data-teks-besar]'), true);
        await tanpaGulirSamping(p, 'Teks besar Pengaturan');
        await p.click('nav [data-go="catalog"]');
        assert.equal(await p.locator('.list-row').count(), 8);
        await tanpaGulirSamping(p, 'Teks besar Katalog');
        await p.locator('.list-row[data-id="abc-minuman-buah-mangga-250ml"]').click();
        assert.match(await p.locator('.lorong-sajian').innerText(), /22,5 g/);
        await tanpaGulirSamping(p, 'Teks besar Produk');
        await foto(p, `${w}-v07-teks-besar-offline`);
        await p.click('#theme-toggle');
        await tanpaGulirSamping(p, 'Teks besar Produk gelap');
        await foto(p, `${w}-v07-teks-besar-offline-gelap`);
      } finally { await ctx.close(); }
    });
  }
  for (const w of LEBAR) {
    await langkah(`[${w}px] Scan foto dahulu, panduan referensi, dan tautan produk dengan porsi`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block' });
      try {
        await ctx.route('**/models/gallery.json', r => r.fulfill({ json: { ...galeriBawaan, references: [], unknowns: [] } }));
        const p = await ctx.newPage();
        await p.addInitScript(() => {
          Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
          Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async url => { window.tautanProduk = url; } } });
        });
        await p.goto(URL0);
        await p.click('[data-act="tutup-intro"]');
        const cta = p.locator('[data-act="wizard-referensi"]');
        assert.ok(await cta.evaluate(el => document.querySelector('#drop').compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
        for (const tema of ['terang', 'gelap']) {
          if (tema === 'gelap') await p.click('#theme-toggle');
          await tanpaGulirSamping(p, 'Scan');
          await foto(p, `${w}-v07-loop3-scan-${tema}`);
        }
        await cta.click();
        assert.equal(await p.locator('.wizard-produk button').count(), 8);
        assert.equal(await p.locator('.wizard-produk strong').filter({ hasText: '0/5 foto' }).count(), 8);
        await p.click('.wizard-produk [data-id="buavita-mangga-245ml"]');
        assert.equal(await p.inputValue('#r-product'), 'buavita-mangga-245ml');
        assert.equal(await p.getAttribute('#enroll-camera', 'capture'), 'environment');
        for (const tema of ['gelap', 'terang']) {
          if (tema === 'terang') await p.click('#theme-toggle');
          await tanpaGulirSamping(p, 'Panduan referensi');
          await foto(p, `${w}-v07-loop3-wizard-${tema}`);
        }
        await p.goBack();
        assert.equal(await p.locator('.lorong-pilihan').count(), 0);
        await p.click('[data-pick="buavita-mangga-245ml"]');
        await p.click('[data-act="confirm-scan"]');
        assert.equal(await p.locator('.lorong-pilihan').count(), 1);
        assert.match(await p.locator('.lorong-pilihan').innerText(), /SETELAH KONFIRMASI/);
        assert.equal(await p.evaluate(() => !!(document.querySelector('.focus-value').compareDocumentPosition(document.querySelector('.lorong-pilihan')) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
        assert.deepEqual(await p.locator('.lorong-pilihan [data-act="compare-pair"]').evaluateAll(els => els.map(el => el.dataset.b)), ['abc-minuman-buah-mangga-250ml']);
        await p.click('.lorong-pilihan [data-value="sodium"]');
        assert.match(await p.locator('.lorong-pilihan').innerText(), /per 100 ml/);
        assert.ok(await p.locator('.lorong-pilihan [data-act="compare-pair"]').count() > 0);
        for (const tema of ['terang', 'gelap']) {
          if (tema === 'gelap') await p.click('#theme-toggle');
          await tanpaGulirSamping(p, 'Produk setelah konfirmasi');
          await foto(p, `${w}-v07-loop3-setelah-scan-${tema}`);
        }
        await p.click('[data-seg="portion"][data-value="custom"]');
        await p.fill('#custom-amount', '125,5');
        await p.click('[data-act="bagikan-produk"]');
        await p.waitForFunction(() => window.tautanProduk);
        const url = await p.evaluate(() => window.tautanProduk);
        assert.match(url, /#product\/buavita-mangga-245ml\?porsi=custom:125\.5$/);
        const penerima = await ctx.newPage();
        await penerima.goto(url);
        assert.equal(await penerima.inputValue('#custom-amount'), '125.5');
        await penerima.reload();
        assert.equal(await penerima.inputValue('#custom-amount'), '125.5');
        await p.goto(URL0 + '#scan');
        await p.fill('#scan-search', 'ultra');
        await p.click('[data-pick="ultra-milk-uht-cokelat-125ml"]');
        await p.click('[data-act="confirm-scan"]');
        assert.equal(await p.locator('.lorong-pilihan').count(), 0);
      } finally { await ctx.close(); }
    });
    await langkah(`[${w}px] Tentang & Metodologi dari footer dan Pengaturan`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
      try {
        const p = await ctx.newPage();
        await p.goto(URL0 + '#settings');
        const judul = 'Tentang & Metodologi';
        for (const bagian of ['footer', 'main']) {
          await p.locator(bagian).getByRole('link', { name: judul }).click();
          assert.match(p.url(), /#metodologi$/);
          assert.equal(await p.locator('#page h1').innerText(), judul);
          for (const teks of ['8 label fisik', '7 Desember 2026', 'nutrition.js', 'MobileNetV3-Small', 'bukan 0', 'Permenkes 28/2019', 'Permenkes 41/2014']) {
            assert.ok((await p.locator('.metodologi').innerText()).includes(teks), teks);
          }
          await p.click('.backbar .back');
          await p.waitForURL(/#settings$/);
        }
      } finally { await ctx.close(); }
    });
    await langkah(`[${w}px] axe WCAG 2.0/2.1/2.2 A+AA, terang dan gelap`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
      try {
        const p = await ctx.newPage(), temuan = [];
        await p.goto(URL0);
        for (const tema of ['terang', 'gelap']) {
          if (tema === 'gelap') await p.click('#theme-toggle');
          for (const rute of ['scan', 'catalog', 'product/abc-minuman-buah-mangga-250ml', 'scan-bandingkan/abc-minuman-buah-mangga-250ml', 'compare', 'basket', 'daily', 'masuk', 'profil', 'paket', 'gabung', 'privasi', 'settings', 'research', 'tebak-gula', 'nutri-level', 'metodologi']) {
            await p.goto(URL0 + '#' + rute);
            await p.locator('#page h1').waitFor();
            await tanpaGulirSamping(p, rute);
            await foto(p, `${w}-v07-final-${rute.split('/')[0]}-${tema}`);
            const hasil = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze();
            for (const v of hasil.violations) temuan.push(`${tema} ${rute} ${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`);
          }
        }
        assert.equal(temuan.length, 0, temuan.join(' | '));
      } finally { await ctx.close(); }
    });
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(hasil.join('\n'));
console.log(`\n${hasil.length - gagal}/${hasil.length} lolos · tangkapan layar: ${path.relative(ROOT, HASIL)}/`);
process.exit(gagal ? 1 : 0);
