import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { AppError } from '../../../lib/errors.js';
import { createEmailOtpService } from '../../auth/emailOtp.service.js';
import { createOtpService } from '../../auth/otp.service.js';
import { createContactChangeService } from '../contactChange.service.js';

function createContactMockEnv(initialDrivers: Array<{ id: string; fullName: string; mobile: string; email: string | null }>) {
  const drivers = initialDrivers.map((d) => ({ ...d, mobileVerified: true, mobileVerifiedAt: new Date(), emailVerified: Boolean(d.email), emailVerifiedAt: d.email ? new Date() : null }));
  const phoneStore = new Map<string, any>();
  const emailStore = new Map<string, any>();

  const phoneKey = (mobile: string, purpose: string) => `${mobile}:${purpose}`;
  const emailKey = (email: string, purpose: string) => `${email}:${purpose}`;

  const prisma: any = {
    driverProfile: {
      async findUnique(args: { where: { id: string } }) {
        return drivers.find((d) => d.id === args.where.id) ?? null;
      },
      async findFirst(args: { where: { mobile?: string; email?: { equals: string }; id?: { not: string } } }) {
        return (
          drivers.find((d) => {
            if (args.where.id?.not && d.id === args.where.id.not) return false;
            if (args.where.mobile && d.mobile !== args.where.mobile) return false;
            if (args.where.email && d.email?.toLowerCase() !== args.where.email.equals.toLowerCase()) return false;
            return true;
          }) ?? null
        );
      },
      async update(args: { where: { id: string }; data: any }) {
        const idx = drivers.findIndex((d) => d.id === args.where.id);
        if (idx === -1) throw new Error('Not found');
        drivers[idx] = { ...drivers[idx], ...args.data };
        return drivers[idx];
      },
    },
    phoneOtpChallenge: {
      async findUnique(args: { where: { mobile_purpose: { mobile: string; purpose: string } } }) {
        return phoneStore.get(phoneKey(args.where.mobile_purpose.mobile, args.where.mobile_purpose.purpose)) ?? null;
      },
      async upsert(args: { where: { mobile_purpose: { mobile: string; purpose: string } }; create: any; update: any }) {
        const k = phoneKey(args.where.mobile_purpose.mobile, args.where.mobile_purpose.purpose);
        const existing = phoneStore.get(k);
        const row = existing
          ? { ...existing, ...args.update, updatedAt: new Date() }
          : { id: crypto.randomUUID(), ...args.create, createdAt: new Date(), updatedAt: new Date() };
        phoneStore.set(k, row);
        return row;
      },
      async update(args: { where: { id: string }; data: any }) {
        for (const [k, v] of phoneStore.entries()) {
          if (v.id === args.where.id) {
            const row = { ...v, ...args.data };
            phoneStore.set(k, row);
            return row;
          }
        }
        throw new Error('Not found');
      },
      async updateMany(args: { where: any; data: any }) {
        let count = 0;
        for (const [k, item] of phoneStore.entries()) {
          const w = args.where;
          if (w.id !== undefined && item.id !== w.id) continue;
          if (w.mobile !== undefined && item.mobile !== w.mobile) continue;
          if (w.purpose !== undefined && item.purpose !== w.purpose) continue;
          if (w.driverId !== undefined && item.driverId !== w.driverId) continue;
          if (w.status !== undefined && item.status !== w.status) continue;
          if (w.verificationProofHash !== undefined && item.verificationProofHash !== w.verificationProofHash) continue;
          if (w.consumedAt === null && item.consumedAt !== null) continue;
          if (w.expiresAt?.gt && !(item.expiresAt.getTime() > w.expiresAt.gt.getTime())) continue;
          if (w.verificationProofExpiresAt?.gt && !(item.verificationProofExpiresAt && item.verificationProofExpiresAt.getTime() > w.verificationProofExpiresAt.gt.getTime())) continue;
          if (w.attemptCount?.lt !== undefined && !(item.attemptCount < w.attemptCount.lt)) continue;
          phoneStore.set(k, { ...item, ...args.data });
          count += 1;
        }
        return { count };
      },
    },
    emailOtpChallenge: {
      async findUnique(args: { where: { email_purpose: { email: string; purpose: string } } }) {
        return emailStore.get(emailKey(args.where.email_purpose.email, args.where.email_purpose.purpose)) ?? null;
      },
      async upsert(args: { where: { email_purpose: { email: string; purpose: string } }; create: any; update: any }) {
        const k = emailKey(args.where.email_purpose.email, args.where.email_purpose.purpose);
        const existing = emailStore.get(k);
        const row = existing
          ? { ...existing, ...args.update, updatedAt: new Date() }
          : { id: crypto.randomUUID(), ...args.create, createdAt: new Date(), updatedAt: new Date() };
        emailStore.set(k, row);
        return row;
      },
      async update(args: { where: { id: string }; data: any }) {
        for (const [k, v] of emailStore.entries()) {
          if (v.id === args.where.id) {
            const row = { ...v, ...args.data };
            emailStore.set(k, row);
            return row;
          }
        }
        throw new Error('Not found');
      },
      async updateMany(args: { where: any; data: any }) {
        let count = 0;
        for (const [k, item] of emailStore.entries()) {
          const w = args.where;
          if (w.id !== undefined && item.id !== w.id) continue;
          if (w.email !== undefined && item.email !== w.email) continue;
          if (w.purpose !== undefined && item.purpose !== w.purpose) continue;
          if (w.driverId !== undefined && item.driverId !== w.driverId) continue;
          if (w.status !== undefined && item.status !== w.status) continue;
          if (w.verificationProofHash !== undefined && item.verificationProofHash !== w.verificationProofHash) continue;
          if (w.consumedAt === null && item.consumedAt !== null) continue;
          if (w.expiresAt?.gt && !(item.expiresAt.getTime() > w.expiresAt.gt.getTime())) continue;
          if (w.verificationProofExpiresAt?.gt && !(item.verificationProofExpiresAt && item.verificationProofExpiresAt.getTime() > w.verificationProofExpiresAt.gt.getTime())) continue;
          if (w.attemptCount?.lt !== undefined && !(item.attemptCount < w.attemptCount.lt)) continue;
          emailStore.set(k, { ...item, ...args.data });
          count += 1;
        }
        return { count };
      },
    },
    async $transaction(fn: (tx: any) => Promise<any>) {
      return fn(prisma);
    },
  };

  return { prisma, drivers };
}

