-- Incremental SQL migration for Mobile OTP Login.
-- Run this in Supabase SQL Editor if otp-migration.sql was already applied earlier.
-- Does not drop, reset, or recreate any existing tables.

alter type public."OtpPurpose" add value if not exists 'login';
