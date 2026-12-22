import { Prisma } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';

export type LogicalKycStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type AccountStatus = 'ACTIVE' | 'BLOCKED';

export interface VehicleReviewEntry {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED';
  reason?: string;
  reviewedAt?: string;
}

export interface CsRejectionDetails {
  blocked?: boolean;
  blockReason?: string;
  blockedAt?: string;
  blockedBy?: string;
  unblockedAt?: string;
  unblockedBy?: string;
  personal?: string;
  personalReviewedAt?: string;
  bank?: string;
  bankReviewedAt?: string;
  vehicle?: string;
  vehicles?: Record<string, VehicleReviewEntry>;
  [key: string]: unknown;
}

export interface CsReviewRow {
  driverId: string;
  rejectionReason: string;
  rejectionDetails: CsRejectionDetails;
}

export interface DriverStatusInput {
  id: string;
  onboardingStatus: string;
  isOnline: boolean;
  kyc: { verified: boolean; updatedAt: Date } | null;
  bank: { locked: boolean; updatedAt: Date } | null;
  vehicles: Array<{ id: string; updatedAt: Date }>;
  documents?: Array<{ field: string; verified: boolean }>;
}

export interface ComputedDriverKycState {
  accountStatus: AccountStatus;
  isBlocked: boolean;
  blockReason: string | null;
  blockedAt: string | null;
  blockedBy: string | null;
  personalStatus: LogicalKycStatus | null;
  personalReason: string | null;
  bankStatus: LogicalKycStatus | null;
  bankReason: string | null;
  vehicleStatus: LogicalKycStatus | null;
  vehicleStatuses: Record<string, { status: LogicalKycStatus; reason: string }>;
  canGoOnline: boolean;
  allKycApproved: boolean;
  rejectionReason: string | null;
  rejectionDetails: CsRejectionDetails;
}

const RESUBMIT_GRACE_MS = 3000;

export async function getCsReviewByDriverId(driverId: string): Promise<CsReviewRow> {
  try {
    const rows = await prisma.$queryRaw<
      Array<{
        driver_id: string;
        rejection_reason: string | null;
        rejection_details: unknown;
      }>
    >`SELECT driver_id, rejection_reason, rejection_details FROM cs_kyc_reviews WHERE driver_id = ${driverId} LIMIT 1`;

    const row = rows[0];
    const details =
      row?.rejection_details && typeof row.rejection_details === 'object' && !Array.isArray(row.rejection_details)
        ? (row.rejection_details as CsRejectionDetails)
        : {};

    return {
      driverId,
      rejectionReason: row?.rejection_reason ?? '',
      rejectionDetails: details,
    };
  } catch {
    return { driverId, rejectionReason: '', rejectionDetails: {} };
  }
}

export async function getCsReviewsByDriverIds(driverIds: string[]): Promise<Map<string, CsReviewRow>> {
  const map = new Map<string, CsReviewRow>();
  if (driverIds.length === 0) return map;

  try {
    const rows = await prisma.$queryRaw<
      Array<{
        driver_id: string;
        rejection_reason: string | null;
        rejection_details: unknown;
      }>
    >`SELECT driver_id, rejection_reason, rejection_details FROM cs_kyc_reviews WHERE driver_id IN (${Prisma.join(driverIds)})`;

    for (const row of rows) {
      const details =
        row.rejection_details &&
        typeof row.rejection_details === 'object' &&
        !Array.isArray(row.rejection_details)
          ? (row.rejection_details as CsRejectionDetails)
          : {};
      map.set(row.driver_id, {
        driverId: row.driver_id,
        rejectionReason: row.rejection_reason ?? '',
        rejectionDetails: details,
      });
    }
  } catch {
    // Non-fatal fallback
  }

  return map;
}

export async function updateCsReviewDetails(
  driverId: string,
  mutate: (current: CsRejectionDetails) => CsRejectionDetails,
): Promise<void> {
  try {
    const current = await getCsReviewByDriverId(driverId);
    const nextDetails = mutate({ ...(current.rejectionDetails ?? {}) });
    const combinedReason = (['personal', 'bank', 'vehicle'] as const)
      .filter((k) => typeof nextDetails[k] === 'string' && String(nextDetails[k]).trim().length > 0)
      .map((k) => `${k.toUpperCase()}: ${nextDetails[k]}`)
      .join(' | ');

    await prisma.$executeRaw`
      INSERT INTO cs_kyc_reviews (driver_id, rejection_reason, rejection_details, updated_at)
      VALUES (${driverId}, ${combinedReason || null}, ${JSON.stringify(nextDetails)}::jsonb, NOW())
      ON CONFLICT (driver_id) DO UPDATE SET
        rejection_reason = EXCLUDED.rejection_reason,
        rejection_details = EXCLUDED.rejection_details,
        updated_at = NOW()
    `;
  } catch {
    // Non-fatal if cs_kyc_reviews table is not initialized in a test env
  }
}

