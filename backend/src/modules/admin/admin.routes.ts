import { DocumentField, Prisma } from '@prisma/client';
import { Router } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { supabaseAdmin } from '../../lib/supabase.js';
import { requireAdmin } from '../../middleware/adminAuth.js';
import { validate } from '../../middleware/validate.js';
import {
  driverIdParamSchema,
  listDriversQuerySchema,
  sectionStatusSchema,
  updateStatusSchema,
  vehicleActionParamsSchema,
  verifyDocumentParamsSchema,
  verifyDocumentSchema,
  verifyKycSchema,
} from './admin.schema.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get('/drivers', validate({ query: listDriversQuerySchema }), async (req, res, next) => {
  try {
    const { status, serviceOption, isOnline, search, page, limit } = req.query as unknown as {
      status?: Prisma.DriverProfileWhereInput['onboardingStatus'];
      serviceOption?: Prisma.DriverProfileWhereInput['serviceOption'];
      isOnline?: boolean;
      search?: string;
      page: number;
      limit: number;
    };

    const where: Prisma.DriverProfileWhereInput = {
      onboardingStatus: status ?? { not: 'draft' },
      ...(serviceOption ? { serviceOption } : {}),
      ...(isOnline !== undefined ? { isOnline } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { crewId: { contains: search, mode: 'insensitive' } },
              { mobile: { contains: search } },
              { email: { contains: search, mode: 'insensitive' } },
              { username: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [drivers, total] = await Promise.all([
      prisma.driverProfile.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          kyc: true,
          bank: true,
          vehicles: { orderBy: { createdAt: 'asc' } },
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
      prisma.driverProfile.count({ where }),
    ]);

    res.json({
      drivers: drivers.map((d) => ({
        ...d,
        email: d.email?.endsWith('@drivers.happycrew.in') ? null : d.email,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/crew', async (_req, res, next) => {
  try {
    const crew = await prisma.driverProfile.findMany({
      where: {
        onboardingStatus: { not: 'draft' },
        kyc: { is: { verified: true } },
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        kyc: true,
        bank: true,
        vehicles: {
          where: { kycStatus: 'approved' },
          orderBy: { createdAt: 'asc' },
        },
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

    res.json({
      crew: crew.map((d) => ({
        ...d,
        email: d.email?.endsWith('@drivers.happycrew.in') ? null : d.email,
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/drivers/:id', validate({ params: driverIdParamSchema }), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const driver = await prisma.driverProfile.findUnique({
      where: { id },
      include: {
        kyc: true,
        bank: true,
        vehicles: {
          where: { kycStatus: 'approved' },
          orderBy: { createdAt: 'asc' },
        },
        documents: {
          orderBy: { field: 'asc' },
          select: {
            id: true,
            field: true,
            fileName: true,
            mimeType: true,
            sizeBytes: true,
            verified: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!driver) {
      throw new AppError(404, 'Driver not found', 'DRIVER_NOT_FOUND');
    }

    res.json({
      driver: {
        ...driver,
        email: driver.email?.endsWith('@drivers.happycrew.in') ? null : driver.email,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get(
  '/drivers/:id/documents/:field/view-url',
  validate({ params: verifyDocumentParamsSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const field = req.params.field as DocumentField;

      const doc = await prisma.driverDocument.findUnique({
        where: { driverId_field: { driverId: id, field } },
        select: { storagePath: true, fileName: true, mimeType: true },
      });

      if (!doc) {
        throw new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND');
      }

      const { data, error } = await supabaseAdmin.storage
        .from(env.SUPABASE_STORAGE_BUCKET)
        .createSignedUrl(doc.storagePath, 300);

      if (error || !data) {
        throw new AppError(502, 'Could not generate view URL', 'STORAGE_ERROR');
      }

      res.json({
        viewUrl: data.signedUrl,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        expiresInSeconds: 300,
      });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/drivers/:id/status',
  validate({ params: driverIdParamSchema, body: updateStatusSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const { onboardingStatus } = req.body;

      if (onboardingStatus === 'approved') {
        const current = await prisma.driverProfile.findUnique({
          where: { id },
          select: {
            kyc: { select: { verified: true } },
            bank: { select: { id: true } },
            vehicles: { select: { id: true }, take: 1 },
          },
        });
        if (!current) {
          throw new AppError(404, 'Driver not found', 'DRIVER_NOT_FOUND');
        }
        if (!current.kyc?.verified || !current.bank || current.vehicles.length === 0) {
          throw new AppError(
            400,
            'All KYC sections (Personal, Bank, and Vehicle) must be completed and verified before approving.',
            'ALL_KYC_SECTIONS_REQUIRED',
          );
        }
      }

      const driver = await prisma.driverProfile.update({
        where: { id },
        data: { onboardingStatus },
        select: {
          id: true,
          crewId: true,
          fullName: true,
          onboardingStatus: true,
          isOnline: true,
          updatedAt: true,
        },
      });

      res.json({ driver });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/drivers/:id/kyc',
  validate({ params: driverIdParamSchema, body: verifyKycSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const { verified, status, rejectionReason } = req.body;
      const nextStatus = status ?? (verified ? 'approved' : 'rejected');
      const nextVerified = nextStatus === 'approved';

      const kyc = await prisma.driverKyc.update({
        where: { driverId: id },
        data: {
          verified: nextVerified,
          kycStatus: nextStatus,
          rejectionReason: nextStatus === 'rejected' ? rejectionReason ?? null : null,
        },
        select: { id: true, driverId: true, verified: true, kycStatus: true, updatedAt: true },
      });

      if (nextStatus === 'rejected') {
        await prisma.driverProfile.update({
          where: { id },
          data: { onboardingStatus: 'rejected' },
        });
      }

      res.json({ kyc });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/drivers/:id/bank',
  validate({ params: driverIdParamSchema, body: sectionStatusSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const { status, rejectionReason } = req.body;

      const bank = await prisma.driverBankDetails.update({
        where: { driverId: id },
        data: {
          kycStatus: status,
          rejectionReason: status === 'rejected' ? rejectionReason ?? null : null,
        },
        select: { id: true, driverId: true, kycStatus: true, updatedAt: true },
      });

      if (status === 'rejected') {
        await prisma.driverProfile.update({
          where: { id },
          data: { onboardingStatus: 'rejected' },
        });
      }

      res.json({ bank });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/drivers/:id/vehicles/:vehicleId',
  validate({ params: vehicleActionParamsSchema, body: sectionStatusSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const vehicleId = String(req.params.vehicleId);
      const { status, rejectionReason } = req.body;

      const existing = await prisma.driverVehicle.findFirst({
        where: { id: vehicleId, driverId: id },
        select: { id: true },
      });
      if (!existing) {
        throw new AppError(404, 'Vehicle not found', 'VEHICLE_NOT_FOUND');
      }

      const vehicle = await prisma.driverVehicle.update({
        where: { id: vehicleId },
        data: {
          kycStatus: status,
          rejectionReason: status === 'rejected' ? rejectionReason ?? null : null,
        },
        select: { id: true, driverId: true, category: true, kycStatus: true, updatedAt: true },
      });

      res.json({ vehicle });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/drivers/:id/documents/:field',
  validate({ params: verifyDocumentParamsSchema, body: verifyDocumentSchema }),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const field = req.params.field as DocumentField;
      const { verified } = req.body;

      const document = await prisma.driverDocument.update({
        where: { driverId_field: { driverId: id, field } },
        data: { verified },
        select: { id: true, driverId: true, field: true, verified: true, updatedAt: true },
      });

      res.json({ document });
    } catch (err) {
      next(err);
    }
  },
);
