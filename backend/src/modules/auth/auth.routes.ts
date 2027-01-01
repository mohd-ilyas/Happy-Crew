import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { generateUniqueCrewId } from '../../lib/crewId.js';
import {
  ACCOUNT_DELETED_MESSAGE,
  formatBlockedMessage,
  getDriverBlockStatus,
} from '../../lib/driverBlock.js';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { pushNotificationService } from '../../lib/pushNotifications.js';
import { supabaseAdmin } from '../../lib/supabase.js';
import { validate } from '../../middleware/validate.js';
import { parseDdMmYyyy } from '../drivers/driver.schema.js';
import {
  emailOtpResendSchema,
  emailOtpSendSchema,
  emailOtpVerifySchema,
  otpResendSchema,
  otpSendSchema,
  otpVerifySchema,
  passwordResetCompleteSchema,
  passwordResetSendSchema,
  passwordResetVerifySchema,
  referralQuerySchema,
  registerSchema,
  resolveUsernameSchema,
  usernameQuerySchema,
} from './auth.schema.js';
import { emailOtpService } from './emailOtp.service.js';
import { otpService } from './otp.service.js';
import { loginOtpService } from './loginOtp.service.js';
import { passwordResetService } from './passwordReset.service.js';

export const authRouter = Router();

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests, try again later' } },
});

const otpRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many OTP requests, try again later' } },
});

