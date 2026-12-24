import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/lib/prisma.js';

const DEFAULT_AUDIO_PATH =
  'C:\\Users\\meena\\Downloads\\ElevenLabs_2026-12-24T13_41_10_Rudraksh S - Confident & Clear Tutor_pvc_s50_sim75_v4.mp3.mpeg';

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  te: 'Telugu',
  hi: 'Hindi',
  ta: 'Tamil',
  kn: 'Kannada',
};

async function upsertMediaRow(
  rowId: string,
  language: string,
  audioTitle: string,
  audioUrl: string,
  audioBuffer: Buffer,
  fileName: string,
) {
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.onboarding_training_media (
       id,
       language,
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
     VALUES ($1, $2, $3, $4, $5, $6, $7, 0, true, $8, NULL, 0, false, false, NOW())
     ON CONFLICT (id) DO UPDATE SET
       language = EXCLUDED.language,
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
    rowId,
    language,
    audioTitle,
    audioUrl,
    audioBuffer,
    'audio/mpeg',
    fileName,
    'Happy Crew Onboarding Walkthrough Video',
  );
}

async function main() {
  const inputPath = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_AUDIO_PATH;
  const rawLang = (process.argv[3] ?? 'en').trim().toLowerCase();
  const lang = rawLang in LANGUAGE_NAMES ? rawLang : 'en';
  const langLabel = LANGUAGE_NAMES[lang];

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
      language TEXT NOT NULL DEFAULT 'en',
      audio_title TEXT NOT NULL,
      audio_url TEXT,
      audio_data BYTEA,
      audio_mime_type TEXT NOT NULL DEFAULT 'audio/mpeg',
      audio_file_name TEXT,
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
      ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en',
      ADD COLUMN IF NOT EXISTS audio_data BYTEA,
      ADD COLUMN IF NOT EXISTS audio_mime_type TEXT NOT NULL DEFAULT 'audio/mpeg',
      ADD COLUMN IF NOT EXISTS audio_file_name TEXT
  `);

  const title = `Happy Crew Onboarding Audio Briefing (${langLabel})`;
  const audioUrl = `/api/onboarding-media/audio?lang=${lang}`;
  const fileName = path.basename(inputPath);

  await upsertMediaRow(lang, lang, title, audioUrl, audioBuffer, fileName);
  if (lang === 'en') {
    await upsertMediaRow('default', 'en', title, '/api/onboarding-media/audio?lang=en', audioBuffer, fileName);
  }

  console.log(
    `Seeded Step 6 onboarding audio for language "${lang}" (${langLabel}) into database (file: ${fileName}, bytes: ${audioBuffer.length}).`,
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
