import { z } from 'zod';

export const signUpSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, 'Name must contain at least 3 characters'),

    mobile: z
      .string()
      .regex(
        /^[6-9]\d{9}$/,
        'Enter a valid 10-digit mobile number'
      ),

    username: z
      .string()
      .trim()
      .min(4, 'Username must contain at least 4 characters'),

    password: z
      .string()
      .min(6, 'Password must contain at least 6 characters'),

    confirmPassword: z
      .string()
      .min(1, 'Please confirm your password'),
  })
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }
  );

export type SignUpFormData = z.infer<
  typeof signUpSchema
>;