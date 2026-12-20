import type { PrismaClient } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';
import { supabaseAdmin as defaultSupabaseAdmin } from '../../lib/supabase.js';
import { emailOtpService as defaultEmailOtpService } from '../auth/emailOtp.service.js';
import { normalizeEmail } from '../auth/msg91.email.service.js';
import { normalizeIndianMobile } from '../auth/msg91.service.js';
import { otpService as defaultOtpService, type SendOtpResponse, type VerifyOtpResponse } from '../auth/otp.service.js';

export interface ContactChangeDeps {
  prisma: Pick<PrismaClient, 'driverProfile' | 'phoneOtpChallenge' | 'emailOtpChallenge' | '$transaction'>;
  supabaseAdmin: {
    auth: {
      admin: {
        getUserById: (uid: string) => Promise<{
          data: {
            user: {
              id: string;
              email?: string | null;
              user_metadata?: Record<string, unknown>;
            } | null;
          };
          error: { message: string } | null;
        }>;
        updateUserById: (
          uid: string,
          attributes: {
            email?: string;
            email_confirm?: boolean;
            user_metadata?: Record<string, unknown>;
          },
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
}

export function createContactChangeService(overrides: Partial<ContactChangeDeps> = {}) {
  const deps: ContactChangeDeps = {
    prisma: overrides.prisma ?? defaultPrisma,
    supabaseAdmin:
      overrides.supabaseAdmin ??
      (defaultSupabaseAdmin as unknown as ContactChangeDeps['supabaseAdmin']),
    otpService: overrides.otpService ?? defaultOtpService,
    emailOtpService: overrides.emailOtpService ?? defaultEmailOtpService,
  };

  async function ensureMobileAvailable(driverId: string, mobile: string) {
    const existing = await deps.prisma.driverProfile.findFirst({
      where: { mobile, id: { not: driverId } },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'Mobile number is already registered', 'MOBILE_TAKEN');
    }
  }

  async function ensureEmailAvailable(driverId: string, email: string) {
    const existing = await deps.prisma.driverProfile.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        id: { not: driverId },
      },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'Email is already registered', 'EMAIL_TAKEN');
    }
  }

  async function loadDriverForContactChange(driverId: string) {
    const driver = await deps.prisma.driverProfile.findUnique({
      where: { id: driverId },
      select: { id: true, fullName: true, mobile: true, email: true },
    });
    if (!driver) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }
    return driver;
  }

  async function sendMobileChangeOtp(driverId: string, rawMobile: string): Promise<SendOtpResponse> {
    const mobile = normalizeIndianMobile(rawMobile);
    const driver = await loadDriverForContactChange(driverId);
    if (driver.mobile === mobile) {
      throw new AppError(400, 'Please enter a different mobile number', 'SAME_MOBILE');
    }
    await ensureMobileAvailable(driverId, mobile);
    return deps.otpService.sendOtpForPurpose(mobile, 'change_mobile', driverId);
  }

  async function resendMobileChangeOtp(driverId: string, rawMobile: string): Promise<SendOtpResponse> {
    const mobile = normalizeIndianMobile(rawMobile);
    await loadDriverForContactChange(driverId);
    await ensureMobileAvailable(driverId, mobile);
    return deps.otpService.resendOtpForPurpose(mobile, 'change_mobile', driverId);
  }

  async function verifyMobileChangeOtp(
    driverId: string,
    rawMobile: string,
    otp: string,
  ): Promise<VerifyOtpResponse> {
    const mobile = normalizeIndianMobile(rawMobile);
    await loadDriverForContactChange(driverId);
    await ensureMobileAvailable(driverId, mobile);
    return deps.otpService.verifyOtpAndIssueProof(mobile, otp, 'change_mobile', driverId);
  }

  async function confirmMobileChange(
    driverId: string,
    rawMobile: string,
    changeToken: string,
  ): Promise<{ mobile: string; mobileVerified: true; mobileVerifiedAt: string }> {
    const mobile = normalizeIndianMobile(rawMobile);
    await loadDriverForContactChange(driverId);
    await ensureMobileAvailable(driverId, mobile);

    const proof = await deps.otpService.validateProofForPurpose(
      mobile,
      changeToken,
      'change_mobile',
      driverId,
    );

    const { data: authUserData, error: getUserError } =
      await deps.supabaseAdmin.auth.admin.getUserById(driverId);
    if (getUserError || !authUserData.user) {
      throw new AppError(502, 'Unable to load authentication account', 'AUTH_UPDATE_FAILED');
    }

    const previousMetadata = authUserData.user.user_metadata ?? {};
    const { error: updateAuthError } = await deps.supabaseAdmin.auth.admin.updateUserById(driverId, {
      user_metadata: { ...previousMetadata, mobile },
    });
    if (updateAuthError) {
      throw new AppError(
        502,
        'Unable to update authentication metadata for mobile number',
        'AUTH_UPDATE_FAILED',
      );
    }

    try {
      const updated = await deps.prisma.$transaction(async (tx) => {
        const verifiedAt = await deps.otpService.consumeProofForPurpose(
          tx,
          proof.challengeId,
          proof.mobile,
          'change_mobile',
          proof.proofHash,
          driverId,
        );

        return tx.driverProfile.update({
          where: { id: driverId },
          data: {
            mobile,
            mobileVerified: true,
            mobileVerifiedAt: verifiedAt,
          },
          select: {
            mobile: true,
            mobileVerified: true,
            mobileVerifiedAt: true,
          },
        });
      });

      return {
        mobile: updated.mobile,
        mobileVerified: true,
        mobileVerifiedAt: (updated.mobileVerifiedAt ?? new Date()).toISOString(),
      };
    } catch (err) {
      // Best-effort revert of auth metadata if DB transaction fails
      await deps.supabaseAdmin.auth.admin
        .updateUserById(driverId, { user_metadata: previousMetadata })
        .catch(() => {});
      throw err;
    }
  }

