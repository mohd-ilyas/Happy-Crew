-- Persist monotonic vehicle numbering across additions and deletions.
-- Safe additive migration: preserves all existing rows and backfills vehicle_number.

ALTER TABLE public.driver_profiles
  ADD COLUMN IF NOT EXISTS last_vehicle_number INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.driver_vehicles
  ADD COLUMN IF NOT EXISTS vehicle_number INTEGER;

WITH numbered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY driver_id ORDER BY created_at ASC, id ASC) AS rn
  FROM public.driver_vehicles
)
UPDATE public.driver_vehicles dv
SET vehicle_number = numbered.rn
FROM numbered
WHERE dv.id = numbered.id
  AND dv.vehicle_number IS NULL;

UPDATE public.driver_profiles dp
SET last_vehicle_number = GREATEST(
  dp.last_vehicle_number,
  COALESCE(
    (SELECT MAX(dv.vehicle_number) FROM public.driver_vehicles dv WHERE dv.driver_id = dp.id),
    0
  )
);
