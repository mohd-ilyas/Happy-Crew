-- Archive table for vehicles deleted by crew members (visible in CS Admin Page 10)
CREATE TABLE IF NOT EXISTS public.deleted_vehicles (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL,
  crew_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  vehicle_id TEXT NOT NULL,
  vehicle_number INTEGER,
  category TEXT NOT NULL,
  ownership_type TEXT,
  rc_number TEXT,
  brand_name TEXT,
  model_name TEXT,
  vehicle_status TEXT NOT NULL,
  rejection_reason TEXT,
  vehicle_snapshot JSONB DEFAULT '{}'::jsonb,
  deleted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deleted_vehicles_deleted_at
  ON public.deleted_vehicles (deleted_at DESC);

CREATE INDEX IF NOT EXISTS idx_deleted_vehicles_driver_id
  ON public.deleted_vehicles (driver_id);

ALTER TABLE public.deleted_vehicles ENABLE ROW LEVEL SECURITY;
