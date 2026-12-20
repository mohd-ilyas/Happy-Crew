import crypto from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';
import { generateNumericOtp } from './msg91.service.js';
import {
  type Msg91SendEmailOtpResult,
  normalizeEmail,
  sendEmailOtpViaMsg91,
} from './msg91.email.service.js';
import {
  computeSendWindow,
  constantTimeEqualHex,
  getDefaultOtpConfig,
  hashOtp,
  hashVerificationProof,
  type OtpPurposeType,
  type OtpServiceConfig,
  type SendOtpResponse,
  type VerifyOtpResponse,
} from './otp.service.js';

export type EmailOtpPurposeType = Extract<OtpPurposeType, 'signup' | 'password_reset' | 'change_email'>;

export interface EmailOtpServiceDeps {
  prisma: Pick<PrismaClient, 'emailOtpChallenge'>;
  sendEmailOtp: (
    email: string,
    name: string,
    otp: string,
    templateId?: string,
  ) => Promise<Msg91SendEmailOtpResult>;
  generateOtp: (length: number) => string;
  now: () => Date;
  config: OtpServiceConfig;
  defaultTemplateId: string;
  passwordResetTemplateId: string;
}

function emailOtpHashScope(email: string, purpose: EmailOtpPurposeType): string {
  return purpose === 'signup' ? `email:${email}` : `email:${purpose}:${email}`;
}

