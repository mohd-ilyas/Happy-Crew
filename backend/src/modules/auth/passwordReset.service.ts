import type { PrismaClient } from '@prisma/client';
import { env } from '../../config/env.js';
import {
  ACCOUNT_DELETED_MESSAGE,
  type DriverBlockStatus,
  formatBlockedMessage,
  getDriverBlockStatus as defaultGetDriverBlockStatus,
} from '../../lib/driverBlock.js';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';
import { supabaseAdmin as defaultSupabaseAdmin } from '../../lib/supabase.js';
import {
  emailOtpService as defaultEmailOtpService,
} from './emailOtp.service.js';
import { normalizeEmail } from './msg91.email.service.js';
import { normalizeIndianMobile } from './msg91.service.js';
import { otpService as defaultOtpService } from './otp.service.js';

export type PasswordResetChannel = 'mobile' | 'email';

export interface PasswordResetDeps {
  prisma: Pick<PrismaClient, 'driverProfile' | 'phoneOtpChallenge' | 'emailOtpChallenge'>;
  supabaseAdmin: {
    auth: {
      admin: {
        getUserById: (uid: string) => Promise<{
          data: { user: { id: string; email?: string | null; banned_until?: string | null } | null };
          error: { message: string } | null;
        }>;
        updateUserById: (
          uid: string,
          attributes: { password?: string },
        ) => Promise<{
          data: { user: { id: string } | null };
          error: { message: string } | null;
        }>;
      };
    };
  };
  otpService: Pick<
    typeof defaultOtpService,
    'sendOtpForPurpose' | 'resendOtpForPurpose' | 'verifyOtpAndIssueProof' | 'validateProofForPurpose' | 'consumeProofForPurpose'
  >;
  emailOtpService: Pick<
    typeof defaultEmailOtpService,
    'sendEmailOtpForPurpose' | 'resendEmailOtpForPurpose' | 'verifyEmailOtpForPurpose' | 'validateEmailProofForPurpose' | 'consumeEmailProofForPurpose'
  >;
  getDriverBlockStatus: (driverId: string) => Promise<DriverBlockStatus>;
  now: () => Date;
  resendCooldownSeconds: number;
  passwordResetEmailTemplateId: string;
}

export interface PasswordResetSendResponse {
  sent: true;
  message: string;
  resendAfterSeconds: number;
}

export interface PasswordResetVerifyResponse {
  verified: true;
  resetToken: string;
  channel: PasswordResetChannel;
  contact: string;
}

const GENERIC_SEND_MESSAGE =
  'If an account matches the provided contact, a verification code has been sent.';

