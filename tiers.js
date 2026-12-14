/* PilahGizi — Sumber Kebenaran Tunggal Paket Free & Premium (v0.6.0-tiers).
   Modul murni UMD (browser: window.PGTiers; Node: require('./tiers.js')).
   Mengatur:
   - Feature flag utama (TIERS_ENABLED: default false agar aman di-deploy sebelum admin siap)
   - Harga, durasi, dan batas kuantitatif Free vs Premium
   - Matriks fitur, helper getTier(), can(), limitOf(), batas harian personal AKG,
     dan pembatasan lapisan data untuk mode Free / downgrade. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGTiers = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Konfigurasi terpusat. Semua harga, durasi, flag, dan batas diambil dari objek ini. */
  const CONFIG = Object.freeze({
    // Default FALSE: aplikasi tetap berjalan normal sebagai Free tanpa error bila DB/Edge Function belum siap.
    // Admin menyalakan flag ini (true) setelah migrasi SQL & Edge Function selesai diverifikasi.
    TIERS_ENABLED: false,
    // Fitur roadmap v0.7 yang belum selesai dibangun (tampil terkunci dengan lencana "Segera hadir")
    BARCODE_OCR_READY: false,
    EXPIRY_WARNING_DAYS: 5,
    CURRENCY: 'IDR',
    PLANS: Object.freeze({
      free: Object.freeze({
        id: 'free',
        name: 'Free',
        price: 0,
        durationDays: null,
        tagline: 'Cek gizi produk kemasan secara lokal & gratis selamanya.'
      }),
      premium_monthly: Object.freeze({
        id: 'premium_monthly',
        tier: 'premium',
        name: 'Premium Bulanan',
        price: 29000,
        durationDays: 30,
        tagline: 'Sinkronisasi lintas perangkat, batas harian personal, & riwayat tanpa batas.'
      }),
      premium_yearly: Object.freeze({
        id: 'premium_yearly',
        tier: 'premium',
        name: 'Premium Tahunan',
        price: 249000,
        durationDays: 365,
        tagline: 'Hemat ~28% untuk pemantauan gizi keluarga sepanjang tahun.'
      })
    }),
    LIMITS: Object.freeze({
      free: Object.freeze({
        recent_history: 10,
        retention_days: 14,
        compare_products: 2,
        category_alternatives: 2,
        profiles_total: 1,
        family_members: 0,
        export_watermark: true
      }),
      premium: Object.freeze({
        recent_history: Infinity,
        retention_days: Infinity,
        compare_products: 4,
        category_alternatives: Infinity,
        profiles_total: 5, // 1 utama + maks 4 anggota keluarga
        family_members: 4,
        export_watermark: false
      })
    })
  });

  /** Matriks fitur tunggal yang dipakai untuk gating kode maupun tabel perbandingan halaman Paket. */
  const FEATURES = Object.freeze({
    local_scan: { tier: 'free', label: 'Scan kemasan dengan model lokal & pencarian manual katalog' },
    basic_nutrition: { tier: 'free', label: 'Info label gizi dasar, %AKG, peringatan sajian & alergen dasar' },
    portion_calculator: { tier: 'free', label: 'Kalkulator porsi dinamis (1 sajian, ½ kemasan, 1 kemasan, atur)' },
    general_daily_bar: { tier: 'free', label: 'Bilah batas harian umum (gula 50 g, natrium 2.000 mg)' },
    basic_glossary: { tier: 'free', label: 'Kamus komposisi dan BTP dasar' },
    from_basket: { tier: 'free', label: 'Fitur "Dari keranjangku" dengan perkiraan sisa kemasan' },
    barcode_ocr: { tier: 'premium', comingSoon: !CONFIG.BARCODE_OCR_READY, label: 'Barcode scanner (EAN) & OCR label kemasan' },
    priority_curation: { tier: 'premium', label: 'Request kurasi cepat (ajukan foto kemasan baru prioritas)' },
    personal_daily_target: { tier: 'premium', label: 'Target batas harian personal otomatis (AKG, tinggi, berat, aktivitas)' },
    personal_allergen_alert: { tier: 'premium', label: 'Peringatan otomatis bahan dihindari & alergen personal pada produk' },
    multi_compare: { tier: 'premium', label: 'Bandingkan 3–4 produk sekaligus dengan filter prioritas nutrien' },
    cross_brand_alternatives: { tier: 'premium', label: 'Semua rekomendasi alternatif lintas merek tanpa batas jumlah' },
    clean_image_export: { tier: 'premium', label: 'Ekspor gambar perbandingan resolusi tinggi tanpa watermark' },
    cloud_sync: { tier: 'premium', label: 'Sinkronisasi cloud lintas perangkat (katalog, keranjang, log harian)' },
    unlimited_history_trends: { tier: 'premium', label: 'Riwayat tanpa batas & laporan tren gizi bulanan (gula, natrium, kalori)' },
    csv_excel_export: { tier: 'premium', label: 'Ekspor data lengkap ke CSV / Excel' },
    family_profiles: { tier: 'premium', label: 'Multi-profil hingga 4 anggota keluarga' }
  });

  /** Hitung status tier efektif dari profil Supabase + feature flag.
      Jika flag mati, profil kosong, query gagal, atau tier_expires_at lewat → 'free'. */
  function resolveTier(profil, now = new Date(), flagEnabled = CONFIG.TIERS_ENABLED) {
    if (!flagEnabled) return 'free';
    if (!profil || profil.tier !== 'premium') return 'free';
    if (profil.tier_expires_at) {
      const exp = new Date(profil.tier_expires_at);
      if (Number.isNaN(exp.getTime()) || exp.getTime() <= now.getTime()) return 'free';
    }
    return 'premium';
  }

  /** Info status langganan lengkap termasuk peringatan kedaluwarsa & status baru saja kedaluwarsa. */
  function subscriptionStatus(profil, now = new Date(), flagEnabled = CONFIG.TIERS_ENABLED) {
    if (!flagEnabled) {
      return { enabled: false, tier: 'free', rawTier: profil?.tier || 'free', expiresAt: null, daysLeft: null, expiringSoon: false, recentlyExpired: false };
    }
    const rawTier = profil?.tier === 'premium' ? 'premium' : 'free';
    const expIso = profil?.tier_expires_at || null;
    const exp = expIso ? new Date(expIso) : null;
    const validExp = exp && !Number.isNaN(exp.getTime()) ? exp : null;
    const active = rawTier === 'premium' && (!validExp || validExp.getTime() > now.getTime());
    const diffMs = validExp ? validExp.getTime() - now.getTime() : null;
    const daysLeft = diffMs !== null ? Math.ceil(diffMs / 86400000) : null;
    return {
      enabled: true,
      tier: active ? 'premium' : 'free',
      rawTier,
      expiresAt: validExp ? validExp.toISOString() : null,
      daysLeft,
      expiringSoon: active && daysLeft !== null && daysLeft <= CONFIG.EXPIRY_WARNING_DAYS,
      recentlyExpired: rawTier === 'premium' && !active
    };
  }

  function createStore(initialFlag = CONFIG.TIERS_ENABLED) {
    let flagEnabled = !!initialFlag;
    let profil = null;
    let userId = null;
    const listeners = new Set();

    const notify = () => { for (const fn of listeners) { try { fn(getState()); } catch { /* abaikan */ } } };
    const getTier = (now = new Date()) => resolveTier(profil, now, flagEnabled);
    const getStatus = (now = new Date()) => subscriptionStatus(profil, now, flagEnabled);

    function can(featureKey, now = new Date()) {
      const def = FEATURES[featureKey];
      if (!def) return false;
      if (def.comingSoon) return false;
      if (def.tier === 'free') return true;
      return getTier(now) === 'premium';
    }

    function limitOf(limitKey, now = new Date()) {
      const t = getTier(now);
      return CONFIG.LIMITS[t]?.[limitKey];
    }

    function setSession(uid, nextProfil) {
      userId = uid || null;
      profil = uid && nextProfil && nextProfil.id === uid ? nextProfil : null;
      notify();
    }

    function setFlag(val) {
      flagEnabled = !!val;
      notify();
    }

    function getState() {
      return { flagEnabled, userId, tier: getTier(), status: getStatus(), profil };
    }

    return {
      getTier,
      getStatus,
      can,
      limitOf,
      setSession,
      setFlag,
      getState,
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
    };
  }

  /** Penegakan batas lapisan data (bukan hanya tampilan) untuk mode Free / pasca-downgrade.
      Data tetap tersimpan utuh di memori/storage dan pulih saat user kembali Premium. */
  function enforceRetention(entries, tier, todayIso, days = CONFIG.LIMITS.free.retention_days) {
    if (!Array.isArray(entries)) return { visible: [], hiddenCount: 0 };
    if (tier === 'premium' || !Number.isFinite(days)) return { visible: entries, hiddenCount: 0 };
    const base = new Date(`${todayIso}T12:00:00`);
    if (Number.isNaN(base.getTime())) return { visible: entries, hiddenCount: 0 };
    base.setDate(base.getDate() - (days - 1));
    const cutoff = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
    const visible = entries.filter(e => !e?.date || e.date >= cutoff);
    return { visible, hiddenCount: Math.max(0, entries.length - visible.length), cutoff };
  }

  function enforceHistoryLimit(list, tier) {
    if (!Array.isArray(list)) return [];
    const max = CONFIG.LIMITS[tier === 'premium' ? 'premium' : 'free'].recent_history;
    return Number.isFinite(max) ? list.slice(0, max) : list;
  }

  function enforceAlternativesLimit(list, tier) {
    if (!Array.isArray(list)) return [];
    const max = CONFIG.LIMITS[tier === 'premium' ? 'premium' : 'free'].category_alternatives;
    return Number.isFinite(max) ? list.slice(0, max) : list;
  }

  /** Hitung target harian personal (Premium) berdasarkan profil (AKG, tinggi, berat, aktivitas).
      Mengembalikan acuan harian { energy, sugar, sodium, fat, satFat, protein, carbs, fiber, personal: true }. */
  function personalDailyTargets(profil) {
    const baseEnergyByGroup = {
      'laki-19-29': 2650,
      'laki-30-49': 2550,
      'laki-50-64': 2150,
      'perempuan-19-29': 2250,
      'perempuan-30-49': 2150,
      'perempuan-50-64': 1800
    };
    const actFactor = { ringan: 0.92, sedang: 1.0, berat: 1.15 };
    let energy = baseEnergyByGroup[profil?.akg_group] || 2150;
    const w = Number(profil?.weight_kg), h = Number(profil?.height_cm);
    if (w >= 30 && w <= 250 && h >= 100 && h <= 230) {
      const isFemale = String(profil?.akg_group || '').startsWith('perempuan');
      const bmr = 10 * w + 6.25 * h - 5 * 28 + (isFemale ? -161 : 5);
      const pal = profil?.activity === 'berat' ? 1.725 : profil?.activity === 'ringan' ? 1.375 : 1.55;
      energy = Math.round(bmr * pal);
    } else if (profil?.activity && actFactor[profil.activity]) {
      energy = Math.round(energy * actFactor[profil.activity]);
    }
    return {
      personal: true,
      energy,
      sugar: Math.round((energy * 0.10) / 4), // Batas anjuran WHO <10% total energi
      sodium: profil?.activity === 'berat' ? 2300 : 2000,
      fat: Math.round((energy * 0.25) / 9),
      satFat: Math.round((energy * 0.08) / 9),
      protein: w >= 30 && w <= 250 ? Math.round(w * 0.9) : Math.round((energy * 0.12) / 4),
      carbs: Math.round((energy * 0.58) / 4),
      fiber: Math.round((energy / 1000) * 14)
    };
  }

  /** Cek kecocokan bahan yang dihindari pengguna terhadap komposisi produk. */
  function matchAvoidedIngredients(ingredientsText, avoidedList) {
    const teks = String(ingredientsText || '').toLowerCase();
    if (!teks || !Array.isArray(avoidedList) || !avoidedList.length) return [];
    const cocok = [];
    for (const raw of avoidedList) {
      const kata = String(raw || '').trim();
      if (kata && teks.includes(kata.toLowerCase())) cocok.push(kata);
    }
    return [...new Set(cocok)];
  }

  /** Render markup komponen <premium-gate> yang dapat dipakai ulang. */
  function renderGateMarkup({ feature, allowed, title, description, compact = false, esc = s => String(s ?? '') }) {
    const def = FEATURES[feature] || { label: title || feature, comingSoon: false };
    const judul = title || def.label;
    if (allowed) return '';
    if (def.comingSoon) {
      return `<div class="pg-gate pg-gate-soon${compact ? ' compact' : ''}" data-feature="${esc(feature)}">
        <span class="badge sim">Segera hadir · Roadmap v0.7</span>
        <strong>🔒 ${esc(judul)}</strong>
        ${description ? `<p class="muted">${esc(description)}</p>` : ''}
      </div>`;
    }
    return `<div class="pg-gate${compact ? ' compact' : ''}" data-feature="${esc(feature)}">
      <div class="pg-gate-head"><span class="badge prem">★ Premium</span><strong>🔒 ${esc(judul)}</strong></div>
      ${description ? `<p class="muted">${esc(description)}</p>` : ''}
      <button type="button" class="btn sm primary" data-upsell="${esc(feature)}">Lihat paket Premium</button>
    </div>`;
  }

  /** Registrasi Custom Element <premium-gate feature="..."> jika berjalan di browser. */
  if (typeof customElements !== 'undefined' && typeof HTMLElement !== 'undefined' && !customElements.get('premium-gate')) {
    class PremiumGateElement extends HTMLElement {
      connectedCallback() { this.render(); }
      static get observedAttributes() { return ['feature', 'title', 'description', 'compact', 'unlocked']; }
      attributeChangedCallback() { this.render(); }
      render() {
        const feature = this.getAttribute('feature') || '';
        const unlocked = this.getAttribute('unlocked') === 'true';
        if (unlocked) {
          this.classList.remove('is-locked');
          const box = this.querySelector(':scope > .pg-gate');
          if (box) box.remove();
          return;
        }
        this.classList.add('is-locked');
        if (!this.querySelector(':scope > .pg-gate')) {
          const wrap = document.createElement('div');
          wrap.innerHTML = renderGateMarkup({
            feature,
            allowed: false,
            title: this.getAttribute('title') || '',
            description: this.getAttribute('description') || '',
            compact: this.hasAttribute('compact')
          });
          if (wrap.firstElementChild) this.prepend(wrap.firstElementChild);
        }
      }
    }
    customElements.define('premium-gate', PremiumGateElement);
  }

  return {
    CONFIG,
    FEATURES,
    resolveTier,
    subscriptionStatus,
    createStore,
    enforceRetention,
    enforceHistoryLimit,
    enforceAlternativesLimit,
    personalDailyTargets,
    matchAvoidedIngredients,
    renderGateMarkup
  };
});
