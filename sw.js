/* PilahGizi service worker.
   - File inti aplikasi: isi cache saat instalasi, lalu layani dari cache.
   - Model & runtime (models/*.onnx, vendor/): cache dulu, karena besar dan jarang berubah.
   Naikkan CACHE saat aplikasi, data bawaan, model, atau runtime berubah. */
const CACHE = 'pilahgizi-v0.7.0-r10';
const GALERI = new URL('models/gallery.json', self.registration.scope).href;
const HEAVY = [/\/models\/.*\.onnx$/, /\/vendor\//];
const SHELL = ['index.html', 'styles.css', 'manifest.webmanifest', 'ikon-pilahgizi.svg',
  'nutrition.js', 'navigasi.js', 'ux-bantu.js', 'riwayat.js', 'belanja.js', 'bagikan.js', 'gula-sendok.js',
  'catalog-schema.js', 'catalog-migrate.js', 'katalog-bawaan.js', 'ingredient-parser.js', 'ingredient-dictionary.js',
  'consistency-check.js', 'recognition.js', 'vision.js', 'profil.js', 'acuan-gizi.js', 'ringkasan-harian.js',
  'paket.js', 'lorong.js', 'app.js', 'models/gallery.json'].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pilahgizi-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data !== 'periksa-offline' || !e.ports[0]) return;
  e.waitUntil(caches.open(CACHE).then(async c => {
    const respons = await Promise.all(SHELL.map(url => c.match(url)));
    e.ports[0].postMessage(respons.every(r => r?.ok));
  }).catch(() => e.ports[0].postMessage(false)));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate' && (url.pathname === new URL(self.registration.scope).pathname || url.href.split('?')[0] === SHELL[0])) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(SHELL[0])) || fetch(req)));
  } else if (url.href === GALERI) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      let terbaru;
      try { terbaru = await fetch(req); } catch { /* gunakan salinan offline */ }
      if (terbaru?.ok) {
        await cache.put(req, terbaru.clone());
        return terbaru;
      }
      return (await cache.match(req)) || terbaru || Response.error();
    })());
  } else if (SHELL.includes(url.href) || HEAVY.some(r => r.test(url.pathname))) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; })));
  }
});
