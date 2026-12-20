import 'dotenv/config';
import { z } from 'zod';

const noPlaceholder = (name: string) =>
  z
    .string()
    .min(1, `${name} is required`)
    .refine(
      (val) => !val.includes('[YOUR-'),
      `${name} still contains a placeholder value`,
    );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  DATABASE_URL: noPlaceholder('DATABASE_URL'),
  DIRECT_URL: z.string().min(1).optional(),

  SUPABASE_URL: z.string().url('SUPABASE_URL must be a valid URL'),
  SUPABASE_SERVICE_ROLE_KEY: noPlaceholder('SUPABASE_SERVICE_ROLE_KEY'),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default('driver-documents'),

  // Allowed frontend origins
  CORS_ORIGINS: z.string().default(''),

  // Optional shared API key for admin dashboard requests
  ADMIN_API_KEY: z.preprocess(
    (value) =>
      typeof value === 'string' && value.trim() === ''
        ? undefined
        : value,
    z.string().min(1).optional(),
  ),

  // MSG91 SMS Flow API & OTP Verification
  MSG91_AUTH_KEY: z.string().default(''),
  MSG91_FLOW_TEMPLATE_ID: z.string().min(1).default('6b2657acc7c3f69e880e7642'),
  MSG91_EMAIL_INTEGRATION_ID: z.coerce.number().int().positive().default(925),
  MSG91_EMAIL_TEMPLATE_ID: z.string().min(1).default('happy_crew_email_otp'),
  MSG91_EMAIL_PASSWORD_RESET_TEMPLATE_ID: z.string().default(''),

  OTP_HASH_SECRET: z.string().default(''),
  OTP_LENGTH: z.coerce.number().int().min(4).max(8).default(6),
  OTP_EXPIRY_SECONDS: z.coerce.number().int().positive().default(300),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_MAX_SENDS_PER_HOUR: z.coerce.number().int().positive().default(5),
  OTP_VERIFICATION_PROOF_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  MSG91_API_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
};