-- Additive SQL migration for MSG91 Email OTP verification during driver signup.
-- Apply this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New query).
-- Safe and idempotent: preserves all existing tables and OTP records.

-- 1. Add email verification columns to driver_profiles
alter table public.driver_profiles
  add column if not exists email_verified boolean not null default false,
  add column if not exists email_verified_at timestamptz;

-- 2. Create email_otp_challenges table (isolated from phone_otp_challenges)
create table if not exists public.email_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  email text not null,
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

-- 3. Unique constraints and indexes
create unique index if not exists email_otp_challenges_email_purpose_key
  on public.email_otp_challenges (email, purpose);

create index if not exists email_otp_challenges_verification_proof_hash_idx
  on public.email_otp_challenges (verification_proof_hash);

create index if not exists email_otp_challenges_expires_at_idx
  on public.email_otp_challenges (expires_at);

-- 4. Enable Row Level Security (only backend service_role accesses this table)
alter table public.email_otp_challenges enable row level security;
