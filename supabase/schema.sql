begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Pengguna' check (char_length(trim(nickname)) between 1 and 60),
  height_cm numeric check (height_cm between 30 and 300),
  weight_kg numeric check (weight_kg between 1 and 700),
  activity text check (activity in ('ringan', 'sedang', 'berat')),
  akg_group text check (akg_group in ('laki-19-29', 'laki-30-49', 'laki-50-64', 'perempuan-19-29', 'perempuan-30-49', 'perempuan-50-64')),
  avoided_ingredients text[] not null default '{}' check (
    cardinality(avoided_ingredients) <= 20 and char_length(array_to_string(avoided_ingredients, ',')) <= 500
  ),
  role text not null default 'umum' check (role in ('umum', 'peneliti')),
  onboarding_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all privileges on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (nickname, height_cm, weight_kg, activity, akg_group, avoided_ingredients, onboarding_done)
  on public.profiles to authenticated;

drop policy if exists "baca profil sendiri" on public.profiles;
create policy "baca profil sendiri" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
drop policy if exists "ubah profil sendiri" on public.profiles;
create policy "ubah profil sendiri" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create or replace function public.pilahgizi_buat_profil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, coalesce(nullif(trim(left(new.raw_user_meta_data ->> 'nickname', 60)), ''), 'Pengguna'))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.pilahgizi_buat_profil() from public, anon, authenticated;

drop trigger if exists pilahgizi_buat_profil on auth.users;
create trigger pilahgizi_buat_profil after insert on auth.users
  for each row execute function public.pilahgizi_buat_profil();

insert into public.profiles (id, nickname)
select id, coalesce(nullif(trim(left(raw_user_meta_data ->> 'nickname', 60)), ''), 'Pengguna') from auth.users
on conflict (id) do nothing;

create or replace function public.pilahgizi_waktu_profil()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists pilahgizi_waktu_profil on public.profiles;
create trigger pilahgizi_waktu_profil before update on public.profiles
  for each row execute function public.pilahgizi_waktu_profil();

commit;