export function createEmailOtpService(overrides: Partial<EmailOtpServiceDeps> = {}) {
  const defaultTemplateId = overrides.defaultTemplateId ?? env.MSG91_EMAIL_TEMPLATE_ID;
  const passwordResetTemplateId =
    overrides.passwordResetTemplateId ?? env.MSG91_EMAIL_PASSWORD_RESET_TEMPLATE_ID;

  const deps: EmailOtpServiceDeps = {
    prisma: overrides.prisma ?? defaultPrisma,
    sendEmailOtp:
      overrides.sendEmailOtp ??
      ((email, name, otp, templateId) =>
        sendEmailOtpViaMsg91(email, name, otp, {
          authKey: env.MSG91_AUTH_KEY,
          integrationId: env.MSG91_EMAIL_INTEGRATION_ID,
          templateId: templateId ?? defaultTemplateId,
          timeoutMs: env.MSG91_API_TIMEOUT_MS,
        })),
    generateOtp: overrides.generateOtp ?? generateNumericOtp,
    now: overrides.now ?? (() => new Date()),
    config: overrides.config ?? getDefaultOtpConfig(),
    defaultTemplateId,
    passwordResetTemplateId,
  };

  function resolveTemplateId(purpose: EmailOtpPurposeType): string {
    if (purpose === 'password_reset') {
      const trimmed = deps.passwordResetTemplateId.trim();
      if (!trimmed || trimmed.includes('[YOUR-')) {
        throw new AppError(
          503,
          'Password reset email template is not configured',
          'EMAIL_PASSWORD_RESET_NOT_CONFIGURED',
        );
      }
      return trimmed;
    }
    return deps.defaultTemplateId;
  }

  async function sendEmailOtpForPurpose(
    rawEmail: string,
    name = 'Driver',
    purpose: EmailOtpPurposeType = 'signup',
    driverId?: string | null,
  ): Promise<SendOtpResponse> {
    const email = normalizeEmail(rawEmail);
    const templateId = resolveTemplateId(purpose);
    const now = deps.now();

    const existing = await deps.prisma.emailOtpChallenge.findUnique({
      where: { email_purpose: { email, purpose } },
      select: {
        id: true,
        lastSentAt: true,
        sendCount: true,
        sendWindowStart: true,
      },
    });

    const { sendCount, sendWindowStart } = computeSendWindow(existing, now, deps.config);
    const otp = deps.generateOtp(deps.config.otpLength);
    const otpHash = hashOtp(emailOtpHashScope(email, purpose), otp, deps.config.hashSecret);

    const providerResult = await deps.sendEmailOtp(email, name, otp, templateId);
    const expiresAt = new Date(now.getTime() + deps.config.otpExpirySeconds * 1000);

    await deps.prisma.emailOtpChallenge.upsert({
      where: { email_purpose: { email, purpose } },
      create: {
        driverId: driverId ?? null,
        email,
        purpose,
        otpHash,
        expiresAt,
        lastSentAt: now,
        sendCount,
        sendWindowStart,
        attemptCount: 0,
        status: 'pending',
        msg91RequestId: providerResult.requestId,
        verificationProofHash: null,
        verificationProofExpiresAt: null,
        consumedAt: null,
      },
      update: {
        driverId: driverId ?? null,
        otpHash,
        expiresAt,
        lastSentAt: now,
        sendCount,
        sendWindowStart,
        attemptCount: 0,
        status: 'pending',
        msg91RequestId: providerResult.requestId,
        verificationProofHash: null,
        verificationProofExpiresAt: null,
        consumedAt: null,
      },
    });

    return {
      sent: true,
      providerAccepted: true,
      expiresInSeconds: deps.config.otpExpirySeconds,
      resendAfterSeconds: deps.config.resendCooldownSeconds,
    };
  }

  async function resendEmailOtpForPurpose(
    rawEmail: string,
    name = 'Driver',
    purpose: EmailOtpPurposeType = 'signup',
    driverId?: string | null,
  ): Promise<SendOtpResponse> {
    const email = normalizeEmail(rawEmail);
    const templateId = resolveTemplateId(purpose);
    const now = deps.now();

    const existing = await deps.prisma.emailOtpChallenge.findUnique({
      where: { email_purpose: { email, purpose } },
      select: {
        id: true,
        driverId: true,
        status: true,
        lastSentAt: true,
        sendCount: true,
        sendWindowStart: true,
      },
    });

    if (!existing || existing.status === 'consumed') {
      throw new AppError(
        400,
        'No active email OTP challenge found. Please request a new OTP.',
        'EMAIL_OTP_CHALLENGE_NOT_FOUND',
      );
    }

    if (driverId && existing.driverId && existing.driverId !== driverId) {
      throw new AppError(
        400,
        'No active email OTP challenge found. Please request a new OTP.',
        'EMAIL_OTP_CHALLENGE_NOT_FOUND',
      );
    }

    const { sendCount, sendWindowStart } = computeSendWindow(existing, now, deps.config);
    const otp = deps.generateOtp(deps.config.otpLength);
    const otpHash = hashOtp(emailOtpHashScope(email, purpose), otp, deps.config.hashSecret);

    const providerResult = await deps.sendEmailOtp(email, name, otp, templateId);
    const expiresAt = new Date(now.getTime() + deps.config.otpExpirySeconds * 1000);

    await deps.prisma.emailOtpChallenge.update({
      where: { id: existing.id },
      data: {
        driverId: driverId ?? existing.driverId ?? null,
        otpHash,
        expiresAt,
        lastSentAt: now,
        sendCount,
        sendWindowStart,
        attemptCount: 0,
        status: 'pending',
        msg91RequestId: providerResult.requestId,
        verificationProofHash: null,
        verificationProofExpiresAt: null,
        consumedAt: null,
      },
    });

    return {
      sent: true,
      providerAccepted: true,
      expiresInSeconds: deps.config.otpExpirySeconds,
      resendAfterSeconds: deps.config.resendCooldownSeconds,
    };
  }

  async function verifyEmailOtpForPurpose(
    rawEmail: string,
    otp: string,
    purpose: EmailOtpPurposeType = 'signup',
    expectedDriverId?: string | null,
  ): Promise<VerifyOtpResponse> {
    const email = normalizeEmail(rawEmail);
    const now = deps.now();

    const challenge = await deps.prisma.emailOtpChallenge.findUnique({
      where: { email_purpose: { email, purpose } },
      select: {
        id: true,
        driverId: true,
        otpHash: true,
        expiresAt: true,
        attemptCount: true,
        status: true,
      },
    });

    if (
      !challenge ||
      challenge.status !== 'pending' ||
      (expectedDriverId && challenge.driverId !== expectedDriverId)
    ) {
      throw new AppError(
        400,
        'No active email OTP challenge found. Please request a new OTP.',
        'EMAIL_OTP_CHALLENGE_INVALID',
      );
    }

    if (challenge.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(400, 'Email OTP has expired. Please request a new OTP.', 'EMAIL_OTP_EXPIRED');
    }

    if (challenge.attemptCount >= deps.config.maxAttempts) {
      throw new AppError(
        429,
        'Maximum email OTP verification attempts exceeded. Please request a new OTP.',
        'EMAIL_OTP_MAX_ATTEMPTS_EXCEEDED',
      );
    }

    const candidateHash = hashOtp(emailOtpHashScope(email, purpose), otp, deps.config.hashSecret);
    const isMatch = constantTimeEqualHex(challenge.otpHash, candidateHash);

    if (!isMatch) {
      const nextAttempts = challenge.attemptCount + 1;
      await deps.prisma.emailOtpChallenge.update({
        where: { id: challenge.id },
        data: { attemptCount: nextAttempts },
      });

      if (nextAttempts >= deps.config.maxAttempts) {
        throw new AppError(
          429,
          'Maximum email OTP verification attempts exceeded. Please request a new OTP.',
          'EMAIL_OTP_MAX_ATTEMPTS_EXCEEDED',
        );
      }

      throw new AppError(400, 'Invalid email OTP. Please check and try again.', 'EMAIL_OTP_INVALID');
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationProofHash = hashVerificationProof(verificationToken, deps.config.hashSecret);
    const verificationProofExpiresAt = new Date(now.getTime() + deps.config.proofTtlSeconds * 1000);

    const updated = await deps.prisma.emailOtpChallenge.updateMany({
      where: {
        id: challenge.id,
        status: 'pending',
        expiresAt: { gt: now },
        attemptCount: { lt: deps.config.maxAttempts },
      },
      data: {
        status: 'verified',
        verificationProofHash,
        verificationProofExpiresAt,
      },
    });

    if (updated.count !== 1) {
      throw new AppError(
        400,
        'Email OTP challenge is no longer valid. Please request a new OTP.',
        'EMAIL_OTP_CHALLENGE_INVALID',
      );
    }

    return {
      verified: true,
      verificationToken,
    };
  }

  async function validateEmailProofForPurpose(
    rawEmail: string,
    verificationToken: string,
    purpose: EmailOtpPurposeType = 'signup',
    expectedDriverId?: string | null,
  ): Promise<{ challengeId: string; email: string; proofHash: string }> {
    const email = normalizeEmail(rawEmail);
    const now = deps.now();
    const proofHash = hashVerificationProof(verificationToken, deps.config.hashSecret);

    const challenge = await deps.prisma.emailOtpChallenge.findUnique({
      where: { email_purpose: { email, purpose } },
      select: {
        id: true,
        driverId: true,
        status: true,
        verificationProofHash: true,
        verificationProofExpiresAt: true,
        consumedAt: true,
      },
    });

    if (
      !challenge ||
      challenge.status !== 'verified' ||
      challenge.consumedAt !== null ||
      (expectedDriverId && challenge.driverId !== expectedDriverId) ||
      !challenge.verificationProofHash ||
      !constantTimeEqualHex(challenge.verificationProofHash, proofHash) ||
      !challenge.verificationProofExpiresAt ||
      challenge.verificationProofExpiresAt.getTime() <= now.getTime()
    ) {
      throw new AppError(
        400,
        'Email verification is invalid or expired. Please verify your email address again.',
        'INVALID_EMAIL_VERIFICATION',
      );
    }

    return {
      challengeId: challenge.id,
      email,
      proofHash,
    };
  }

  async function consumeEmailProofForPurpose(
    tx: Pick<Prisma.TransactionClient, 'emailOtpChallenge'>,
    challengeId: string,
    email: string,
    purpose: EmailOtpPurposeType,
    proofHash: string,
    expectedDriverId?: string | null,
  ): Promise<Date> {
    const now = deps.now();
    const result = await tx.emailOtpChallenge.updateMany({
      where: {
        id: challengeId,
        email,
        purpose,
        ...(expectedDriverId ? { driverId: expectedDriverId } : {}),
        status: 'verified',
        verificationProofHash: proofHash,
        consumedAt: null,
        verificationProofExpiresAt: { gt: now },
      },
      data: {
        status: 'consumed',
        consumedAt: now,
      },
    });

    if (result.count !== 1) {
      throw new AppError(
        400,
        'Email verification is invalid or already used. Please verify your email address again.',
        'INVALID_EMAIL_VERIFICATION',
      );
    }

    return now;
  }

  async function sendSignupEmailOtp(rawEmail: string, name = 'Driver'): Promise<SendOtpResponse> {
    return sendEmailOtpForPurpose(rawEmail, name, 'signup');
  }

  async function resendSignupEmailOtp(rawEmail: string, name = 'Driver'): Promise<SendOtpResponse> {
    return resendEmailOtpForPurpose(rawEmail, name, 'signup');
  }

  async function verifySignupEmailOtp(rawEmail: string, otp: string): Promise<VerifyOtpResponse> {
    return verifyEmailOtpForPurpose(rawEmail, otp, 'signup');
  }

  async function validateEmailRegistrationProof(
    rawEmail: string,
    verificationToken: string,
  ): Promise<{ challengeId: string; email: string; proofHash: string }> {
    return validateEmailProofForPurpose(rawEmail, verificationToken, 'signup');
  }

  async function consumeEmailRegistrationProof(
    tx: Pick<Prisma.TransactionClient, 'emailOtpChallenge'>,
    challengeId: string,
    email: string,
    proofHash: string,
  ): Promise<Date> {
    return consumeEmailProofForPurpose(tx, challengeId, email, 'signup', proofHash);
  }

  return {
    sendEmailOtpForPurpose,
    resendEmailOtpForPurpose,
    verifyEmailOtpForPurpose,
    validateEmailProofForPurpose,
    consumeEmailProofForPurpose,
    sendSignupEmailOtp,
    resendSignupEmailOtp,
    verifySignupEmailOtp,
    validateEmailRegistrationProof,
    consumeEmailRegistrationProof,
  };
}

export const emailOtpService = createEmailOtpService();
