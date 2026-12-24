import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/lib/prisma.js';

const DEFAULT_AUDIO_PATH =
  'C:\\Users\\meena\\Downloads\\ElevenLabs_2026-12-24T13_27_12_Rudraksh S - Confident & Clear Tutor_pvc_s50_sim75_v4.mp3.mpeg';

async function main() {
  const inputPath = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_AUDIO_PATH;
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Audio file not found at: ${inputPath}`);
  }

  const audioBuffer = fs.readFileSync(inputPath);
  if (audioBuffer.length === 0) {
    throw new Error('Audio file is empty.');
  }

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.onboarding_training_media (
      id TEXT PRIMARY KEY,
      audio_title TEXT NOT NULL,
      audio_url TEXT,
      audio_duration_seconds INTEGER NOT NULL DEFAULT 0,
      require_audio_completion BOOLEAN NOT NULL DEFAULT false,
      video_title TEXT NOT NULL,
      video_url TEXT,
      video_duration_seconds INTEGER NOT NULL DEFAULT 0,
      require_video_completion BOOLEAN NOT NULL DEFAULT false,
      is_demo BOOLEAN NOT NULL DEFAULT true,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.onboarding_training_media
      ADD COLUMN IF NOT EXISTS audio_data BYTEA,
      ADD COLUMN IF NOT EXISTS audio_mime_type TEXT NOT NULL DEFAULT 'audio/mpeg',
      ADD COLUMN IF NOT EXISTS audio_file_name TEXT
  `);

  await prisma.$executeRawUnsafe(
    `INSERT INTO public.onboarding_training_media (
       id,
       audio_title,
       audio_url,
       audio_data,
       audio_mime_type,
       audio_file_name,
       audio_duration_seconds,
       require_audio_completion,
       video_title,
       video_url,
       video_duration_seconds,
       require_video_completion,
       is_demo,
       updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, 0, true, $7, NULL, 0, false, false, NOW())
     ON CONFLICT (id) DO UPDATE SET
       audio_title = EXCLUDED.audio_title,
       audio_url = EXCLUDED.audio_url,
       audio_data = EXCLUDED.audio_data,
       audio_mime_type = EXCLUDED.audio_mime_type,
       audio_file_name = EXCLUDED.audio_file_name,
       require_audio_completion = true,
       video_title = EXCLUDED.video_title,
       video_url = NULL,
       require_video_completion = false,
       is_demo = false,
       updated_at = NOW()`,
    'default',
    'Happy Crew Onboarding Audio Briefing',
    '/api/onboarding-media/audio',
    audioBuffer,
    'audio/mpeg',
    path.basename(inputPath),
    'Happy Crew Onboarding Walkthrough Video',
  );

  console.log(
    `Seeded Step 6 onboarding audio into database (file: ${path.basename(inputPath)}, bytes: ${audioBuffer.length}).`,
  );
}

main()
  .catch((err) => {
    console.error('Failed to seed onboarding audio:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
