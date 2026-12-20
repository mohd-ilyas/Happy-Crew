import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { AppError } from '../../../lib/errors.js';
import { createEmailOtpService } from '../emailOtp.service.js';
import { normalizeEmail, sendEmailOtpViaMsg91 } from '../msg91.email.service.js';

interface StoredEmailChallenge {
  id: string;
  email: string;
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

function createInMemoryEmailChallengePrisma() {
  const store = new Map<string, StoredEmailChallenge>();
  const key = (email: string, purpose: string) => `${email}:${purpose}`;

  return {
    store,
    emailOtpChallenge: {
      async findUnique(args: { where: { email_purpose: { email: string; purpose: 'signup' } } }) {
        const item = store.get(key(args.where.email_purpose.email, args.where.email_purpose.purpose));
        return item ? { ...item } : null;
      },
      async upsert(args: {
        where: { email_purpose: { email: string; purpose: 'signup' } };
        create: Omit<StoredEmailChallenge, 'id' | 'createdAt' | 'updatedAt'>;
        update: Partial<StoredEmailChallenge>;
      }) {
        const k = key(args.where.email_purpose.email, args.where.email_purpose.purpose);
        const existing = store.get(k);
        const now = new Date();
        if (!existing) {
          const created: StoredEmailChallenge = {
            id: crypto.randomUUID(),
            ...args.create,
            createdAt: now,
            updatedAt: now,
          };
          store.set(k, created);
          return { ...created };
        }
        const updated: StoredEmailChallenge = { ...existing, ...args.update, updatedAt: now };
        store.set(k, updated);
        return { ...updated };
      },
      async update(args: { where: { id: string }; data: Record<string, unknown> }) {
        for (const [k, item] of store.entries()) {
          if (item.id === args.where.id) {
            const updated: StoredEmailChallenge = {
              ...item,
              ...(args.data as Partial<StoredEmailChallenge>),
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
          email?: string;
          purpose?: 'signup';
          status?: 'pending' | 'verified' | 'consumed';
          verificationProofHash?: string;
          consumedAt?: null;
          expiresAt?: { gt: Date };
          verificationProofExpiresAt?: { gt: Date };
          attemptCount?: { lt: number };
        };
        data: Partial<StoredEmailChallenge>;
      }) {
        let count = 0;
        for (const [k, item] of store.entries()) {
          const w = args.where;
          if (w.id !== undefined && item.id !== w.id) continue;
          if (w.email !== undefined && item.email !== w.email) continue;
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
    },
  };
}

const TEST_CONFIG = {
  hashSecret: 'test-email-otp-hmac-secret',
  otpLength: 6,
  otpExpirySeconds: 300,
  resendCooldownSeconds: 60,
  maxAttempts: 5,
  maxSendsPerHour: 5,
  proofTtlSeconds: 600,
};

describe('MSG91 Email OTP Verification', () => {
  it('1, 2 & 3. sends email OTP with integration_id 925, template_id happy_crew_email_otp, and name/otp variables', async () => {
    let capturedUrl = '';
    let capturedHeaders: HeadersInit | undefined;
    let capturedBody: Record<string, unknown> | null = null;

    const mockFetch: typeof fetch = async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = init?.headers;
      capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          status: 'success',
          hasError: false,
          data: { unique_id: 'msg91_email_req_1' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const res = await sendEmailOtpViaMsg91(
      '  Driver@Example.COM  ',
      'Ravi Kumar',
      '123456',
      {
        authKey: 'test-auth-key',
        integrationId: 925,
        templateId: 'happy_crew_email_otp',
        timeoutMs: 5000,
      },
      mockFetch,
    );

    assert.equal(capturedUrl, 'https://control.msg91.com/api/v5/email/send');
    assert.deepEqual(capturedHeaders, {
      authkey: 'test-auth-key',
      accept: 'application/json',
      'content-type': 'application/json',
    });
    assert.deepEqual(capturedBody, {
      recipients: [
        {
          to: [{ name: 'Ravi Kumar', email: 'driver@example.com' }],
          variables: { name: 'Ravi Kumar', otp: '123456' },
        },
      ],
      integration_id: 925,
      template_id: 'happy_crew_email_otp',
    });
    assert.equal('from' in (capturedBody ?? {}), false);
    assert.equal('domain' in (capturedBody ?? {}), false);
    assert.deepEqual(res, { accepted: true, requestId: 'msg91_email_req_1' });
  });

  it('4. handles MSG91 email provider rejection', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ status: 'fail', hasError: true, message: 'Invalid integration' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });

    await assert.rejects(
      () =>
        sendEmailOtpViaMsg91(
          'driver@example.com',
          'Ravi',
          '123456',
          {
            authKey: 'test-auth-key',
            integrationId: 925,
            templateId: 'happy_crew_email_otp',
            timeoutMs: 5000,
          },
          mockFetch,
        ),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 502 &&
        err.code === 'EMAIL_OTP_PROVIDER_REJECTED',
    );
  });

  it('5. handles MSG91 email network timeout with 504', async () => {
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
        sendEmailOtpViaMsg91(
          'driver@example.com',
          'Ravi',
          '123456',
          {
            authKey: 'test-auth-key',
            integrationId: 925,
            templateId: 'happy_crew_email_otp',
            timeoutMs: 15,
          },
          mockFetch,
        ),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 504 &&
        err.code === 'EMAIL_OTP_PROVIDER_TIMEOUT',
    );
  });

  it('6. rejects invalid email addresses', () => {
    assert.throws(
      () => normalizeEmail('not-an-email'),
      (err: unknown) => err instanceof AppError && err.statusCode === 400 && err.code === 'INVALID_EMAIL',
    );
    assert.equal(normalizeEmail('  User@Gmail.com '), 'user@gmail.com');
  });

  it('7. verifies correct email OTP and returns single-use proof without storing raw OTP', async () => {
    const db = createInMemoryEmailChallengePrisma();
    const service = createEmailOtpService({
      prisma: db as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_req_1' }),
      generateOtp: () => '654321',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await service.sendSignupEmailOtp('Driver@Gmail.com', 'Ravi');
    const stored = db.store.get('driver@gmail.com:signup');
    assert.ok(stored);
    assert.notEqual(stored.otpHash, '654321');

    const verified = await service.verifySignupEmailOtp('driver@gmail.com', '654321');
    assert.equal(verified.verified, true);
    assert.ok(verified.verificationToken.length >= 32);
  });

  it('8. rejects incorrect email OTP and increments attemptCount', async () => {
    const db = createInMemoryEmailChallengePrisma();
    const service = createEmailOtpService({
      prisma: db as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_req_1' }),
      generateOtp: () => '654321',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await service.sendSignupEmailOtp('driver@gmail.com', 'Ravi');
    await assert.rejects(
      () => service.verifySignupEmailOtp('driver@gmail.com', '000000'),
      (err: unknown) => err instanceof AppError && err.code === 'EMAIL_OTP_INVALID',
    );
    assert.equal(db.store.get('driver@gmail.com:signup')?.attemptCount, 1);
  });

  it('9. rejects expired email OTP', async () => {
    const db = createInMemoryEmailChallengePrisma();
    let nowMs = 1_700_000_000_000;
    const service = createEmailOtpService({
      prisma: db as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_req_1' }),
      generateOtp: () => '654321',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    await service.sendSignupEmailOtp('driver@gmail.com', 'Ravi');
    nowMs += 301_000;

    await assert.rejects(
      () => service.verifySignupEmailOtp('driver@gmail.com', '654321'),
      (err: unknown) => err instanceof AppError && err.code === 'EMAIL_OTP_EXPIRED',
    );
  });

  it('10. enforces maximum email OTP verification attempts', async () => {
    const db = createInMemoryEmailChallengePrisma();
    const service = createEmailOtpService({
      prisma: db as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_req_1' }),
      generateOtp: () => '654321',
      now: () => new Date(1_700_000_000_000),
      config: { ...TEST_CONFIG, maxAttempts: 3 },
    });

    await service.sendSignupEmailOtp('driver@gmail.com', 'Ravi');
    await assert.rejects(() => service.verifySignupEmailOtp('driver@gmail.com', '111111'));
    await assert.rejects(() => service.verifySignupEmailOtp('driver@gmail.com', '222222'));
    await assert.rejects(
      () => service.verifySignupEmailOtp('driver@gmail.com', '333333'),
      (err: unknown) =>
        err instanceof AppError && err.statusCode === 429 && err.code === 'EMAIL_OTP_MAX_ATTEMPTS_EXCEEDED',
    );
  });

  it('11. enforces resend cooldown on email OTP', async () => {
    const db = createInMemoryEmailChallengePrisma();
    let nowMs = 1_700_000_000_000;
    const service = createEmailOtpService({
      prisma: db as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_req_1' }),
      generateOtp: () => '654321',
      now: () => new Date(nowMs),
      config: TEST_CONFIG,
    });

    await service.sendSignupEmailOtp('driver@gmail.com', 'Ravi');
    nowMs += 30_000;

    await assert.rejects(
      () => service.resendSignupEmailOtp('driver@gmail.com', 'Ravi'),
      (err: unknown) => err instanceof AppError && err.statusCode === 429 && err.code === 'OTP_COOLDOWN_ACTIVE',
    );
  });

  it('12. enforces hourly send limits and invalidates previous email OTP', async () => {
    const db = createInMemoryEmailChallengePrisma();
    let nowMs = 1_700_000_000_000;
    let seq = 200000;
    const service = createEmailOtpService({
      prisma: db as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_req_seq' }),
      generateOtp: () => String(++seq),
      now: () => new Date(nowMs),
      config: { ...TEST_CONFIG, maxSendsPerHour: 3 },
    });

    await service.sendSignupEmailOtp('driver@gmail.com', 'Ravi'); // 200001
    nowMs += 61_000;
    await service.resendSignupEmailOtp('driver@gmail.com', 'Ravi'); // 200002
    nowMs += 61_000;
    await service.resendSignupEmailOtp('driver@gmail.com', 'Ravi'); // 200003
    nowMs += 61_000;

    await assert.rejects(
      () => service.resendSignupEmailOtp('driver@gmail.com', 'Ravi'),
      (err: unknown) => err instanceof AppError && err.statusCode === 429 && err.code === 'OTP_MAX_SENDS_EXCEEDED',
    );

    await assert.rejects(
      () => service.verifySignupEmailOtp('driver@gmail.com', '200001'),
      (err: unknown) => err instanceof AppError && err.code === 'EMAIL_OTP_INVALID',
    );

    const verified = await service.verifySignupEmailOtp('driver@gmail.com', '200003');
    assert.equal(verified.verified, true);
  });

  it('13 & 14. rejects email mismatch and blocks reuse of consumed single-use proof', async () => {
    const db = createInMemoryEmailChallengePrisma();
    const service = createEmailOtpService({
      prisma: db as never,
      sendEmailOtp: async () => ({ accepted: true, requestId: 'email_req_1' }),
      generateOtp: () => '654321',
      now: () => new Date(1_700_000_000_000),
      config: TEST_CONFIG,
    });

    await service.sendSignupEmailOtp('driver@gmail.com', 'Ravi');
    const { verificationToken } = await service.verifySignupEmailOtp('driver@gmail.com', '654321');

    // Mismatched email must fail
    await assert.rejects(
      () => service.validateEmailRegistrationProof('other@gmail.com', verificationToken),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_EMAIL_VERIFICATION',
    );

    // Valid email consumes proof once
    const proof = await service.validateEmailRegistrationProof('driver@gmail.com', verificationToken);
    const verifiedAt = await service.consumeEmailRegistrationProof(
      db as never,
      proof.challengeId,
      proof.email,
      proof.proofHash,
    );
    assert.ok(verifiedAt instanceof Date);

    // Reusing consumed proof must fail
    await assert.rejects(
      () => service.validateEmailRegistrationProof('driver@gmail.com', verificationToken),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_EMAIL_VERIFICATION',
    );
    await assert.rejects(
      () =>
        service.consumeEmailRegistrationProof(
          db as never,
          proof.challengeId,
          proof.email,
          proof.proofHash,
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_EMAIL_VERIFICATION',
    );
  });
});
