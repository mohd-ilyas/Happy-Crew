import crypto from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';
import {
  generateNumericOtp,
  type Msg91SendOtpResult,
  normalizeIndianMobile,
  sendOtpViaMsg91Flow,
} from './msg91.service.js';

export type OtpPurposeType = 'signup' | 'login' | 'password_reset' | 'change_mobile' | 'change_email';

export interface OtpServiceConfig {
  hashSecret: string;
  otpLength: number;
  otpExpirySeconds: number;
  resendCooldownSeconds: number;
  maxAttempts: number;
  maxSendsPerHour: number;
  proofTtlSeconds: number;
}

export interface OtpServiceDeps {
  prisma: Pick<PrismaClient, 'phoneOtpChallenge'>;
  sendOtp: (mobile: string, otp: string, purpose: OtpPurposeType) => Promise<Msg91SendOtpResult>;
  generateOtp: (length: number) => string;
  now: () => Date;
  config: OtpServiceConfig;
  isSignupMobileRegistered?: (mobile: string) => Promise<boolean>;
}

export interface SendOtpResponse {
  sent: true;
  providerAccepted: true;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface VerifyOtpResponse {
  verified: true;
  verificationToken: string;
}

export function getDefaultOtpConfig(): OtpServiceConfig {
  return {
    hashSecret: env.OTP_HASH_SECRET,
    otpLength: env.OTP_LENGTH,
    otpExpirySeconds: env.OTP_EXPIRY_SECONDS,
    resendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
    maxAttempts: env.OTP_MAX_ATTEMPTS,
    maxSendsPerHour: env.OTP_MAX_SENDS_PER_HOUR,
    proofTtlSeconds: env.OTP_VERIFICATION_PROOF_TTL_SECONDS,
  };
}

function assertHashSecret(secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed || trimmed.includes('[YOUR-')) {
    throw new AppError(
      503,
      'OTP verification service is not configured',
      'OTP_SECRET_NOT_CONFIGURED',
    );
  }
  return trimmed;
}

export function hashOtp(mobile: string, otp: string, secret: string): string {
  const validSecret = assertHashSecret(secret);
  return crypto.createHmac('sha256', validSecret).update(`${mobile}:${otp}`).digest('hex');
}

