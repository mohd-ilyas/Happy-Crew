-- Additive SQL migration for Persistent Onboarding Progress and Resume Onboarding.
-- Apply this in the Supabase SQL Editor (Dashboard -> SQL Editor -> New query).
-- Safe and idempotent: does not delete, reset, or recreate any existing tables.

create table if not exists public.driver_onboarding_progress (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null unique references public.driver_profiles(id) on delete cascade,
  current_step integer not null default 2,
  step_1_completed boolean not null default true,
  step_2_completed boolean not null default false,
  step_3_completed boolean not null default false,
  step_4_completed boolean not null default false,
  step_5_completed boolean not null default false,
  step_6_completed boolean not null default false,
  step_2_draft jsonb,
  step_3_draft jsonb,
  step_4_draft jsonb,
  step_5_draft jsonb,
  step_6_draft jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists driver_onboarding_progress_current_step_idx
  on public.driver_onboarding_progress (current_step);

-- Enable Row Level Security
alter table public.driver_onboarding_progress enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'driver_onboarding_progress'
      and policyname = 'Drivers can read own onboarding progress'
  ) then
    create policy "Drivers can read own onboarding progress"
      on public.driver_onboarding_progress for select
      using (auth.uid() = driver_id);
  end if;
end $$;
