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
  const KOLOM_TIER = `${KOLOM},tier,tier_expires_at`;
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
      // Jika migrasi kolom tier belum dijalankan di DB, otomatis fallback ke kolom dasar tanpa error.
      profil: async id => {
        const res = await client.from('profiles').select(KOLOM_TIER).eq('id', id).single();
        if (res?.error && /tier/i.test(String(res.error.message || ''))) {
          const dasar = await client.from('profiles').select(KOLOM).eq('id', id).single();
          if (dasar?.data) dasar.data = { ...dasar.data, tier: 'free', tier_expires_at: null };
          return dasar;
        }
        return res;
      },
      simpan: (id, data) => {
        const aman = Object.fromEntries(['nickname', 'height_cm', 'weight_kg', 'activity', 'akg_group', 'avoided_ingredients', 'onboarding_done']
          .filter(k => Object.hasOwn(data, k)).map(k => [k, data[k]]));
        return client.from('profiles').update(aman).eq('id', id).select(KOLOM).single();
      },
      // Edge Function create-checkout (aman bila belum di-deploy: mengembalikan kode error ramah)
      buatCheckout: async planCode => {
        if (!client.functions?.invoke) return { error: { code: 'FUNCTION_UNAVAILABLE', message: 'Pembayaran belum bisa diproses.' } };
        try {
          const r = await client.functions.invoke('create-checkout', { body: { planCode } });
          if (r.error) return { error: { code: 'CHECKOUT_FAILED', message: 'Pembayaran belum bisa diproses saat ini. Coba lagi nanti.' } };
          if (r.data?.error) return { error: r.data.error };
          return { data: r.data };
        } catch {
          return { error: { code: 'CHECKOUT_NETWORK', message: 'Pembayaran belum bisa diproses. Periksa koneksi atau coba beberapa saat lagi.' } };
        }
      },
      // Sinkronisasi Cloud Premium & Multi-Profil Keluarga (gagal aman bila tabel belum dibuat admin)
      cloud: {
        tarikTabel: async (table, userId) => {
          try {
            const r = await client.from(table).select('*').eq('user_id', userId);
            return r.error ? { data: [], error: r.error } : { data: r.data || [], error: null };
          } catch (e) { return { data: [], error: e }; }
        },
        upsertTabel: async (table, rows) => {
          if (!Array.isArray(rows) || !rows.length) return { error: null };
          try { return await client.from(table).upsert(rows); }
          catch (e) { return { error: e }; }
        },
        keluargaDaftar: async userId => {
          try {
            const r = await client.from('family_profiles').select('*').eq('user_id', userId).order('created_at', { ascending: true });
            return r.error ? [] : (r.data || []);
          } catch { return []; }
        },
        keluargaTambah: async (userId, anggota) => {
          try {
            return await client.from('family_profiles').insert({
              user_id: userId,
              member_name: teks(anggota.member_name),
              relation: teks(anggota.relation) || null,
              height_cm: anggota.height_cm ?? null,
              weight_kg: anggota.weight_kg ?? null,
              activity: anggota.activity || null,
              akg_group: anggota.akg_group || null,
              avoided_ingredients: anggota.avoided_ingredients || []
            }).select('*').single();
          } catch (e) { return { error: e }; }
        },
        keluargaHapus: async (userId, memberId) => {
          try { return await client.from('family_profiles').delete().eq('user_id', userId).eq('id', memberId); }
          catch (e) { return { error: e }; }
        },
        kirimKurasi: async (userId, req) => {
          try {
            return await client.from('curation_requests').insert({
              user_id: userId,
              product_name: teks(req.product_name),
              brand: teks(req.brand) || null,
              barcode: teks(req.barcode) || null,
              notes: teks(req.notes) || null
            }).select('*').single();
          } catch (e) { return { error: e }; }
        }
      }
    };
  }
  return { AKTIVITAS, AKG, peneliti, perluProfil, validasiDaftar, validasiEmail, validasiSandi, validasiProfil, pesanGalat, buatLayanan };
});
