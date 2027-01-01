import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { env } from '../../../config/env.js';
import { AppError } from '../../../lib/errors.js';
import { registerSchema } from '../auth.schema.js';
import { updateProfileSchema } from '../../drivers/driver.schema.js';
import {
  formatIndianMobileWithCountryCode,
  normalizeIndianMobile,
  sendOtpViaMsg91Flow,
} from '../msg91.service.js';
import { createOtpService } from '../otp.service.js';

interface StoredChallenge {
  id: string;
  mobile: string;
  purpose: 'signup';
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

  const phoneOtpChallenge = {
    async findUnique(args: { where: { mobile_purpose: { mobile: string; purpose: 'signup' } } }) {
      const item = store.get(key(args.where.mobile_purpose.mobile, args.where.mobile_purpose.purpose));
      return item ? { ...item } : null;
    },

    async upsert(args: {
      where: { mobile_purpose: { mobile: string; purpose: 'signup' } };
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
        mobile?: string;
        purpose?: 'signup';
        status?: 'pending' | 'verified' | 'consumed';
        verificationProofHash?: string;
        consumedAt?: null;
        expiresAt?: { gt: Date };
        verificationProofExpiresAt?: { gt: Date };
        attemptCount?: { lt: number };
      };
      data: Partial<StoredChallenge>;
    }) {
      let count = 0;
      for (const [k, item] of store.entries()) {
        const w = args.where;
        if (w.id !== undefined && item.id !== w.id) continue;
        if (w.mobile !== undefined && item.mobile !== w.mobile) continue;
        if (w.purpose !== undefined && item.purpose !== w.purpose) continue;
        if (w.status !== undefined && item.status !== w.status) continue;
        if (w.verificationProofHash !== undefined && item.verificationProofHash !== w.verificationProofHash) continue;
        if (w.consumedAt === null && item.consumedAt !== null) continue;
        if (w.expiresAt?.gt && !(item.expiresAt.getTime() > w.expiresAt.gt.getTime())) continue;
        if (
          w.verificationProofExpiresAt?.gt &&
          !(
            item.verificationProofExpiresAt &&
            item.verificationProofExpiresAt.getTime() > w.verificationProofExpiresAt.gt.getTime()
          )
        ) {
          continue;
        }
        if (w.attemptCount?.lt !== undefined && !(item.attemptCount < w.attemptCount.lt)) continue;

        store.set(k, { ...item, ...args.data, updatedAt: new Date() });
        count += 1;
      }
      return { count };
    },
  };

  return { phoneOtpChallenge, store };
}

const TEST_CONFIG = {
  hashSecret: 'test-otp-hmac-secret-value',
  otpLength: 6,
  otpExpirySeconds: 300,
  resendCooldownSeconds: 60,
  maxAttempts: 5,
  maxSendsPerHour: 5,
  proofTtlSeconds: 600,
};

