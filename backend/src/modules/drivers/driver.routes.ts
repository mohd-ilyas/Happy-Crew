import { Router } from 'express';
import { generateUniqueCrewId } from '../../lib/crewId.js';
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
  kycSchema,
  onboardingDraftSchema,
  onboardingSchema,
  parseDdMmYyyy,
  serviceSchema,
  updateProfileSchema,
  vehicleSchema,
} from './driver.schema.js';
import { contactChangeService } from './contactChange.service.js';
import {
  assertDriverNotBlocked,
  computeDriverKycState,
  getCsReviewByDriverId,
  updateCsReviewDetails,
} from './csReview.service.js';
import {
  buildOnboardingProgressSummary,
  onboardingProgressService,
} from './onboardingProgress.service.js';

export const driverRouter = Router();

driverRouter.use(requireAuth);

function maskTail(value: string, visible = 4): string {
  if (value.length <= visible) return value;
  return `${'*'.repeat(value.length - visible)}${value.slice(-visible)}`;
}

function buildVehicleData(vehicle: VehicleInput) {
  if (vehicle.ownershipType !== 'own' && !vehicle.ownerConsent) {
    throw new AppError(400, 'Owner consent is required for non-owned vehicles', 'CONSENT_REQUIRED');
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
    const profile = await prisma.driverProfile.findUnique({
      where: { id: req.user!.id },
      include: {
        kyc: true,
        bank: true,
        vehicles: { orderBy: { createdAt: 'asc' } },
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
    });

    if (!profile) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    const [onboardingProgress, review] = await Promise.all([
      Promise.resolve(buildOnboardingProgressSummary(profile)),
      getCsReviewByDriverId(profile.id),
    ]);

    const kycState = computeDriverKycState(profile, review);

    if (profile.isOnline && !kycState.canGoOnline) {
      await prisma.driverProfile
        .update({
          where: { id: profile.id },
          data: { isOnline: false },
        })
        .catch(() => {});
    }

    const vehiclesWithStatus = profile.vehicles.map((v) => ({
      ...v,
      status: kycState.vehicleStatuses[v.id]?.status ?? 'PENDING',
      reason: kycState.vehicleStatuses[v.id]?.reason ?? '',
    }));

    res.json({
      driver: {
        ...profile,
        isOnline: kycState.canGoOnline ? profile.isOnline : false,
        email: profile.email?.endsWith('@drivers.happycrew.in') ? null : profile.email,
        onboardingProgress,
        accountStatus: kycState.accountStatus,
        isBlocked: kycState.isBlocked,
        blockReason: kycState.blockReason,
        blockedAt: kycState.blockedAt,
        blockedBy: kycState.blockedBy,
        personalStatus: kycState.personalStatus,
        personalReason: kycState.personalReason,
        bankStatus: kycState.bankStatus,
        bankReason: kycState.bankReason,
        vehicleStatus: kycState.vehicleStatus,
        vehicleStatuses: kycState.vehicleStatuses,
        canGoOnline: kycState.canGoOnline,
        allKycApproved: kycState.allKycApproved,
        rejectionReason: kycState.rejectionReason,
        rejectionDetails: kycState.rejectionDetails,
        vehicles: vehiclesWithStatus,
        vehicle: vehiclesWithStatus[0] ?? null,
        kyc: profile.kyc
          ? {
              ...profile.kyc,
              aadhaarNumber: maskTail(profile.kyc.aadhaarNumber),
              panNumber: maskTail(profile.kyc.panNumber),
            }
          : null,
        bank: profile.bank
          ? {
              ...profile.bank,
              accountNumber: maskTail(profile.bank.accountNumber),
            }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

driverRouter.patch('/me', validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertDriverNotBlocked(driverId);

    const { fullName, mobile, email, dob, gender, languages, isOnline } = req.body;
    if (mobile !== undefined) {
      throw new AppError(
        400,
        'Mobile number can only be changed via OTP verification',
        'UNVERIFIED_CONTACT_CHANGE',
      );
    }

    if (isOnline === true) {
      const [currentProfile, review] = await Promise.all([
        prisma.driverProfile.findUnique({
          where: { id: driverId },
          include: {
            kyc: { select: { verified: true, updatedAt: true } },
            bank: { select: { locked: true, updatedAt: true } },
            vehicles: { select: { id: true, updatedAt: true } },
            documents: { select: { field: true, verified: true } },
          },
        }),
        getCsReviewByDriverId(driverId),
      ]);
      if (!currentProfile) {
        throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
      }
      const kycState = computeDriverKycState(currentProfile, review);
      if (!kycState.canGoOnline) {
        throw new AppError(
          403,
          'Personal KYC, Bank KYC, and at least one Vehicle KYC must be approved before going online.',
          'NOT_ELIGIBLE_FOR_ONLINE',
        );
      }
    }

    if (fullName !== undefined || dob !== undefined) {
      const current = await prisma.driverProfile.findUnique({
        where: { id: req.user!.id },
        select: { onboardingStatus: true },
      });
      if (current && current.onboardingStatus !== 'rejected' && current.onboardingStatus !== 'draft') {
        throw new AppError(
          403,
          'Full name and date of birth can only be edited when KYC is rejected.',
          'PROFILE_LOCKED',
        );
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
  '/contact/mobile/send',
  validate({ body: contactMobileSendSchema }),
  async (req, res, next) => {
    try {
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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
      await assertDriverNotBlocked(req.user!.id);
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

driverRouter.put('/kyc', validate({ body: kycSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertDriverNotBlocked(driverId);
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 2);

    const [profileForState, review] = await Promise.all([
      prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: {
          kyc: { select: { verified: true, updatedAt: true } },
          bank: { select: { locked: true, updatedAt: true } },
          vehicles: { select: { id: true, updatedAt: true } },
          documents: { select: { field: true, verified: true } },
        },
      }),
      getCsReviewByDriverId(driverId),
    ]);

    if (!profileForState) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    const kycState = computeDriverKycState(profileForState, review);
    if (
      kycState.personalStatus === 'APPROVED' ||
      (kycState.personalStatus === 'PENDING' && profileForState.onboardingStatus !== 'draft')
    ) {
      throw new AppError(
        403,
        'Personal KYC cannot be edited while pending review or approved.',
        'KYC_LOCKED',
      );
    }

    const kyc = await prisma.$transaction(async (tx) => {
      const existing = await tx.driverKyc.findUnique({
        where: { driverId },
        select: { aadhaarNumber: true, panNumber: true },
      });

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
          verified: false,
        },
        update: {
          aadhaarNumber: resolvedAadhaar,
          panNumber: resolvedPan,
          drivingLicenseNumber,
          verified: false,
        },
        select: { id: true, drivingLicenseNumber: true, verified: true, updatedAt: true },
      });

      await onboardingProgressService.markStepCompleted(driverId, 2, tx);
      return saved;
    });

    await Promise.all([
      prisma.driverProfile.updateMany({
        where: { id: driverId, onboardingStatus: 'rejected' },
        data: { onboardingStatus: 'pending_verification' },
      }),
      updateCsReviewDetails(driverId, (details) => {
        delete details.personal;
        return details;
      }),
    ]);

    res.json({ kyc });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/bank', validate({ body: bankSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertDriverNotBlocked(driverId);
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 3);
    const {
      upiId,
      bankAccountHolderName,
      accountNumber,
      ifscCode,
      bankName,
      branchName,
    } = req.body;

    const [profile, existing, review] = await Promise.all([
      prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: {
          kyc: { select: { verified: true, updatedAt: true } },
          bank: { select: { locked: true, updatedAt: true } },
          vehicles: { select: { id: true, updatedAt: true } },
          documents: { select: { field: true, verified: true } },
        },
      }),
      prisma.driverBankDetails.findUnique({
        where: { driverId },
        select: { accountNumber: true, locked: true },
      }),
      getCsReviewByDriverId(driverId),
    ]);

    if (!profile) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    const kycState = computeDriverKycState(profile, review);
    if (kycState.bankStatus === 'PENDING' && profile.onboardingStatus !== 'draft') {
      throw new AppError(
        403,
        'Bank Account KYC is pending verification and cannot be edited.',
        'BANK_LOCKED',
      );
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
        },
        update: {
          upiId: upiId || null,
          accountHolderName: bankAccountHolderName,
          accountNumber: resolvedAccountNumber,
          ifscCode,
          bankName,
          branchName: branchName || null,
          locked: false,
        },
        select: { id: true, bankName: true, ifscCode: true, locked: true, updatedAt: true },
      });
      await onboardingProgressService.markStepCompleted(driverId, 3, tx);
      return saved;
    });

    await Promise.all([
      prisma.driverProfile.update({
        where: { id: driverId },
        data: {
          isOnline: false,
          ...(profile.onboardingStatus !== 'draft'
            ? { onboardingStatus: 'pending_verification' }
            : {}),
        },
      }),
      updateCsReviewDetails(driverId, (details) => {
        delete details.bank;
        return details;
      }),
    ]);

    res.json({ bank });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/service', validate({ body: serviceSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertDriverNotBlocked(driverId);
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

driverRouter.put('/vehicle', validate({ body: vehicleSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertDriverNotBlocked(driverId);
    await onboardingProgressService.assertPreviousStepCompleted(driverId, 5);
    const { vehicleId } = req.body;
    const vehicleData = buildVehicleData(req.body);

    const [profile, review] = await Promise.all([
      prisma.driverProfile.findUnique({
        where: { id: driverId },
        include: {
          kyc: { select: { verified: true, updatedAt: true } },
          bank: { select: { locked: true, updatedAt: true } },
          vehicles: { select: { id: true, updatedAt: true } },
          documents: { select: { field: true, verified: true } },
        },
      }),
      getCsReviewByDriverId(driverId),
    ]);

    if (!profile) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }

    const kycState = computeDriverKycState(profile, review);

    if (vehicleId) {
      const ownsVehicle = profile.vehicles.some((v) => v.id === vehicleId);
      if (!ownsVehicle) {
        throw new AppError(404, 'Vehicle not found', 'VEHICLE_NOT_FOUND');
      }
      const existingStatus = kycState.vehicleStatuses[vehicleId]?.status;
      if (
        (existingStatus === 'APPROVED' || existingStatus === 'PENDING') &&
        profile.onboardingStatus !== 'draft'
      ) {
        throw new AppError(
          403,
          'Vehicle details are pending review or approved and cannot be edited.',
          'VEHICLE_LOCKED',
        );
      }
    }

    const vehicle = await prisma.$transaction(async (tx) => {
      const saved = vehicleId
        ? await tx.driverVehicle.update({
            where: { id: vehicleId },
            data: vehicleData,
            select: { id: true, category: true, ownershipType: true, updatedAt: true },
          })
        : await tx.driverVehicle.create({
            data: { driverId, ...vehicleData },
            select: { id: true, category: true, ownershipType: true, updatedAt: true },
          });
      await onboardingProgressService.markStepCompleted(driverId, 5, tx);
      return saved;
    });

    await Promise.all([
      profile.onboardingStatus === 'rejected'
        ? prisma.driverProfile.update({
            where: { id: driverId },
            data: { onboardingStatus: 'pending_verification' },
          })
        : Promise.resolve(),
      updateCsReviewDetails(driverId, (details) => {
        const vehicles = { ...(details.vehicles ?? {}) };
        vehicles[vehicle.id] = { status: 'PENDING', reason: '' };
        details.vehicles = vehicles;
        delete details.vehicle;
        return details;
      }),
    ]);

    res.json({ vehicle });
  } catch (err) {
    next(err);
  }
});

driverRouter.post('/submit', async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    await assertDriverNotBlocked(driverId);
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
        await tx.driverVehicle.create({
          data: { driverId, ...vehicleData },
        });
      }

      return profile;
    });

    res.status(200).json({ driver: result });
  } catch (err) {
    next(err);
  }
});
