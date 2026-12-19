-- Additive SQL migration to make driver_profiles.email nullable and clear placeholder emails.
-- Apply this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New query).
-- Safe and idempotent: does not delete or recreate any tables.

-- 1. Allow NULL in driver_profiles.email
alter table public.driver_profiles
  alter column email drop not null;

-- 2. Convert existing generated @drivers.happycrew.in placeholder emails to NULL
update public.driver_profiles
set email = null
where lower(email) like '%@drivers.happycrew.in';
