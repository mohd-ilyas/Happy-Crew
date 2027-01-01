import { Router } from 'express';
import { generateUniqueCrewId } from '../../lib/crewId.js';
import { formatBlockedMessage, getDriverBlockStatus } from '../../lib/driverBlock.js';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  OWNERSHIP_TYPE_MAP,
  SERVICE_OPTION_MAP,
  SERVICE_TIER_MAP,
  VEHICLE_CATEGORY_MAP,
  VehicleInput,
  bankSchema,
  contactEmailConfirmSchema,
  contactEmailSendSchema,
  contactEmailVerifySchema,
  contactMobileConfirmSchema,
  contactMobileSendSchema,
  contactMobileVerifySchema,
  deleteAccountSchema,
  kycSchema,
  onboardingDraftSchema,
  onboardingSchema,
  parseDdMmYyyy,
  registerPushTokenSchema,
  serviceSchema,
  unregisterPushTokenSchema,
  updateProfileSchema,
  vehicleSchema,
} from './driver.schema.js';
import { pushNotificationService } from '../../lib/pushNotifications.js';
import { contactChangeService } from './contactChange.service.js';
import { deleteAccountService } from './deleteAccount.service.js';
import { getOnboardingMediaFromDb } from './termsAndMedia.service.js';
import {
  buildOnboardingProgressSummary,
  onboardingProgressService,
} from './onboardingProgress.service.js';

export const driverRouter = Router();

driverRouter.use(requireAuth);

driverRouter.use(async (req, _res, next) => {
  if (req.method === 'GET' || (req.method === 'DELETE' && req.path === '/me') || !req.user?.id) {
    return next();
  }
  try {
    await assertNotBlocked(req.user.id);
    next();
  } catch (err) {
    next(err);
  }
});

function maskTail(value: string, visible = 4): string {
  if (value.length <= visible) return value;
  return `${'*'.repeat(value.length - visible)}${value.slice(-visible)}`;
}

function buildVehicleData(vehicle: VehicleInput) {
  if (vehicle.ownershipType === 'friendsFamily' && !vehicle.ownerConsent) {
    throw new AppError(400, 'Owner consent is required for friends/family vehicles', 'CONSENT_REQUIRED');
  }

  return {
    category: VEHICLE_CATEGORY_MAP[vehicle.category],
    ownershipType: OWNERSHIP_TYPE_MAP[vehicle.ownershipType],
    ownerConsent: Boolean(vehicle.ownerConsent),
    rcNumber: vehicle.rcNumber || null,
    chassisNumber: vehicle.chassisNumber || null,
    makerClass: vehicle.makerClass || null,
    brandName: vehicle.brandName || null,
    bikeModel: vehicle.bikeModel || null,
    autoType: vehicle.autoType || null,
    carCategory: vehicle.carCategory || null,
    commercialServiceType: vehicle.commercialServiceType || null,
    vehicleColor: vehicle.vehicleColor || null,
    fuelType: vehicle.fuelType || null,
    acAvailable: vehicle.acAvailable || null,
    passengerCapacity: vehicle.passengerCapacity || null,
    registrationState: vehicle.registrationState || null,
    dateOfManufacture: parseDdMmYyyy(vehicle.dateOfManufacture),
    registrationDate: parseDdMmYyyy(vehicle.registrationDate),
    insuranceProvider: vehicle.insuranceProvider || null,
    insurancePolicyNumber: vehicle.insurancePolicyNumber || null,
    insuranceExpiryDate: parseDdMmYyyy(vehicle.insuranceExpiryDate),
    hasInsurance:
      vehicle.hasInsurance === true || vehicle.hasInsurance === 'yes'
        ? true
        : vehicle.hasInsurance === false || vehicle.hasInsurance === 'no'
          ? false
          : null,
    insuranceAcknowledgement: Boolean(
      vehicle.insuranceAcknowledgement === true || vehicle.insuranceAcknowledgement === 'yes',
    ),
    puccNumber: vehicle.puccNumber || null,
    puccExpiryDate: parseDdMmYyyy(vehicle.puccExpiryDate),
    permitName: vehicle.permitName || null,
    permitNumber: vehicle.permitNumber || null,
    permitIssuer: vehicle.permitIssuer || null,
    permitCategory: vehicle.permitCategory || null,
    permitExpiryDate: parseDdMmYyyy(vehicle.permitExpiryDate),
    ownerName: vehicle.ownerName || null,
    ownerAadhaar: vehicle.ownerAadhaar || null,
    ownerMobile: vehicle.ownerMobile || null,
    ownerRelationship: vehicle.ownerRelationship || null,
    ownerRelationshipOther: vehicle.ownerRelationshipOther || null,
    rentalAgencyName: vehicle.rentalAgencyName || null,
    rentalManagerName: vehicle.rentalManagerName || null,
    rentalAgencyNumber: vehicle.rentalAgencyNumber || null,
    rentalAgencyAddress: vehicle.rentalAgencyAddress || null,
    agreementExpiryDate: parseDdMmYyyy(vehicle.agreementExpiryDate),
  };
}

