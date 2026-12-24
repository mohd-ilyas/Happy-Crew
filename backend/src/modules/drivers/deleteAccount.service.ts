import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ACCOUNT_DELETED_MESSAGE } from '../../lib/driverBlock.js';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';
import { supabaseAdmin as defaultSupabaseAdmin } from '../../lib/supabase.js';

export interface DeleteAccountResult {
  deleted: true;
  deletedAt: string;
  dataRetained: true;
  pendingWalletCleared: number;
}

export interface DeleteAccountDeps {
  prisma: typeof defaultPrisma;
  supabaseAdmin: {
    auth: {
      admin: {
        getUserById: (uid: string) => Promise<{
          data: { user: { id: string; email?: string | null } | null };
          error: { message: string } | null;
        }>;
        updateUserById: (
          uid: string,
          attributes: { ban_duration?: string },
        ) => Promise<{
          data: { user: { id: string } | null };
          error: { message: string } | null;
        }>;
      };
    };
  };
  verifyPassword: (email: string, password: string) => Promise<boolean>;
  ensureDeletedAccountsTable: () => Promise<void>;
  now: () => Date;
}

async function defaultVerifyPassword(email: string, password: string): Promise<boolean> {
  const baseUrl = env.SUPABASE_URL.replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  }).catch(() => null);

  if (!response) {
    throw new AppError(
      502,
      'Unable to verify password with authentication service. Please try again.',
      'AUTH_VERIFICATION_FAILED',
    );
  }

  return response.ok;
}

