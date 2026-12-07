'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../akun.js');

test('daftar memerlukan nama, email, persetujuan dan sandi yang sesuai', () => {
  const data = { nickname: 'Nara', email: 'nara@example.test', consent: 'on', password: 'sandi-panjang', confirm: 'sandi-panjang' };
  assert.equal(A.validasiDaftar(data), '');
  for (const k of Object.keys(data)) assert.notEqual(A.validasiDaftar({ ...data, [k]: '' }), '', k);
  assert.match(A.validasiSandi({ password: 'pendek', confirm: 'pendek' }), /8 karakter/);
  assert.match(A.pesanGalat({ code: 'email_not_confirmed' }), /Konfirmasi email/);
});

test('akses peneliti dan onboarding hanya berasal dari profil sesi yang cocok', () => {
  const profil = { id: '1', role: 'peneliti', onboarding_done: false };
  assert.equal(A.peneliti(profil, '1'), true);
  assert.equal(A.peneliti(profil, '2'), false);
  assert.equal(A.peneliti({ ...profil, role: 'umum' }, '1'), false);
  assert.equal(A.perluProfil(profil, '1'), true);
  assert.equal(A.perluProfil({ ...profil, onboarding_done: true }, '1'), false);
  assert.equal(A.perluProfil(null, '1'), false);
  assert.equal(A.perluProfil(profil, null), false);
});

test('validasi profil mempertahankan kosong sebagai null dan menormalkan bahan yang dihindari', () => {
  const data = { nickname: ' Nara ', height_cm: '170,5', avoided_ingredients: 'susu, susu\nkacang', activity: 'sedang' };
  assert.deepEqual(A.validasiProfil(data).data, { nickname: 'Nara', height_cm: 170.5, weight_kg: null, avoided_ingredients: ['susu', 'kacang'], activity: 'sedang', akg_group: null, onboarding_done: true });
  assert.ok(A.validasiProfil({ ...data, height_cm: 'tinggi' }).error);
  assert.ok(A.validasiProfil({ ...data, akg_group: 'lain' }).error);
});

test('layanan tiruan menyaring kolom profil, mempertahankan target pemilik dan tidak meminta peran saat daftar', async () => {
  const calls = [];
  const query = {
    update(value) { calls.push(['update', value]); return this; }, eq(...args) { calls.push(args); return this; },
    select() { return this; }, single: async () => ({ data: {} })
  };
  const layanan = A.buatLayanan({
    auth: { signUp: async value => calls.push(['signUp', value]) },
    from(table) { calls.push(['from', table]); return query; }
  });
  await layanan.daftar({ nickname: 'Nara', email: 'nara@example.test', password: 'sandi-panjang', role: 'peneliti' }, 'http://localhost/');
  await layanan.simpan('pemilik', { weight_kg: 60, role: 'peneliti', id: 'orang-lain' });
  assert.deepEqual(calls, [['signUp', { email: 'nara@example.test', password: 'sandi-panjang', options: { emailRedirectTo: 'http://localhost/', data: { nickname: 'Nara' } } }],
    ['from', 'profiles'], ['update', { weight_kg: 60 }], ['id', 'pemilik']]);
  assert.equal(A.buatLayanan(null), null);
});
