-- ==============================================================================
-- Skrip Verifikasi Sistem Paket Free & Premium — PilahGizi
-- Lokasi: supabase/tests/tiers_verification.sql
-- Tujuan: Menguji skema, RLS, trigger proteksi tier, dan batas profil keluarga
--         secara aman di Supabase SQL Editor.
-- Keamanan: Menggunakan transaksi uji yang di-ROLLBACK penuh di akhir sehingga
--           tidak meninggalkan data sampah di database produksi.
-- ==============================================================================

-- BAGIAN A: Pengecekan Struktur (Read-Only)
-- 1. Pastikan kolom tier dan tier_expires_at ada pada public.profiles
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'profiles'
  and column_name in ('tier', 'tier_expires_at')
order by column_name;

-- 2. Pastikan fungsi public.is_premium(uuid) ada
select routine_name, data_type, security_type
from information_schema.routines
where routine_schema = 'public'
  and routine_name = 'is_premium';

-- 3. Pastikan Row Level Security (RLS) aktif pada seluruh tabel baru
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'subscriptions', 'user_catalog', 'user_belanja', 'user_consumption', 'family_profiles', 'curation_requests')
order by tablename;

-- BAGIAN B: Simulasi Keamanan RLS, Trigger, & Kedaluwarsa (Otomatis di-ROLLBACK)
begin;

do $$
declare
  uid_free uuid := '00000000-0000-0000-0000-00000000f001';
  uid_prem uuid := '00000000-0000-0000-0000-00000000f002';
  blocked boolean := false;
begin
  -- Siapkan 2 pengguna uji di auth.users & public.profiles
  insert into auth.users (id, email)
  values
    (uid_free, 'uji-free@pilahgizi.test'),
    (uid_prem, 'uji-prem@pilahgizi.test')
  on conflict (id) do nothing;

  insert into public.profiles (id, nickname, tier, tier_expires_at)
  values
    (uid_free, 'Uji Free', 'free', null),
    (uid_prem, 'Uji Premium', 'premium', now() + interval '30 days')
  on conflict (id) do update
    set tier = excluded.tier, tier_expires_at = excluded.tier_expires_at;

  -- Uji 1: is_premium() membedakan pengguna Free vs Premium aktif
  if public.is_premium(uid_free) is not false then
    raise exception 'GAGAL UJI 1A: is_premium(uid_free) harus false';
  end if;
  if public.is_premium(uid_prem) is not true then
    raise exception 'GAGAL UJI 1B: is_premium(uid_prem) harus true';
  end if;

  -- Uji 2: tier_expires_at yang sudah lewat membuat is_premium() menjadi false
  update public.profiles
     set tier_expires_at = now() - interval '1 minute'
   where id = uid_prem;

  if public.is_premium(uid_prem) is not false then
    raise exception 'GAGAL UJI 2: tier_expires_at lewat harus mengembalikan false';
  end if;

  -- Pulihkan masa aktif uid_prem untuk uji RLS berikutnya
  update public.profiles
     set tier_expires_at = now() + interval '30 days'
   where id = uid_prem;

  -- Uji 3: Simulasi role `authenticated` untuk uid_free
  perform set_config('request.jwt.claim.sub', uid_free::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  -- 3a. Pengguna biasa mencoba mengubah kolom tier dirinya sendiri -> HARUS DITOLAK
  begin
    update public.profiles set tier = 'premium' where id = uid_free;
    blocked := false;
  exception when others then
    blocked := true;
  end;
  if not blocked then
    raise exception 'GAGAL UJI 3A: Update kolom tier oleh role authenticated tidak diblokir!';
  end if;

  -- 3b. Pengguna Free mencoba insert ke user_consumption (tabel khusus Premium) -> HARUS DITOLAK RLS
  begin
    insert into public.user_consumption (user_id, entry_id, entry_date, payload)
    values (uid_free, 'c-1', current_date, '{}'::jsonb);
    blocked := false;
  exception when others then
    blocked := true;
  end;
  if not blocked then
    raise exception 'GAGAL UJI 3B: Pengguna Free berhasil insert ke user_consumption!';
  end if;

  -- Uji 4: Simulasi role `authenticated` untuk uid_prem -> HARUS DIIZINKAN insert ke user_consumption & family_profiles (maks 4)
  reset role;
  perform set_config('request.jwt.claim.sub', uid_prem::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;

  insert into public.user_consumption (user_id, entry_id, entry_date, payload)
  values (uid_prem, 'c-prem-1', current_date, '{"ok":true}'::jsonb);

  insert into public.family_profiles (user_id, member_name) values
    (uid_prem, 'Anggota 1'),
    (uid_prem, 'Anggota 2'),
    (uid_prem, 'Anggota 3'),
    (uid_prem, 'Anggota 4');

  -- Anggota ke-5 harus ditolak oleh trigger batas maksimal 4 anggota
  begin
    insert into public.family_profiles (user_id, member_name) values (uid_prem, 'Anggota 5');
    blocked := false;
  exception when others then
    blocked := true;
  end;
  if not blocked then
    raise exception 'GAGAL UJI 4: Anggota keluarga ke-5 tidak ditolak!';
  end if;

  reset role;
  raise notice 'SEMUA UJI KEAMANAN & LOGIKA PAKET FREE/PREMIUM LOLOS!';
end $$;

rollback;
