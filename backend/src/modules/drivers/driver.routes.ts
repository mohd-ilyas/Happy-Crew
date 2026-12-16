import { Router } from 'express';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  OWNERSHIP_TYPE_MAP,
  SERVICE_OPTION_MAP,
  SERVICE_TIER_MAP,
  VEHICLE_CATEGORY_MAP,
  onboardingSchema,
  parseDdMmYyyy,
  updateProfileSchema,
} from './driver.schema.js';

export const driverRouter = Router();

driverRouter.use(requireAuth);

function maskTail(value: string, visible = 4): string {
  if (value.length <= visible) return value;
  return `${'*'.repeat(value.length - visible)}${value.slice(-visible)}`;
}

driverRouter.get('/me', async (req, res, next) => {
  try {
    const profile = await prisma.driverProfile.findUnique({
      where: { id: req.user!.id },
      include: {
        kyc: true,
        bank: true,
        vehicle: true,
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

    res.json({
      driver: {
        ...profile,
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
    const { fullName, email, dob, gender, languages, isOnline } = req.body;
    const parsedDob = dob ? parseDdMmYyyy(dob) : undefined;
    if (dob && !parsedDob) {
      throw new AppError(400, 'Invalid date of birth', 'INVALID_DOB');
    }

    const driver = await prisma.driverProfile.update({
      where: { id: req.user!.id },
      data: {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(email !== undefined ? { email: email.toLowerCase() } : {}),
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

driverRouter.post('/onboarding', validate({ body: onboardingSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    const { kyc, bank, serviceOption, serviceTier, vehicle } = req.body;

    if (vehicle.ownershipType !== 'own' && !vehicle.ownerConsent) {
      throw new AppError(400, 'Owner consent is required for non-owned vehicles', 'CONSENT_REQUIRED');
    }

    const vehicleData = {
      category: VEHICLE_CATEGORY_MAP[vehicle.category as keyof typeof VEHICLE_CATEGORY_MAP],
      ownershipType: OWNERSHIP_TYPE_MAP[vehicle.ownershipType as keyof typeof OWNERSHIP_TYPE_MAP],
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

    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.driverProfile.update({
        where: { id: driverId },
        data: {
          serviceOption: SERVICE_OPTION_MAP[serviceOption as keyof typeof SERVICE_OPTION_MAP],
          serviceTier: SERVICE_TIER_MAP[serviceTier as keyof typeof SERVICE_TIER_MAP],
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

      await tx.driverVehicle.upsert({
        where: { driverId },
        create: { driverId, ...vehicleData },
        update: vehicleData,
      });

      return profile;
    });

    res.status(200).json({ driver: result });
  } catch (err) {
    next(err);
  }
});
