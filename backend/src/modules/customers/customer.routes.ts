import { ServiceOption, ServiceTier } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { validate } from '../../middleware/validate.js';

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
          isOnline: true,
          vehicles: {
            take: 1,
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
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

      res.json({ drivers });
    } catch (err) {
      next(err);
    }
  },
);
