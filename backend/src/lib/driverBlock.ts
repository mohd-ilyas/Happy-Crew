import { prisma } from './prisma.js';

export interface DriverBlockStatus {
  isBlocked: boolean;
  blockReason: string;
  isDeleted?: boolean;
  deletedAt?: string | null;
}

export const ACCOUNT_DELETED_MESSAGE =
  'This account has been deleted. Please contact support.';

export async function getDriverBlockStatus(driverId: string): Promise<DriverBlockStatus> {
  const rows = await prisma
    .$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null }[]>(
      'SELECT rejection_details FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
      driverId,
    )
    .catch(() => []);

  const details = rows[0]?.rejection_details ?? {};
  const isBlocked = Boolean(details.blocked);
  const blockReason = typeof details.blockReason === 'string' ? details.blockReason.trim() : '';
  const isDeleted = Boolean(details.accountDeleted);
  const deletedAt = typeof details.deletedAt === 'string' ? details.deletedAt : null;

  return { isBlocked, blockReason, isDeleted, deletedAt };
}

export function formatBlockedMessage(blockReason: string): string {
  return blockReason
    ? `Your account has been blocked. Reason: ${blockReason}`
    : 'Your account has been blocked. Please contact support.';
}
