import { z } from 'zod';

const dateDdMmYyyy = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/, 'Date must be in DD/MM/YYYY format');

export const usernameQuerySchema = z.object({
  username: z.string().trim().min(4).max(32),
});

export const resolveUsernameSchema = z.object({
  username: z.string().trim().min(1).max(64),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(3).max(100),
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().trim().email().optional().or(z.literal('')),
  username: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, _, ., -'),
  password: z.string().min(6).max(72),
  dob: dateDdMmYyyy,
  gender: z.enum(['male', 'female']),
  languages: z.array(z.string().trim().min(1)).min(1),
  referralCode: z.string().trim().max(32).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