driverRouter.get('/me', async (req, res, next) => {
  try {
    const [profile, csReviewRows, notificationRows] = await Promise.all([
      prisma.driverProfile.findUnique({
        where: { id: req.user!.id },
        include: {
          kyc: true,
          bank: true,
          vehicles: { orderBy: [{ vehicleNumber: 'asc' }, { createdAt: 'asc' }] },
          onboardingProgress: true,
          documents: {
            select: {
              id: true,
              field: true,
              fileName: true,
              mimeType: true,
              verified: true,
              updatedAt: true,
            },
          },
        },
      }),
      prisma.$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null; updated_at: Date | null }[]>(
        'SELECT rejection_details, updated_at FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
        req.user!.id,
      ).catch(() => []),
      prisma.$queryRawUnsafe<
        {
          id: string;
          type: string;
          title: string;
          message: string;
          is_read: boolean;
          created_at: Date;
        }[]
      >(
        `SELECT id, type, title, message, is_read, created_at
         FROM public.driver_notifications
         WHERE driver_id = $1::uuid
         ORDER BY created_at DESC
         LIMIT 20`,
        req.user!.id,
      ).catch(() => []),
    ]);

    if (!profile) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    const csRejectionDetails = csReviewRows[0]?.rejection_details ?? {};
    const csVehiclesMap =
      (csRejectionDetails.vehicles as
        | Record<string, { status?: string; reason?: string; reviewedAt?: string }>
        | undefined) ?? {};

    const resolvedVehicles = profile.vehicles.map((v, idx) => {
      const csEntry = csVehiclesMap[v.id];
      const csStatus = csEntry?.status?.toUpperCase();
      const mappedCsStatus =
        csStatus === 'APPROVED'
          ? 'approved'
          : csStatus === 'REJECTED'
            ? 'rejected'
            : csStatus === 'PENDING'
              ? 'pending'
              : undefined;
      return {
        ...v,
        vehicleNumber: v.vehicleNumber ?? idx + 1,
        kycStatus: v.kycStatus === 'pending' && mappedCsStatus ? mappedCsStatus : v.kycStatus,
        rejectionReason: v.rejectionReason ?? csEntry?.reason ?? null,
        reviewedAt: csEntry?.reviewedAt ?? v.updatedAt?.toISOString() ?? null,
      };
    });

    const onboardingProgress = buildOnboardingProgressSummary(profile);

    const isBlocked = Boolean(csRejectionDetails.blocked);
    const blockReason =
      typeof csRejectionDetails.blockReason === 'string'
        ? csRejectionDetails.blockReason.trim()
        : '';
    const blockTime = isBlocked
      ? (csReviewRows[0]?.updated_at?.toISOString() ?? null)
      : null;

    const resolvedPersonalStatus = !profile.kyc
      ? null
      : profile.kyc.verified || profile.kyc.kycStatus === 'approved'
        ? 'approved'
        : profile.kyc.kycStatus === 'rejected' ||
          (profile.onboardingStatus === 'rejected' && csRejectionDetails.personal)
          ? 'rejected'
          : 'pending';

    const hasCsBankApproval =
      Boolean(csRejectionDetails.bankReviewedAt) && !csRejectionDetails.bank;
    const resolvedBankStatus = !profile.bank
      ? null
      : profile.bank.kycStatus === 'approved'
        ? 'approved'
        : profile.bank.kycStatus === 'rejected'
          ? 'rejected'
          : hasCsBankApproval || profile.onboardingStatus === 'approved'
            ? 'approved'
            : profile.onboardingStatus === 'rejected' && csRejectionDetails.bank
              ? 'rejected'
              : profile.bank.kycStatus;

    const personalRejectionReason =
      resolvedPersonalStatus === 'rejected'
        ? profile.kyc?.rejectionReason ??
        (typeof csRejectionDetails.personal === 'string' ? csRejectionDetails.personal : null)
        : null;
    const bankRejectionReason =
      resolvedBankStatus === 'rejected'
        ? profile.bank?.rejectionReason ??
        (typeof csRejectionDetails.bank === 'string' ? csRejectionDetails.bank : null)
        : null;

    const isAllKycApproved =
      !isBlocked &&
      resolvedPersonalStatus === 'approved' &&
      resolvedBankStatus === 'approved' &&
      resolvedVehicles.some((v) => v.kycStatus === 'approved');

    res.json({
      driver: {
        ...profile,
        email: profile.email?.endsWith('@drivers.happycrew.in') ? null : profile.email,
        isOnline: Boolean(profile.isOnline) && isAllKycApproved,
        isBlocked,
        blockReason,
        blockTime,
        onboardingProgress,
        vehicles: resolvedVehicles,
        vehicle: resolvedVehicles[0] ?? null,
        notifications: notificationRows.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          message: n.message,
          isRead: Boolean(n.is_read),
          createdAt: n.created_at,
        })),
        kyc: profile.kyc
          ? {
            ...profile.kyc,
            kycStatus: resolvedPersonalStatus,
            rejectionReason: personalRejectionReason,
            reviewedAt:
              typeof csRejectionDetails.personalReviewedAt === 'string'
                ? csRejectionDetails.personalReviewedAt
                : (profile.kyc.updatedAt?.toISOString() ?? null),
            aadhaarNumber: maskTail(profile.kyc.aadhaarNumber),
            panNumber: maskTail(profile.kyc.panNumber),
          }
          : null,
        bank: profile.bank
          ? {
            ...profile.bank,
            kycStatus: resolvedBankStatus,
            rejectionReason: bankRejectionReason,
            reviewedAt:
              typeof csRejectionDetails.bankReviewedAt === 'string'
                ? csRejectionDetails.bankReviewedAt
                : (profile.bank.updatedAt?.toISOString() ?? null),
            accountNumber: maskTail(profile.bank.accountNumber),
          }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

async function assertNotBlocked(driverId: string) {
  const status = await getDriverBlockStatus(driverId);
  if (status.isBlocked) {
    throw new AppError(403, formatBlockedMessage(status.blockReason), 'ACCOUNT_BLOCKED');
  }
}

driverRouter.patch('/me', validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const { fullName, mobile, email, dob, gender, languages, isOnline } = req.body;
    if (mobile !== undefined) {
      throw new AppError(
        400,
        'Mobile number can only be changed via OTP verification',
        'UNVERIFIED_CONTACT_CHANGE',
      );
    }

    if (fullName !== undefined || dob !== undefined || isOnline === true) {
      const [current, csReviewRows] = await Promise.all([
        prisma.driverProfile.findUnique({
          where: { id: req.user!.id },
          select: {
            onboardingStatus: true,
            kyc: { select: { verified: true, kycStatus: true } },
            bank: { select: { kycStatus: true } },
            vehicles: { select: { id: true, kycStatus: true } },
          },
        }),
        prisma
          .$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null }[]>(
            'SELECT rejection_details FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
            req.user!.id,
          )
          .catch(() => []),
      ]);

      const csDetails = csReviewRows[0]?.rejection_details ?? {};
      const personalApproved = Boolean(
        current?.kyc && (current.kyc.verified || current.kyc.kycStatus === 'approved'),
      );

      if (fullName !== undefined || dob !== undefined) {
        const personalRejected =
          current?.kyc?.kycStatus === 'rejected' ||
          (current?.onboardingStatus === 'rejected' && !personalApproved);
        if (current && !personalRejected && current.onboardingStatus !== 'draft') {
          throw new AppError(
            403,
            'Full name and date of birth can only be edited when Personal KYC is rejected.',
            'PROFILE_LOCKED',
          );
        }
      }

      if (isOnline === true) {
        const hasCsBankApproval = Boolean(csDetails.bankReviewedAt) && !csDetails.bank;
        const bankApproved = Boolean(
          current?.bank &&
          (current.bank.kycStatus === 'approved' ||
            (current.bank.kycStatus !== 'rejected' &&
              (hasCsBankApproval || current.onboardingStatus === 'approved'))),
        );
        const csVehiclesMap =
          (csDetails.vehicles as Record<string, { status?: string }> | undefined) ?? {};
        const vehicleApproved = Boolean(
          current?.vehicles.some(
            (v) =>
              v.kycStatus === 'approved' ||
              (v.kycStatus === 'pending' &&
                csVehiclesMap[v.id]?.status?.toUpperCase() === 'APPROVED'),
          ),
        );

        if (!personalApproved || !bankApproved || !vehicleApproved) {
          throw new AppError(
            403,
            'Online mode is available only after Personal KYC, Bank KYC, and Vehicle KYC are approved.',
            'KYC_NOT_APPROVED',
          );
        }
      }
    }
    const parsedDob = dob ? parseDdMmYyyy(dob) : undefined;
    if (dob && !parsedDob) {
      throw new AppError(400, 'Invalid date of birth', 'INVALID_DOB');
    }

    if (email !== undefined) {
      const normalizedEmail = email && email.trim() ? email.trim().toLowerCase() : null;
      const current = await prisma.driverProfile.findUnique({
        where: { id: req.user!.id },
        select: { email: true },
      });
      if (!current) {
        throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
      }
      if ((current.email ?? null) !== normalizedEmail) {
        throw new AppError(
          400,
          'Email address can only be changed via OTP verification',
          'UNVERIFIED_CONTACT_CHANGE',
        );
      }
    }

    const driver = await prisma.driverProfile.update({
      where: { id: req.user!.id },
      data: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(parsedDob !== undefined ? { dob: parsedDob } : {}),
        ...(gender !== undefined ? { gender } : {}),
        ...(languages !== undefined ? { languages } : {}),
        ...(isOnline !== undefined ? { isOnline } : {}),
      },
    });

    res.json({ driver });
  } catch (err) {
    next(err);
  }
});

