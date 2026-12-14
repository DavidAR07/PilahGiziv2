-- Migrasi: Sistem Paket Free dan Premium PilahGizi
-- Tanggal: 2026-12-14
-- Karakteristik: IDEMPOTEN (aman dijalankan berulang kali) & dibungkus transaksi.
-- Dampak: Non-breaking; menambah kolom dengan nilai default dan tabel khusus Premium.

begin;

-- 1. Tambah kolom tier & tier_expires_at pada public.profiles
alter table public.profiles
  add column if not exists tier text not null default 'free',
  add column if not exists tier_expires_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_tier_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_tier_check check (tier in ('free', 'premium'));
  end if;
end $$;

-- Cabut hak update kolom tier & tier_expires_at dari klien (anon/authenticated)
-- dan pertegas lewat trigger BEFORE UPDATE agar hanya service_role / superuser
-- (seperti Edge Function payment-webhook atau admin SQL Editor) yang bisa mengubah paket.
revoke update (tier, tier_expires_at) on public.profiles from public, anon, authenticated;

create or replace function public.pilahgizi_jaga_kolom_tier()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  jwt_role text := current_setting('request.jwt.claim.role', true);
begin
  if (new.tier is distinct from old.tier) or (new.tier_expires_at is distinct from old.tier_expires_at) then
    -- Izinkan jika dijalankan dari SQL Editor / superuser (current_user bukan authenticated/anon)
    -- atau jika klaim JWT eksplisit adalah service_role.
    if current_user in ('authenticated', 'anon') and coalesce(jwt_role, '') <> 'service_role' then
      raise exception 'Perubahan kolom tier atau tier_expires_at hanya diizinkan melalui layanan pembayaran resmi.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists pilahgizi_jaga_kolom_tier on public.profiles;
create trigger pilahgizi_jaga_kolom_tier
  before update on public.profiles
  for each row execute function public.pilahgizi_jaga_kolom_tier();

-- 2. Fungsi bantu status Premium (aktif jika tier = 'premium' dan belum kedaluwarsa)
create or replace function public.is_premium(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = uid
      and p.tier = 'premium'
      and (p.tier_expires_at is null or p.tier_expires_at > now())
  );
$$;

revoke all on function public.is_premium(uuid) from public;
grant execute on function public.is_premium(uuid) to authenticated, service_role;

-- 3. Tabel Pembayaran / Langganan (hanya tulis oleh service_role; pengguna hanya baca miliknya)
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  order_id text not null unique,
  plan_code text not null default 'premium_monthly',
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'failed', 'refunded')),
  amount integer not null check (amount >= 0),
  currency text not null default 'IDR',
  duration_days integer not null default 30 check (duration_days > 0),
  checkout_url text,
  paid_at timestamptz,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_user_id on public.subscriptions(user_id);

alter table public.subscriptions enable row level security;
revoke all privileges on public.subscriptions from public, anon, authenticated;
grant select on public.subscriptions to authenticated;
grant all privileges on public.subscriptions to service_role;

drop policy if exists "baca langganan sendiri" on public.subscriptions;
create policy "baca langganan sendiri" on public.subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists pilahgizi_waktu_subscriptions on public.subscriptions;
create trigger pilahgizi_waktu_subscriptions
  before update on public.subscriptions
  for each row execute function public.pilahgizi_waktu_profil();

-- 4. Tabel Sinkronisasi Cloud Khusus Premium
-- Catatan downgrade: kebijakan SELECT tetap mengizinkan pemilik membaca datanya yang sudah ada
-- (read-only) setelah masa Premium habis, sedangkan INSERT/UPDATE/DELETE mewajibkan public.is_premium(auth.uid()).

-- 4a. Katalog Pribadi Cloud
create table if not exists public.user_catalog (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  payload jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

alter table public.user_catalog enable row level security;
revoke all privileges on public.user_catalog from public, anon, authenticated;
grant select, insert, update, delete on public.user_catalog to authenticated;
grant all privileges on public.user_catalog to service_role;

drop policy if exists "baca katalog cloud sendiri" on public.user_catalog;
create policy "baca katalog cloud sendiri" on public.user_catalog
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tulis katalog cloud premium" on public.user_catalog;
create policy "tulis katalog cloud premium" on public.user_catalog
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "ubah katalog cloud premium" on public.user_catalog;
create policy "ubah katalog cloud premium" on public.user_catalog
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())))
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "hapus katalog cloud premium" on public.user_catalog;
create policy "hapus katalog cloud premium" on public.user_catalog
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

-- 4b. Keranjang / Catatan Belanja Cloud
create table if not exists public.user_belanja (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null,
  entry_date date not null,
  payload jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);

create index if not exists idx_user_belanja_user_date on public.user_belanja(user_id, entry_date);

