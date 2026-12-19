import 'dotenv/config';
import { z } from 'zod';

const noPlaceholder = (name: string) =>
  z
    .string()
    .min(1, `${name} is required`)
    .refine((val) => !val.includes('[YOUR-'), `${name} still contains a placeholder value`);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: noPlaceholder('DATABASE_URL'),
  DIRECT_URL: z.string().min(1).optional(),
  SUPABASE_URL: z.string().url('SUPABASE_URL must be a valid URL'),
  SUPABASE_SERVICE_ROLE_KEY: noPlaceholder('SUPABASE_SERVICE_ROLE_KEY'),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default('driver-documents'),
  CORS_ORIGINS: z.string().default(''),
  ADMIN_API_KEY: z.string().min(1).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