export function createPasswordResetService(overrides: Partial<PasswordResetDeps> = {}) {
  const deps: PasswordResetDeps = {
    prisma: overrides.prisma ?? defaultPrisma,
    supabaseAdmin:
      overrides.supabaseAdmin ??
      (defaultSupabaseAdmin as unknown as PasswordResetDeps['supabaseAdmin']),
    otpService: overrides.otpService ?? defaultOtpService,
    emailOtpService: overrides.emailOtpService ?? defaultEmailOtpService,
    getDriverBlockStatus: overrides.getDriverBlockStatus ?? defaultGetDriverBlockStatus,
    now: overrides.now ?? (() => new Date()),
    resendCooldownSeconds: overrides.resendCooldownSeconds ?? env.OTP_RESEND_COOLDOWN_SECONDS,
    passwordResetEmailTemplateId:
      overrides.passwordResetEmailTemplateId ?? env.MSG91_EMAIL_PASSWORD_RESET_TEMPLATE_ID,
  };

  function normalizeContact(channel: PasswordResetChannel, rawContact: string): string {
    return channel === 'mobile'
      ? normalizeIndianMobile(rawContact)
      : normalizeEmail(rawContact);
  }

  function assertEmailResetConfigured() {
    const trimmed = deps.passwordResetEmailTemplateId.trim();
    if (!trimmed || trimmed.includes('[YOUR-')) {
      throw new AppError(
        503,
        'Password reset email template is not configured',
        'EMAIL_PASSWORD_RESET_NOT_CONFIGURED',
      );
    }
  }

  async function findEligibleDriverByContact(
    channel: PasswordResetChannel,
    normalizedContact: string,
  ): Promise<{ id: string; fullName: string } | null> {
    const driver =
      channel === 'mobile'
        ? await deps.prisma.driverProfile.findUnique({
            where: { mobile: normalizedContact },
            select: { id: true, fullName: true, onboardingStatus: true },
          })
        : await deps.prisma.driverProfile.findFirst({
            where: { email: { equals: normalizedContact, mode: 'insensitive' } },
            select: { id: true, fullName: true, onboardingStatus: true },
          });

    if (!driver) {
      return null;
    }

    const blockStatus = await deps.getDriverBlockStatus(driver.id);
    if (blockStatus.isDeleted) {
      throw new AppError(403, ACCOUNT_DELETED_MESSAGE, 'ACCOUNT_DELETED');
    }
    if (blockStatus.isBlocked) {
      throw new AppError(403, formatBlockedMessage(blockStatus.blockReason), 'ACCOUNT_BLOCKED');
    }

    if (driver.onboardingStatus === 'rejected') {
      return null;
    }

    const { data, error } = await deps.supabaseAdmin.auth.admin.getUserById(driver.id);
    if (error || !data.user) {
      return null;
    }

    if (data.user.banned_until) {
      const bannedUntil = new Date(data.user.banned_until);
      if (!Number.isNaN(bannedUntil.getTime()) && bannedUntil.getTime() > deps.now().getTime()) {
        throw new AppError(403, formatBlockedMessage(''), 'ACCOUNT_BLOCKED');
      }
    }

    return { id: driver.id, fullName: driver.fullName };
  }

  async function sendResetOtp(
    channel: PasswordResetChannel,
    rawContact: string,
  ): Promise<PasswordResetSendResponse> {
    const contact = normalizeContact(channel, rawContact);
    if (channel === 'email') {
      assertEmailResetConfigured();
    }

    const driver = await findEligibleDriverByContact(channel, contact);
    if (!driver) {
      return {
        sent: true,
        message: GENERIC_SEND_MESSAGE,
        resendAfterSeconds: deps.resendCooldownSeconds,
      };
    }

    const res =
      channel === 'mobile'
        ? await deps.otpService.sendOtpForPurpose(contact, 'password_reset', driver.id)
        : await deps.emailOtpService.sendEmailOtpForPurpose(
            contact,
            driver.fullName,
            'password_reset',
            driver.id,
          );

    return {
      sent: true,
      message: GENERIC_SEND_MESSAGE,
      resendAfterSeconds: res.resendAfterSeconds,
    };
  }

  async function resendResetOtp(
    channel: PasswordResetChannel,
    rawContact: string,
  ): Promise<PasswordResetSendResponse> {
    const contact = normalizeContact(channel, rawContact);
    if (channel === 'email') {
      assertEmailResetConfigured();
    }

    const driver = await findEligibleDriverByContact(channel, contact);
    if (!driver) {
      return {
        sent: true,
        message: GENERIC_SEND_MESSAGE,
        resendAfterSeconds: deps.resendCooldownSeconds,
      };
    }

    const res =
      channel === 'mobile'
        ? await deps.otpService.resendOtpForPurpose(contact, 'password_reset', driver.id)
        : await deps.emailOtpService.resendEmailOtpForPurpose(
            contact,
            driver.fullName,
            'password_reset',
            driver.id,
          );

    return {
      sent: true,
      message: GENERIC_SEND_MESSAGE,
      resendAfterSeconds: res.resendAfterSeconds,
    };
  }

  async function verifyResetOtp(
    channel: PasswordResetChannel,
    rawContact: string,
    otp: string,
  ): Promise<PasswordResetVerifyResponse> {
    const contact = normalizeContact(channel, rawContact);
    const driver = await findEligibleDriverByContact(channel, contact);

    if (!driver) {
      throw new AppError(
        400,
        'Invalid or expired verification code. Please request a new OTP.',
        'OTP_CHALLENGE_INVALID',
      );
    }

    const result =
      channel === 'mobile'
        ? await deps.otpService.verifyOtpAndIssueProof(contact, otp, 'password_reset', driver.id)
        : await deps.emailOtpService.verifyEmailOtpForPurpose(
            contact,
            otp,
            'password_reset',
            driver.id,
          );

    return {
      verified: true,
      resetToken: result.verificationToken,
      channel,
      contact,
    };
  }

  async function completePasswordReset(
    channel: PasswordResetChannel,
    rawContact: string,
    resetToken: string,
    newPassword: string,
  ): Promise<{ updated: true }> {
    const contact = normalizeContact(channel, rawContact);
    const driver = await findEligibleDriverByContact(channel, contact);

    if (!driver) {
      throw new AppError(
        400,
        'Password reset session is invalid or expired. Please request a new OTP.',
        'INVALID_RESET_PROOF',
      );
    }

    if (channel === 'mobile') {
      const proof = await deps.otpService.validateProofForPurpose(
        contact,
        resetToken,
        'password_reset',
        driver.id,
      );
      await deps.otpService.consumeProofForPurpose(
        deps.prisma,
        proof.challengeId,
        proof.mobile,
        'password_reset',
        proof.proofHash,
        driver.id,
      );
    } else {
      const proof = await deps.emailOtpService.validateEmailProofForPurpose(
        contact,
        resetToken,
        'password_reset',
        driver.id,
      );
      await deps.emailOtpService.consumeEmailProofForPurpose(
        deps.prisma,
        proof.challengeId,
        proof.email,
        'password_reset',
        proof.proofHash,
        driver.id,
      );
    }

    const { error } = await deps.supabaseAdmin.auth.admin.updateUserById(driver.id, {
      password: newPassword,
    });

    if (error) {
      throw new AppError(
        502,
        'Unable to update password right now. Please try again.',
        'PASSWORD_UPDATE_FAILED',
      );
    }

    return { updated: true };
  }

  return {
    sendResetOtp,
    resendResetOtp,
    verifyResetOtp,
    completePasswordReset,
  };
}

export const passwordResetService = createPasswordResetService();
