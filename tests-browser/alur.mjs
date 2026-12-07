/* Uji browser PilahGizi v0.5.1 (Playwright, Chromium) — alur langkah 2–6 di lebar 390 px dan 1280 px.
   Pakai: npm i && npx playwright install chromium && npm run test:browser
   Menjalankan serve.py (python3) di port acak. Tangkapan layar disimpan di tests-browser/hasil/ (tidak di-commit).
   Di luar `tests/*.test.js` agar `node --test` tetap tanpa dependensi npm. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HASIL = path.join(ROOT, 'tests-browser/hasil');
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
  for (let i = 0; i < 60; i++) { try { const r = await fetch(URL0); if (r.ok) return; } catch { /* belum */ } await new Promise(r => setTimeout(r, 100)); }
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
async function foto(p, nama) { await p.screenshot({ path: path.join(HASIL, `${nama}.png`), fullPage: true }); }
async function tiruSupabase(ctx, peneliti = false) {
  await ctx.route('**/vendor/supabase/supabase.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `(${function (peneliti) {
      window.supabase = { createClient(url, key, { auth }) {
        if (auth.flowType !== 'pkce' || auth.detectSessionInUrl !== false) throw new Error('Pengembalian akun harus melalui PKCE');
        const user = { id: 'uji', email: 'nara@example.test' };
        let sesi = peneliti || sessionStorage.getItem('uji-sesi') ? { user } : null;
        let pantau = () => {};
        const profil = { id: user.id, nickname: 'Nara', role: peneliti ? 'peneliti' : 'umum', onboarding_done: peneliti };
        const ok = data => ({ data });
        const query = {
          eq() { return this; }, select() { return this; }, update(data) { Object.assign(profil, data); return this; },
          single: async () => ok({ ...profil })
        };
        return {
          from() { return query; },
          auth: {
            onAuthStateChange(f) { pantau = f; return {}; },
            async getSession() { return ok({ session: sesi }); },
            async exchangeCodeForSession(code) {
              const jenis = sessionStorage.getItem('uji-verifier');
              if (code !== 'kode-uji' || !jenis) return { error: { code: 'flow_state_not_found' } };
              sessionStorage.removeItem('uji-verifier');
              sessionStorage.setItem('uji-sesi', '1'); sesi = { user }; pantau('SIGNED_IN', sesi);
              return ok({ session: sesi, redirectType: jenis === 'pemulihan' ? 'PASSWORD_RECOVERY' : null });
            },
            async signInWithPassword({ password }) {
              if (password !== 'sandi-demo') return { error: { code: 'invalid_credentials' } };
              sessionStorage.setItem('uji-sesi', '1'); sesi = { user }; pantau('SIGNED_IN', sesi); return ok({ session: sesi });
            },
            async signUp() { sessionStorage.setItem('uji-verifier', 'daftar'); return ok({ session: null }); },
            async resetPasswordForEmail() { sessionStorage.setItem('uji-verifier', 'pemulihan'); return ok({}); },
            async updateUser() { return ok({ user }); },
            async signOut() { sessionStorage.removeItem('uji-sesi'); sesi = null; pantau('SIGNED_OUT', null); return ok({}); }
          }
        };
      } };
    }.toString()})(${peneliti});`
  }));
}
function ukuranPng(buf) { return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; }

await tungguServer();
const browser = await chromium.launch();
try {
  for (const w of LEBAR) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 760 ? 844 : 900 }, acceptDownloads: true, serviceWorkers: 'block' });
    await tiruSupabase(ctx, true);
    const p = await ctx.newPage();
    const galatHalaman = [];
    p.on('pageerror', e => galatHalaman.push(e.message));
    p.on('dialog', d => d.accept());
    const buka = async hash => { await p.goto(URL0 + hash); await p.waitForSelector('#page > *'); };

    await langkah(`[${w}px] akun tiruan: daftar, masuk, isi nanti, profil, peran, reset sandi dan demo terisolasi`, async () => {
      const ac = await browser.newContext({ viewport: p.viewportSize(), serviceWorkers: 'block' });
      await tiruSupabase(ac);
      const a = await ac.newPage(), hasilAkun = process.env.PILAHGIZI_SCREEN_AKUN;
      const snapshot = async name => {
        if (!hasilAkun) return;
        for (const tema of ['light', 'dark']) {
          await a.evaluate(t => document.documentElement.dataset.theme = t, tema);
          await tanpaGulirSamping(a, name);
          await a.screenshot({ path: path.join(hasilAkun, `${w}-${name}-${tema}.png`), fullPage: true, animations: 'disabled' });
        }
        await a.evaluate(() => document.documentElement.dataset.theme = 'light');
      };
      const isi = async (selector, value) => a.locator(selector).fill(value);
      try {
        await a.goto(URL0 + '?code=kode-uji');
        await a.getByText(/Buka di browser yang sama/).waitFor();
        assert.equal(new URL(a.url()).search, '');
        await a.locator('[data-go="settings"]').click();
        await a.locator('[data-go="research"]').click();
        await a.getByRole('button', { name: 'Masuk sebagai Peneliti' }).click();
        await snapshot('masuk');
        await a.getByRole('link', { name: 'Buat akun' }).click();
        await snapshot('daftar');
        await isi('#nickname', 'Nara'); await isi('#email', 'nara@example.test');
        await isi('#password', 'sandi-demo'); await isi('#confirm', 'beda-sandi');
        await a.locator('[name=consent]').check();
        await a.getByRole('button', { name: 'Daftar akun' }).click();
        await a.getByText('Kedua kata sandi harus sama.').waitFor();
        await isi('#confirm', 'sandi-demo'); await a.getByRole('button', { name: 'Daftar akun' }).click();
        await a.getByText(/Periksa email untuk tautan konfirmasi/).waitFor();
        await a.goto(URL0 + '?code=kode-uji');
        const modal = a.getByRole('dialog', { name: 'Siapkan profilmu' });
        await modal.waitFor();
        assert.match(a.url(), /\/#profil$/);
        await modal.getByRole('button', { name: 'Isi nanti' }).click();
        await a.getByRole('button', { name: 'Keluar dari akun' }).click();
        await a.getByRole('link', { name: 'Buat akun' }).waitFor();
        await a.reload();
        await a.getByRole('button', { name: 'Peneliti', exact: false }).click();
        await isi('#email', 'nara@example.test'); await isi('#password', 'salah');
        await a.locator('form').getByRole('button', { name: 'Masuk', exact: true }).click();
        await a.getByText('Email atau kata sandi tidak cocok.').waitFor();
        await isi('#password', 'sandi-demo');
        await a.locator('form').getByRole('button', { name: 'Masuk', exact: true }).click();
        await modal.waitFor(); await snapshot('onboarding');
        await modal.getByLabel('Tinggi (cm)').fill('175');
        await modal.getByRole('button', { name: 'Isi nanti' }).click();
        await modal.waitFor({ state: 'hidden' });
        await a.getByText(/tidak memiliki akses Peneliti/).waitFor();
        await a.getByRole('link', { name: 'Buka Profil' }).click();
        await a.getByRole('button', { name: 'Buka pengisian profil' }).click();
        await modal.waitFor();
        assert.equal(await modal.getByLabel('Tinggi (cm)').inputValue(), '');
        await modal.getByLabel('Berat terkini (kg)').fill('57,5');
        await modal.getByLabel(/Alergen atau bahan/).fill('susu, kacang');
        await modal.getByRole('button', { name: 'Simpan profil' }).click();
        await a.getByText('Profil tersimpan.').waitFor();
        assert.equal(await a.locator('#weight_kg').inputValue(), '57.5');
        await snapshot('profil');
        await a.getByRole('button', { name: 'Keluar dari akun' }).click();
        await a.getByRole('link', { name: 'Lupa kata sandi?' }).click();
        await isi('#email', 'nara@example.test');
        await a.getByRole('button', { name: 'Kirim tautan' }).click();
        await a.getByText(/Jika email itu terdaftar/).waitFor();
        await a.goto(URL0 + '?code=kode-uji');
        await a.getByRole('heading', { name: 'Buat kata sandi baru' }).waitFor();
        assert.equal(new URL(a.url()).search, '');
        await a.reload();
        await a.getByRole('button', { name: 'Simpan kata sandi' }).waitFor();
        await isi('#password', 'sandi-baru'); await isi('#confirm', 'sandi-baru');
        await a.getByRole('button', { name: 'Simpan kata sandi' }).click();
        await a.getByText(/Kata sandi diperbarui/).waitFor();
        assert.equal(await a.evaluate(() => sessionStorage.getItem('pilahgizi_pemulihan_akun')), null);
        const dataAsli = await a.evaluate(() => JSON.stringify({ ...localStorage }));
        await a.getByRole('button', { name: 'Coba tanpa akun' }).click();
        await a.getByText('Data contoh', { exact: false }).first().waitFor();
        assert.match(a.url(), /\?demo=1#daily$/);
        assert.equal(await a.evaluate(() => JSON.stringify({ ...localStorage })), dataAsli);
        await snapshot('demo');
        await a.locator('#akun-nav').click();
        await a.getByRole('button', { name: 'Reset data contoh' }).click();
        await a.waitForURL('**/?demo=1#daily');
        await a.locator('.akun-demo-banner').getByRole('button', { name: 'Keluar dari demo' }).click();
        await a.waitForURL('**/#masuk');
        assert.equal(await a.evaluate(() => JSON.stringify({ ...localStorage })), dataAsli);
      } finally { await ac.close(); }
    });

    await langkah(`[${w}px] tanpa kunci tetap dapat memakai Scan dan demo`, async () => {
      const tanpa = await browser.newContext({ viewport: p.viewportSize(), serviceWorkers: 'block' });
      try {
        await tanpa.route('**/supabase-config.js', route => route.fulfill({ contentType: 'application/javascript', body: 'window.PGSupabaseConfig = { publishableKey: "" };' }));
      const a = await tanpa.newPage();
        await a.goto(URL0 + '#masuk');
        await a.getByText(/Layanan akun belum dikonfigurasi/).waitFor();
        await a.getByRole('link', { name: 'Lanjut sebagai tamu' }).click();
      await a.locator('[data-act=choose-photo]').waitFor();
      await a.locator('#akun-nav').click();
      await a.getByRole('button', { name: 'Coba tanpa akun' }).click();
      await a.locator('.akun-demo-banner').waitFor();
      } finally { await tanpa.close(); }
    });

    await langkah(`[${w}px] nama bermerek konsisten di Katalog, Produk, dan pencarian Scan`, async () => {
      const halaman = await browser.newPage({ viewport: p.viewportSize(), serviceWorkers: 'block' });
      try {
        const abc = 'ABC Minuman Buah Mangga';
        const id = 'abc-minuman-buah-mangga-250ml';
        await halaman.goto(URL0 + '#catalog');
        await tanpaGulirSamping(halaman, 'Katalog');
        await foto(halaman, `${w}-merek-katalog`);
        assert.equal(await halaman.locator('.list-row[data-id="buavita-mangga-245ml"] strong').innerText(), 'Buavita Mangga');
        await halaman.fill('#catalog-search', abc);
        assert.equal(await halaman.locator('.list-row').count(), 1);
        await halaman.locator(`.list-row[data-id="${id}"]`).click();
        assert.equal(await halaman.locator('.product-head h1').innerText(), abc);
        await tanpaGulirSamping(halaman, 'Produk ABC');
        await foto(halaman, `${w}-merek-produk-abc`);
        await halaman.goto(URL0 + '#scan');
        await halaman.fill('#scan-search', abc);
        assert.equal(await halaman.locator('#pick-list .pick').count(), 1);
        await halaman.locator(`#pick-list [data-pick="${id}"]`).click();
        assert.match(await halaman.locator('[data-act="confirm-scan"]').innerText(), /Ya, ini ABC Minuman Buah Mangga 250 ml/);
        await halaman.click('[data-act="confirm-scan"]');
        assert.equal(await halaman.locator('.product-head h1').innerText(), abc);
      } finally { await halaman.close(); }
    });

    await langkah(`[${w}px] L2 riwayat: buka dari Katalog & Scan → "Terakhir dilihat" → hapus`, async () => {
      await buka('#scan');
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
      assert.deepEqual(item, ['Diamond Milk Cokelat', 'Dua Kelinci Tic Tac Sapi Panggang']);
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
      const simpan = await p.evaluate(() => JSON.parse(localStorage.getItem('pilahgizi_v3')));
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

    await langkah(`[${w}px] L5 Bagikan gambar: navigator.share dengan file bila didukung`, async () => {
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
    await langkah(`[${w}px] A scan → produk → bandingkan → Kembali (layar) → Kembali (browser): keadaan pulih`, async () => {
      await buka('#scan');
      await p.fill('#scan-search', 'cokelat');
      await p.click('[data-pick="diamond-milk-cokelat-125ml"]');
      await p.click('[data-act="confirm-scan"]');
      await p.waitForSelector('.focus-value');
      assert.equal(await p.locator('.backbar .back').count(), 1, 'produk punya Kembali');
      await p.click('[data-seg="portion"][data-value="half"]');
      await p.click('.actions [data-act="compare-from"]');
      await p.waitForSelector('#compare-a');
      assert.equal(await p.inputValue('#compare-a'), 'diamond-milk-cokelat-125ml', 'produk asal = A');
      assert.equal(await p.locator('.backbar .back').count(), 1, 'Bandingkan dari produk punya Kembali');
      await foto(p, `${w}-a-bandingkan-kembali`);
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
      await p.locator('.alt [data-act="open-product"]').first().scrollIntoViewIfNeeded();
      const y0 = await p.evaluate(() => window.scrollY);
      await p.locator('.alt [data-act="open-product"]').first().click();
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
        assert.match(await scan.textContent('.footer'), /Katalog bawaan bersumber dari label kemasan/);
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
          if (id === 'abc-minuman-buah-mangga-250ml') {
            assert.equal(await scan.locator(`.ml-list [data-pick="${id}"] strong`).innerText(), 'ABC Minuman Buah Mangga');
          }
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
      await p.click('.actions [data-act="compare-from"]');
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
        const kecil = await p.$$eval('#page button, #page a[href], #page summary, #page select, #page input:not([type=hidden]):not([type=checkbox]), #page label.check, .tabs .tab, .topbar button, .topbar a, #sheet button, .toast-aksi', els => els
          .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
          .map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 24) || e.id || e.className, Math.round(r.width), Math.round(r.height)]; })
          .filter(([, lw, lh]) => lw < 44 || lh < 44));
        assert.deepEqual(kecil, [], `${label}: target < 44 px`);
      };
      for (const h of ['#scan', '#catalog', '#product/diamond-milk-cokelat-125ml', '#compare', '#basket', '#daily', '#settings', '#research']) {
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
      await p.click('.actions [data-act="compare-from"]');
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

  await langkah('masuk dengan kata sandi yang benar mengakhiri pemulihan, termasuk setelah muat ulang', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    try {
      await tiruSupabase(ctx);
      const p = await ctx.newPage();
      await p.goto(URL0 + '#lupa-sandi');
      await p.locator('#email').fill('nara@example.test');
      await p.getByRole('button', { name: 'Kirim tautan' }).click();
      await p.getByText(/Jika email itu terdaftar/).waitFor();
      await p.goto(URL0 + '?code=kode-uji');
      const tombolSandiBaru = p.getByRole('button', { name: 'Simpan kata sandi' });
      await tombolSandiBaru.waitFor();
      async function masuk(sandi) {
        await p.locator('#akun-nav').click();
        await p.locator('#email').fill('nara@example.test');
        await p.locator('#password').fill(sandi);
        await p.locator('form').getByRole('button', { name: 'Masuk', exact: true }).click();
      }
      await masuk('salah');
      await p.getByText('Email atau kata sandi tidak cocok.').waitFor();
      await p.reload();
      await tombolSandiBaru.waitFor();
      await masuk('sandi-demo');
      await p.getByRole('heading', { name: 'Profil', exact: true }).waitFor();
      const dialogProfil = p.getByRole('dialog', { name: 'Siapkan profilmu' });
      await dialogProfil.waitFor({ timeout: 5000 });
      await p.reload();
      await p.locator('#page #nickname').waitFor({ state: 'attached', timeout: 5000 });
      assert.match(p.url(), /#profil$/);
    } finally { await ctx.close(); }
  });

  await langkah('Mode Demo dibuka dan dimuat ulang tanpa jaringan dari cache aplikasi', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    try {
      const p = await ctx.newPage();
      await p.goto(URL0 + '#masuk');
      await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await p.reload();
      await p.waitForFunction(async () => {
        const inti = [location.origin + location.pathname, 'styles.css', ...Array.from(document.scripts, s => s.src).filter(Boolean)];
        return (await Promise.all(inti.map(url => caches.match(url)))).every(Boolean);
      });
      assert.equal(await p.evaluate(async () => !!(await caches.match(location.origin + '/?demo=1'))), false);
      await ctx.setOffline(true);
      await p.getByRole('button', { name: 'Coba tanpa akun' }).click();
      await p.waitForURL('**/?demo=1#daily');
      await p.getByRole('heading', { name: 'Catatan harian' }).waitFor();
      await p.getByText('2 catatan', { exact: true }).waitFor();
      await p.reload();
      await p.locator('.akun-demo-banner').getByRole('button', { name: 'Keluar dari demo' }).click();
      await p.getByRole('heading', { name: 'Masuk ke PilahGizi' }).waitFor();
    } finally { await ctx.close(); }
  });

  await langkah('migrasi keranjang lama di browser: entri bertanggal hari ini + catatan; data lama disimpan', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.goto(URL0 + '#scan');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('pilahgizi_v3', JSON.stringify({ version: '0.5.0', products: [], basket: { 'tictac-sapi-panggang-80g': 3, 'hilang': 1 }, consumption: [] })); });
    await p.goto(URL0 + '#basket'); await p.reload();
    await p.waitForSelector('.beli-row');
    const t = await p.textContent('#page');
    assert.match(t, /dipindahkan dari keranjang lama, tanggal beli tidak diketahui/);
    assert.match(t, /tidak dipindahkan karena produknya tidak ada di katalog: hilang/);
    const s = await p.evaluate(() => JSON.parse(localStorage.getItem('pilahgizi_v3')));
    assert.deepEqual(s.keranjang_lama.isi, { 'tictac-sapi-panggang-80g': 3, hilang: 1 });
    assert.equal(s.belanja[0].date, hariIni);
    await ctx.close();
  });

  await langkah('file repo tertutup (404) & file aplikasi terbuka lewat serve.py', async () => {
    for (const x of ['CLAUDE.md', 'docs/ROADMAP.md', 'tests/ui-asap.test.js', 'package.json']) assert.equal((await fetch(URL0 + x)).status, 404, x);
    for (const x of ['app.js', 'belanja.js', 'gula-sendok.js', 'data/contoh/contoh_label_asli.v2.json']) assert.equal((await fetch(URL0 + x)).status, 200, x);
  });
} finally {
  await browser.close();
  server.kill();
}
console.log(hasil.join('\n'));
console.log(`\n${hasil.length - gagal}/${hasil.length} lolos · tangkapan layar: ${path.relative(ROOT, HASIL)}/`);
process.exit(gagal ? 1 : 0);
