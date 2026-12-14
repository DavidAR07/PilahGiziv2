/* PilahGizi — Sinkronisasi Cloud Dua Arah & Laporan Tren / Ekspor CSV (Premium).
   Modul murni UMD (browser: window.PGSync; Node: require('./sync.js')).
   Aturan produk:
   - Free tidak pernah mengirim log harian, keranjang, atau katalog pribadi ke Supabase.
   - Premium menjalankan migrasi lokal → cloud sekali saat upgrade pertama, lalu sinkronisasi
     dua arah (last-write-wins per item berdasarkan timestamp `updated_at` / `createdAt`).
   - Downgrade/kedaluwarsa: data cloud tidak dihapus, hanya menjadi read-only. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGSync = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function ts(v) {
    const t = Date.parse(String(v || ''));
    return Number.isFinite(t) ? t : 0;
  }

  /** Gabungkan daftar item lokal dan cloud menggunakan strategi Last-Write-Wins berdasarkan `updatedAt`/`updated_at`.
      Mengembalikan { merged, toPush, toPull } tanpa mengubah input. */
  function mergeLWW(localItems, cloudRows, idKey = 'id', dateKey = null) {
    const localMap = new Map();
    for (const item of (localItems || [])) {
      if (!item || !item[idKey]) continue;
      localMap.set(item[idKey], item);
    }
    const cloudMap = new Map();
    for (const row of (cloudRows || [])) {
      const key = row?.entry_id || row?.product_id || row?.payload?.[idKey];
      if (!key) continue;
      cloudMap.set(key, row);
    }

    const allIds = new Set([...localMap.keys(), ...cloudMap.keys()]);
    const merged = [];
    const toPush = [];
    let toPull = 0;

    for (const key of allIds) {
      const loc = localMap.get(key);
      const cld = cloudMap.get(key);
      if (loc && !cld) {
        merged.push(loc);
        toPush.push({
          key,
          date: dateKey ? loc[dateKey] : null,
          payload: loc,
          deleted: false,
          updated_at: loc.updatedAt || loc.createdAt || new Date().toISOString()
        });
      } else if (!loc && cld) {
        if (!cld.deleted && cld.payload) {
          merged.push({ ...cld.payload, updatedAt: cld.updated_at });
          toPull++;
        }
      } else if (loc && cld) {
        const tLoc = ts(loc.updatedAt || loc.createdAt);
        const tCld = ts(cld.updated_at);
        if (tCld > tLoc) {
          if (!cld.deleted && cld.payload) {
            merged.push({ ...cld.payload, updatedAt: cld.updated_at });
            toPull++;
          }
        } else {
          merged.push(loc);
          if (tLoc > tCld) {
            toPush.push({
              key,
              date: dateKey ? loc[dateKey] : null,
              payload: loc,
              deleted: false,
              updated_at: loc.updatedAt || loc.createdAt || new Date().toISOString()
            });
          }
        }
      }
    }
    return { merged, toPush, toPull };
  }

  /** Hitung laporan tren gizi bulanan (Premium) untuk 30 hari terakhir dari daftar `consumption`. */
  function monthlyTrends(consumption, todayIso) {
    const end = new Date(`${todayIso}T12:00:00`);
    if (Number.isNaN(end.getTime())) return { days: [], totals: { energy: 0, sugar: 0, sodium: 0 }, avg: { energy: 0, sugar: 0, sodium: 0 }, activeDays: 0 };
    const start = new Date(end);
    start.setDate(start.getDate() - 29);
    const fmtIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const startIso = fmtIso(start);

    const byDate = new Map();
    for (const e of (consumption || [])) {
      if (!e?.date || e.date < startIso || e.date > todayIso) continue;
      const cur = byDate.get(e.date) || { date: e.date, energy: 0, sugar: 0, sodium: 0, entries: 0 };
      cur.energy += Number(e.nutrients?.energy) || 0;
      cur.sugar += Number(e.nutrients?.sugar) || 0;
      cur.sodium += Number(e.nutrients?.sodium) || 0;
      cur.entries += 1;
      byDate.set(e.date, cur);
    }

    const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
    const totals = days.reduce((acc, d) => ({
      energy: acc.energy + d.energy,
      sugar: acc.sugar + d.sugar,
      sodium: acc.sodium + d.sodium
    }), { energy: 0, sugar: 0, sodium: 0 });
    const activeDays = days.length;
    const avg = activeDays ? {
      energy: totals.energy / activeDays,
      sugar: totals.sugar / activeDays,
      sodium: totals.sodium / activeDays
    } : { energy: 0, sugar: 0, sodium: 0 };
    return { startIso, endIso: todayIso, days, totals, avg, activeDays };
  }

  /** Hasilkan string CSV lengkap (UTF-8 dengan BOM agar langsung terbaca rapi di Microsoft Excel). */
  function buildCsvExport({ consumption = [], belanja = [] }) {
    const escCsv = v => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = ['Jenis', 'Tanggal', 'ID Entri', 'ID Produk', 'Nama Produk', 'Jumlah', 'Satuan', 'Energi (kkal)', 'Lemak Total (g)', 'Lemak Jenuh (g)', 'Protein (g)', 'Karbohidrat (g)', 'Gula Total (g)', 'Natrium (mg)'];
    const rows = [header.map(escCsv).join(',')];
    for (const c of consumption) {
      const n = c.nutrients || {};
      rows.push(['Konsumsi', c.date, c.id, c.productId, c.productName || c.productId, c.amount, c.unit, n.energy ?? '', n.fat ?? '', n.satFat ?? '', n.protein ?? '', n.carbs ?? '', n.sugar ?? '', n.sodium ?? ''].map(escCsv).join(','));
    }
    for (const b of belanja) {
      const n = b.nutrients || {};
      rows.push(['Belanja', b.date, b.id, b.productId, b.productName || b.productId, b.qty, 'kemasan', n.energy ?? '', n.fat ?? '', n.satFat ?? '', n.protein ?? '', n.carbs ?? '', n.sugar ?? '', n.sodium ?? ''].map(escCsv).join(','));
    }
    return '\uFEFF' + rows.join('\r\n');
  }

  return { mergeLWW, monthlyTrends, buildCsvExport };
});
