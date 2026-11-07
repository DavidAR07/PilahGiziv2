#!/usr/bin/env node
/* Cek konsistensi angka label untuk berkas katalog skema v2 (memakai consistency-check.js).
   Pemakaian: node tools/cek_konsistensi.js [berkas.json] [--semua]
   Tanpa argumen: data/contoh_label_asli/contoh_label_asli.v2.json. --semua menampilkan baris OK juga.
   Kode keluar 0 walau ada galat: hasilnya untuk kurator, bukan penghalang. */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../consistency-check.js');
const args = process.argv.slice(2);
const semua = args.includes('--semua');
const f = args.find(a => !a.startsWith('--')) || path.join(__dirname, '../data/contoh_label_asli/contoh_label_asli.v2.json');
const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
const total = { galat: 0, peringatan: 0, info: 0, ok: 0 };
for (const p of doc.produk || []) {
  const r = C.cekProduk(p).hasil;
  const s = C.ringkas(r);
  for (const k of Object.keys(total)) total[k] += s[k];
  console.log(`\n■ ${p.merek} ${p.nama}${p.varian ? ' ' + p.varian : ''} (${p.id})`);
  for (const x of r) if (semua || x.tingkat !== 'ok') console.log(`  [${x.tingkat.toUpperCase()}]${x.tabel ? ' ' + x.tabel : ''} ${x.pesan}`);
}
console.log(`\nRingkasan: ${(doc.produk || []).length} produk · ${total.galat} galat · ${total.peringatan} peringatan · ${total.info} info`);