authRouter.post(
  '/otp/send',
  otpRateLimit,
  validate({ body: otpSendSchema }),
  async (req, res, next) => {
    try {
      const result = await otpService.sendSignupOtp(req.body.mobile);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/otp/verify',
  otpRateLimit,
  validate({ body: otpVerifySchema }),
  async (req, res, next) => {
    try {
      const result = await otpService.verifySignupOtp(req.body.mobile, req.body.otp);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/otp/resend',
  otpRateLimit,
  validate({ body: otpResendSchema }),
  async (req, res, next) => {
    try {
      const result = await otpService.resendSignupOtp(req.body.mobile);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/login-otp/send',
  otpRateLimit,
  validate({ body: otpSendSchema }),
  async (req, res, next) => {
    try {
      const result = await loginOtpService.sendLoginOtp(req.body.mobile);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/login-otp/resend',
  otpRateLimit,
  validate({ body: otpResendSchema }),
  async (req, res, next) => {
    try {
      const result = await loginOtpService.resendLoginOtp(req.body.mobile);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/login-otp/verify',
  otpRateLimit,
  validate({ body: otpVerifySchema }),
  async (req, res, next) => {
    try {
      const result = await loginOtpService.verifyLoginOtp(req.body.mobile, req.body.otp);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/email-otp/send',
  otpRateLimit,
  validate({ body: emailOtpSendSchema }),
  async (req, res, next) => {
    try {
      const result = await emailOtpService.sendSignupEmailOtp(req.body.email, req.body.name);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/email-otp/verify',
  otpRateLimit,
  validate({ body: emailOtpVerifySchema }),
  async (req, res, next) => {
    try {
      const result = await emailOtpService.verifySignupEmailOtp(req.body.email, req.body.otp);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/email-otp/resend',
  otpRateLimit,
  validate({ body: emailOtpResendSchema }),
  async (req, res, next) => {
    try {
      const result = await emailOtpService.resendSignupEmailOtp(req.body.email, req.body.name);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/password-reset/send',
  otpRateLimit,
  validate({ body: passwordResetSendSchema }),
  async (req, res, next) => {
    try {
      const result = await passwordResetService.sendResetOtp(req.body.channel, req.body.contact);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/password-reset/resend',
  otpRateLimit,
  validate({ body: passwordResetSendSchema }),
  async (req, res, next) => {
    try {
      const result = await passwordResetService.resendResetOtp(req.body.channel, req.body.contact);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/password-reset/verify',
  otpRateLimit,
  validate({ body: passwordResetVerifySchema }),
  async (req, res, next) => {
    try {
      const result = await passwordResetService.verifyResetOtp(
        req.body.channel,
        req.body.contact,
        req.body.otp,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/password-reset/complete',
  otpRateLimit,
  validate({ body: passwordResetCompleteSchema }),
  async (req, res, next) => {
    try {
      const result = await passwordResetService.completePasswordReset(
        req.body.channel,
        req.body.contact,
        req.body.resetToken,
        req.body.newPassword,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get(
  '/username-available',
  authRateLimit,
  validate({ query: usernameQuerySchema }),
  async (req, res, next) => {
    try {
      const username = String(req.query.username).trim();
      const existing = await prisma.driverProfile.findFirst({
        where: { username: { equals: username, mode: 'insensitive' } },
        select: { id: true },
      });

      res.json({ available: !existing });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.get(
  '/referral-available',
  authRateLimit,
  validate({ query: referralQuerySchema }),
  async (req, res, next) => {
    try {
      const code = String(req.query.code).trim();
      const existing = await prisma.driverProfile.findFirst({
        where: { crewId: { equals: code, mode: 'insensitive' } },
        select: { id: true },
      });

      res.json({ available: Boolean(existing) });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/resolve-username',
  authRateLimit,
  validate({ body: resolveUsernameSchema }),
  async (req, res, next) => {
    try {
      const username = String(req.body.username).trim();
      const driver = await prisma.driverProfile.findFirst({
        where: { username: { equals: username, mode: 'insensitive' } },
        select: { id: true, email: true },
      });

      if (!driver) {
        throw new AppError(404, 'Username not found', 'USER_NOT_FOUND');
      }

      const blockStatus = await getDriverBlockStatus(driver.id);
      if (blockStatus.isDeleted) {
        throw new AppError(403, ACCOUNT_DELETED_MESSAGE, 'ACCOUNT_DELETED');
      }
      if (blockStatus.isBlocked) {
        throw new AppError(403, formatBlockedMessage(blockStatus.blockReason), 'ACCOUNT_BLOCKED');
      }

      let resolvedEmail = driver.email;
      if (!resolvedEmail) {
        const { data: authUserData, error: authUserError } =
          await supabaseAdmin.auth.admin.getUserById(driver.id);
        if (authUserError || !authUserData.user?.email) {
          throw new AppError(404, 'Authentication account not found for user', 'USER_NOT_FOUND');
        }
        resolvedEmail = authUserData.user.email;
      }

      res.json({ email: resolvedEmail });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  '/register',
  authRateLimit,
  validate({ body: registerSchema }),
  async (req, res, next) => {
    let createdAuthUserId: string | null = null;

    try {
      const body = req.body;
      const dob = parseDdMmYyyy(body.dob);
      if (!dob) {
        throw new AppError(400, 'Invalid date of birth', 'INVALID_DOB');
      }

      const ageCutoff = new Date();
      ageCutoff.setFullYear(ageCutoff.getFullYear() - 18);
      if (dob > ageCutoff) {
        throw new AppError(400, 'Driver must be at least 18 years old', 'UNDERAGE');
      }

      const contactEmail = body.email?.trim() ? body.email.trim().toLowerCase() : null;
      const authEmail = contactEmail ?? `${body.mobile}@drivers.happycrew.in`;

      const existing = await prisma.driverProfile.findFirst({
        where: {
          OR: [
            { mobile: body.mobile },
            ...(contactEmail ? [{ email: contactEmail }] : []),
            { username: { equals: body.username, mode: 'insensitive' } },
          ],
        },
        select: { mobile: true, email: true, username: true },
      });

      if (existing) {
        if (existing.mobile === body.mobile) {
          throw new AppError(409, 'Mobile number is already registered', 'MOBILE_TAKEN');
        }
        if (existing.username.toLowerCase() === body.username.toLowerCase()) {
          throw new AppError(409, 'Username is already taken', 'USERNAME_TAKEN');
        }
        throw new AppError(409, 'Email is already registered', 'EMAIL_TAKEN');
      }

      if (body.referralCode?.trim()) {
        const referrer = await prisma.driverProfile.findFirst({
          where: { crewId: { equals: body.referralCode.trim(), mode: 'insensitive' } },
          select: { id: true },
        });
        if (!referrer) {
          throw new AppError(400, 'Referral code is not available', 'INVALID_REFERRAL_CODE');
        }
      }

      const proof = await otpService.validateRegistrationProof(
        body.mobile,
        body.mobileVerificationToken,
      );

      let emailProof: { challengeId: string; email: string; proofHash: string } | null = null;
      if (contactEmail !== null) {
        if (!body.emailVerificationToken) {
          throw new AppError(
            400,
            'Email verification is required when an email address is provided',
            'EMAIL_VERIFICATION_REQUIRED',
          );
        }
        emailProof = await emailOtpService.validateEmailRegistrationProof(
          contactEmail,
          body.emailVerificationToken,
        );
      }

      let { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: authEmail,
        password: body.password,
        email_confirm: true,
        user_metadata: {
          full_name: body.fullName,
          username: body.username,
          mobile: body.mobile,
        },
      });

      if (authError?.message?.toLowerCase().includes('already been registered')) {
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const orphan = listData?.users.find((u) => u.email?.toLowerCase() === authEmail);
        if (orphan) {
          await supabaseAdmin.auth.admin.deleteUser(orphan.id);
          const retry = await supabaseAdmin.auth.admin.createUser({
            email: authEmail,
            password: body.password,
            email_confirm: true,
            user_metadata: {
              full_name: body.fullName,
              username: body.username,
              mobile: body.mobile,
            },
          });
          authData = retry.data;
          authError = retry.error;
        }
      }

      if (authError || !authData.user) {
        throw new AppError(400, authError?.message ?? 'Could not create auth account', 'AUTH_CREATE_FAILED');
      }

      createdAuthUserId = authData.user.id;
      const crewId = await generateUniqueCrewId();

      const rawReferralCode = body.referralCode?.trim() ?? '';
      let matchedReferrer: { id: string; crewId: string | null } | null = null;
      if (rawReferralCode) {
        const referralDigits = rawReferralCode.replace(/\D/g, '');
        matchedReferrer = await prisma.driverProfile.findFirst({
          where: {
            id: { not: authData.user.id },
            OR: [
              { crewId: { equals: rawReferralCode, mode: 'insensitive' } },
              { username: { equals: rawReferralCode, mode: 'insensitive' } },
              ...(referralDigits.length === 10 ? [{ mobile: referralDigits }] : []),
            ],
          },
          select: { id: true, crewId: true },
        });
      }

      const storedReferralCode = rawReferralCode
        ? matchedReferrer?.crewId ?? rawReferralCode
        : null;

      const driver = await prisma.$transaction(async (tx) => {
        const verifiedAt = await otpService.consumeRegistrationProof(
          tx,
          proof.challengeId,
          proof.mobile,
          proof.proofHash,
        );

        const emailVerifiedAt = emailProof
          ? await emailOtpService.consumeEmailRegistrationProof(
              tx,
              emailProof.challengeId,
              emailProof.email,
              emailProof.proofHash,
            )
          : null;

        return tx.driverProfile.create({
          data: {
            id: authData.user.id,
            crewId,
            fullName: body.fullName,
            mobile: body.mobile,
            email: contactEmail,
            username: body.username,
            gender: body.gender,
            dob,
            languages: body.languages,
            referralCode: storedReferralCode,
            onboardingStatus: 'draft',
            mobileVerified: true,
            mobileVerifiedAt: verifiedAt,
            emailVerified: Boolean(emailVerifiedAt),
            emailVerifiedAt,
            onboardingProgress: {
              create: {
                currentStep: 2,
                step1Completed: true,
              },
            },
          },
          select: {
            id: true,
            crewId: true,
            email: true,
          },
        });
      });

      if (matchedReferrer) {
        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS public.driver_notifications (
            id TEXT PRIMARY KEY,
            driver_id UUID NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
            type TEXT NOT NULL,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
            is_read BOOLEAN NOT NULL DEFAULT false,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `).catch(() => {});
        const notificationId = `${Date.now()}-${driver.id}`;
        await prisma.$executeRawUnsafe(
          `INSERT INTO public.driver_notifications (
             id, driver_id, type, title, message, metadata, is_read, created_at
           )
           VALUES ($1, $2::uuid, $3, $4, $5, $6::jsonb, false, NOW())`,
          notificationId,
          matchedReferrer.id,
          'referral',
          'Thank You for Referring!',
          `Thank you for referring ${body.fullName} (${crewId}) to Happy Ride.`,
          JSON.stringify({
            referredDriverId: driver.id,
            referredCrewId: crewId,
            referredName: body.fullName,
            referralCodeUsed: storedReferralCode,
          }),
        ).catch(() => {});

        void pushNotificationService
          .sendToDriver(matchedReferrer.id, {
            title: 'Thank You for Referring!',
            body: `Thank you for referring ${body.fullName} (${crewId}) to Happy Ride.`,
            data: { type: 'referral', driverId: driver.id, crewId },
          })
          .catch(() => {});
      }

      res.status(201).json({ driver: { ...driver, authEmail } });
    } catch (err) {
      if (createdAuthUserId) {
        await supabaseAdmin.auth.admin.deleteUser(createdAuthUserId).catch(() => {});
      }
      next(err);
    }
  },
);