driverRouter.post(
  '/push-token',
  validate({ body: registerPushTokenSchema }),
  async (req, res, next) => {
    try {
      const result = await pushNotificationService.registerPushToken(req.user!.id, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.delete(
  '/push-token',
  validate({ body: unregisterPushTokenSchema }),
  async (req, res, next) => {
    try {
      const result = await pushNotificationService.unregisterPushToken(
        req.user!.id,
        req.body?.token ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.delete(
  '/me',
  validate({ body: deleteAccountSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteAccountService.deleteDriverAccount(req.user!.id, req.body.password);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/mobile/send',
  validate({ body: contactMobileSendSchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.sendMobileChangeOtp(req.user!.id, req.body.mobile);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/mobile/resend',
  validate({ body: contactMobileSendSchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.resendMobileChangeOtp(
        req.user!.id,
        req.body.mobile,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/mobile/verify',
  validate({ body: contactMobileVerifySchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.verifyMobileChangeOtp(
        req.user!.id,
        req.body.mobile,
        req.body.otp,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/mobile/confirm',
  validate({ body: contactMobileConfirmSchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.confirmMobileChange(
        req.user!.id,
        req.body.mobile,
        req.body.changeToken,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/email/send',
  validate({ body: contactEmailSendSchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.sendEmailChangeOtp(req.user!.id, req.body.email);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/email/resend',
  validate({ body: contactEmailSendSchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.resendEmailChangeOtp(req.user!.id, req.body.email);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/email/verify',
  validate({ body: contactEmailVerifySchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.verifyEmailChangeOtp(
        req.user!.id,
        req.body.email,
        req.body.otp,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post(
  '/contact/email/confirm',
  validate({ body: contactEmailConfirmSchema }),
  async (req, res, next) => {
    try {
      const result = await contactChangeService.confirmEmailChange(
        req.user!.id,
        req.body.email,
        req.body.changeToken,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.get('/onboarding-progress', async (req, res, next) => {
  try {
    const progress = await onboardingProgressService.getProgressForDriver(req.user!.id);
    res.json({ progress });
  } catch (err) {
    next(err);
  }
});

driverRouter.patch(
  '/onboarding-draft',
  validate({ body: onboardingDraftSchema }),
  async (req, res, next) => {
    try {
      const progress = await onboardingProgressService.saveDraft(
        req.user!.id,
        req.body.step,
        req.body.draft,
      );
      res.json({ progress });
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.post('/onboarding-skip', async (req, res, next) => {
  try {
    const progress = await onboardingProgressService.skipToSubmitStep(req.user!.id);
    res.json({ progress });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/kyc', validate({ body: kycSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertNotBlocked(driverId);
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 2);

    const kyc = await prisma.$transaction(async (tx) => {
      const [profile, existing, csPersonalRows] = await Promise.all([
        tx.driverProfile.findUnique({
          where: { id: driverId },
          select: { onboardingStatus: true },
        }),
        tx.driverKyc.findUnique({
          where: { driverId },
          select: { aadhaarNumber: true, panNumber: true, verified: true, kycStatus: true },
        }),
        tx.$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null }[]>(
          'SELECT rejection_details FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
          driverId,
        ).catch(() => []),
      ]);

      const csPersonalDetails = csPersonalRows[0]?.rejection_details ?? {};
      const isPersonalRejected =
        existing?.kycStatus === 'rejected' ||
        (profile?.onboardingStatus === 'rejected' && Boolean(csPersonalDetails.personal));

      if (existing?.kycStatus === 'approved' || existing?.verified) {
        throw new AppError(
          403,
          'Personal KYC has already been approved and cannot be edited.',
          'KYC_LOCKED',
        );
      }

      if (existing?.kycStatus === 'pending' && !isPersonalRejected && profile?.onboardingStatus !== 'draft') {
        throw new AppError(
          403,
          'Personal KYC is pending verification and cannot be edited.',
          'KYC_LOCKED',
        );
      }

      const { aadhaarNumber, panNumber, drivingLicenseNumber } = req.body;
      let resolvedAadhaar = aadhaarNumber;
      if (aadhaarNumber.startsWith('*')) {
        if (!existing) {
          throw new AppError(400, 'Aadhaar must be 12 digits', 'INVALID_AADHAAR');
        }
        resolvedAadhaar = existing.aadhaarNumber;
      }

      let resolvedPan = panNumber;
      if (panNumber.startsWith('*')) {
        if (!existing) {
          throw new AppError(400, 'Invalid PAN format', 'INVALID_PAN');
        }
        resolvedPan = existing.panNumber;
      }

      const saved = await tx.driverKyc.upsert({
        where: { driverId },
        create: {
          driverId,
          aadhaarNumber: resolvedAadhaar,
          panNumber: resolvedPan,
          drivingLicenseNumber,
          kycStatus: 'pending',
          rejectionReason: null,
        },
        update: {
          aadhaarNumber: resolvedAadhaar,
          panNumber: resolvedPan,
          drivingLicenseNumber,
          verified: false,
          kycStatus: 'pending',
          rejectionReason: null,
        },
        select: { id: true, drivingLicenseNumber: true, verified: true, kycStatus: true, updatedAt: true },
      });

      await tx.$executeRawUnsafe(
        `UPDATE public.cs_kyc_reviews
         SET rejection_details = COALESCE(rejection_details, '{}'::jsonb) - 'personalReviewedAt' - 'personal'
         WHERE driver_id = $1`,
        driverId,
      ).catch(() => { });
      await onboardingProgressService.markStepCompleted(driverId, 2, tx);
      return saved;
    });

    await prisma.driverProfile.updateMany({
      where: { id: driverId, onboardingStatus: { in: ['rejected', 'approved'] } },
      data: { onboardingStatus: 'pending_verification' },
    });

    res.json({ kyc });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/bank', validate({ body: bankSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertNotBlocked(driverId);
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 3);
    const {
      upiId,
      bankAccountHolderName,
      accountNumber,
      ifscCode,
      bankName,
      branchName,
    } = req.body;

    const [profile, existing, csBankRows] = await Promise.all([
      prisma.driverProfile.findUnique({
        where: { id: driverId },
        select: { onboardingStatus: true },
      }),
      prisma.driverBankDetails.findUnique({
        where: { driverId },
        select: { accountNumber: true, locked: true, kycStatus: true },
      }),
      prisma.$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null }[]>(
        'SELECT rejection_details FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
        driverId,
      ).catch(() => []),
    ]);

    const csBankDetails = csBankRows[0]?.rejection_details ?? {};
    const hasCsBankApproval = Boolean(csBankDetails.bankReviewedAt) && !csBankDetails.bank;
    const effectiveBankStatus = !existing
      ? null
      : existing.kycStatus === 'approved'
        ? 'approved'
        : existing.kycStatus === 'rejected'
          ? 'rejected'
          : hasCsBankApproval || profile?.onboardingStatus === 'approved'
            ? 'approved'
            : profile?.onboardingStatus === 'rejected' && csBankDetails.bank
              ? 'rejected'
              : existing.kycStatus;

    if (
      existing &&
      effectiveBankStatus === 'pending' &&
      profile?.onboardingStatus !== 'draft'
    ) {
      throw new AppError(403, 'Bank Account KYC is pending verification and cannot be edited.', 'BANK_LOCKED');
    }

    let resolvedAccountNumber = accountNumber;
    if (accountNumber.startsWith('*')) {
      if (!existing) {
        throw new AppError(400, 'Account number must be 4 to 24 digits', 'INVALID_ACCOUNT_NUMBER');
      }
      resolvedAccountNumber = existing.accountNumber;
    }

    const bank = await prisma.$transaction(async (tx) => {
      const saved = await tx.driverBankDetails.upsert({
        where: { driverId },
        create: {
          driverId,
          upiId: upiId || null,
          accountHolderName: bankAccountHolderName,
          accountNumber: resolvedAccountNumber,
          ifscCode,
          bankName,
          branchName: branchName || null,
          locked: false,
          kycStatus: 'pending',
          rejectionReason: null,
        },
        update: {
          upiId: upiId || null,
          accountHolderName: bankAccountHolderName,
          accountNumber: resolvedAccountNumber,
          ifscCode,
          bankName,
          branchName: branchName || null,
          locked: false,
          kycStatus: 'pending',
          rejectionReason: null,
        },
        select: { id: true, bankName: true, ifscCode: true, locked: true, kycStatus: true, updatedAt: true },
      });
      await tx.$executeRawUnsafe(
        `UPDATE public.cs_kyc_reviews
         SET rejection_details = COALESCE(rejection_details, '{}'::jsonb) - 'bankReviewedAt' - 'bank'
         WHERE driver_id = $1`,
        driverId,
      ).catch(() => { });
      await onboardingProgressService.markStepCompleted(driverId, 3, tx);
      return saved;
    });

    await prisma.driverProfile.updateMany({
      where: { id: driverId, onboardingStatus: { in: ['rejected', 'approved'] } },
      data: { onboardingStatus: 'pending_verification' },
    });

    res.json({ bank });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/service', validate({ body: serviceSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 4);
    const { serviceOption, serviceTier } = req.body;
    const driver = await prisma.$transaction(async (tx) => {
      const saved = await tx.driverProfile.update({
        where: { id: driverId },
        data: {
          serviceOption: SERVICE_OPTION_MAP[serviceOption as keyof typeof SERVICE_OPTION_MAP],
          serviceTier: serviceTier
            ? SERVICE_TIER_MAP[serviceTier as keyof typeof SERVICE_TIER_MAP]
            : null,
        },
        select: { id: true, serviceOption: true, serviceTier: true, updatedAt: true },
      });
      await onboardingProgressService.markStepCompleted(driverId, 4, tx);
      return saved;
    });

    res.json({ driver });
  } catch (err) {
    next(err);
  }
});

driverRouter.post(
  '/push-token',
  validate({ body: registerPushTokenSchema }),
  async (req, res, next) => {
    try {
      const result = await pushNotificationService.registerPushToken(req.user!.id, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.delete(
  '/push-token',
  validate({ body: unregisterPushTokenSchema }),
  async (req, res, next) => {
    try {
      const result = await pushNotificationService.unregisterPushToken(
        req.user!.id,
        req.body?.token ?? null,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.delete(
  '/me',
  validate({ body: deleteAccountSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteAccountService.deleteDriverAccount(req.user!.id, req.body.password);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

driverRouter.put('/vehicle', validate({ body: vehicleSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertNotBlocked(driverId);
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 5);
    const { vehicleId, ...vehicleInput } = req.body;
    const vehicleData = buildVehicleData(vehicleInput);

    const [profile, csReviewRows] = await Promise.all([
      prisma.driverProfile.findUnique({
        where: { id: driverId },
        select: { onboardingStatus: true },
      }),
      prisma.$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null }[]>(
        'SELECT rejection_details FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
        driverId,
      ).catch(() => []),
    ]);

    let existing: { id: string; kycStatus: string } | null = null;
    if (vehicleId) {
      existing = await prisma.driverVehicle.findFirst({
        where: { id: vehicleId, driverId },
        select: { id: true, kycStatus: true },
      });
      if (!existing) {
        throw new AppError(404, 'Vehicle not found', 'VEHICLE_NOT_FOUND');
      }
    } else if (profile?.onboardingStatus === 'draft') {
      existing = await prisma.driverVehicle.findFirst({
        where: { driverId, category: vehicleData.category },
        select: { id: true, kycStatus: true },
      });
    }

    const csVehiclesMap =
      (csReviewRows[0]?.rejection_details?.vehicles as
        | Record<string, { status?: string }>
        | undefined) ?? {};
    const csStatus = existing ? csVehiclesMap[existing.id]?.status?.toUpperCase() : undefined;
    const effectiveVehicleStatus =
      existing?.kycStatus === 'pending' && csStatus
        ? csStatus === 'APPROVED'
          ? 'approved'
          : csStatus === 'REJECTED'
            ? 'rejected'
            : 'pending'
        : existing?.kycStatus;

    if (existing && (effectiveVehicleStatus === 'approved' || effectiveVehicleStatus === 'pending')) {
      throw new AppError(
        403,
        effectiveVehicleStatus === 'approved'
          ? 'Vehicle details have already been approved and cannot be edited.'
          : 'Vehicle details are pending verification and cannot be edited.',
        'VEHICLE_LOCKED',
      );
    }

    const vehicle = await prisma.$transaction(async (tx) => {
      let assignedVehicleNumber: number | undefined;
      if (!existing) {
        const [driverRow, maxExisting] = await Promise.all([
          tx.driverProfile.findUnique({
            where: { id: driverId },
            select: { lastVehicleNumber: true },
          }),
          tx.driverVehicle.aggregate({
            where: { driverId },
            _max: { vehicleNumber: true },
          }),
        ]);
        assignedVehicleNumber =
          Math.max(driverRow?.lastVehicleNumber ?? 0, maxExisting._max.vehicleNumber ?? 0) + 1;
        await tx.driverProfile.update({
          where: { id: driverId },
          data: { lastVehicleNumber: assignedVehicleNumber },
        });
      }

      const saved = existing
        ? await tx.driverVehicle.update({
          where: { id: existing.id },
          data: { ...vehicleData, kycStatus: 'pending', rejectionReason: null },
          select: {
            id: true,
            vehicleNumber: true,
            category: true,
            ownershipType: true,
            kycStatus: true,
            updatedAt: true,
          },
        })
        : await tx.driverVehicle.create({
          data: {
            driverId,
            vehicleNumber: assignedVehicleNumber!,
            ...vehicleData,
            kycStatus: 'pending',
            rejectionReason: null,
          },
          select: {
            id: true,
            vehicleNumber: true,
            category: true,
            ownershipType: true,
            kycStatus: true,
            updatedAt: true,
          },
        });
      if (existing) {
        await tx.$executeRawUnsafe(
          `UPDATE public.cs_kyc_reviews
           SET rejection_details = COALESCE(rejection_details, '{}'::jsonb) #- ARRAY['vehicles', $2]
           WHERE driver_id = $1`,
          driverId,
          existing.id,
        ).catch(() => { });
      }
      await onboardingProgressService.markStepCompleted(driverId, 5, tx);
      return saved;
    });

    if (profile?.onboardingStatus === 'rejected' || profile?.onboardingStatus === 'approved') {
      await prisma.driverProfile.update({
        where: { id: driverId },
        data: { onboardingStatus: 'pending_verification' },
      });
    }

    res.json({ vehicle });
  } catch (err) {
    next(err);
  }
});

driverRouter.delete('/vehicles/:vehicleId', async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertNotBlocked(driverId);
    const { vehicleId } = req.params;

    const [profile, existing, csReviewRows] = await Promise.all([
      prisma.driverProfile.findUnique({
        where: { id: driverId },
        select: { crewId: true, fullName: true },
      }),
      prisma.driverVehicle.findFirst({
        where: { id: vehicleId, driverId },
      }),
      prisma.$queryRawUnsafe<{ rejection_details: Record<string, unknown> | null }[]>(
        'SELECT rejection_details FROM public.cs_kyc_reviews WHERE driver_id = $1 LIMIT 1',
        driverId,
      ).catch(() => []),
    ]);

    if (!existing) {
      throw new AppError(404, 'Vehicle not found', 'VEHICLE_NOT_FOUND');
    }

    const csVehiclesMap =
      (csReviewRows[0]?.rejection_details?.vehicles as
        | Record<string, { status?: string; reason?: string }>
        | undefined) ?? {};
    const csEntry = csVehiclesMap[existing.id];
    const csStatus = csEntry?.status?.toUpperCase();
    const effectiveVehicleStatus =
      existing.kycStatus === 'pending' && csStatus
        ? csStatus === 'APPROVED'
          ? 'approved'
          : csStatus === 'REJECTED'
            ? 'rejected'
            : 'pending'
        : existing.kycStatus;

    if (effectiveVehicleStatus === 'pending') {
      throw new AppError(
        403,
        'Pending vehicle cannot be deleted while verification is in progress.',
        'VEHICLE_DELETE_FORBIDDEN',
      );
    }

    const finalStatus = effectiveVehicleStatus === 'approved' ? 'APPROVED' : 'REJECTED';
    const finalReason =
      finalStatus === 'REJECTED' ? (existing.rejectionReason ?? csEntry?.reason ?? null) : null;
    const modelName =
      [
        existing.brandName,
        existing.bikeModel ||
        existing.carCategory ||
        existing.autoType ||
        existing.commercialServiceType ||
        '',
      ]
        .filter(Boolean)
        .join(' ') || null;

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS public.deleted_vehicles (
        id TEXT PRIMARY KEY,
        driver_id TEXT NOT NULL,
        crew_id TEXT NOT NULL,
        full_name TEXT NOT NULL,
        vehicle_id TEXT NOT NULL,
        vehicle_number INTEGER,
        category TEXT NOT NULL,
        ownership_type TEXT,
        rc_number TEXT,
        brand_name TEXT,
        model_name TEXT,
        vehicle_status TEXT NOT NULL,
        rejection_reason TEXT,
        vehicle_snapshot JSONB DEFAULT '{}'::jsonb,
        deleted_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    const archiveId = `${Date.now()}-${existing.id}`;

    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `INSERT INTO public.deleted_vehicles (
           id, driver_id, crew_id, full_name, vehicle_id, vehicle_number,
           category, ownership_type, rc_number, brand_name, model_name,
           vehicle_status, rejection_reason, vehicle_snapshot, deleted_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, NOW())`,
        archiveId,
        driverId,
        profile?.crewId ?? driverId,
        profile?.fullName ?? '',
        existing.id,
        existing.vehicleNumber ?? null,
        existing.category,
        existing.ownershipType,
        existing.rcNumber ?? null,
        existing.brandName ?? null,
        modelName,
        finalStatus,
        finalReason,
        JSON.stringify(existing),
      );
      await tx.driverVehicle.delete({
        where: { id: existing.id },
      });
      await tx.$executeRawUnsafe(
        `UPDATE public.cs_kyc_reviews
         SET rejection_details = COALESCE(rejection_details, '{}'::jsonb) #- ARRAY['vehicles', $2]
         WHERE driver_id = $1`,
        driverId,
        existing.id,
      ).catch(() => { });
    });

    res.json({ deleted: true, vehicleId: existing.id });
  } catch (err) {
    next(err);
  }
});

driverRouter.get('/onboarding-media', async (req, res, next) => {
  try {
    const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en';
    const media = await getOnboardingMediaFromDb(lang);
    res.json({ media });
  } catch (err) {
    next(err);
  }
});

driverRouter.post('/submit', async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 6);
    const profile = await prisma.driverProfile.findUnique({
      where: { id: driverId },
      select: { id: true, crewId: true },
    });

    if (!profile) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    const crewId = profile.crewId ?? (await generateUniqueCrewId());

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.driverProfile.update({
        where: { id: driverId },
        data: {
          crewId,
          onboardingStatus: 'pending_verification',
        },
        select: { id: true, crewId: true, onboardingStatus: true, updatedAt: true },
      });
      await onboardingProgressService.markStepCompleted(driverId, 6, tx);
      return saved;
    });

    res.json({ driver: updated, missingItems: [] });
  } catch (err) {
    next(err);
  }
});

driverRouter.post('/onboarding', validate({ body: onboardingSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    const { kyc, bank, serviceOption, serviceTier, vehicle } = req.body;
    const vehicleData = buildVehicleData(vehicle);

    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.driverProfile.update({
        where: { id: driverId },
        data: {
          serviceOption: SERVICE_OPTION_MAP[serviceOption as keyof typeof SERVICE_OPTION_MAP],
          serviceTier: serviceTier
            ? SERVICE_TIER_MAP[serviceTier as keyof typeof SERVICE_TIER_MAP]
            : null,
          onboardingStatus: 'pending_verification',
        },
        select: {
          id: true,
          onboardingStatus: true,
          serviceOption: true,
          serviceTier: true,
        },
      });

      await tx.driverKyc.upsert({
        where: { driverId },
        create: { driverId, ...kyc },
        update: { ...kyc, verified: false },
      });

      await tx.driverBankDetails.upsert({
        where: { driverId },
        create: {
          driverId,
          upiId: bank.upiId || null,
          accountHolderName: bank.bankAccountHolderName,
          accountNumber: bank.accountNumber,
          ifscCode: bank.ifscCode,
          bankName: bank.bankName,
          branchName: bank.branchName || null,
        },
        update: {
          upiId: bank.upiId || null,
          accountHolderName: bank.bankAccountHolderName,
          accountNumber: bank.accountNumber,
          ifscCode: bank.ifscCode,
          bankName: bank.bankName,
          branchName: bank.branchName || null,
        },
      });

      const existingVehicle = await tx.driverVehicle.findFirst({
        where: { driverId, category: vehicleData.category },
        select: { id: true },
      });

      if (existingVehicle) {
        await tx.driverVehicle.update({
          where: { id: existingVehicle.id },
          data: vehicleData,
        });
      } else {
        const maxExisting = await tx.driverVehicle.aggregate({
          where: { driverId },
          _max: { vehicleNumber: true },
        });
        const nextNum = Math.max(maxExisting._max.vehicleNumber ?? 0, 0) + 1;
        await tx.driverProfile.update({
          where: { id: driverId },
          data: { lastVehicleNumber: nextNum },
        });
        await tx.driverVehicle.create({
          data: { driverId, vehicleNumber: nextNum, ...vehicleData },
        });
      }

      return profile;
    });

    res.status(200).json({ driver: result });
  } catch (err) {
    next(err);
  }
});