const TEST_CONFIG = {
  hashSecret: 'test-contact-change-secret',
  otpLength: 6,
  otpExpirySeconds: 300,
  resendCooldownSeconds: 60,
  maxAttempts: 5,
  maxSendsPerHour: 5,
  proofTtlSeconds: 600,
};

describe('Secure Mobile & Email Contact Change', () => {
  it('18, 20 & 28. sends OTP to NEW mobile, verifies, updates profile & Supabase metadata, and blocks token reuse', async () => {
    const { prisma, drivers } = createContactMockEnv([
      { id: 'driver-1', fullName: 'Ravi Kumar', mobile: '9876543210', email: 'ravi@example.com' },
    ]);
    let smsTarget: string | null = null;
    let authMetadataUpdated: Record<string, unknown> | null = null;

    const otpService = createOtpService({
      prisma,
      sendOtp: async (mobile) => {
        smsTarget = mobile;
        return { accepted: true, requestId: 'sms_chg_1' };
      },
      generateOtp: () => '334455',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });
    const emailOtpService = createEmailOtpService({ prisma, config: TEST_CONFIG });

    const service = createContactChangeService({
      prisma,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({
              data: { user: { id: uid, email: 'ravi@example.com', user_metadata: { full_name: 'Ravi Kumar' } } },
              error: null,
            }),
            updateUserById: async (uid, attrs) => {
              authMetadataUpdated = attrs.user_metadata ?? null;
              return { data: { user: { id: uid } }, error: null };
            },
          },
        },
      },
      otpService,
      emailOtpService,
    });

    await service.sendMobileChangeOtp('driver-1', '9876501234');
    assert.equal(smsTarget, '9876501234');

    const verified = await service.verifyMobileChangeOtp('driver-1', '9876501234', '334455');
    const confirmed = await service.confirmMobileChange('driver-1', '9876501234', verified.verificationToken);

    assert.equal(confirmed.mobile, '9876501234');
    assert.equal(confirmed.mobileVerified, true);
    assert.equal(drivers[0]!.mobile, '9876501234');
    assert.equal((authMetadataUpdated as any)?.mobile, '9876501234');

    // Old token reuse must fail
    await assert.rejects(
      () => service.confirmMobileChange('driver-1', '9876501234', verified.verificationToken),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });

  it('19 & 20. sends OTP to NEW email, verifies, updates profile & Supabase Auth email with confirmation', async () => {
    const { prisma, drivers } = createContactMockEnv([
      { id: 'driver-1', fullName: 'Ravi Kumar', mobile: '9876543210', email: null },
    ]);
    let emailTarget: string | null = null;
    let authEmailUpdated: { email?: string; email_confirm?: boolean } | null = null;

    const otpService = createOtpService({ prisma, config: TEST_CONFIG });
    const emailOtpService = createEmailOtpService({
      prisma,
      sendEmailOtp: async (email) => {
        emailTarget = email;
        return { accepted: true, requestId: 'email_chg_1' };
      },
      generateOtp: () => '778899',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    const service = createContactChangeService({
      prisma,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({
              data: { user: { id: uid, email: '9876543210@drivers.happycrew.in' } },
              error: null,
            }),
            updateUserById: async (uid, attrs) => {
              authEmailUpdated = { email: attrs.email, email_confirm: attrs.email_confirm };
              return { data: { user: { id: uid } }, error: null };
            },
          },
        },
      },
      otpService,
      emailOtpService,
    });

    await service.sendEmailChangeOtp('driver-1', '  New.Ravi@Gmail.com ');
    assert.equal(emailTarget, 'new.ravi@gmail.com');

    const verified = await service.verifyEmailChangeOtp('driver-1', 'new.ravi@gmail.com', '778899');
    const confirmed = await service.confirmEmailChange('driver-1', 'new.ravi@gmail.com', verified.verificationToken);

    assert.equal(confirmed.email, 'new.ravi@gmail.com');
    assert.equal(confirmed.emailVerified, true);
    assert.equal(drivers[0]!.email, 'new.ravi@gmail.com');
    assert.deepEqual(authEmailUpdated, { email: 'new.ravi@gmail.com', email_confirm: true });
  });

  it('21, 22, 23, 24 & 25. rejects incorrect OTP, expired proof, duplicate mobile/email, and cross-driver attempts', async () => {
    const { prisma } = createContactMockEnv([
      { id: 'driver-1', fullName: 'Driver 1', mobile: '9876543210', email: 'd1@example.com' },
      { id: 'driver-2', fullName: 'Driver 2', mobile: '9876543211', email: 'd2@example.com' },
    ]);
    let nowMs = 1_700_000_000_000;

    const otpService = createOtpService({
      prisma,
      sendOtp: async () => ({ accepted: true, requestId: 's1' }),
      generateOtp: () => '123456',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });
    const emailOtpService = createEmailOtpService({
      prisma,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'e1' }),
      generateOtp: () => '654321',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    const service = createContactChangeService({
      prisma,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({ data: { user: { id: uid, email: 'd1@example.com' } }, error: null }),
            updateUserById: async (uid) => ({ data: { user: { id: uid } }, error: null }),
          },
        },
      },
      otpService,
      emailOtpService,
    });

    // Duplicate mobile & email
    await assert.rejects(
      () => service.sendMobileChangeOtp('driver-1', '9876543211'),
      (err: unknown) => err instanceof AppError && err.statusCode === 409 && err.code === 'MOBILE_TAKEN',
    );
    await assert.rejects(
      () => service.sendEmailChangeOtp('driver-1', 'd2@example.com'),
      (err: unknown) => err instanceof AppError && err.statusCode === 409 && err.code === 'EMAIL_TAKEN',
    );

    // Incorrect OTP
    await service.sendMobileChangeOtp('driver-1', '9876500000');
    await assert.rejects(
      () => service.verifyMobileChangeOtp('driver-1', '9876500000', '000000'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_INVALID',
    );

    // Cross-driver attempt using driver-1's verification token as driver-2
    const verified = await service.verifyMobileChangeOtp('driver-1', '9876500000', '123456');
    await assert.rejects(
      () => service.confirmMobileChange('driver-2', '9876500000', verified.verificationToken),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MOBILE_VERIFICATION',
    );

    // Expired proof
    nowMs += 601_000;
    await assert.rejects(
      () => service.confirmMobileChange('driver-1', '9876500000', verified.verificationToken),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });

  it('29. aborts DB profile update if Supabase Auth update fails', async () => {
    const { prisma, drivers } = createContactMockEnv([
      { id: 'driver-1', fullName: 'Driver 1', mobile: '9876543210', email: 'd1@example.com' },
    ]);
    const otpService = createOtpService({ prisma, config: TEST_CONFIG });
    const emailOtpService = createEmailOtpService({
      prisma,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'e1' }),
      generateOtp: () => '112233',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    const service = createContactChangeService({
      prisma,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({ data: { user: { id: uid, email: 'd1@example.com' } }, error: null }),
            updateUserById: async () => ({ data: { user: null }, error: { message: 'Supabase unavailable' } }),
          },
        },
      },
      otpService,
      emailOtpService,
    });

    await service.sendEmailChangeOtp('driver-1', 'new@example.com');
    const verified = await service.verifyEmailChangeOtp('driver-1', 'new@example.com', '112233');

    await assert.rejects(
      () => service.confirmEmailChange('driver-1', 'new@example.com', verified.verificationToken),
      (err: unknown) => err instanceof AppError && err.statusCode === 502 && err.code === 'AUTH_UPDATE_FAILED',
    );
    assert.equal(drivers[0]!.email, 'd1@example.com');
  });
});