  async function sendEmailChangeOtp(driverId: string, rawEmail: string): Promise<SendOtpResponse> {
    const email = normalizeEmail(rawEmail);
    const driver = await loadDriverForContactChange(driverId);
    if (driver.email?.toLowerCase() === email) {
      throw new AppError(400, 'Please enter a different email address', 'SAME_EMAIL');
    }
    await ensureEmailAvailable(driverId, email);
    return deps.emailOtpService.sendEmailOtpForPurpose(
      email,
      driver.fullName,
      'change_email',
      driverId,
    );
  }

  async function resendEmailChangeOtp(driverId: string, rawEmail: string): Promise<SendOtpResponse> {
    const email = normalizeEmail(rawEmail);
    const driver = await loadDriverForContactChange(driverId);
    await ensureEmailAvailable(driverId, email);
    return deps.emailOtpService.resendEmailOtpForPurpose(
      email,
      driver.fullName,
      'change_email',
      driverId,
    );
  }

  async function verifyEmailChangeOtp(
    driverId: string,
    rawEmail: string,
    otp: string,
  ): Promise<VerifyOtpResponse> {
    const email = normalizeEmail(rawEmail);
    await loadDriverForContactChange(driverId);
    await ensureEmailAvailable(driverId, email);
    return deps.emailOtpService.verifyEmailOtpForPurpose(email, otp, 'change_email', driverId);
  }

  async function confirmEmailChange(
    driverId: string,
    rawEmail: string,
    changeToken: string,
  ): Promise<{ email: string; emailVerified: true; emailVerifiedAt: string }> {
    const email = normalizeEmail(rawEmail);
    await loadDriverForContactChange(driverId);
    await ensureEmailAvailable(driverId, email);

    const proof = await deps.emailOtpService.validateEmailProofForPurpose(
      email,
      changeToken,
      'change_email',
      driverId,
    );

    const { data: authUserData, error: getUserError } =
      await deps.supabaseAdmin.auth.admin.getUserById(driverId);
    if (getUserError || !authUserData.user) {
      throw new AppError(502, 'Unable to load authentication account', 'AUTH_UPDATE_FAILED');
    }

    const previousAuthEmail = authUserData.user.email ?? undefined;
    const { error: updateAuthError } = await deps.supabaseAdmin.auth.admin.updateUserById(driverId, {
      email,
      email_confirm: true,
    });
    if (updateAuthError) {
      throw new AppError(
        502,
        updateAuthError.message || 'Unable to update authentication email',
        'AUTH_UPDATE_FAILED',
      );
    }

    try {
      const updated = await deps.prisma.$transaction(async (tx) => {
        const verifiedAt = await deps.emailOtpService.consumeEmailProofForPurpose(
          tx,
          proof.challengeId,
          proof.email,
          'change_email',
          proof.proofHash,
          driverId,
        );

        return tx.driverProfile.update({
          where: { id: driverId },
          data: {
            email,
            emailVerified: true,
            emailVerifiedAt: verifiedAt,
          },
          select: {
            email: true,
            emailVerified: true,
            emailVerifiedAt: true,
          },
        });
      });

      return {
        email: updated.email ?? email,
        emailVerified: true,
        emailVerifiedAt: (updated.emailVerifiedAt ?? new Date()).toISOString(),
      };
    } catch (err) {
      // Best-effort revert of Supabase Auth email if DB transaction fails
      if (previousAuthEmail) {
        await deps.supabaseAdmin.auth.admin
          .updateUserById(driverId, { email: previousAuthEmail, email_confirm: true })
          .catch(() => {});
      }
      throw err;
    }
  }

  return {
    sendMobileChangeOtp,
    resendMobileChangeOtp,
    verifyMobileChangeOtp,
    confirmMobileChange,
    sendEmailChangeOtp,
    resendEmailChangeOtp,
    verifyEmailChangeOtp,
    confirmEmailChange,
  };
}

export const contactChangeService = createContactChangeService();
