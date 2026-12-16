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
  kycSchema,
  onboardingSchema,
  parseDdMmYyyy,
  serviceSchema,
  updateProfileSchema,
  vehicleSchema,
} from './driver.schema.js';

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

driverRouter.put('/kyc', validate({ body: kycSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    const kyc = await prisma.driverKyc.upsert({
      where: { driverId },
      create: { driverId, ...req.body },
      update: { ...req.body, verified: false },
      select: { id: true, drivingLicenseNumber: true, verified: true, updatedAt: true },
    });

    res.json({ kyc });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/bank', validate({ body: bankSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    const { upiId, bankAccountHolderName, accountNumber, ifscCode, bankName, branchName } = req.body;

    const bank = await prisma.driverBankDetails.upsert({
      where: { driverId },
      create: {
        driverId,
        upiId: upiId || null,
        accountHolderName: bankAccountHolderName,
        accountNumber,
        ifscCode,
        bankName,
        branchName: branchName || null,
      },
      update: {
        upiId: upiId || null,
        accountHolderName: bankAccountHolderName,
        accountNumber,
        ifscCode,
        bankName,
        branchName: branchName || null,
      },
      select: { id: true, bankName: true, ifscCode: true, updatedAt: true },
    });

    res.json({ bank });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/service', validate({ body: serviceSchema }), async (req, res, next) => {
  try {
    const { serviceOption, serviceTier } = req.body;
    const driver = await prisma.driverProfile.update({
      where: { id: req.user!.id },
      data: {
        serviceOption: SERVICE_OPTION_MAP[serviceOption as keyof typeof SERVICE_OPTION_MAP],
        serviceTier: serviceTier
          ? SERVICE_TIER_MAP[serviceTier as keyof typeof SERVICE_TIER_MAP]
          : null,
      },
      select: { id: true, serviceOption: true, serviceTier: true, updatedAt: true },
    });

    res.json({ driver });
  } catch (err) {
    next(err);
  }
});

driverRouter.put('/vehicle', validate({ body: vehicleSchema }), async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    const vehicleData = buildVehicleData(req.body);

    const vehicle = await prisma.driverVehicle.upsert({
      where: { driverId },
      create: { driverId, ...vehicleData },
      update: vehicleData,
      select: { id: true, category: true, ownershipType: true, updatedAt: true },
    });

    res.json({ vehicle });
  } catch (err) {
    next(err);
  }
});

driverRouter.post('/submit', async (req, res, next) => {
  try {
    const driverId = req.user!.id;
    const profile = await prisma.driverProfile.findUnique({
      where: { id: driverId },
      include: {
        kyc: { select: { id: true } },
        bank: { select: { id: true } },
        vehicle: { select: { id: true } },
      },
    });

    if (!profile) {
      throw new AppError(404, 'Driver profile not found', 'PROFILE_NOT_FOUND');
    }
    if (!profile.kyc) {
      throw new AppError(400, 'Complete KYC details before submitting', 'KYC_REQUIRED');
    }
    if (!profile.bank) {
      throw new AppError(400, 'Complete bank details before submitting', 'BANK_REQUIRED');
    }
    if (!profile.serviceOption) {
      throw new AppError(400, 'Select a service option before submitting', 'SERVICE_REQUIRED');
    }
    if (!profile.vehicle) {
      throw new AppError(400, 'Complete vehicle details before submitting', 'VEHICLE_REQUIRED');
    }

    const crewId = profile.crewId ?? (await generateUniqueCrewId());

    const updated = await prisma.driverProfile.update({
      where: { id: driverId },
      data: {
        crewId,
        onboardingStatus: 'pending_verification',
      },
      select: { id: true, crewId: true, onboardingStatus: true, updatedAt: true },
    });

    res.json({ driver: updated });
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