describe('MSG91 Flow API & OTP Verification', () => {
  it('1. validates and normalizes valid Indian mobile numbers', () => {
    assert.equal(normalizeIndianMobile('9876543210'), '9876543210');
    assert.equal(normalizeIndianMobile('+91 9876543210'), '9876543210');
    assert.equal(formatIndianMobileWithCountryCode('9876543210'), '919876543210');
  });

  it('2. rejects invalid mobile numbers', () => {
    assert.throws(() => normalizeIndianMobile('1234567890'), (err: unknown) => {
      return err instanceof AppError && err.statusCode === 400 && err.code === 'INVALID_MOBILE';
    });
    assert.throws(() => normalizeIndianMobile('98765'), (err: unknown) => {
      return err instanceof AppError && err.statusCode === 400;
    });
  });

  it('3. fails with 503 when MSG91 is not configured', async () => {
    await assert.rejects(
      () =>
        sendOtpViaMsg91Flow('9876543210', '583921', {
          authKey: '',
          templateId: '6a65de0eb728f5b3190142a2',
          timeoutMs: 5000,
        }),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 503 &&
        err.code === 'OTP_PROVIDER_NOT_CONFIGURED',
    );
  });

  it('4. rejects when MSG91 API returns an error or non-success type', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ type: 'error', message: 'Invalid template' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    await assert.rejects(
      () =>
        sendOtpViaMsg91Flow(
          '9876543210',
          '583921',
          { authKey: 'test-key', templateId: '6a65de0eb728f5b3190142a2', timeoutMs: 5000 },
          mockFetch,
        ),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 502 && err.code === 'OTP_PROVIDER_REJECTED',
    );
  });

  it('5. handles MSG91 network timeout with 504', async () => {
    const mockFetch: typeof fetch = async (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });

    await assert.rejects(
      () =>
        sendOtpViaMsg91Flow(
          '9876543210',
          '583921',
          { authKey: 'test-key', templateId: '6a65de0eb728f5b3190142a2', timeoutMs: 15 },
          mockFetch,
        ),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 504 && err.code === 'OTP_PROVIDER_TIMEOUT',
    );
  });

  it('6. returns accepted and captures requestId on successful MSG91 Flow response', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    const mockFetch: typeof fetch = async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ type: 'success', message: 'req_123456' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const result = await sendOtpViaMsg91Flow(
      '9876543210',
      '583921',
      { authKey: 'test-key', templateId: '6b2657acc7c3f69e880e7642', timeoutMs: 5000 },
      mockFetch,
    );

    assert.deepEqual(result, { accepted: true, requestId: 'req_123456' });
    assert.deepEqual(capturedBody, {
      template_id: '6b2657acc7c3f69e880e7642',
      short_url: '0',
      realTimeResponse: '1',
      recipients: [{ mobiles: '919876543210', num: '583921' }],
    });
  });

  it('6b. uses the unified Happy_CREW template and num variable for both signup and login', async () => {
    const capturedBodies: Record<string, unknown>[] = [];
    const mockFetch: typeof fetch = async (_url, init) => {
      capturedBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return new Response(JSON.stringify({ type: 'success', message: 'req_unified' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const db = createInMemoryChallengePrisma();
    const service = createOtpService({
      prisma: db as never,
      sendOtp: (mobile, otp) =>
        sendOtpViaMsg91Flow(
          mobile,
          otp,
          {
            authKey: 'test-key',
            templateId: env.MSG91_FLOW_TEMPLATE_ID,
            timeoutMs: 5000,
          },
          mockFetch,
        ),
      generateOtp: () => '445566',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await service.sendSignupOtp('9876543210');
    await service.sendLoginOtp('9876543210');

    assert.equal(capturedBodies.length, 2);
    for (const body of capturedBodies) {
      assert.deepEqual(body, {
        template_id: env.MSG91_FLOW_TEMPLATE_ID,
        short_url: '0',
        realTimeResponse: '1',
        recipients: [{ mobiles: '919876543210', num: '445566' }],
      });
    }
  });

  it('7. verifies correct OTP and returns single-use verification proof without storing raw OTP', async () => {
    const db = createInMemoryChallengePrisma();
    let nowMs = 1_700_000_000_000;
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_ok' }),
      generateOtp: () => '583921',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    const sent = await service.sendSignupOtp('9876543210');
    assert.equal(sent.sent, true);
    assert.equal(sent.providerAccepted, true);

    const stored = db.store.get('9876543210:signup');
    assert.ok(stored);
    assert.notEqual(stored.otpHash, '583921');

    nowMs += 5_000;
    const verified = await service.verifySignupOtp('9876543210', '583921');
    assert.equal(verified.verified, true);
    assert.ok(verified.verificationToken.length >= 32);
  });

  it('8. rejects incorrect OTP and increments attemptCount', async () => {
    const db = createInMemoryChallengePrisma();
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_1' }),
      generateOtp: () => '583921',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await service.sendSignupOtp('9876543210');
    await assert.rejects(
      () => service.verifySignupOtp('9876543210', '000000'),
      (err: unknown) => err instanceof AppError && err.statusCode === 400 && err.code === 'OTP_INVALID',
    );
    assert.equal(db.store.get('9876543210:signup')?.attemptCount, 1);
  });

  it('9. rejects expired OTP', async () => {
    const db = createInMemoryChallengePrisma();
    let nowMs = 1_700_000_000_000;
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_1' }),
      generateOtp: () => '583921',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    await service.sendSignupOtp('9876543210');
    nowMs += 301_000;

    await assert.rejects(
      () => service.verifySignupOtp('9876543210', '583921'),
      (err: unknown) => err instanceof AppError && err.statusCode === 400 && err.code === 'OTP_EXPIRED',
    );
  });

  it('10. enforces maximum verification attempts', async () => {
    const db = createInMemoryChallengePrisma();
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_1' }),
      generateOtp: () => '583921',
      now: () => new Date(1_700_000_000_000),
      config: { ...TEST_CONFIG, maxAttempts: 3 },
    });

    await service.sendSignupOtp('9876543210');
    await assert.rejects(() => service.verifySignupOtp('9876543210', '111111'));
    await assert.rejects(() => service.verifySignupOtp('9876543210', '222222'));
    await assert.rejects(
      () => service.verifySignupOtp('9876543210', '333333'),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 429 && err.code === 'OTP_MAX_ATTEMPTS_EXCEEDED',
    );
    await assert.rejects(
      () => service.verifySignupOtp('9876543210', '583921'),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 429 && err.code === 'OTP_MAX_ATTEMPTS_EXCEEDED',
    );
  });

  it('11. enforces resend cooldown', async () => {
    const db = createInMemoryChallengePrisma();
    let nowMs = 1_700_000_000_000;
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_1' }),
      generateOtp: () => '583921',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    await service.sendSignupOtp('9876543210');
    nowMs += 30_000;

    await assert.rejects(
      () => service.resendSignupOtp('9876543210'),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 429 && err.code === 'OTP_COOLDOWN_ACTIVE',
    );
  });

  it('12. enforces maximum resend count per hour and invalidates previous OTP', async () => {
    const db = createInMemoryChallengePrisma();
    let nowMs = 1_700_000_000_000;
    let seq = 100000;
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_seq' }),
      generateOtp: () => String(++seq),
      now: () => new Date(nowMs),
      config: { ...TEST_CONFIG, maxSendsPerHour: 3, resendCooldownSeconds: 60 },
    });

    await service.sendSignupOtp('9876543210'); // OTP 100001
    nowMs += 61_000;
    await service.resendSignupOtp('9876543210'); // OTP 100002
    nowMs += 61_000;
    await service.resendSignupOtp('9876543210'); // OTP 100003
    nowMs += 61_000;

    await assert.rejects(
      () => service.resendSignupOtp('9876543210'),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 429 && err.code === 'OTP_MAX_SENDS_EXCEEDED',
    );

    // Previous OTP 100001 must not verify
    await assert.rejects(
      () => service.verifySignupOtp('9876543210', '100001'),
      (err: unknown) => err instanceof AppError && err.code === 'OTP_INVALID',
    );
    // Latest OTP 100003 verifies
    const verified = await service.verifySignupOtp('9876543210', '100003');
    assert.equal(verified.verified, true);
  });

  it('13. registration schema rejects requests without mobileVerificationToken and accepts empty/null email', () => {
    const missingToken = registerSchema.safeParse({
      fullName: 'Ravi Kumar',
      mobile: '9876543210',
      username: 'ravikumar',
      password: 'Password123',
      dob: '01/01/1995',
      gender: 'male',
      languages: ['English'],
    });
    assert.equal(missingToken.success, false);

    const noEmail = registerSchema.safeParse({
      fullName: 'Ravi Kumar',
      mobile: '9876543210',
      mobileVerificationToken: 'proof-token',
      email: '',
      username: 'ravikumar',
      password: 'Password123',
      dob: '01/01/1995',
      gender: 'male',
      languages: ['English'],
    });
    assert.equal(noEmail.success, true);

    const nullProfileEmail = updateProfileSchema.safeParse({ email: null });
    assert.equal(nullProfileEmail.success, true);
  });

  it('14. rejects registration proof belonging to another mobile number', async () => {
    const db = createInMemoryChallengePrisma();
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_1' }),
      generateOtp: () => '583921',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await service.sendSignupOtp('9876543210');
    const { verificationToken } = await service.verifySignupOtp('9876543210', '583921');

    await assert.rejects(
      () => service.validateRegistrationProof('9876543211', verificationToken),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 400 && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });

  it('15. rejects expired registration proof', async () => {
    const db = createInMemoryChallengePrisma();
    let nowMs = 1_700_000_000_000;
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_1' }),
      generateOtp: () => '583921',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    await service.sendSignupOtp('9876543210');
    const { verificationToken } = await service.verifySignupOtp('9876543210', '583921');
    nowMs += 601_000;

    await assert.rejects(
      () => service.validateRegistrationProof('9876543210', verificationToken),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 400 && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });

  it('16 & 17. consumes proof atomically on registration and blocks reuse', async () => {
    const db = createInMemoryChallengePrisma();
    const service = createOtpService({
      prisma: db as never,
      sendOtp: async () => ({ accepted: true, requestId: 'req_1' }),
      generateOtp: () => '583921',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await service.sendSignupOtp('9876543210');
    const { verificationToken } = await service.verifySignupOtp('9876543210', '583921');

    const proof = await service.validateRegistrationProof('9876543210', verificationToken);
    const verifiedAt = await service.consumeRegistrationProof(
      db as never,
      proof.challengeId,
      proof.mobile,
      proof.proofHash,
    );
    assert.ok(verifiedAt instanceof Date);

    // Reusing the already-consumed proof must fail
    await assert.rejects(
      () => service.validateRegistrationProof('9876543210', verificationToken),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 400 && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
    await assert.rejects(
      () =>
        service.consumeRegistrationProof(
          db as never,
          proof.challengeId,
          proof.mobile,
          proof.proofHash,
        ),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 400 && err.code === 'INVALID_MOBILE_VERIFICATION',
    );
  });

  it('18. rejects signup OTP when mobile number is already registered without sending SMS', async () => {
    const db = createInMemoryChallengePrisma();
    let sendCalled = false;
    const service = createOtpService({
      prisma: db as never,
      isSignupMobileRegistered: async (mobile) => mobile === '9876543210',
      sendOtp: async () => {
        sendCalled = true;
        return { accepted: true, requestId: 'req_1' };
      },
      generateOtp: () => '583921',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await assert.rejects(
      () => service.sendSignupOtp('9876543210'),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 409 &&
        err.code === 'MOBILE_ALREADY_REGISTERED' &&
        err.message === 'Mobile number already registered',
    );
    assert.equal(sendCalled, false);
  });

  it('19. registration schema normalizes whitespace or omitted email to null/undefined', () => {
    const basePayload = {
      fullName: 'Ravi Kumar',
      mobile: '9876543210',
      mobileVerificationToken: 'proof_token_123',
      username: 'ravikumar',
      password: 'Password@123',
      dob: '01/01/1995',
      gender: 'male',
      languages: ['English'],
    };

    const withSpaces = registerSchema.safeParse({ ...basePayload, email: '   ' });
    assert.equal(withSpaces.success, true);
    if (withSpaces.success) {
      assert.equal(withSpaces.data.email, null);
    }

    const withNull = registerSchema.safeParse({ ...basePayload, email: null });
    assert.equal(withNull.success, true);
    if (withNull.success) {
      assert.equal(withNull.data.email, null);
    }

    const omitted = registerSchema.safeParse(basePayload);
    assert.equal(omitted.success, true);
  });
});
