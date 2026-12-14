-- Rollback Migrasi: Sistem Paket Free dan Premium PilahGizi
-- Tanggal: 2026-12-14
-- Catatan keamanan: Skrip ini TIDAK menghapus tabel data pengguna (user_catalog, user_belanja,
-- user_consumption, family_profiles, subscriptions, curation_requests) agar tidak terjadi kehilangan data.
-- Skrip ini hanya mencabut trigger, fungsi, dan kebijakan gating Premium sehingga aplikasi kembali berjalan
-- sebagai mode tunggal (Free) tanpa error.

begin;

-- 1. Hapus trigger penjaga kolom tier
drop trigger if exists pilahgizi_jaga_kolom_tier on public.profiles;
drop function if exists public.pilahgizi_jaga_kolom_tier();

-- 2. Hapus trigger batas profil keluarga jika ada
do $$
begin
  if to_regclass('public.family_profiles') is not null then
    drop trigger if exists pilahgizi_batas_profil_keluarga on public.family_profiles;
  end if;
end $$;
drop function if exists public.pilahgizi_batas_profil_keluarga();

-- 3. Hapus kebijakan RLS berbasis is_premium() sebelum menghapus fungsinya
do $$
begin
  if to_regclass('public.user_catalog') is not null then
    drop policy if exists "tulis katalog cloud premium" on public.user_catalog;
    drop policy if exists "ubah katalog cloud premium" on public.user_catalog;
    drop policy if exists "hapus katalog cloud premium" on public.user_catalog;
  end if;
  if to_regclass('public.user_belanja') is not null then
    drop policy if exists "tulis belanja cloud premium" on public.user_belanja;
    drop policy if exists "ubah belanja cloud premium" on public.user_belanja;
    drop policy if exists "hapus belanja cloud premium" on public.user_belanja;
  end if;
  if to_regclass('public.user_consumption') is not null then
    drop policy if exists "tulis konsumsi cloud premium" on public.user_consumption;
    drop policy if exists "ubah konsumsi cloud premium" on public.user_consumption;
    drop policy if exists "hapus konsumsi cloud premium" on public.user_consumption;
  end if;
  if to_regclass('public.family_profiles') is not null then
    drop policy if exists "tulis profil keluarga premium" on public.family_profiles;
    drop policy if exists "ubah profil keluarga premium" on public.family_profiles;
    drop policy if exists "hapus profil keluarga premium" on public.family_profiles;
  end if;
  if to_regclass('public.curation_requests') is not null then
    drop policy if exists "kirim request kurasi premium" on public.curation_requests;
  end if;
end $$;

-- 4. Hapus fungsi is_premium
drop function if exists public.is_premium(uuid);

-- 5. Hapus constraint check tier di profiles (kolom tetap dibiarkan agar data historis tidak hilang)
do $$
begin
  if to_regclass('public.profiles') is not null then
    alter table public.profiles drop constraint if exists profiles_tier_check;
  end if;
end $$;

commit;