alter table public.user_belanja enable row level security;
revoke all privileges on public.user_belanja from public, anon, authenticated;
grant select, insert, update, delete on public.user_belanja to authenticated;
grant all privileges on public.user_belanja to service_role;

drop policy if exists "baca belanja cloud sendiri" on public.user_belanja;
create policy "baca belanja cloud sendiri" on public.user_belanja
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tulis belanja cloud premium" on public.user_belanja;
create policy "tulis belanja cloud premium" on public.user_belanja
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "ubah belanja cloud premium" on public.user_belanja;
create policy "ubah belanja cloud premium" on public.user_belanja
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())))
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "hapus belanja cloud premium" on public.user_belanja;
create policy "hapus belanja cloud premium" on public.user_belanja
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

-- 4c. Log Konsumsi Harian Cloud
create table if not exists public.user_consumption (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null,
  entry_date date not null,
  payload jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);

create index if not exists idx_user_consumption_user_date on public.user_consumption(user_id, entry_date);

alter table public.user_consumption enable row level security;
revoke all privileges on public.user_consumption from public, anon, authenticated;
grant select, insert, update, delete on public.user_consumption to authenticated;
grant all privileges on public.user_consumption to service_role;

drop policy if exists "baca konsumsi cloud sendiri" on public.user_consumption;
create policy "baca konsumsi cloud sendiri" on public.user_consumption
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tulis konsumsi cloud premium" on public.user_consumption;
create policy "tulis konsumsi cloud premium" on public.user_consumption
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "ubah konsumsi cloud premium" on public.user_consumption;
create policy "ubah konsumsi cloud premium" on public.user_consumption
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())))
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "hapus konsumsi cloud premium" on public.user_consumption;
create policy "hapus konsumsi cloud premium" on public.user_consumption
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

-- 4d. Multi-Profil Keluarga (maksimal 4 anggota keluarga per akun Premium)
create table if not exists public.family_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  member_name text not null check (char_length(trim(member_name)) between 1 and 60),
  relation text,
  height_cm numeric check (height_cm between 30 and 300),
  weight_kg numeric check (weight_kg between 1 and 700),
  activity text check (activity in ('ringan', 'sedang', 'berat')),
  akg_group text check (akg_group in ('laki-19-29', 'laki-30-49', 'laki-50-64', 'perempuan-19-29', 'perempuan-30-49', 'perempuan-50-64')),
  avoided_ingredients text[] not null default '{}' check (
    cardinality(avoided_ingredients) <= 20 and char_length(array_to_string(avoided_ingredients, ',')) <= 500
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_family_profiles_user_id on public.family_profiles(user_id);

create or replace function public.pilahgizi_batas_profil_keluarga()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  jumlah integer;
begin
  select count(*) into jumlah from public.family_profiles where user_id = new.user_id;
  if jumlah >= 4 then
    raise exception 'Maksimal 4 anggota profil keluarga per akun Premium.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists pilahgizi_batas_profil_keluarga on public.family_profiles;
create trigger pilahgizi_batas_profil_keluarga
  before insert on public.family_profiles
  for each row execute function public.pilahgizi_batas_profil_keluarga();

drop trigger if exists pilahgizi_waktu_family_profiles on public.family_profiles;
create trigger pilahgizi_waktu_family_profiles
  before update on public.family_profiles
  for each row execute function public.pilahgizi_waktu_profil();

alter table public.family_profiles enable row level security;
revoke all privileges on public.family_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.family_profiles to authenticated;
grant all privileges on public.family_profiles to service_role;

drop policy if exists "baca profil keluarga sendiri" on public.family_profiles;
create policy "baca profil keluarga sendiri" on public.family_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tulis profil keluarga premium" on public.family_profiles;
create policy "tulis profil keluarga premium" on public.family_profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "ubah profil keluarga premium" on public.family_profiles;
create policy "ubah profil keluarga premium" on public.family_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())))
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

drop policy if exists "hapus profil keluarga premium" on public.family_profiles;
create policy "hapus profil keluarga premium" on public.family_profiles
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

-- 4e. Request Kurasi Cepat (antrean prioritas kemasan baru dari pengguna Premium)
create table if not exists public.curation_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_name text not null check (char_length(trim(product_name)) between 1 and 120),
  brand text,
  barcode text,
  notes text,
  status text not null default 'antrean' check (status in ('antrean', 'diproses', 'selesai', 'ditolak')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_curation_requests_user_id on public.curation_requests(user_id);

alter table public.curation_requests enable row level security;
revoke all privileges on public.curation_requests from public, anon, authenticated;
grant select, insert on public.curation_requests to authenticated;
grant all privileges on public.curation_requests to service_role;

drop policy if exists "baca request kurasi sendiri" on public.curation_requests;
create policy "baca request kurasi sendiri" on public.curation_requests
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "kirim request kurasi premium" on public.curation_requests;
create policy "kirim request kurasi premium" on public.curation_requests
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_premium((select auth.uid())));

commit;
