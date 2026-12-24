import type { PrismaClient } from '@prisma/client';
import {
  ACCOUNT_DELETED_MESSAGE,
  type DriverBlockStatus,
  formatBlockedMessage,
  getDriverBlockStatus as defaultGetDriverBlockStatus,
} from '../../lib/driverBlock.js';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';
import { supabaseAdmin as defaultSupabaseAdmin } from '../../lib/supabase.js';
import { normalizeIndianMobile } from './msg91.service.js';
import { otpService as defaultOtpService, type SendOtpResponse } from './otp.service.js';

export interface LoginOtpDeps {
  prisma: Pick<PrismaClient, 'driverProfile'>;
  supabaseAdmin: {
    auth: {
      admin: {
        getUserById: (uid: string) => Promise<{
          data: { user: { id: string; email?: string | null; banned_until?: string | null } | null };
          error: { message: string } | null;
        }>;
        generateLink: (params: { type: 'magiclink'; email: string }) => Promise<{
          data: { properties: { hashed_token?: string } | null } | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
  otpService: Pick<typeof defaultOtpService, 'sendLoginOtp' | 'resendLoginOtp' | 'verifyLoginOtp'>;
  getDriverBlockStatus: (driverId: string) => Promise<DriverBlockStatus>;
  now: () => Date;
}

export interface LoginOtpVerifyResponse {
  verified: true;
  tokenHash: string;
  verificationType: 'magiclink';
}

export function createLoginOtpService(overrides: Partial<LoginOtpDeps> = {}) {
  const deps: LoginOtpDeps = {
    prisma: overrides.prisma ?? defaultPrisma,
    supabaseAdmin: overrides.supabaseAdmin ?? (defaultSupabaseAdmin as unknown as LoginOtpDeps['supabaseAdmin']),
    otpService: overrides.otpService ?? defaultOtpService,
    getDriverBlockStatus: overrides.getDriverBlockStatus ?? defaultGetDriverBlockStatus,
    now: overrides.now ?? (() => new Date()),
  };

  async function findEligibleDriver(rawMobile: string): Promise<{
    id: string;
    mobile: string;
    email: string;
  }> {
    const mobile = normalizeIndianMobile(rawMobile);
    const driver = await deps.prisma.driverProfile.findUnique({
      where: { mobile },
      select: {
        id: true,
        email: true,
        onboardingStatus: true,
      },
    });

    if (!driver) {
      throw new AppError(
        404,
        'No driver account found for this mobile number. Please sign up first.',
        'DRIVER_NOT_FOUND',
      );
    }

    if (driver.onboardingStatus === 'rejected') {
      throw new AppError(
        403,
        'This driver account is not eligible to log in. Please contact support.',
        'ACCOUNT_NOT_ELIGIBLE',
      );
    }

    const blockStatus = await deps.getDriverBlockStatus(driver.id);
    if (blockStatus.isDeleted) {
      throw new AppError(403, ACCOUNT_DELETED_MESSAGE, 'ACCOUNT_DELETED');
    }
    if (blockStatus.isBlocked) {
      throw new AppError(403, formatBlockedMessage(blockStatus.blockReason), 'ACCOUNT_BLOCKED');
    }

    const { data, error } = await deps.supabaseAdmin.auth.admin.getUserById(driver.id);
    if (error || !data.user) {
      throw new AppError(
        403,
        'Driver authentication account is unavailable. Please contact support.',
        'AUTH_ACCOUNT_UNAVAILABLE',
      );
    }

    if (data.user.banned_until) {
      const bannedUntil = new Date(data.user.banned_until);
      if (!Number.isNaN(bannedUntil.getTime()) && bannedUntil.getTime() > deps.now().getTime()) {
        throw new AppError(
          403,
          'This driver account is currently suspended. Please contact support.',
          'ACCOUNT_SUSPENDED',
        );
      }
    }

    const authEmail = (data.user.email ?? driver.email ?? '').trim().toLowerCase();
    if (!authEmail) {
      throw new AppError(
        403,
        'Driver authentication account has no email configured.',
        'AUTH_ACCOUNT_UNAVAILABLE',
      );
    }

    return {
      id: driver.id,
      mobile,
      email: authEmail,
    };
  }

  async function sendLoginOtp(rawMobile: string): Promise<SendOtpResponse> {
    const driver = await findEligibleDriver(rawMobile);
    return deps.otpService.sendLoginOtp(driver.mobile);
  }

  async function resendLoginOtp(rawMobile: string): Promise<SendOtpResponse> {
    const driver = await findEligibleDriver(rawMobile);
    return deps.otpService.resendLoginOtp(driver.mobile);
  }

  async function verifyLoginOtp(rawMobile: string, otp: string): Promise<LoginOtpVerifyResponse> {
    const driver = await findEligibleDriver(rawMobile);
    await deps.otpService.verifyLoginOtp(driver.mobile, otp);

    const { data, error } = await deps.supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: driver.email,
    });

    const tokenHash = data?.properties?.hashed_token;
    if (error || !tokenHash) {
      throw new AppError(
        500,
        'Could not establish login session. Please try again.',
        'AUTH_SESSION_FAILED',
      );
    }

    return {
      verified: true,
      tokenHash,
      verificationType: 'magiclink',
    };
  }

  return {
    sendLoginOtp,
    resendLoginOtp,
    verifyLoginOtp,
  };
}

export const loginOtpService = createLoginOtpService();
