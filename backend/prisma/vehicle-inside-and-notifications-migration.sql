-- 4W Vehicle Inside Photo enum value + Driver Notifications table
-- Safe additive migration.

ALTER TYPE public."DocumentField"
  ADD VALUE IF NOT EXISTS 'vehicle_inside_photo';

CREATE TABLE IF NOT EXISTS public.driver_notifications (
  id TEXT PRIMARY KEY,
  driver_id UUID NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_driver_notifications_driver_id
  ON public.driver_notifications (driver_id, created_at DESC);

ALTER TABLE public.driver_notifications ENABLE ROW LEVEL SECURITY;
