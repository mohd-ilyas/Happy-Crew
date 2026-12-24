-- Replace single vehicle RC upload with independent front and back document fields.
-- Keep legacy vehicle_rc in DocumentField for backward compatibility with existing records.

ALTER TYPE public."DocumentField"
  ADD VALUE IF NOT EXISTS 'vehicle_rc_front';

ALTER TYPE public."DocumentField"
  ADD VALUE IF NOT EXISTS 'vehicle_rc_back';
