import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { AppError } from '../../../lib/errors.js';
import { passwordResetCompleteSchema } from '../auth.schema.js';
import { createEmailOtpService } from '../emailOtp.service.js';
import { createOtpService } from '../otp.service.js';
import { createPasswordResetService } from '../passwordReset.service.js';

function createMockStores(driversList: Array<{ id: string; fullName: string; mobile: string; email: string | null; onboardingStatus?: 'draft' | 'pending_verification' | 'approved' | 'rejected' }>) {
  const phoneStore = new Map<string, any>();
  const emailStore = new Map<string, any>();

  const phoneKey = (mobile: string, purpose: string) => `${mobile}:${purpose}`;
  const emailKey = (email: string, purpose: string) => `${email}:${purpose}`;

  const prisma = {
    driverProfile: {
      async findUnique(args: { where: { mobile?: string; id?: string } }) {
        return (
          driversList.find(
            (d) =>
              (args.where.mobile && d.mobile === args.where.mobile) ||
              (args.where.id && d.id === args.where.id),
          ) ?? null
        );
      },
      async findFirst(args: { where: { email?: { equals: string } } }) {
        const target = args.where.email?.equals.toLowerCase();
        return driversList.find((d) => d.email?.toLowerCase() === target) ?? null;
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
  };

  return { prisma, phoneStore, emailStore };
}

const TEST_CONFIG = {
  hashSecret: 'test-reset-secret-value',
  otpLength: 6,
  otpExpirySeconds: 300,
  resendCooldownSeconds: 60,
  maxAttempts: 5,
  maxSendsPerHour: 5,
  proofTtlSeconds: 600,
};

describe('Forgot Password (Mobile & Email OTP)', () => {
  it('1, 6, 13 & 14. sends SMS recovery OTP, verifies, updates password via Supabase Admin, and blocks token reuse', async () => {
    const { prisma } = createMockStores([
      { id: 'driver-1', fullName: 'Ravi Kumar', mobile: '9876543210', email: 'ravi@example.com' },
    ]);
    let nowMs = 1_700_000_000_000;
    let smsSentTo: string | null = null;
    let updatedUserId: string | null = null;
    let updatedPassword: string | null = null;

    const otpService = createOtpService({
      prisma: prisma as never,
      sendOtp: async (mobile) => {
        smsSentTo = mobile;
        return { accepted: true, requestId: 'sms_reset_1' };
      },
      generateOtp: () => '246810',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });
    const emailOtpService = createEmailOtpService({
      prisma: prisma as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_1' }),
      generateOtp: () => '135790',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
      passwordResetTemplateId: 'reset_tpl_id',
    });

    const resetService = createPasswordResetService({
      prisma: prisma as never,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({ data: { user: { id: uid, email: 'ravi@example.com' } }, error: null }),
            updateUserById: async (uid, attrs) => {
              updatedUserId = uid;
              updatedPassword = attrs.password ?? null;
              return { data: { user: { id: uid } }, error: null };
            },
          },
        },
      },
      otpService,
      emailOtpService,
      now: () => new Date(nowMs),
      passwordResetEmailTemplateId: 'reset_tpl_id',
    });

    const sendRes = await resetService.sendResetOtp('mobile', '9876543210');
    assert.equal(sendRes.sent, true);
    assert.equal(smsSentTo, '9876543210');

    const verifyRes = await resetService.verifyResetOtp('mobile', '9876543210', '246810');
    assert.equal(verifyRes.verified, true);
    assert.ok(verifyRes.resetToken.length >= 32);

    const completeRes = await resetService.completePasswordReset(
      'mobile',
      '9876543210',
      verifyRes.resetToken,
      'NewPass@123',
    );
    assert.deepEqual(completeRes, { updated: true });
    assert.equal(updatedUserId, 'driver-1');
    assert.equal(updatedPassword, 'NewPass@123');

    // Reuse of already-consumed token must fail
    await assert.rejects(
      () => resetService.completePasswordReset('mobile', '9876543210', verifyRes.resetToken, 'Another@123'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });

  it('2. sends email recovery OTP using dedicated password reset template', async () => {
    const { prisma } = createMockStores([
      { id: 'driver-1', fullName: 'Ravi Kumar', mobile: '9876543210', email: 'ravi@example.com' },
    ]);
    let usedTemplateId: string | undefined;

    const otpService = createOtpService({
      prisma: prisma as never,
      sendOtp: async () => ({ accepted: true, requestId: 'sms_1' }),
      generateOtp: () => '111111',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });
    const emailOtpService = createEmailOtpService({
      prisma: prisma as never,
      sendEmailOtp: async (_email, _name, _otp, templateId) => {
        usedTemplateId = templateId;
        return { accepted: true, requestId: 'email_reset_1' };
      },
      generateOtp: () => '998877',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
      passwordResetTemplateId: 'happy_crew_password_reset_tpl',
    });

    const resetService = createPasswordResetService({
      prisma: prisma as never,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({ data: { user: { id: uid, email: 'ravi@example.com' } }, error: null }),
            updateUserById: async (uid) => ({ data: { user: { id: uid } }, error: null }),
          },
        },
      },
      otpService,
      emailOtpService,
      passwordResetEmailTemplateId: 'happy_crew_password_reset_tpl',
    });

    const res = await resetService.sendResetOtp('email', 'RAVI@example.com');
    assert.equal(res.sent, true);
    assert.equal(usedTemplateId, 'happy_crew_password_reset_tpl');
  });

  it('3, 4 & 5. rejects invalid mobile/email and returns generic response for unknown account', async () => {
    const { prisma } = createMockStores([]);
    let sendCount = 0;

    const otpService = createOtpService({
      prisma: prisma as never,
      sendOtp: async () => {
        sendCount += 1;
        return { accepted: true, requestId: 'x' };
      },
      config: TEST_CONFIG,
    });
    const emailOtpService = createEmailOtpService({
      prisma: prisma as never,
      sendEmailOtp: async () => {
        sendCount += 1;
        return { accepted: true, requestId: 'x' };
      },
      config: TEST_CONFIG,
      passwordResetTemplateId: 'reset_tpl',
    });
    const resetService = createPasswordResetService({
      prisma: prisma as never,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async () => ({ data: { user: null }, error: null }),
            updateUserById: async () => ({ data: { user: null }, error: null }),
          },
        },
      },
      otpService,
      emailOtpService,
      passwordResetEmailTemplateId: 'reset_tpl',
    });

    await assert.rejects(
      () => resetService.sendResetOtp('mobile', '12345'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MOBILE',
    );
    await assert.rejects(
      () => resetService.sendResetOtp('email', 'bad-email'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_EMAIL',
    );

    const unknownMobile = await resetService.sendResetOtp('mobile', '9999999999');
    const unknownEmail = await resetService.sendResetOtp('email', 'nobody@example.com');
    assert.equal(unknownMobile.sent, true);
    assert.equal(unknownEmail.sent, true);
    assert.equal(sendCount, 0);
  });

  it('7, 8, 9, 10, 11 & 12. enforces incorrect OTP, expiry, max attempts, resend cooldown, hourly limits, and proof expiration', async () => {
    const { prisma } = createMockStores([
      { id: 'driver-1', fullName: 'Ravi Kumar', mobile: '9876543210', email: null },
    ]);
    let nowMs = 1_700_000_000_000;
    const config = { ...TEST_CONFIG, maxAttempts: 2, maxSendsPerHour: 2 };

    const otpService = createOtpService({
      prisma: prisma as never,
      sendOtp: async () => ({ accepted: true, requestId: 'sms_1' }),
      generateOtp: () => '555666',
      now: () => new Date(nowMs),
      config,
    });
    const emailOtpService = createEmailOtpService({
      prisma: prisma as never,
      config,
      passwordResetTemplateId: 'reset_tpl',
    });
    const resetService = createPasswordResetService({
      prisma: prisma as never,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({ data: { user: { id: uid } }, error: null }),
            updateUserById: async (uid) => ({ data: { user: { id: uid } }, error: null }),
          },
        },
      },
      otpService,
      emailOtpService,
      now: () => new Date(nowMs),
      passwordResetEmailTemplateId: 'reset_tpl',
    });

    await resetService.sendResetOtp('mobile', '9876543210');

    // Resend within cooldown fails
    nowMs += 20_000;
    await assert.rejects(
      () => resetService.resendResetOtp('mobile', '9876543210'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_COOLDOWN_ACTIVE',
    );

    // Resend after cooldown succeeds; third send within hour hits rate limit
    nowMs += 45_000;
    await resetService.resendResetOtp('mobile', '9876543210');
    nowMs += 65_000;
    await assert.rejects(
      () => resetService.resendResetOtp('mobile', '9876543210'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_MAX_SENDS_EXCEEDED',
    );

    // Incorrect OTP & max attempts
    await assert.rejects(
      () => resetService.verifyResetOtp('mobile', '9876543210', '000000'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_INVALID',
    );
    await assert.rejects(
      () => resetService.verifyResetOtp('mobile', '9876543210', '000000'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_MAX_ATTEMPTS_EXCEEDED',
    );

    // Expired OTP
    nowMs += 3_700_000; // advance past 1-hour window
    await resetService.sendResetOtp('mobile', '9876543210');
    nowMs += 301_000;
    await assert.rejects(
      () => resetService.verifyResetOtp('mobile', '9876543210', '555666'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_EXPIRED',
    );

    // Proof expiration
    nowMs += 100_000;
    await resetService.sendResetOtp('mobile', '9876543210');
    const verified = await resetService.verifyResetOtp('mobile', '9876543210', '555666');
    nowMs += 601_000;
    await assert.rejects(
      () => resetService.completePasswordReset('mobile', '9876543210', verified.resetToken, 'Valid@123'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });

  it('15 & 17. rejects invalid password in schema and blocks cross-account reset attempts', async () => {
    const shortPass = passwordResetCompleteSchema.safeParse({
      channel: 'mobile',
      contact: '9876543210',
      resetToken: 'tok',
      newPassword: '123',
    });
    assert.equal(shortPass.success, false);

    const { prisma } = createMockStores([
      { id: 'driver-a', fullName: 'Driver A', mobile: '9876543210', email: null },
      { id: 'driver-b', fullName: 'Driver B', mobile: '9876543211', email: null },
    ]);
    const otpService = createOtpService({
      prisma: prisma as never,
      sendOtp: async () => ({ accepted: true, requestId: 'sms_1' }),
      generateOtp: () => '123123',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });
    const emailOtpService = createEmailOtpService({
      prisma: prisma as never,
      config: TEST_CONFIG,
      passwordResetTemplateId: 'reset_tpl',
    });
    const resetService = createPasswordResetService({
      prisma: prisma as never,
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: async (uid) => ({ data: { user: { id: uid } }, error: null }),
            updateUserById: async (uid) => ({ data: { user: { id: uid } }, error: null }),
          },
        },
      },
      otpService,
      emailOtpService,
      now: () => new Date(1_700_000_000_000),
      passwordResetEmailTemplateId: 'reset_tpl',
    });

    await resetService.sendResetOtp('mobile', '9876543210');
    const verifiedA = await resetService.verifyResetOtp('mobile', '9876543210', '123123');

    // Using driver A's reset token against driver B's mobile must fail
    await assert.rejects(
      () => resetService.completePasswordReset('mobile', '9876543211', verifiedA.resetToken, 'Valid@123'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });
});
