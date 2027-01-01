import { z } from 'zod';

const dateDdMmYyyy = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{4}$/, 'Date must be in DD/MM/YYYY format');

export const usernameQuerySchema = z.object({
  username: z.string().trim().min(4).max(32),
});

export const referralQuerySchema = z.object({
  code: z.string().trim().min(2).max(32),
});

export const resolveUsernameSchema = z.object({
  username: z.string().trim().min(1).max(64),
});

const indianMobile = z
  .string()
  .trim()
  .regex(/^(?:\+?91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const otpSendSchema = z.object({
  mobile: indianMobile,
});

export const otpVerifySchema = z.object({
  mobile: indianMobile,
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
});

export const otpResendSchema = z.object({
  mobile: indianMobile,
});

const normalizedEmailInput = z.string().trim().email('Enter a valid email address');

export const emailOtpSendSchema = z.object({
  email: normalizedEmailInput,
  name: z.string().trim().max(100).optional(),
});

export const emailOtpVerifySchema = z.object({
  email: normalizedEmailInput,
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
});

export const emailOtpResendSchema = z.object({
  email: normalizedEmailInput,
  name: z.string().trim().max(100).optional(),
});

const resetChannel = z.enum(['mobile', 'email']);

export const passwordResetSendSchema = z.object({
  channel: resetChannel,
  contact: z.string().trim().min(1, 'Contact is required').max(160),
});

export const passwordResetVerifySchema = z.object({
  channel: resetChannel,
  contact: z.string().trim().min(1, 'Contact is required').max(160),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit OTP'),
});

export const passwordResetCompleteSchema = z.object({
  channel: resetChannel,
  contact: z.string().trim().min(1, 'Contact is required').max(160),
  resetToken: z.string().trim().min(1, 'Reset verification token is required'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters').max(72),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(3).max(100),
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  mobileVerificationToken: z.string().trim().min(1, 'Mobile verification is required'),
  email: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().email().nullable().optional(),
  ),
  emailVerificationToken: z.string().trim().min(1).optional(),
  username: z
    .string()
    .trim()
    .min(4, 'Username must be at least 4 characters')
    .max(32, 'Username must be at most 32 characters'),
  password: z.string().min(6).max(72),
  dob: dateDdMmYyyy,
  gender: z.enum(['male', 'female']),
  languages: z.array(z.string().trim().min(1)).min(1),
  referralCode: z.string().trim().max(32).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