export function computeDriverKycState(
  driver: DriverStatusInput,
  review: CsReviewRow,
): ComputedDriverKycState {
  const details = review.rejectionDetails ?? {};
  const isBlocked = Boolean(details.blocked);
  const accountStatus: AccountStatus = isBlocked ? 'BLOCKED' : 'ACTIVE';

  const isRejectedState = driver.onboardingStatus === 'rejected';

  const personalReviewedAtMs = details.personalReviewedAt
    ? new Date(details.personalReviewedAt).getTime()
    : 0;
  const personalUpdatedAtMs = driver.kyc?.updatedAt ? new Date(driver.kyc.updatedAt).getTime() : 0;
  const personalResubmitted =
    personalReviewedAtMs > 0 && personalUpdatedAtMs > personalReviewedAtMs + RESUBMIT_GRACE_MS;

  const personalStatus: LogicalKycStatus | null = !driver.kyc
    ? null
    : personalResubmitted
      ? 'PENDING'
      : driver.kyc.verified
        ? 'APPROVED'
        : isRejectedState && (Boolean(details.personal) || (!details.bank && !details.vehicle))
          ? 'REJECTED'
          : 'PENDING';

  const bankReviewedAtMs = details.bankReviewedAt
    ? new Date(details.bankReviewedAt).getTime()
    : 0;
  const bankUpdatedAtMs = driver.bank?.updatedAt ? new Date(driver.bank.updatedAt).getTime() : 0;
  const bankResubmitted =
    bankReviewedAtMs > 0 && bankUpdatedAtMs > bankReviewedAtMs + RESUBMIT_GRACE_MS;

  const bankStatus: LogicalKycStatus | null = !driver.bank
    ? null
    : bankResubmitted
      ? 'PENDING'
      : driver.bank.locked
        ? 'APPROVED'
        : isRejectedState && (Boolean(details.bank) || (!details.personal && !details.vehicle))
          ? 'REJECTED'
          : 'PENDING';

  const rcVerified = Boolean(
    driver.documents?.some((d) => d.field === 'vehicle_rc' && d.verified),
  );
  const vehicleReviews = details.vehicles ?? {};
  const hasAnyPerVehicleReview = Object.keys(vehicleReviews).length > 0;
  const vehicleStatuses: Record<string, { status: LogicalKycStatus; reason: string }> = {};

  for (const v of driver.vehicles ?? []) {
    const rev = vehicleReviews[v.id];
    const vReviewedAtMs = rev?.reviewedAt ? new Date(rev.reviewedAt).getTime() : 0;
    const vUpdatedAtMs = v.updatedAt ? new Date(v.updatedAt).getTime() : 0;
    const vResubmitted = vReviewedAtMs > 0 && vUpdatedAtMs > vReviewedAtMs + RESUBMIT_GRACE_MS;

    let status: LogicalKycStatus = 'PENDING';
    if (vResubmitted) {
      status = 'PENDING';
    } else if (rev?.status === 'APPROVED' || rev?.status === 'REJECTED' || rev?.status === 'PENDING') {
      if (rev.status === 'REJECTED' && driver.onboardingStatus === 'pending_verification') {
        status = 'PENDING';
      } else {
        status = rev.status;
      }
    } else if (
      !hasAnyPerVehicleReview &&
      (driver.vehicles?.length ?? 0) === 1 &&
      (rcVerified || driver.onboardingStatus === 'approved')
    ) {
      status = 'APPROVED';
    }

    vehicleStatuses[v.id] = {
      status,
      reason: status === 'REJECTED' ? (rev?.reason ?? details.vehicle ?? '') : '',
    };
  }

  const vehicleStatusValues = Object.values(vehicleStatuses).map((v) => v.status);
  const vehicleStatus: LogicalKycStatus | null =
    vehicleStatusValues.length === 0
      ? null
      : vehicleStatusValues.some((s) => s === 'PENDING')
        ? 'PENDING'
        : vehicleStatusValues.some((s) => s === 'APPROVED')
          ? 'APPROVED'
          : 'REJECTED';

  const atLeastOneVehicleIsApproved = vehicleStatusValues.some((s) => s === 'APPROVED');
  const allKycApproved =
    personalStatus === 'APPROVED' &&
    bankStatus === 'APPROVED' &&
    atLeastOneVehicleIsApproved;

  const canGoOnline = accountStatus === 'ACTIVE' && allKycApproved;

  return {
    accountStatus,
    isBlocked,
    blockReason: isBlocked ? (details.blockReason?.trim() || 'Account blocked by administrator') : null,
    blockedAt: isBlocked ? (details.blockedAt ?? null) : null,
    blockedBy: isBlocked ? (details.blockedBy ?? null) : null,
    personalStatus,
    personalReason: personalStatus === 'REJECTED' ? (details.personal ?? review.rejectionReason ?? null) : null,
    bankStatus,
    bankReason: bankStatus === 'REJECTED' ? (details.bank ?? review.rejectionReason ?? null) : null,
    vehicleStatus,
    vehicleStatuses,
    canGoOnline,
    allKycApproved,
    rejectionReason: review.rejectionReason || null,
    rejectionDetails: details,
  };
}

export async function assertDriverNotBlocked(driverId: string): Promise<void> {
  const review = await getCsReviewByDriverId(driverId);
  if (review.rejectionDetails.blocked) {
    const reason = review.rejectionDetails.blockReason?.trim();
    throw new AppError(
      403,
      reason
        ? `Your account is blocked: ${reason}`
        : 'Your account is blocked by an administrator.',
      'ACCOUNT_BLOCKED',
    );
  }
}
