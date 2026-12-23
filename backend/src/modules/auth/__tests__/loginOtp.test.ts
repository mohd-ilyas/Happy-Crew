import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { AppError } from '../../../lib/errors.js';
import { createLoginOtpService } from '../loginOtp.service.js';
import { createOtpService } from '../otp.service.js';

interface StoredChallenge {
  id: string;
  mobile: string;
  purpose: 'signup' | 'login';
  otpHash: string;
  expiresAt: Date;
  lastSentAt: Date;
  sendCount: number;
  sendWindowStart: Date;
  attemptCount: number;
  status: 'pending' | 'verified' | 'consumed';
  msg91RequestId: string | null;
  verificationProofHash: string | null;
  verificationProofExpiresAt: Date | null;
  consumedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function createInMemoryChallengePrisma() {
  const store = new Map<string, StoredChallenge>();
  const key = (mobile: string, purpose: string) => `${mobile}:${purpose}`;

  return {
    store,
    phoneOtpChallenge: {
      async findUnique(args: { where: { mobile_purpose: { mobile: string; purpose: 'signup' | 'login' } } }) {
        const item = store.get(key(args.where.mobile_purpose.mobile, args.where.mobile_purpose.purpose));
        return item ? { ...item } : null;
      },
      async upsert(args: {
        where: { mobile_purpose: { mobile: string; purpose: 'signup' | 'login' } };
        create: Omit<StoredChallenge, 'id' | 'createdAt' | 'updatedAt'>;
        update: Partial<StoredChallenge>;
      }) {
        const k = key(args.where.mobile_purpose.mobile, args.where.mobile_purpose.purpose);
        const existing = store.get(k);
        const now = new Date();
        if (!existing) {
          const created: StoredChallenge = {
            id: crypto.randomUUID(),
            ...args.create,
            createdAt: now,
            updatedAt: now,
          };
          store.set(k, created);
          return { ...created };
        }
        const updated: StoredChallenge = { ...existing, ...args.update, updatedAt: now };
        store.set(k, updated);
        return { ...updated };
      },
      async update(args: { where: { id: string }; data: Record<string, unknown> }) {
        for (const [k, item] of store.entries()) {
          if (item.id === args.where.id) {
            const updated: StoredChallenge = {
              ...item,
              ...(args.data as Partial<StoredChallenge>),
              updatedAt: new Date(),
            };
            store.set(k, updated);
            return { ...updated };
          }
        }
        throw new Error('Record not found');
      },
      async updateMany(args: {
        where: {
          id?: string;
          status?: 'pending' | 'verified' | 'consumed';
          expiresAt?: { gt: Date };
          attemptCount?: { lt: number };
        };
        data: Partial<StoredChallenge>;
      }) {
        let count = 0;
        for (const [k, item] of store.entries()) {
          const w = args.where;
          if (w.id !== undefined && item.id !== w.id) continue;
          if (w.status !== undefined && item.status !== w.status) continue;
          if (w.expiresAt?.gt && !(item.expiresAt.getTime() > w.expiresAt.gt.getTime())) continue;
          if (w.attemptCount?.lt !== undefined && !(item.attemptCount < w.attemptCount.lt)) continue;
          store.set(k, { ...item, ...args.data, updatedAt: new Date() });
          count += 1;
        }
        return { count };
      },
    },
  };
}

const TEST_CONFIG = {
  hashSecret: 'test-login-otp-hmac-secret',
  otpLength: 6,
  otpExpirySeconds: 300,
  resendCooldownSeconds: 60,
  maxAttempts: 5,
  maxSendsPerHour: 5,
  proofTtlSeconds: 600,
};

describe('Mobile Number OTP Login', () => {
  it('1. does not send OTP when mobile number is not registered', async () => {
    let sendCalled = false;
    const db = createInMemoryChallengePrisma();
    const otpService = createOtpService({
      prisma: db as never,
      sendOtp: async () => {
        sendCalled = true;
        return { accepted: true, requestId: 'req_1' };
      },
      generateOtp: () => '123456',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    const loginOtpService = createLoginOtpService({
      prisma: {
        driverProfile: {
          findUnique: async () => null,
        } as never,
      },
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async () => ({ data: { user: null }, error: null }),
            generateLink: async () => ({ data: null, error: null }),
          },
        },
      },
      otpService,
    });

    await assert.rejects(
      () => loginOtpService.sendLoginOtp('9876543210'),
      (err: unknown) => err instanceof AppError && err.statusCode === 404 && err.code === 'DRIVER_NOT_FOUND',
    );
    assert.equal(sendCalled, false);
  });

  it('2. does not send OTP when driver onboardingStatus is rejected', async () => {
    let sendCalled = false;
    const db = createInMemoryChallengePrisma();
    const otpService = createOtpService({
      prisma: db as never,
      sendOtp: async () => {
        sendCalled = true;
        return { accepted: true, requestId: 'req_1' };
      },
      generateOtp: () => '123456',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    const loginOtpService = createLoginOtpService({
      prisma: {
        driverProfile: {
          findUnique: async () => ({
            id: 'driver-uuid-1',
            email: 'driver@example.com',
            onboardingStatus: 'rejected',
          }),
        } as never,
      },
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async () => ({
              data: { user: { id: 'driver-uuid-1', email: 'driver@example.com' } },
              error: null,
            }),
            generateLink: async () => ({ data: null, error: null }),
          },
        },
      },
      otpService,
    });

    await assert.rejects(
      () => loginOtpService.sendLoginOtp('9876543210'),
      (err: unknown) => err instanceof AppError && err.statusCode === 403 && err.code === 'ACCOUNT_NOT_ELIGIBLE',
    );
    assert.equal(sendCalled, false);
  });

