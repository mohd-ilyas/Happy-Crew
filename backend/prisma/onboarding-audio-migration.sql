-- Store Step 6 onboarding audio binary directly in PostgreSQL per language (`en`, `te`, `hi`, `ta`, `kn`).
-- Safe additive migration.

ALTER TABLE public.onboarding_training_media
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS audio_data BYTEA,
  ADD COLUMN IF NOT EXISTS audio_mime_type TEXT NOT NULL DEFAULT 'audio/mpeg',
  ADD COLUMN IF NOT EXISTS audio_file_name TEXT;
