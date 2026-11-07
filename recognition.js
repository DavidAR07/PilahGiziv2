/* PilahGizi — logika pengenalan kemasan berbasis kemiripan (embedding + kNN).
   File ini murni (tanpa DOM/ONNX) agar dapat diuji di Node.
   - Model menghasilkan vektor 1024 dimensi yang sudah dinormalisasi L2,
     sehingga cosine similarity = dot product.
   - Skor produk = kemiripan tertinggi terhadap foto referensi produk tersebut.
   - Prediksi diterima hanya bila skor₁ ≥ tau DAN skor₁ − skor₂ ≥ margin.
     Skor ini BUKAN probabilitas kebenaran.
   - Hasil pengenalan selalu wajib dikonfirmasi pengguna. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGRecognition = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GALLERY_FORMAT = 'pilahgizi-gallery';
  const GALLERY_VERSION = 1;
  const MODEL_ID = 'mobilenetv3_small_100.lamb_in1k-emb1024-v1';
  const DEFAULT_THRESHOLDS = { tau: 0.75, margin: 0.03 };

  /* ---------- encoding int8 (hemat ukuran gallery.json) ---------- */
  function toBase64(bytes) {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
    let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function fromBase64(b64) {
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
    const s = atob(b64), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function normalize(v) {
    let n = 0; for (let i = 0; i < v.length; i++) n += v[i] * v[i];
    n = Math.sqrt(n) || 1;
    const out = new Float32Array(v.length); for (let i = 0; i < v.length; i++) out[i] = v[i] / n;
    return out;
  }
  function encodeVector(v) {
    // Skala per vektor (nilai absolut terbesar → 127). Skala tidak perlu disimpan
    // karena vektor dinormalisasi ulang saat dekode.
    let max = 0; for (let i = 0; i < v.length; i++) max = Math.max(max, Math.abs(v[i]));
    const k = max > 0 ? 127 / max : 0, q = new Int8Array(v.length);
    for (let i = 0; i < v.length; i++) q[i] = Math.max(-127, Math.min(127, Math.round(v[i] * k)));
    return toBase64(new Uint8Array(q.buffer));
  }
  function decodeVector(b64) {
    const bytes = fromBase64(b64), q = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const v = new Float32Array(q.length); for (let i = 0; i < q.length; i++) v[i] = q[i] / 127;
    return normalize(v);
  }
  function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

  /* ---------- skor & keputusan ---------- */
  /** refs: [{productId, vec}] → [{productId, score, refIndex}] urut menurun. */
  function scoreProducts(query, refs, exclude) {
    const best = new Map();
    refs.forEach((r, i) => {
      if (exclude && exclude(r, i)) return;
      const s = dot(query, r.vec), cur = best.get(r.productId);
      if (!cur || s > cur.score) best.set(r.productId, { productId: r.productId, score: s, refIndex: i });
    });
    return [...best.values()].sort((a, b) => b.score - a.score);
  }
  /** Keputusan penerimaan sesuai brief §4 Tahap 4. */
  function decide(ranked, thresholds = DEFAULT_THRESHOLDS) {
    const { tau, margin } = thresholds;
    if (!ranked.length) return { accepted: false, reason: 'no_gallery', top: [] };
    const s1 = ranked[0].score, s2 = ranked.length > 1 ? ranked[1].score : -1;
    const top = ranked.slice(0, 3);
    if (s1 < tau) return { accepted: false, reason: 'low_score', top, s1, s2 };
    if (s1 - s2 < margin) return { accepted: false, reason: 'ambiguous', top, s1, s2 };
    return { accepted: true, reason: null, top, s1, s2 };
  }

  /* ---------- galeri ---------- */
  function emptyGallery(modelSha256 = null) {
    return { format: GALLERY_FORMAT, version: GALLERY_VERSION, modelId: MODEL_ID, modelSha256, createdAt: null, thresholds: { ...DEFAULT_THRESHOLDS, calibration: null }, references: [], unknowns: [] };
  }
  /** Validasi + dekode gallery.json. Melempar Error dengan pesan yang jelas. */
  function parseGallery(obj, { productIds } = {}) {
    if (!obj || obj.format !== GALLERY_FORMAT) throw new Error('Bukan file galeri PilahGizi.');
    if (obj.version !== GALLERY_VERSION) throw new Error(`Versi galeri ${obj.version} tidak didukung.`);
    if (obj.modelId !== MODEL_ID) throw new Error(`Galeri dibuat dengan model lain (${obj.modelId}). Daftarkan ulang foto dengan model ini.`);
    const decodeList = (list, needProduct) => (Array.isArray(list) ? list : []).map((r, i) => {
      if (!r || typeof r.v !== 'string') throw new Error(`Entri ke-${i + 1} tidak punya vektor.`);
      const vec = decodeVector(r.v);
      if (vec.length !== 1024) throw new Error(`Entri ke-${i + 1}: dimensi ${vec.length}, seharusnya 1024.`);
      if (needProduct && (typeof r.productId !== 'string' || !r.productId)) throw new Error(`Entri ke-${i + 1} tidak punya productId.`);
      return { ...r, vec };
    });
    const references = decodeList(obj.references, true);
    const unknowns = decodeList(obj.unknowns, false);
    const t = obj.thresholds || {};
    const thresholds = {
      tau: Number.isFinite(t.tau) ? t.tau : DEFAULT_THRESHOLDS.tau,
      margin: Number.isFinite(t.margin) ? t.margin : DEFAULT_THRESHOLDS.margin,
      calibration: t.calibration || null
    };
    const missing = productIds ? [...new Set(references.map(r => r.productId))].filter(id => !productIds.includes(id)) : [];
    return { ...obj, references, unknowns, thresholds, missingProducts: missing };
  }
  /** Siapkan galeri untuk disimpan (vektor → base64 int8). */
  function serializeGallery(g) {
    const strip = r => { const { vec, ...rest } = r; return { ...rest, v: r.v || encodeVector(vec) }; };
    return { format: GALLERY_FORMAT, version: GALLERY_VERSION, modelId: MODEL_ID, modelSha256: g.modelSha256 || null, createdAt: g.createdAt || new Date().toISOString(), thresholds: g.thresholds, references: g.references.map(strip), unknowns: (g.unknowns || []).map(strip) };
  }
  function gallerySummary(g) {
    const per = {};
    for (const r of g.references) {
      const p = per[r.productId] || (per[r.productId] = { count: 0, units: new Set(), sessions: new Set() });
      p.count++; p.units.add(r.unitId || '-'); p.sessions.add(r.sessionId || '-');
    }
    return Object.fromEntries(Object.entries(per).map(([id, p]) => [id, { count: p.count, units: p.units.size, sessions: p.sessions.size }]));
  }

  /* ---------- evaluasi ---------- */
  /** Strategi pemisahan per produk: kemasan fisik → sesi → satu foto (optimistis). */
  function splitStrategy(refs, productId) {
    const mine = refs.filter(r => r.productId === productId);
    if (new Set(mine.map(r => r.unitId || '-')).size >= 2) return 'unit';
    if (new Set(mine.map(r => r.sessionId || '-')).size >= 2) return 'session';
    return 'image';
  }
  /** Validasi silang tanpa kebocoran: foto uji tidak pernah dibandingkan dengan foto
      dari kemasan fisik (atau sesi) yang sama. */
  function crossValidate(refs, unknowns = []) {
    const strategies = {};
    for (const id of new Set(refs.map(r => r.productId))) strategies[id] = splitStrategy(refs, id);
    const known = refs.map((q, qi) => {
      const st = strategies[q.productId];
      const exclude = (r, i) => i === qi || (r.productId === q.productId &&
        (st === 'unit' ? (r.unitId || '-') === (q.unitId || '-') : st === 'session' ? (r.sessionId || '-') === (q.sessionId || '-') : false));
      const ranked = scoreProducts(q.vec, refs, exclude);
      return { truth: q.productId, ranked: ranked.slice(0, 3), s1: ranked[0]?.score ?? -1, s2: ranked[1]?.score ?? -1, top1: ranked[0]?.productId ?? null };
    }).filter(k => k.ranked.length);
    const unk = unknowns.map(u => { const r = scoreProducts(u.vec, refs); return { s1: r[0]?.score ?? -1, s2: r[1]?.score ?? -1 }; });
    const n = known.length;
    return {
      strategies, known, unknown: unk,
      n, nUnknown: unk.length,
      top1: n ? known.filter(k => k.top1 === k.truth).length / n : null,
      top3: n ? known.filter(k => k.ranked.some(r => r.productId === k.truth)).length / n : null
    };
  }
  /** Kinerja pada satu pasangan (tau, margin). */
  function operatingPoint(cv, tau, margin) {
    const acc = k => k.s1 >= tau && k.s1 - k.s2 >= margin;
    const accepted = cv.known.filter(acc);
    const wrong = accepted.filter(k => k.top1 !== k.truth).length;
    const unkAcc = cv.unknown.filter(acc).length;
    return {
      tau, margin,
      coverage: cv.n ? accepted.length / cv.n : null,
      errorAmongAccepted: accepted.length ? wrong / accepted.length : null,
      wrongAccepted: wrong, accepted: accepted.length,
      unknownFalseAccept: cv.nUnknown ? unkAcc / cv.nUnknown : null, unknownAccepted: unkAcc
    };
  }
  /** Cari ambang dengan cakupan terbesar yang memenuhi batas kesalahan.
      Dipakai pada data VALIDASI, bukan data uji. */
  function suggestThresholds(cv, { maxError = 0.02, maxUnknownFA = 0.05, unknownBuffer = 0.03 } = {}) {
    if (!cv.n) return { ok: false, message: 'Belum ada foto referensi untuk dievaluasi.' };
    const grid = [];
    for (let t = 0.30; t <= 0.981; t += 0.01) for (const m of [0, 0.01, 0.02, 0.03, 0.05, 0.08, 0.12]) grid.push(operatingPoint(cv, Math.round(t * 100) / 100, m));
    // Margin pengaman: syarat produk asing harus tetap terpenuhi walau tau diturunkan
    // sebesar unknownBuffer. Ini mencegah ambang yang "pas-pasan" pada sedikit foto validasi.
    const fa = (t, m) => R0.operatingPoint(cv, Math.max(0, t - unknownBuffer), m).unknownFalseAccept;
    const feasible = grid.filter(p => p.accepted > 0 && p.errorAmongAccepted <= maxError && (cv.nUnknown ? fa(p.tau, p.margin) <= maxUnknownFA : true));
    if (!feasible.length) return { ok: false, message: 'Tidak ada ambang yang memenuhi batas kesalahan. Tambah foto referensi atau periksa label.', grid };
    feasible.sort((a, b) => b.coverage - a.coverage || b.tau - a.tau || b.margin - a.margin);
    const best = feasible[0];
    const warnings = [];
    if (!cv.nUnknown) warnings.push('Belum ada foto produk di luar katalog: tingkat salah terima produk asing tidak terukur.');
    if (Object.values(cv.strategies).some(s => s === 'image')) warnings.push('Ada produk dengan hanya satu kemasan fisik dan satu sesi: hasil cenderung terlalu optimistis.');
    if (cv.n < 50) warnings.push(`Hanya ${cv.n} foto: ketidakpastian hasil masih besar.`);
    return { ok: true, best, warnings, grid };
  }
  /** Kurva risk–coverage: urutkan menurut skor, hitung kesalahan kumulatif. */
  function riskCoverage(cv) {
    const sorted = [...cv.known].sort((a, b) => b.s1 - a.s1);
    let wrong = 0;
    return sorted.map((k, i) => { if (k.top1 !== k.truth) wrong++; return { coverage: (i + 1) / sorted.length, risk: wrong / (i + 1), s1: k.s1 }; });
  }

  const R0 = { operatingPoint };
  return {
    GALLERY_FORMAT, GALLERY_VERSION, MODEL_ID, DEFAULT_THRESHOLDS,
    normalize, encodeVector, decodeVector, dot,
    scoreProducts, decide, emptyGallery, parseGallery, serializeGallery, gallerySummary,
    splitStrategy, crossValidate, operatingPoint, suggestThresholds, riskCoverage
  };
});