export function hashVerificationProof(token: string, secret: string): string {
  const validSecret = assertHashSecret(secret);
  return crypto.createHmac('sha256', validSecret).update(`proof:${token}`).digest('hex');
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function computeSendWindow(
  existing: { lastSentAt: Date; sendCount: number; sendWindowStart: Date } | null,
  now: Date,
  config: OtpServiceConfig,
): { sendCount: number; sendWindowStart: Date } {
  if (!existing) {
    return { sendCount: 1, sendWindowStart: now };
  }

  const msSinceLastSent = now.getTime() - existing.lastSentAt.getTime();
  if (msSinceLastSent < config.resendCooldownSeconds * 1000) {
    const waitSeconds = Math.ceil((config.resendCooldownSeconds * 1000 - msSinceLastSent) / 1000);
    throw new AppError(
      429,
      `Please wait ${waitSeconds}s before requesting another OTP`,
      'OTP_COOLDOWN_ACTIVE',
    );
  }

  const oneHourMs = 60 * 60 * 1000;
  const withinWindow = now.getTime() - existing.sendWindowStart.getTime() < oneHourMs;
  if (withinWindow) {
    if (existing.sendCount >= config.maxSendsPerHour) {
      throw new AppError(
        429,
        'Maximum OTP send limit reached for this number. Try again later.',
        'OTP_MAX_SENDS_EXCEEDED',
      );
    }
    return {
      sendCount: existing.sendCount + 1,
      sendWindowStart: existing.sendWindowStart,
    };
  }

  return { sendCount: 1, sendWindowStart: now };
}

function otpHashScope(mobile: string, purpose: OtpPurposeType): string {
  return purpose === 'signup' || purpose === 'login' ? mobile : `${purpose}:${mobile}`;
}

export function createOtpService(overrides: Partial<OtpServiceDeps> = {}) {
  const deps: OtpServiceDeps = {
    prisma: overrides.prisma ?? defaultPrisma,
    sendOtp: overrides.sendOtp ?? ((mobile, otp) => sendOtpViaMsg91Flow(mobile, otp)),
    generateOtp: overrides.generateOtp ?? generateNumericOtp,
    now: overrides.now ?? (() => new Date()),
    config: overrides.config ?? getDefaultOtpConfig(),
    isSignupMobileRegistered: overrides.isSignupMobileRegistered,
  };

  async function sendOtpForPurpose(
    rawMobile: string,
    purpose: OtpPurposeType,
    driverId?: string | null,
  ): Promise<SendOtpResponse> {
    const mobile = normalizeIndianMobile(rawMobile);
    const now = deps.now();

    const existing = await deps.prisma.phoneOtpChallenge.findUnique({
      where: { mobile_purpose: { mobile, purpose } },
      select: {
        id: true,
        lastSentAt: true,
        sendCount: true,
        sendWindowStart: true,
      },
    });

    const { sendCount, sendWindowStart } = computeSendWindow(existing, now, deps.config);
    const otp = deps.generateOtp(deps.config.otpLength);
    const otpHash = hashOtp(otpHashScope(mobile, purpose), otp, deps.config.hashSecret);

    const providerResult = await deps.sendOtp(mobile, otp, purpose);
    const expiresAt = new Date(now.getTime() + deps.config.otpExpirySeconds * 1000);

    await deps.prisma.phoneOtpChallenge.upsert({
      where: { mobile_purpose: { mobile, purpose } },
      create: {
        driverId: driverId ?? null,
        mobile,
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

  async function resendOtpForPurpose(
    rawMobile: string,
    purpose: OtpPurposeType,
    driverId?: string | null,
  ): Promise<SendOtpResponse> {
    const mobile = normalizeIndianMobile(rawMobile);
    const now = deps.now();

    const existing = await deps.prisma.phoneOtpChallenge.findUnique({
      where: { mobile_purpose: { mobile, purpose } },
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
        'No active OTP challenge found. Please request a new OTP.',
        'OTP_CHALLENGE_NOT_FOUND',
      );
    }

    if (driverId && existing.driverId && existing.driverId !== driverId) {
      throw new AppError(
        400,
        'No active OTP challenge found. Please request a new OTP.',
        'OTP_CHALLENGE_NOT_FOUND',
      );
    }

    const { sendCount, sendWindowStart } = computeSendWindow(existing, now, deps.config);
    const otp = deps.generateOtp(deps.config.otpLength);
    const otpHash = hashOtp(otpHashScope(mobile, purpose), otp, deps.config.hashSecret);

    const providerResult = await deps.sendOtp(mobile, otp, purpose);
    const expiresAt = new Date(now.getTime() + deps.config.otpExpirySeconds * 1000);

    await deps.prisma.phoneOtpChallenge.update({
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

  async function verifyChallengeOtp(
    rawMobile: string,
    otp: string,
    purpose: OtpPurposeType,
    expectedDriverId?: string | null,
  ): Promise<{ challengeId: string; mobile: string; now: Date }> {
    const mobile = normalizeIndianMobile(rawMobile);
    const now = deps.now();

    const challenge = await deps.prisma.phoneOtpChallenge.findUnique({
      where: { mobile_purpose: { mobile, purpose } },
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
        'No active OTP challenge found. Please request a new OTP.',
        'OTP_CHALLENGE_INVALID',
      );
    }

    if (challenge.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(400, 'OTP has expired. Please request a new OTP.', 'OTP_EXPIRED');
    }

    if (challenge.attemptCount >= deps.config.maxAttempts) {
      throw new AppError(
        429,
        'Maximum OTP verification attempts exceeded. Please request a new OTP.',
        'OTP_MAX_ATTEMPTS_EXCEEDED',
      );
    }

    const candidateHash = hashOtp(otpHashScope(mobile, purpose), otp, deps.config.hashSecret);
    const isMatch = constantTimeEqualHex(challenge.otpHash, candidateHash);

    if (!isMatch) {
      const nextAttempts = challenge.attemptCount + 1;
      await deps.prisma.phoneOtpChallenge.update({
        where: { id: challenge.id },
        data: { attemptCount: nextAttempts },
      });

      if (nextAttempts >= deps.config.maxAttempts) {
        throw new AppError(
          429,
          'Maximum OTP verification attempts exceeded. Please request a new OTP.',
          'OTP_MAX_ATTEMPTS_EXCEEDED',
        );
      }

      throw new AppError(400, 'Invalid OTP. Please check and try again.', 'OTP_INVALID');
    }

    return { challengeId: challenge.id, mobile, now };
  }

  async function assertSignupMobileAvailable(rawMobile: string): Promise<void> {
    const mobile = normalizeIndianMobile(rawMobile);
    const checkRegistered =
      deps.isSignupMobileRegistered ??
      (!overrides.prisma
        ? async (normalized: string) => {
            const existing = await defaultPrisma.driverProfile.findUnique({
              where: { mobile: normalized },
              select: { id: true },
            });
            return Boolean(existing);
          }
        : undefined);

    if (checkRegistered && (await checkRegistered(mobile))) {
      throw new AppError(409, 'Mobile number already registered', 'MOBILE_ALREADY_REGISTERED');
    }
  }

  async function sendSignupOtp(rawMobile: string): Promise<SendOtpResponse> {
    await assertSignupMobileAvailable(rawMobile);
    return sendOtpForPurpose(rawMobile, 'signup');
  }

  async function resendSignupOtp(rawMobile: string): Promise<SendOtpResponse> {
    await assertSignupMobileAvailable(rawMobile);
    return resendOtpForPurpose(rawMobile, 'signup');
  }

  async function verifyOtpAndIssueProof(
    rawMobile: string,
    otp: string,
    purpose: OtpPurposeType,
    expectedDriverId?: string | null,
  ): Promise<VerifyOtpResponse> {
    const { challengeId, now } = await verifyChallengeOtp(
      rawMobile,
      otp,
      purpose,
      expectedDriverId,
    );

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationProofHash = hashVerificationProof(verificationToken, deps.config.hashSecret);
    const verificationProofExpiresAt = new Date(now.getTime() + deps.config.proofTtlSeconds * 1000);

    const updated = await deps.prisma.phoneOtpChallenge.updateMany({
      where: {
        id: challengeId,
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
        'OTP challenge is no longer valid. Please request a new OTP.',
        'OTP_CHALLENGE_INVALID',
      );
    }

    return {
      verified: true,
      verificationToken,
    };
  }

  async function validateProofForPurpose(
    rawMobile: string,
    verificationToken: string,
    purpose: OtpPurposeType,
    expectedDriverId?: string | null,
  ): Promise<{ challengeId: string; mobile: string; proofHash: string }> {
    const mobile = normalizeIndianMobile(rawMobile);
    const now = deps.now();
    const proofHash = hashVerificationProof(verificationToken, deps.config.hashSecret);

    const challenge = await deps.prisma.phoneOtpChallenge.findUnique({
      where: { mobile_purpose: { mobile, purpose } },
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
        'Mobile verification is invalid or expired. Please verify your mobile number again.',
        'INVALID_MOBILE_VERIFICATION',
      );
    }

    return {
      challengeId: challenge.id,
      mobile,
      proofHash,
    };
  }

  async function consumeProofForPurpose(
    tx: Pick<Prisma.TransactionClient, 'phoneOtpChallenge'>,
    challengeId: string,
    mobile: string,
    purpose: OtpPurposeType,
    proofHash: string,
    expectedDriverId?: string | null,
  ): Promise<Date> {
    const now = deps.now();
    const result = await tx.phoneOtpChallenge.updateMany({
      where: {
        id: challengeId,
        mobile,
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
        'Mobile verification is invalid or already used. Please verify your mobile number again.',
        'INVALID_MOBILE_VERIFICATION',
      );
    }

    return now;
  }

  async function verifySignupOtp(rawMobile: string, otp: string): Promise<VerifyOtpResponse> {
    return verifyOtpAndIssueProof(rawMobile, otp, 'signup');
  }

  async function sendLoginOtp(rawMobile: string): Promise<SendOtpResponse> {
    return sendOtpForPurpose(rawMobile, 'login');
  }

  async function resendLoginOtp(rawMobile: string): Promise<SendOtpResponse> {
    return resendOtpForPurpose(rawMobile, 'login');
  }

  async function verifyLoginOtp(rawMobile: string, otp: string): Promise<{ mobile: string }> {
    const { challengeId, mobile, now } = await verifyChallengeOtp(rawMobile, otp, 'login');

    const updated = await deps.prisma.phoneOtpChallenge.updateMany({
      where: {
        id: challengeId,
        status: 'pending',
        expiresAt: { gt: now },
        attemptCount: { lt: deps.config.maxAttempts },
      },
      data: {
        status: 'consumed',
        consumedAt: now,
      },
    });

    if (updated.count !== 1) {
      throw new AppError(
        400,
        'OTP challenge is no longer valid. Please request a new OTP.',
        'OTP_CHALLENGE_INVALID',
      );
    }

    return { mobile };
  }

  async function validateRegistrationProof(
    rawMobile: string,
    verificationToken: string,
  ): Promise<{ challengeId: string; mobile: string; proofHash: string }> {
    return validateProofForPurpose(rawMobile, verificationToken, 'signup');
  }

  async function consumeRegistrationProof(
    tx: Pick<Prisma.TransactionClient, 'phoneOtpChallenge'>,
    challengeId: string,
    mobile: string,
    proofHash: string,
  ): Promise<Date> {
    return consumeProofForPurpose(tx, challengeId, mobile, 'signup', proofHash);
  }

  return {
    sendOtpForPurpose,
    resendOtpForPurpose,
    verifyOtpAndIssueProof,
    validateProofForPurpose,
    consumeProofForPurpose,
    sendSignupOtp,
    resendSignupOtp,
    verifySignupOtp,
    sendLoginOtp,
    resendLoginOtp,
    verifyLoginOtp,
    validateRegistrationProof,
    consumeRegistrationProof,
  };
}

export const otpService = createOtpService();
