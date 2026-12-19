-- Run this in Supabase SQL Editor after pushing the Prisma schema.

-- 1. Username -> email lookup for LoginScreen (anon-safe via SECURITY DEFINER)
create or replace function public.get_email_for_username(p_username text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select email
  from public.driver_profiles
  where lower(username) = lower(trim(p_username))
  limit 1;
$$;

revoke all on function public.get_email_for_username(text) from public;
grant execute on function public.get_email_for_username(text) to anon, authenticated;

-- 2. Enable RLS on all driver tables
alter table public.driver_profiles enable row level security;
alter table public.driver_kyc enable row level security;
alter table public.driver_bank_details enable row level security;
alter table public.driver_vehicles enable row level security;
alter table public.driver_documents enable row level security;

create policy "Drivers can read own profile"
  on public.driver_profiles for select
  using (auth.uid() = id);

create policy "Drivers can update own profile"
  on public.driver_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Drivers can read own kyc"
  on public.driver_kyc for select
  using (auth.uid() = driver_id);

create policy "Drivers can read own bank details"
  on public.driver_bank_details for select
  using (auth.uid() = driver_id);

create policy "Drivers can read own vehicle"
  on public.driver_vehicles for select
  using (auth.uid() = driver_id);

create policy "Drivers can read own documents"
  on public.driver_documents for select
  using (auth.uid() = driver_id);

-- 3. Private storage bucket for KYC & vehicle uploads
insert into storage.buckets (id, name, public)
values ('driver-documents', 'driver-documents', false)
on conflict (id) do nothing;

-- 4. Sequential Crew ID sequence (HC00000001, HC00000002, ...)
create sequence if not exists public.crew_id_seq start with 1 increment by 1;

-- 5. Enable Supabase Realtime for live sync between Driver App and Customer/Admin website
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'driver_profiles',
    'driver_kyc',
    'driver_bank_details',
    'driver_vehicles',
    'driver_documents'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
