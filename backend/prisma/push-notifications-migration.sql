-- Store registered Expo push notification tokens per driver device
-- Safe additive migration.

CREATE TABLE IF NOT EXISTS public.driver_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL,
  device_name TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_driver_push_tokens_driver_active
  ON public.driver_push_tokens (driver_id, active);

ALTER TABLE public.driver_push_tokens ENABLE ROW LEVEL SECURITY;
