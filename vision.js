/* PilahGizi — inferensi model visual di browser (ONNX Runtime Web, WebAssembly).
   Semua berjalan di perangkat pengguna; foto tidak dikirim ke mana pun.
   Prapemrosesan HARUS sama untuk foto referensi dan foto scan:
   1) orientasi EXIF diterapkan, 2) potong persegi di tengah (sisi = sisi terpendek),
   3) ubah ke 224×224, 4) RGB/255 → tensor [1,3,224,224]. */
(function (root) {
  'use strict';
  const MODEL_URL = 'models/embedder.onnx';
  const ORT_URL = 'vendor/ort/ort.wasm.min.js';
  const SIZE = 224;
  let sessionPromise = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (root.ort) return resolve();
      const s = document.createElement('script');
      s.src = src; s.onload = () => resolve(); s.onerror = () => reject(new Error('Gagal memuat ONNX Runtime.'));
      document.head.appendChild(s);
    });
  }

  /* v0.5.2: model (± 6 MB) dan runtime WebAssembly (± 11 MB) diunduh sendiri agar progresnya bisa ditampilkan,
     lalu bufernya diberikan ke ONNX Runtime (InferenceSession.create(buffer) dan env.wasm.wasmBinary) sehingga
     tidak diunduh dua kali. Perkiraan ukuran dipakai bila server tidak mengirim Content-Length (mis. terkompresi). */
  const WASM_URL = 'vendor/ort/ort-wasm-simd-threaded.wasm';
  const PERKIRAAN = { model: 6079442, wasm: 11210254 };
  async function sudahTersimpan() {
    try {
      if (!root.caches || !root.document) return false;
      const abs = u => new URL(u, document.baseURI).href;
      const [a, b] = await Promise.all([caches.match(abs(MODEL_URL)), caches.match(abs(WASM_URL))]);
      return !!(a && b);
    } catch { return false; }
  }
  /** Unduh berkas sebagai Uint8Array sambil melapor (diterima, total). */
  async function unduh(url, perkiraan, lapor) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Berkas model tidak bisa diunduh (HTTP ${res.status}).`);
    const panjang = Number(res.headers.get('content-length')) || 0;
    const total = panjang && !res.headers.get('content-encoding') ? panjang : perkiraan;
    if (!res.body || typeof res.body.getReader !== 'function') {
      const b = new Uint8Array(await res.arrayBuffer()); lapor(b.length, Math.max(total, b.length)); return b;
    }
    const reader = res.body.getReader(), potong = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      potong.push(value); n += value.length; lapor(n, Math.max(total, n));
    }
    const out = new Uint8Array(n);
    let o = 0;
    for (const p of potong) { out.set(p, o); o += p.length; }
    return out;
  }

  /** Muat model sekali. onStatus(teks, progres?) — progres = { diterima, total } dalam byte selama mengunduh. */
  function load(onStatus = () => {}) {
    if (!sessionPromise) {
      sessionPromise = (async () => {
        const t0 = performance.now();
        const tersimpan = await sudahTersimpan();
        const pesan = tersimpan ? 'Memuat model pengenal dari perangkat…'
          : 'Mengunduh model pengenal (± 17 MB). Ini hanya sekali; setelah itu model tersimpan di perangkat ini.';
        const st = { model: [0, PERKIRAAN.model], wasm: [0, PERKIRAAN.wasm] };
        let persenLalu = -1;
        const kirim = () => {
          const d = st.model[0] + st.wasm[0], t = st.model[1] + st.wasm[1];
          const pc = Math.floor((d / t) * 100);
          if (pc === persenLalu) return;
          persenLalu = pc; onStatus(pesan, { diterima: d, total: t });
        };
        const lapor = k => (n, total) => { st[k] = [n, total]; kirim(); };
        kirim();
        await loadScript(ORT_URL);
        const ort = root.ort;
        ort.env.wasm.wasmPaths = new URL('vendor/ort/', document.baseURI).href;
        ort.env.wasm.numThreads = 1; // tidak butuh cross-origin isolation
        const [modelBuf, wasmBuf] = await Promise.all([unduh(MODEL_URL, PERKIRAAN.model, lapor('model')), unduh(WASM_URL, PERKIRAAN.wasm, lapor('wasm'))]);
        ort.env.wasm.wasmBinary = wasmBuf;
        onStatus('Menyiapkan model pengenal…');
        const session = await ort.InferenceSession.create(modelBuf, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
        return { ort, session, loadMs: performance.now() - t0 };
      })().catch(err => { sessionPromise = null; throw err; });
    }
    return sessionPromise;
  }

  async function decode(fileOrBlob) {
    if (root.createImageBitmap) {
      try { return await createImageBitmap(fileOrBlob, { imageOrientation: 'from-image' }); } catch { /* fallback */ }
    }
    const url = URL.createObjectURL(fileOrBlob);
    try {
      const img = new Image(); img.src = url; await img.decode(); return img;
    } finally { URL.revokeObjectURL(url); }
  }
  function squareCanvas(img, size) {
    const w = img.width, h = img.height, side = Math.min(w, h);
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
    return c;
  }
  function toTensorData(canvas) {
    const d = canvas.getContext('2d').getImageData(0, 0, SIZE, SIZE).data, n = SIZE * SIZE;
    const out = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { out[i] = d[i * 4] / 255; out[n + i] = d[i * 4 + 1] / 255; out[2 * n + i] = d[i * 4 + 2] / 255; }
    return out;
  }

  /** File/Blob → { vector: Float32Array(1024), thumb: dataURL, timing } */
  async function embed(fileOrBlob, { thumbSize = 96 } = {}) {
    const { ort, session } = await load();
    const t0 = performance.now();
    const img = await decode(fileOrBlob);
    const canvas = squareCanvas(img, SIZE);
    const data = toTensorData(canvas);
    const thumb = thumbSize ? squareCanvas(img, thumbSize).toDataURL('image/jpeg', 0.7) : null;
    if (img.close) img.close();
    const t1 = performance.now();
    const out = await session.run({ image: new ort.Tensor('float32', data, [1, 3, SIZE, SIZE]) });
    const t2 = performance.now();
    return { vector: Float32Array.from(out.embedding.data), thumb, timing: { preprocessMs: t1 - t0, inferenceMs: t2 - t1 } };
  }

  root.PGVision = { load, embed, MODEL_URL, isLoaded: () => !!sessionPromise };
})(typeof self !== 'undefined' ? self : this);
