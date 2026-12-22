import { ServiceOption, ServiceTier } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { validate } from '../../middleware/validate.js';
import { computeDriverKycState, getCsReviewsByDriverIds } from '../drivers/csReview.service.js';

export const customerRouter = Router();

const availableDriversQuerySchema = z.object({
  serviceOption: z.nativeEnum(ServiceOption).optional(),
  serviceTier: z.nativeEnum(ServiceTier).optional(),
});

customerRouter.get(
  '/drivers/available',
  validate({ query: availableDriversQuerySchema }),
  async (req, res, next) => {
    try {
      const { serviceOption, serviceTier } = req.query as {
        serviceOption?: ServiceOption;
        serviceTier?: ServiceTier;
      };

      const drivers = await prisma.driverProfile.findMany({
        where: {
          onboardingStatus: 'approved',
          isOnline: true,
          ...(serviceOption ? { serviceOption } : {}),
          ...(serviceTier ? { serviceTier } : {}),
        },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          crewId: true,
          fullName: true,
          gender: true,
          languages: true,
          serviceOption: true,
          serviceTier: true,
          onboardingStatus: true,
          isOnline: true,
          kyc: { select: { verified: true, updatedAt: true } },
          bank: { select: { locked: true, updatedAt: true } },
          documents: {
            where: { field: 'vehicle_rc' },
            select: { field: true, verified: true },
          },
          vehicles: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              updatedAt: true,
              category: true,
              brandName: true,
              bikeModel: true,
              autoType: true,
              carCategory: true,
              commercialServiceType: true,
              vehicleColor: true,
              fuelType: true,
              acAvailable: true,
              passengerCapacity: true,
            },
          },
        },
      });

      const reviewsMap = await getCsReviewsByDriverIds(drivers.map((d) => d.id));
      const eligibleDrivers = drivers
        .map((d) => {
          const review = reviewsMap.get(d.id) ?? {
            driverId: d.id,
            rejectionReason: '',
            rejectionDetails: {},
          };
          const kycState = computeDriverKycState(d, review);
          if (!kycState.canGoOnline) return null;
          const approvedVehicles = d.vehicles
            .filter((v) => kycState.vehicleStatuses[v.id]?.status === 'APPROVED')
            .map(({ updatedAt: _u, ...rest }) => rest);
          if (approvedVehicles.length === 0) return null;
          return {
            id: d.id,
            crewId: d.crewId,
            fullName: d.fullName,
            gender: d.gender,
            languages: d.languages,
            serviceOption: d.serviceOption,
            serviceTier: d.serviceTier,
            isOnline: true,
            vehicles: approvedVehicles,
          };
        })
        .filter((d): d is NonNullable<typeof d> => d !== null);

      res.json({ drivers: eligibleDrivers });
    } catch (err) {
      next(err);
    }
  },
);
