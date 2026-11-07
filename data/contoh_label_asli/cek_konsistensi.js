// Cek konsistensi data label (rancangan untuk form katalog v0.5.0).
// Pakai: node cek_konsistensi.js contoh_label_asli.json
// Aturan sengaja longgar karena angka label sudah dibulatkan. Hasilnya PERINGATAN untuk kurator,
// bukan koreksi otomatis.
'use strict';
const fs = require('fs');
const data = JSON.parse(fs.readFileSync(process.argv[2] || 'contoh_label_asli.json', 'utf8'));

// Acuan Label Gizi umum yang tercetak di label lama (2150 kkal). Hanya untuk mencocokkan %AKG.
// PERLU DICEK ulang terhadap PerBPOM 10/2026 sebelum dipakai di aplikasi.
const ALG = { fat: 67, satFat: 20, protein: 60, carbs: 325, fiber: 30, sodium: 1500 };

const v = (g, k) => (g && g.nilai && g.nilai[k] && g.nilai[k].kualifier === '=') ? g.nilai[k].nilai : null;
const pct = (a, b) => Math.abs(a - b) / Math.max(b, 1e-9) * 100;

function checkGizi(p) {
  const g = p.gizi, out = [];
  if (!g) return [{ tingkat: 'info', pesan: 'Tidak ada data gizi (null). Lengkapi dari foto label.' }];
  if (/TIDAK JELAS|TIDAK DISEBUT/.test(g.basis)) out.push({ tingkat: 'peringatan', pesan: `Basis nilai tidak jelas: "${g.basis}".` });
  const E = v(g, 'energy'), F = v(g, 'fat'), C = v(g, 'carbs'), P = v(g, 'protein');
  if ([E, F, C, P].every(x => x !== null)) {
    const est = 4 * C + 4 * P + 9 * F, d = pct(E, est);
    out.push({ tingkat: d > 15 ? 'peringatan' : 'ok', pesan: `Energi ${E} kkal vs 4×karbo + 4×protein + 9×lemak = ${est.toFixed(0)} kkal (selisih ${d.toFixed(0)}%).` });
  }
  const pairs = [['sugar', 'carbs', 'Gula ≤ karbohidrat'], ['satFat', 'fat', 'Lemak jenuh ≤ lemak total'], ['fiber', 'carbs', 'Serat ≤ karbohidrat']];
  for (const [a, b, label] of pairs) {
    const x = v(g, a), y = v(g, b);
    if (x !== null && y !== null) out.push({ tingkat: x <= y + 1e-9 ? 'ok' : 'galat', pesan: `${label}: ${x} vs ${y}.` });
  }
  const salt = v(g, 'salt_off'), na = v(g, 'sodium');
  if (salt !== null && na !== null) {
    const expect = salt * 400, d = pct(na, expect);
    out.push({ tingkat: d > 20 ? 'galat' : 'ok', pesan: `Natrium ${na} mg vs garam ${salt} g × 400 = ${expect.toFixed(0)} mg (selisih ${d.toFixed(0)}%).` });
  }
  const efat = v(g, 'energyFromFat');
  if (efat !== null && F !== null) { const d = pct(efat, 9 * F); out.push({ tingkat: d > 15 ? 'peringatan' : 'ok', pesan: `Energi dari lemak ${efat} vs 9×lemak = ${(9 * F).toFixed(0)} kkal.` }); }
  if (v(g, 'addedSugar_off') === 0 && countGroup(p.lapis2_kunci_jawaban, 'gula') > 0)
    out.push({ tingkat: 'galat', pesan: 'Gula tambahan tercatat 0 g padahal ada bahan kelompok gula di komposisi.' });
  if (g.takaran_saji && p.isi_bersih) {
    const isMinuman = p.kategori === 'Minuman' && p.isi_bersih.satuan === 'ml';
    if (isMinuman && g.takaran_saji.satuan !== 'ml') out.push({ tingkat: 'peringatan', pesan: `Takaran saji ${g.takaran_saji.nilai} ${g.takaran_saji.satuan} untuk minuman bersatuan ml.` });
  }
  if (g.akg_tercetak) for (const [k, ref] of Object.entries(ALG)) {
    const x = v(g, k), printed = g.akg_tercetak[k];
    if (x === null || printed === undefined) continue;
    const calc = x / ref * 100;
    out.push({ tingkat: Math.abs(calc - printed) > 2 ? 'peringatan' : 'ok', pesan: `%AKG ${k}: tercetak ${printed}%, hitung ${calc.toFixed(1)}% (acuan ${ref}).` });
  }
  return out;
}

function walk(list, fn, path = []) {
  (list || []).forEach((b, i) => { fn(b, [...path, i + 1]); walk(b.isi, fn, [...path, i + 1]); });
}
function countGroup(list, group) { let n = 0; walk(list, b => { if (b.kelompok_kamus === group) n++; }); return n; }
function groupItems(list, group) {
  const out = []; walk(list, (b, path) => { if (b.kelompok_kamus === group) out.push(`${b.tercetak} (urutan ${path.join('.')})`); }); return out;
}

let galat = 0, peringatan = 0;
for (const p of data.produk) {
  const res = checkGizi(p);
  galat += res.filter(r => r.tingkat === 'galat').length;
  peringatan += res.filter(r => r.tingkat === 'peringatan').length;
  console.log(`\n■ ${p.merek} ${p.nama} ${p.varian} (${p.id})`);
  for (const r of res) console.log(`  [${r.tingkat.toUpperCase()}] ${r.pesan}`);
  const sug = groupItems(p.lapis2_kunci_jawaban, 'gula');
  if (sug.length) console.log(`  → Jenis gula di komposisi (${sug.length}): ${sug.join('; ')}`);
  const na = groupItems(p.lapis2_kunci_jawaban, 'natrium');
  if (na.length) console.log(`  → Sumber natrium (${na.length}): ${na.join('; ')}`);
  const sw = [...groupItems(p.lapis2_kunci_jawaban, 'poliol'), ...groupItems(p.lapis2_kunci_jawaban, 'pemanis_buatan')];
  if (sw.length) console.log(`  → Poliol/pemanis buatan: ${sw.join('; ')}`);
}
console.log(`\nRingkasan: ${data.produk.length} produk · ${galat} galat · ${peringatan} peringatan`);
