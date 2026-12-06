/* Akses file saat deploy (v0.5.1 langkah 1).
   Daftar izin ada di .vercelignore (Vercel tidak mengunggah file lain → 404). serve.py membaca file yang sama.
   Test ini menjalankan serve.py sungguhan dan memastikan:
   - daftar BLOKIR → 404, daftar IZIN → 200;
   - semua file yang dimuat aplikasi (script di index.html, sw.js, fetch di app.js, runtime ONNX) diizinkan;
   - tidak ada file repo lain yang lolos di luar daftar izin;
   - salinan contoh label untuk aplikasi identik dengan sumbernya. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');

const BLOKIR = ['/CLAUDE.md', '/docs/ROADMAP.md', '/docs/decision_log.md', '/tests/nutrition.test.js', '/tools/konversi_contoh_v2.js',
  '/data/contoh_label_asli/contoh_label_asli.json', '/data/contoh_label_asli/contoh_label_asli.v2.json', '/data/contoh_label_asli/README.md',
  '/TEST_PLAN.md', '/CHANGELOG.md', '/PANDUAN.md', '/.github/workflows/test.yml', '/serve.py', '/tools/export_embedder.py',
  '/.vercelignore', '/.gitignore', '/README.md', '/docs/', '/tests/', '/data/', '/models/', '/package.json',
  '/data/pilahgizi_katalog_uji_8_produk.json', '/demo_kemasan/demo-teh-lemon.png', '/tests/fixtures/katalog-v04-fiktif.json'];
const IZIN = ['/', '/index.html', '/styles.css', '/app.js', '/nutrition.js', '/sw.js', '/vision.js', '/models/embedder.onnx', '/models/gallery.json',
  '/vendor/ort/ort.wasm.min.js', '/vendor/ort/ort-wasm-simd-threaded.mjs', '/vendor/ort/ort-wasm-simd-threaded.wasm',
  '/katalog-bawaan.js', '/data/contoh/contoh_label_asli.v2.json'];

function adaPython() { try { execFileSync('python3', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } }
function minta(port, p) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: p }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); }).on('error', reject);
  });
}
async function jalankanServer() {
  const port = 18000 + Math.floor(Math.random() * 2000);
  const proc = spawn('python3', [path.join(ROOT, 'serve.py'), String(port)], { env: { ...process.env, PILAHGIZI_SENYAP: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  for (let i = 0; i < 50; i++) {
    try { await minta(port, '/index.html'); return { port, proc }; } catch { await new Promise(r => setTimeout(r, 100)); }
  }
  proc.kill(); throw new Error('serve.py tidak menyala');
}
/** Semua file yang dibutuhkan aplikasi saat berjalan. */
function fileAplikasi() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const vision = fs.readFileSync(path.join(ROOT, 'vision.js'), 'utf8');
  const out = new Set(['/index.html', '/sw.js', '/models/embedder.onnx']);
  for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) out.add('/' + m[1]);
  for (const m of app.matchAll(/(?:fetch\(|_URL = )'([^']+)'/g)) out.add('/' + m[1]);
  for (const m of vision.matchAll(/'(vendor\/[^']+|models\/[^']+)'/g)) out.add('/' + m[1]);
  for (const f of fs.readdirSync(path.join(ROOT, 'vendor/ort'))) if (!f.endsWith('.md')) out.add(`/vendor/ort/${f}`);
  return [...out].filter(p => !p.endsWith('/'));
}
/** File yang dilacak git (tanpa node_modules). */
function fileRepo() {
  try { return execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean); } catch { return []; }
}

test('SW memvalidasi ulang galeri walau cache sudah terisi, lalu memakai salinan baru saat offline', async () => {
  const url = 'http://localhost/models/gallery.json';
  const simpanan = new Map([[url, new Response('lama')]]);
  const cache = { match: req => simpanan.get(req.url), put: (req, res) => simpanan.set(req.url, res) };
  const event = {};
  let offline = false;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), {
    URL, Response, location: { origin: 'http://localhost' }, caches: { open: async () => cache },
    self: { registration: { scope: 'http://localhost/' }, addEventListener: (jenis, fn) => { event[jenis] = fn; } },
    fetch: async req => {
      assert.equal(req.cache, 'no-cache');
      if (offline) throw new Error('offline');
      return new Response('baru');
    }
  });
  const baca = () => {
    let hasil;
    event.fetch({ request: new Request(url, { cache: 'no-cache' }), respondWith: r => { hasil = r; } });
    return hasil.then(r => r.text());
  };
  assert.equal(await baca(), 'baru');
  offline = true;
  assert.equal(await baca(), 'baru');
});

test('salinan contoh label untuk aplikasi identik dengan data/contoh_label_asli/', () => {
  const a = fs.readFileSync(path.join(ROOT, 'data/contoh_label_asli/contoh_label_asli.v2.json'), 'utf8');
  const b = fs.readFileSync(path.join(ROOT, 'data/contoh/contoh_label_asli.v2.json'), 'utf8');
  assert.equal(b, a, 'jalankan: node tools/konversi_contoh_v2.js');
});

test('fileAplikasi menemukan semua script index.html dan data yang di-fetch', () => {
  const f = fileAplikasi();
  for (const x of ['/app.js', '/nutrition.js', '/katalog-bawaan.js', '/styles.css', '/models/gallery.json', '/data/contoh/contoh_label_asli.v2.json']) assert.ok(f.includes(x), x);
});

test('serve.py: daftar blokir 404, daftar izin 200, file aplikasi tidak terblokir', { skip: !adaPython() && 'python3 tidak ada' }, async t => {
  const { port, proc } = await jalankanServer();
  t.after(() => proc.kill());
  for (const p of BLOKIR) assert.equal(await minta(port, p), 404, `harus 404: ${p}`);
  for (const p of IZIN) assert.equal(await minta(port, p), 200, `harus 200: ${p}`);
  for (const p of fileAplikasi()) assert.equal(await minta(port, p), 200, `dibutuhkan aplikasi: ${p}`);
  // Trik path tidak membuka file terblokir.
  for (const p of ['/docs/../CLAUDE.md', '/%43LAUDE.md', '/models/../docs/ROADMAP.md', '/./tools/cek_konsistensi.js']) assert.equal(await minta(port, p), 404, p);
});

test('serve.py: tidak ada file repo yang lolos di luar daftar izin', { skip: !adaPython() && 'python3 tidak ada' }, async t => {
  const repo = fileRepo();
  if (!repo.length) return t.skip('git tidak tersedia');
  const { port, proc } = await jalankanServer();
  t.after(() => proc.kill());
  const izinPola = [/^index\.html$/, /^styles\.css$/, /^manifest\.webmanifest$/, /^ikon-pilahgizi\.svg$/, /^[^/]+\.js$/, /^models\//, /^vendor\//, /^data\/contoh\//, /^vercel\.json$/];
  for (const f of repo) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    const diharapkan = izinPola.some(r => r.test(f)) ? 200 : 404;
    assert.equal(await minta(port, '/' + f.split('/').map(encodeURIComponent).join('/')), diharapkan, f);
  }
});
