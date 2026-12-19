-- Standalone SQL migration for MSG91 OTP verification (Signup + Login).
-- Apply this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New query).
-- Safe and idempotent: does not delete, reset, or recreate existing tables.

-- 1. Create OTP enums safely if they do not exist
do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'OtpPurpose'
  ) then
    create type public."OtpPurpose" as enum ('signup', 'login');
  end if;

  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'OtpChallengeStatus'
  ) then
    create type public."OtpChallengeStatus" as enum ('pending', 'verified', 'consumed');
  end if;
end $$;

-- Ensure 'login' exists if OtpPurpose was created earlier with only 'signup'
alter type public."OtpPurpose" add value if not exists 'login';

-- 2. Add mobile verification columns to driver_profiles
alter table public.driver_profiles
  add column if not exists mobile_verified boolean not null default false,
  add column if not exists mobile_verified_at timestamptz;

-- 3. Create phone_otp_challenges table
create table if not exists public.phone_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  mobile text not null,
  purpose public."OtpPurpose" not null default 'signup',
  otp_hash text not null,
  expires_at timestamptz not null,
  last_sent_at timestamptz not null,
  send_count integer not null default 1,
  send_window_start timestamptz not null,
  attempt_count integer not null default 0,
  status public."OtpChallengeStatus" not null default 'pending',
  msg91_request_id text,
  verification_proof_hash text,
  verification_proof_expires_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Unique constraints and indexes
create unique index if not exists phone_otp_challenges_mobile_purpose_key
  on public.phone_otp_challenges (mobile, purpose);

create index if not exists phone_otp_challenges_verification_proof_hash_idx
  on public.phone_otp_challenges (verification_proof_hash);

create index if not exists phone_otp_challenges_expires_at_idx
  on public.phone_otp_challenges (expires_at);

-- 5. Enable Row Level Security (only backend service_role accesses this table)
alter table public.phone_otp_challenges enable row level security;
