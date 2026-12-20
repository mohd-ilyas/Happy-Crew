-- Additive SQL migration for Forgot Password and Secure Mobile/Email Contact Changes.
-- Apply this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New query)
-- AFTER otp-migration.sql and email-otp-migration.sql.
-- Safe and idempotent: preserves all existing tables, RLS policies, and OTP challenge records.

-- 1. Extend OtpPurpose enum for password reset and contact change flows
alter type public."OtpPurpose" add value if not exists 'password_reset';
alter type public."OtpPurpose" add value if not exists 'change_mobile';
alter type public."OtpPurpose" add value if not exists 'change_email';

-- 2. Bind OTP challenges to driver_id when applicable (nullable for signup/login)
alter table public.phone_otp_challenges
  add column if not exists driver_id uuid;

alter table public.email_otp_challenges
  add column if not exists driver_id uuid;

create index if not exists phone_otp_challenges_driver_id_idx
  on public.phone_otp_challenges (driver_id);

create index if not exists email_otp_challenges_driver_id_idx
  on public.email_otp_challenges (driver_id);

-- 3. Ensure RLS remains enabled on both OTP tables (service_role only)
alter table public.phone_otp_challenges enable row level security;
alter table public.email_otp_challenges enable row level security;
