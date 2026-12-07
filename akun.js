(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGAkun = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const AKTIVITAS = [['ringan', 'Ringan'], ['sedang', 'Sedang'], ['berat', 'Berat']];
  const AKG = ['laki', 'perempuan'].flatMap(jenis => ['19-29', '30-49', '50-64'].map(usia =>
    [`${jenis}-${usia}`, `${jenis === 'laki' ? 'Laki-laki' : 'Perempuan'}, ${usia.replace('-', '–')} tahun`]));
  const KOLOM = 'id,nickname,height_cm,weight_kg,activity,akg_group,avoided_ingredients,role,onboarding_done';
  const teks = nilai => String(nilai ?? '').trim();

  function peneliti(profil, id) { return !!id && profil?.id === id && profil.role === 'peneliti'; }
  function perluProfil(profil, id) { return !!id && profil?.id === id && profil.onboarding_done === false; }

  function validasiDaftar(data) {
    const nickname = teks(data.nickname);
    if (!nickname || nickname.length > 60) return 'Isi nama panggilan (1–60 karakter).';
    if (!validasiEmail(data.email)) return 'Masukkan alamat email yang valid.';
    if (!data.consent) return 'Centang persetujuan privasi untuk membuat akun.';
    return validasiSandi(data);
  }
  function validasiEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(teks(email)); }
  function validasiSandi({ password, confirm }) {
    if (String(password ?? '').length < 8) return 'Gunakan kata sandi minimal 8 karakter.';
    if (password !== confirm) return 'Kedua kata sandi harus sama.';
    return '';
  }
  function validasiProfil(data) {
    const ukur = k => teks(data[k]) ? Number(teks(data[k]).replace(',', '.')) : null;
    const height_cm = ukur('height_cm'), weight_kg = ukur('weight_kg');
    const nickname = teks(data.nickname);
    const activity = teks(data.activity) || null, akg_group = teks(data.akg_group) || null;
    const avoided_ingredients = [...new Set(teks(data.avoided_ingredients).split(/[,\n]/).map(teks).filter(Boolean))];
    if (!nickname || nickname.length > 60) return { error: 'Isi nama panggilan (1–60 karakter).' };
    if (height_cm !== null && !(height_cm >= 30 && height_cm <= 300)) return { error: 'Isi tinggi antara 30 dan 300 cm.' };
    if (weight_kg !== null && !(weight_kg >= 1 && weight_kg <= 700)) return { error: 'Isi berat antara 1 dan 700 kg.' };
    if (activity && !AKTIVITAS.some(([v]) => v === activity)) return { error: 'Pilih salah satu aktivitas yang tersedia.' };
    if (akg_group && !AKG.some(([v]) => v === akg_group)) return { error: 'Pilih salah satu kelompok AKG yang tersedia.' };
    if (avoided_ingredients.length > 20 || avoided_ingredients.join(',').length > 500) return { error: 'Isi maksimal 20 bahan dengan total 500 karakter.' };
    return { data: { nickname, height_cm, weight_kg, activity, akg_group, avoided_ingredients, onboarding_done: true } };
  }

  function pesanGalat(error) {
    switch (error?.code) {
      case 'invalid_credentials': return 'Email atau kata sandi tidak cocok.';
      case 'email_not_confirmed': return 'Konfirmasi email terlebih dahulu. Periksa juga folder spam.';
      case 'user_already_exists':
      case 'email_exists': return 'Jika email ini sudah terdaftar, masuk atau atur ulang kata sandi.';
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit': return 'Terlalu banyak percobaan. Tunggu sebentar sebelum mencoba lagi.';
      case 'weak_password': return 'Kata sandi belum memenuhi persyaratan keamanan.';
      case 'same_password': return 'Gunakan kata sandi yang berbeda dari sebelumnya.';
      case 'otp_expired': return 'Tautan sudah kedaluwarsa. Minta tautan baru.';
      default: return 'Permintaan belum berhasil. Periksa koneksi dan coba lagi.';
    }
  }

  function buatLayanan(client) {
    if (!client) return null;
    return {
      pantau: fn => client.auth.onAuthStateChange(fn),
      sesi: () => client.auth.getSession(),
      tukarKode: code => client.auth.exchangeCodeForSession(code),
      masuk: (email, password) => client.auth.signInWithPassword({ email: teks(email), password }),
      daftar: (data, redirectTo) => client.auth.signUp({
        email: teks(data.email), password: data.password, options: { emailRedirectTo: redirectTo, data: { nickname: teks(data.nickname) } }
      }),
      reset: (email, redirectTo) => client.auth.resetPasswordForEmail(teks(email), { redirectTo }),
      sandiBaru: password => client.auth.updateUser({ password }),
      keluar: () => client.auth.signOut({ scope: 'local' }),
      profil: id => client.from('profiles').select(KOLOM).eq('id', id).single(),
      simpan: (id, data) => {
        const aman = Object.fromEntries(['nickname', 'height_cm', 'weight_kg', 'activity', 'akg_group', 'avoided_ingredients', 'onboarding_done']
          .filter(k => Object.hasOwn(data, k)).map(k => [k, data[k]]));
        return client.from('profiles').update(aman).eq('id', id).select(KOLOM).single();
      }
    };
  }
  return { AKTIVITAS, AKG, peneliti, perluProfil, validasiDaftar, validasiEmail, validasiSandi, validasiProfil, pesanGalat, buatLayanan };
});