async function defaultEnsureDeletedAccountsTable(prismaClient: typeof defaultPrisma): Promise<void> {
  await prismaClient.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.deleted_accounts (
      id TEXT PRIMARY KEY,
      driver_id TEXT NOT NULL UNIQUE,
      crew_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      email TEXT,
      username TEXT NOT NULL,
      onboarding_status TEXT NOT NULL,
      personal_status TEXT,
      bank_status TEXT,
      vehicles_count INTEGER DEFAULT 0,
      pending_wallet_cleared NUMERIC DEFAULT 0,
      account_snapshot JSONB DEFAULT '{}'::jsonb,
      deleted_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

export function createDeleteAccountService(overrides: Partial<DeleteAccountDeps> = {}) {
  const prismaClient = overrides.prisma ?? defaultPrisma;
  const deps: DeleteAccountDeps = {
    prisma: prismaClient,
    supabaseAdmin:
      overrides.supabaseAdmin ??
      (defaultSupabaseAdmin as unknown as DeleteAccountDeps['supabaseAdmin']),
    verifyPassword: overrides.verifyPassword ?? defaultVerifyPassword,
    ensureDeletedAccountsTable:
      overrides.ensureDeletedAccountsTable ?? (() => defaultEnsureDeletedAccountsTable(prismaClient)),
    now: overrides.now ?? (() => new Date()),
  };

  async function deleteDriverAccount(
    driverId: string,
    rawPassword: string,
  ): Promise<DeleteAccountResult> {
    const password = rawPassword;
    if (!password || !password.trim()) {
      throw new AppError(400, 'Password is required to delete your account.', 'PASSWORD_REQUIRED');
    }

    const [driver, reviewRows] = await Promise.all([
      deps.prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: {
          kyc: true,
          bank: true,
          vehicles: { orderBy: [{ vehicleNumber: 'asc' }, { createdAt: 'asc' }] },
          documents: {
            select: {
              id: true,
              field: true,
              fileName: true,
              mimeType: true,
              verified: true,
              createdAt: true,
            },
          },
        },
      }),
      deps.prisma
        .$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null }[]>(
          'SELECT rejection_details FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
          driverId,
        )
        .catch(() => []),
    ]);

    if (!driver) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    const existingDetails = reviewRows[0]?.rejection_details ?? {};
    if (existingDetails.accountDeleted) {
      throw new AppError(403, ACCOUNT_DELETED_MESSAGE, 'ACCOUNT_DELETED');
    }

    const { data: authData, error: authError } =
      await deps.supabaseAdmin.auth.admin.getUserById(driverId);
    const authEmail =
      (!authError && authData?.user?.email ? authData.user.email : null) ??
      driver.email ??
      `${driver.mobile}@drivers.happycrew.in`;

    const passwordValid = await deps.verifyPassword(authEmail, password);
    if (!passwordValid) {
      throw new AppError(401, 'Incorrect password. Please try again.', 'INVALID_PASSWORD');
    }

    await deps.ensureDeletedAccountsTable();

    const deletedAt = deps.now();
    const deletedAtIso = deletedAt.toISOString();
    const archiveId = `${deletedAt.getTime()}-${crypto.randomUUID().slice(0, 8)}`;
    const pendingWalletCleared = 0;

    const personalStatus = !driver.kyc
      ? null
      : driver.kyc.verified || driver.kyc.kycStatus === 'approved'
        ? 'APPROVED'
        : driver.kyc.kycStatus === 'rejected'
          ? 'REJECTED'
          : 'PENDING';
    const bankStatus = !driver.bank
      ? null
      : driver.bank.kycStatus === 'approved' || driver.bank.locked
        ? 'APPROVED'
        : driver.bank.kycStatus === 'rejected'
          ? 'REJECTED'
          : 'PENDING';

    const snapshot = {
      crewId: driver.crewId ?? driver.id,
      fullName: driver.fullName,
      mobile: driver.mobile,
      email: driver.email,
      username: driver.username,
      gender: driver.gender,
      dob: driver.dob ? driver.dob.toISOString() : null,
      languages: driver.languages,
      referralCode: driver.referralCode,
      serviceOption: driver.serviceOption,
      serviceTier: driver.serviceTier,
      onboardingStatus: driver.onboardingStatus,
      personalStatus,
      bankStatus,
      vehiclesCount: driver.vehicles.length,
      pendingWalletCleared,
      rideHistoryRetained: true,
      vehiclesRetained: true,
      deletedAt: deletedAtIso,
    };

    const reviewDeletePatch = JSON.stringify({
      accountDeleted: true,
      deletedAt: deletedAtIso,
      pendingWalletCleared,
    });

    await deps.prisma.$transaction(async (tx) => {
      // Preserve all profile, KYC, bank, vehicle, and document records; only mark offline.
      await tx.driverProfile.update({
        where: { id: driverId },
        data: { isOnline: false },
      });

      await tx.$executeRawUnsafe(
        `INSERT INTO public.deleted_accounts (
           id, driver_id, crew_id, full_name, mobile, email, username,
           onboarding_status, personal_status, bank_status, vehicles_count,
           pending_wallet_cleared, account_snapshot, deleted_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14::timestamptz)
         ON CONFLICT (driver_id) DO UPDATE SET
           crew_id = EXCLUDED.crew_id,
           full_name = EXCLUDED.full_name,
           mobile = EXCLUDED.mobile,
           email = EXCLUDED.email,
           username = EXCLUDED.username,
           onboarding_status = EXCLUDED.onboarding_status,
           personal_status = EXCLUDED.personal_status,
           bank_status = EXCLUDED.bank_status,
           vehicles_count = EXCLUDED.vehicles_count,
           pending_wallet_cleared = EXCLUDED.pending_wallet_cleared,
           account_snapshot = EXCLUDED.account_snapshot,
           deleted_at = EXCLUDED.deleted_at`,
        archiveId,
        driverId,
        driver.crewId ?? driverId,
        driver.fullName,
        driver.mobile,
        driver.email ?? null,
        driver.username,
        driver.onboardingStatus,
        personalStatus,
        bankStatus,
        driver.vehicles.length,
        pendingWalletCleared,
        JSON.stringify(snapshot),
        deletedAtIso,
      );

      await tx.$executeRawUnsafe(
        `INSERT INTO public.cs_kyc_reviews (driver_id, rejection_reason, rejection_details, updated_at)
         VALUES ($1, NULL, $2::jsonb, NOW())
         ON CONFLICT (driver_id) DO UPDATE
         SET rejection_details = COALESCE(public.cs_kyc_reviews.rejection_details, '{}'::jsonb) || $2::jsonb,
             updated_at = NOW()`,
        driverId,
        reviewDeletePatch,
      );

      await tx.$executeRawUnsafe(
        `INSERT INTO public.cs_kyc_audit_logs (
           id, driver_id, crew_id, full_name, section, action, reason, created_at
         )
         VALUES ($1, $2, $3, $4, 'ACCOUNT', 'DELETED', $5, NOW())`,
        `${deletedAt.getTime()}-${crypto.randomUUID().slice(0, 8)}`,
        driverId,
        driver.crewId ?? driverId,
        driver.fullName.toUpperCase(),
        'Deleted by crew member (ride history & vehicle data retained; pending wallet balance cleared)',
      );
    });

    // Ban Supabase Auth user rather than hard-deleting so foreign keys & data stay intact while preventing logins.
    const { error: banError } = await deps.supabaseAdmin.auth.admin.updateUserById(driverId, {
      ban_duration: '876000h',
    });
    if (banError) {
      console.error('[DeleteAccount] Failed to ban Supabase Auth user', banError.message);
    }

    return {
      deleted: true,
      deletedAt: deletedAtIso,
      dataRetained: true,
      pendingWalletCleared,
    };
  }

  return { deleteDriverAccount };
}

export const deleteAccountService = createDeleteAccountService();