  it('3. does not send OTP when Supabase Auth user is banned', async () => {
    let sendCalled = false;
    const db = createInMemoryChallengePrisma();
    const nowMs = 1_700_000_000_000;
    const otpService = createOtpService({
      prisma: db as never,
      sendOtp: async () => {
        sendCalled = true;
        return { accepted: true, requestId: 'req_1' };
      },
      generateOtp: () => '123456',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    const loginOtpService = createLoginOtpService({
      prisma: {
        driverProfile: {
          findUnique: async () => ({
            id: 'driver-uuid-1',
            email: 'driver@example.com',
            onboardingStatus: 'approved',
          }),
        } as never,
      },
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async () => ({
              data: {
                user: {
                  id: 'driver-uuid-1',
                  email: 'driver@example.com',
                  banned_until: new Date(nowMs + 3600_000).toISOString(),
                },
              },
              error: null,
            }),
            generateLink: async () => ({ data: null, error: null }),
          },
        },
      },
      otpService,
      now: () => new Date(nowMs),
    });

    await assert.rejects(
      () => loginOtpService.sendLoginOtp('9876543210'),
      (err: unknown) => err instanceof AppError && err.statusCode === 403 && err.code === 'ACCOUNT_SUSPENDED',
    );
    assert.equal(sendCalled, false);
  });

  it('4. sends, resends with cooldown, verifies, consumes OTP, and issues Supabase magiclink tokenHash', async () => {
    const db = createInMemoryChallengePrisma();
    let nowMs = 1_700_000_000_000;
    let seq = 654320;
    let generatedEmail: string | null = null;
    const observedPurposes: string[] = [];

    const otpService = createOtpService({
      prisma: db as never,
      sendOtp: async (_mobile, _otp, purpose) => {
        observedPurposes.push(purpose);
        return { accepted: true, requestId: 'req_login_1' };
      },
      generateOtp: () => String(++seq),
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    const loginOtpService = createLoginOtpService({
      prisma: {
        driverProfile: {
          findUnique: async () => ({
            id: 'driver-uuid-1',
            email: '9876543210@drivers.happycrew.in',
            onboardingStatus: 'pending_verification',
          }),
        } as never,
      },
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async () => ({
              data: {
                user: {
                  id: 'driver-uuid-1',
                  email: '9876543210@drivers.happycrew.in',
                },
              },
              error: null,
            }),
            generateLink: async ({ email }) => {
              generatedEmail = email;
              return {
                data: { properties: { hashed_token: 'supabase-magiclink-hashed-token' } },
                error: null,
              };
            },
          },
        },
      },
      otpService,
      now: () => new Date(nowMs),
    });

    const sendRes = await loginOtpService.sendLoginOtp('9876543210'); // OTP 654321
    assert.equal(sendRes.sent, true);
    assert.equal(sendRes.providerAccepted, true);
    assert.ok(db.store.get('9876543210:login'));

    // Resend within cooldown must fail
    nowMs += 20_000;
    await assert.rejects(
      () => loginOtpService.resendLoginOtp('9876543210'),
      (err: unknown) => err instanceof AppError && err.statusCode === 429 && err.code === 'OTP_COOLDOWN_ACTIVE',
    );

    // Resend after cooldown succeeds and invalidates 654321
    nowMs += 45_000;
    const resendRes = await loginOtpService.resendLoginOtp('9876543210'); // OTP 654322
    assert.equal(resendRes.sent, true);

    await assert.rejects(
      () => loginOtpService.verifyLoginOtp('9876543210', '654321'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_INVALID',
    );
    assert.equal(generatedEmail, null);

    // Verify with latest OTP 654322
    const verifyRes = await loginOtpService.verifyLoginOtp('9876543210', '654322');
    assert.deepEqual(observedPurposes, ['login', 'login']);
    assert.deepEqual(verifyRes, {
      verified: true,
      tokenHash: 'supabase-magiclink-hashed-token',
      verificationType: 'magiclink',
    });
    assert.equal(generatedEmail, '9876543210@drivers.happycrew.in');
    assert.equal(db.store.get('9876543210:login')?.status, 'consumed');

    // Reusing the same OTP must fail
    await assert.rejects(
      () => loginOtpService.verifyLoginOtp('9876543210', '654322'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_CHALLENGE_INVALID',
    );
  });

  it('5. supports mobile OTP login when DriverProfile.email is NULL', async () => {
    const db = createInMemoryChallengePrisma();
    let generatedEmail: string | null = null;

    const otpService = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_null_email' }),
      generateOtp: () => '112233',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    const loginOtpService = createLoginOtpService({
      prisma: {
        driverProfile: {
          findUnique: async () => ({
            id: 'driver-uuid-null-email',
            email: null,
            onboardingStatus: 'draft',
          }),
        } as never,
      },
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async () => ({
              data: {
                user: {
                  id: 'driver-uuid-null-email',
                  email: '9876543210@drivers.happycrew.in',
                },
              },
              error: null,
            }),
            generateLink: async ({ email }) => {
              generatedEmail = email;
              return {
                data: { properties: { hashed_token: 'null-email-magiclink-token' } },
                error: null,
              };
            },
          },
        },
      },
      otpService,
      now: () => new Date(1_700_000_000_000),
    });

    await loginOtpService.sendLoginOtp('9876543210');
    const verified = await loginOtpService.verifyLoginOtp('9876543210', '112233');
    assert.equal(verified.verified, true);
    assert.equal(verified.tokenHash, 'null-email-magiclink-token');
    assert.equal(generatedEmail, '9876543210@drivers.happycrew.in');
  });

  it('6. blocks mobile OTP login when driver is blocked in cs_kyc_reviews and returns reason', async () => {
    const db = createInMemoryChallengePrisma();
    const otpService = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_blocked' }),
      generateOtp: () => '112233',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    const loginOtpService = createLoginOtpService({
      prisma: {
        driverProfile: {
          findUnique: async () => ({
            id: 'driver-blocked-1',
            email: 'blocked@example.com',
            onboardingStatus: 'approved',
          }),
        } as never,
      },
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async () => ({
              data: { user: { id: 'driver-blocked-1', email: 'blocked@example.com' } },
              error: null,
            }),
            generateLink: async () => ({ data: null, error: null }),
          },
        },
      },
      getDriverBlockStatus: async () => ({
        isBlocked: true,
        blockReason: 'Fake RC document',
      }),
      otpService,
    });

    await assert.rejects(
      () => loginOtpService.sendLoginOtp('9876543210'),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 403 &&
        err.code === 'ACCOUNT_BLOCKED' &&
        err.message.includes('Fake RC document'),
    );
  });
});
