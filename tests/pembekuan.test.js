/* Penjaga pembekuan pemecah komposisi (§10.7 docs/data_dictionary.md).
   ingredient-parser.js dibekukan pada commit bd04da9 ("v0.5: pemecah komposisi"). Tag pemecah-beku-v1
   dibuat David; test ini memastikan isi berkas tidak berubah walau tag belum terlihat di repo lokal.
   Bila pemecah sengaja diubah (versi baru setelah set tertahan), perbarui hash ini dengan keputusan tertulis. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const HASH_BEKU_V1 = '4bd8f6d2137a326fbd07b1b8265bcc96790a3f3a7d5ec5f8bf201ce2b36e4696';

test('ingredient-parser.js tidak berubah sejak dibekukan (pemecah-beku-v1)', () => {
  const isi = fs.readFileSync(path.join(__dirname, '../ingredient-parser.js'));
  assert.equal(crypto.createHash('sha256').update(isi).digest('hex'), HASH_BEKU_V1);
});
