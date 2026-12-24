import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from '../../../lib/errors.js';
import { createDeleteAccountService } from '../deleteAccount.service.js';

function createMockDeleteEnv() {
  const driverId = 'driver-uuid-123';
  const driverRecord = {
    id: driverId,
    crewId: 'CREW0001',
    fullName: 'Ravi Kumar',
    mobile: '9876543210',
    email: 'ravi@example.com',
    username: 'ravikumar',
    gender: 'male',
    dob: new Date('1995-05-10T00:00:00.000Z'),
    languages: ['English', 'Telugu'],
    referralCode: null,
    serviceOption: 'two_wheeler',
    serviceTier: null,
    onboardingStatus: 'approved',
    isOnline: true,
    kyc: { verified: true, kycStatus: 'approved' },
    bank: { locked: true, kycStatus: 'approved' },
    vehicles: [{ id: 'veh-1', rcNumber: 'TS09AB1234', kycStatus: 'approved' }],
    documents: [{ id: 'doc-1', field: 'aadhaar_front', fileName: 'aadhaar.jpg', mimeType: 'image/jpeg', verified: true, createdAt: new Date() }],
  };

  let reviewDetails: Record<string, unknown> = {};
  const deletedAccounts: Array<{ driverId: string; snapshot: string }> = [];
  const auditLogs: Array<{ action: string; section: string }> = [];
  const bannedUsers: Array<{ uid: string; ban_duration?: string }> = [];

  interface MockPrisma {
    driverProfile: {
      findUnique: () => Promise<typeof driverRecord>;
      update: (args: { data: { isOnline?: boolean } }) => Promise<typeof driverRecord>;
    };
    $queryRawUnsafe: (query: string) => Promise<unknown[]>;
    $executeRawUnsafe: (query: string, ...params: unknown[]) => Promise<number>;
    $transaction: <T>(fn: (tx: MockPrisma) => Promise<T>) => Promise<T>;
  }

  const mockPrisma: MockPrisma = {
    driverProfile: {
      async findUnique() {
        return { ...driverRecord };
      },
      async update(args) {
        if (typeof args.data.isOnline === 'boolean') {
          driverRecord.isOnline = args.data.isOnline;
        }
        return driverRecord;
      },
    },
    async $queryRawUnsafe(query) {
      if (query.includes('cs_kyc_reviews')) {
        return Object.keys(reviewDetails).length > 0 ? [{ rejection_details: reviewDetails }] : [];
      }
      return [];
    },
    async $executeRawUnsafe(query, ...params) {
      if (query.includes('INSERT INTO public.deleted_accounts')) {
        deletedAccounts.push({
          driverId: String(params[1]),
          snapshot: String(params[12]),
        });
      } else if (query.includes('INSERT INTO public.cs_kyc_reviews')) {
        const patch = JSON.parse(String(params[1])) as Record<string, unknown>;
        reviewDetails = { ...reviewDetails, ...patch };
      } else if (query.includes('INSERT INTO public.cs_kyc_audit_logs')) {
        auditLogs.push({ section: 'ACCOUNT', action: 'DELETED' });
      }
      return 1;
    },
    async $transaction(fn) {
      return fn(mockPrisma);
    },
  };

  const service = createDeleteAccountService({
    prisma: mockPrisma as never,
    supabaseAdmin: {
      auth: {
        admin: {
          async getUserById() {
            return { data: { user: { id: driverId, email: 'ravi@example.com' } }, error: null };
          },
          async updateUserById(uid, attrs) {
            bannedUsers.push({ uid, ...attrs });
            return { data: { user: { id: uid } }, error: null };
          },
        },
      },
    },
    verifyPassword: async (_email, password) => password === 'Secret@123',
    ensureDeletedAccountsTable: async () => {},
    now: () => new Date('2026-12-24T12:00:00.000Z'),
  });

  return {
    driverId,
    driverRecord,
    deletedAccounts,
    auditLogs,
    bannedUsers,
    getReviewDetails: () => reviewDetails,
    service,
  };
}

describe('Delete Account Service (Non-Destructive Archival)', () => {
  it('1. rejects empty password without mutating driver or banning user', async () => {
    const env = createMockDeleteEnv();
    await assert.rejects(
      () => env.service.deleteDriverAccount(env.driverId, '   '),
      (err: unknown) => err instanceof AppError && err.code === 'PASSWORD_REQUIRED' && err.statusCode === 400,
    );
    assert.equal(env.driverRecord.isOnline, true);
    assert.equal(env.deletedAccounts.length, 0);
    assert.equal(env.bannedUsers.length, 0);
  });

  it('2. rejects incorrect password without archiving or logging out account', async () => {
    const env = createMockDeleteEnv();
    await assert.rejects(
      () => env.service.deleteDriverAccount(env.driverId, 'WrongPass'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_PASSWORD' && err.statusCode === 401,
    );
    assert.equal(env.driverRecord.isOnline, true);
    assert.equal(env.deletedAccounts.length, 0);
    assert.equal(env.bannedUsers.length, 0);
  });

  it('3. verifies password, preserves all driver/KYC/vehicle data, archives deleted account, and bans Auth user', async () => {
    const env = createMockDeleteEnv();
    const res = await env.service.deleteDriverAccount(env.driverId, 'Secret@123');

    assert.equal(res.deleted, true);
    assert.equal(res.dataRetained, true);
    assert.equal(res.pendingWalletCleared, 0);
    assert.equal(env.driverRecord.isOnline, false);
    assert.equal(env.driverRecord.vehicles.length, 1);
    assert.equal(env.driverRecord.documents.length, 1);
    assert.equal(env.deletedAccounts.length, 1);
    assert.equal(env.getReviewDetails().accountDeleted, true);
    assert.equal(env.auditLogs.length, 1);
    assert.equal(env.bannedUsers[0]?.uid, env.driverId);
    assert.equal(env.bannedUsers[0]?.ban_duration, '876000h');

    const firstDeleted = env.deletedAccounts[0];
    assert.ok(firstDeleted);
    const snapshot = JSON.parse(firstDeleted.snapshot) as Record<string, unknown>;
    assert.equal(snapshot.rideHistoryRetained, true);
    assert.equal(snapshot.vehiclesRetained, true);
    assert.equal(snapshot.pendingWalletCleared, 0);
  });

  it('4. rejects deleting an already-deleted account', async () => {
    const env = createMockDeleteEnv();
    await env.service.deleteDriverAccount(env.driverId, 'Secret@123');

    await assert.rejects(
      () => env.service.deleteDriverAccount(env.driverId, 'Secret@123'),
      (err: unknown) => err instanceof AppError && err.code === 'ACCOUNT_DELETED' && err.statusCode === 403,
    );
  });
});
