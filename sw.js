/* PilahGizi service worker.
   - File aplikasi (HTML/JS/CSS/JSON): ambil dari jaringan dulu, cache sebagai cadangan offline.
   - Model & runtime (models/*.onnx, vendor/): cache dulu, karena besar dan jarang berubah.
   Naikkan CACHE saat data bawaan, model, atau runtime diganti. */
const CACHE = 'pilahgizi-akun-2026-12-07-r8';
const HEAVY = [/\/models\/.*\.onnx$/, /\/vendor\//];

self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('Authorization') || /\/(?:auth|rest)\/v1(?:\/|$)/.test(url.pathname)) return;
  if (req.mode === 'navigate' && (url.searchParams.has('code') || url.searchParams.has('error_code'))) return;
  if (HEAVY.some(r => r.test(url.pathname))) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; })));
  } else {
    const cacheKey = req.mode === 'navigate' && (!url.search || url.search === '?demo=1') ? url.origin + url.pathname : req;
    e.respondWith(fetch(req).then(async res => {
      if (res.ok) {
        try { await (await caches.open(CACHE)).put(cacheKey, res.clone()); } catch { /* Tetap layani respons jaringan. */ }
      }
      return res;
    }).catch(() => caches.match(cacheKey)));
  }
});
