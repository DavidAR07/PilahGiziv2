#!/usr/bin/env node
/* Jalankan validator skema katalog v2 pada satu atau beberapa berkas JSON.
   Pemakaian (dari folder utama repo):
     node tools/validasi_katalog.js data/contoh_label_asli/contoh_label_asli.v2.json tests/fixtures/katalog_fiktif.json
   Opsi --rinci menampilkan setiap galat/peringatan/info. Kode keluar 1 bila ada galat. */
'use strict';
const fs = require('fs');
const path = require('path');
const { validateCatalog } = require('../catalog-schema.js');

const args = process.argv.slice(2);
const rinci = args.includes('--rinci');
const berkas = args.filter(a => a !== '--rinci');
if (!berkas.length) {
  console.error('Pemakaian: node tools/validasi_katalog.js <berkas.json> [...] [--rinci]');
  process.exit(2);
}

let adaGalat = false;
for (const f of berkas) {
  const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
  const h = validateCatalog(doc);
  console.log(`\n=== ${path.basename(f)} ===`);
  for (const x of h.galat) console.log(`  [GALAT] (berkas) ${x.field}: ${x.pesan}`);
  for (const x of h.peringatan) console.log(`  [PERINGATAN] (berkas) ${x.field}: ${x.pesan}`);
  for (const p of h.produk) {
    console.log(`  ${p.galat.length ? '✗' : '✓'} ${p.id.padEnd(40)} galat ${String(p.galat.length).padStart(2)} · peringatan ${String(p.peringatan.length).padStart(2)} · info ${String(p.info.length).padStart(2)}`);
    if (rinci) {
      for (const x of p.galat) console.log(`      [GALAT] ${x.field}: ${x.pesan}`);
      for (const x of p.peringatan) console.log(`      [PERINGATAN] ${x.field}: ${x.pesan}`);
      for (const x of p.info) console.log(`      [INFO] ${x.field}: ${x.pesan}`);
    }
  }
  console.log(`  Ringkasan: ${h.produk.length} produk · ${h.total.galat} galat · ${h.total.peringatan} peringatan · ${h.total.info} info`);
  if (h.total.galat) adaGalat = true;
}
process.exit(adaGalat ? 1 : 0);
