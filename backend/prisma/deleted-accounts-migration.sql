-- Archive table for deleted crew accounts (preserves all driver/KYC/vehicle data; visible in CS Admin Page 10)
CREATE TABLE IF NOT EXISTS public.deleted_accounts (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL UNIQUE,
  crew_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT,
  username TEXT NOT NULL,
  onboarding_status TEXT NOT NULL,
  personal_status TEXT,
  bank_status TEXT,
  vehicles_count INTEGER DEFAULT 0,
  pending_wallet_cleared NUMERIC DEFAULT 0,
  account_snapshot JSONB DEFAULT '{}'::jsonb,
  deleted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deleted_accounts_deleted_at
  ON public.deleted_accounts (deleted_at DESC);

CREATE INDEX IF NOT EXISTS idx_deleted_accounts_driver_id
  ON public.deleted_accounts (driver_id);

ALTER TABLE public.deleted_accounts ENABLE ROW LEVEL SECURITY;
