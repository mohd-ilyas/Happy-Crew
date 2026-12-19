import { DocumentField, OnboardingStatus, ServiceOption } from '@prisma/client';
import { z } from 'zod';

export const listDriversQuerySchema = z.object({
  status: z.nativeEnum(OnboardingStatus).optional(),
  serviceOption: z.nativeEnum(ServiceOption).optional(),
  isOnline: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const driverIdParamSchema = z.object({
  id: z.string().uuid('Invalid driver ID'),
});

export const updateStatusSchema = z.object({
  onboardingStatus: z.nativeEnum(OnboardingStatus),
});

export const verifyKycSchema = z.object({
  verified: z.boolean(),
});

export const verifyDocumentParamsSchema = z.object({
  id: z.string().uuid('Invalid driver ID'),
  field: z.nativeEnum(DocumentField),
});

export const verifyDocumentSchema = z.object({
  verified: z.boolean(),
});
