import { type RequestHandler, Router } from 'express';
import path from 'node:path';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { prisma as defaultPrisma } from '../../lib/prisma.js';
import { supabaseAdmin as defaultSupabaseAdmin } from '../../lib/supabase.js';
import { requireAuth as defaultRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  ALLOWED_MIME_TYPES,
  DOCUMENT_FIELD_MAP,
  documentFieldParamSchema,
  uploadUrlSchema,
} from './document.schema.js';

export interface DocumentRouterDeps {
  prisma: Pick<typeof defaultPrisma, 'driverProfile' | 'driverDocument'>;
  supabaseAdmin: Pick<typeof defaultSupabaseAdmin, 'storage'>;
  requireAuth: RequestHandler;
}

export function createDocumentRouter(
  deps: DocumentRouterDeps = {
    prisma: defaultPrisma,
    supabaseAdmin: defaultSupabaseAdmin,
    requireAuth: defaultRequireAuth,
  },
) {
  const { prisma, supabaseAdmin, requireAuth } = deps;
  const router = Router();

  router.use(requireAuth);

  let bucketReady = false;

  async function ensureStorageBucket() {
    if (bucketReady) return;
    const { data } = await supabaseAdmin.storage.getBucket(env.SUPABASE_STORAGE_BUCKET);
    if (!data) {
      const { error } = await supabaseAdmin.storage.createBucket(env.SUPABASE_STORAGE_BUCKET, {
        public: false,
      });
      if (error && !error.message.toLowerCase().includes('already exists')) {
        throw new AppError(502, 'Could not initialize storage bucket', 'STORAGE_BUCKET_ERROR');
      }
    }
    bucketReady = true;
  }

  router.post('/upload-url', validate({ body: uploadUrlSchema }), async (req, res, next) => {
    try {
      const driverId = req.user!.id;
      const { field, fileName, mimeType, sizeBytes } = req.body;
      const prismaField = DOCUMENT_FIELD_MAP[field];
      if (!prismaField) {
        throw new AppError(400, 'Invalid document field', 'INVALID_FIELD');
      }
      const ext = ALLOWED_MIME_TYPES[mimeType as keyof typeof ALLOWED_MIME_TYPES];
      const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${driverId}/${prismaField}.${ext}`;

      const driverExists = await prisma.driverProfile.findUnique({
        where: { id: driverId },
        select: { id: true },
      });
      if (!driverExists) {
        throw new AppError(
          401,
          'Driver profile not found for this session. Please complete Step 1 again.',
          'PROFILE_NOT_FOUND',
        );
      }

      await ensureStorageBucket();

      const existingDoc = await prisma.driverDocument.findUnique({
        where: { driverId_field: { driverId, field: prismaField } },
        select: { storagePath: true },
      });

      if (existingDoc && existingDoc.storagePath !== storagePath) {
        await supabaseAdmin.storage
          .from(env.SUPABASE_STORAGE_BUCKET)
          .remove([existingDoc.storagePath])
          .catch(() => {});
      }

      const { data, error } = await supabaseAdmin.storage
        .from(env.SUPABASE_STORAGE_BUCKET)
        .createSignedUploadUrl(storagePath, { upsert: true });

      if (error || !data) {
        throw new AppError(502, 'Could not create upload URL', 'STORAGE_ERROR');
      }

      await prisma.driverDocument.upsert({
        where: { driverId_field: { driverId, field: prismaField } },
        create: {
          driverId,
          field: prismaField,
          storagePath,
          fileName: safeName,
          mimeType,
          sizeBytes: sizeBytes ?? null,
        },
        update: {
          storagePath,
          fileName: safeName,
          mimeType,
          sizeBytes: sizeBytes ?? null,
          verified: false,
        },
      });

      res.status(201).json({
        uploadUrl: data.signedUrl,
        token: data.token,
        path: data.path,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:field/confirm',
    validate({ params: documentFieldParamSchema }),
    async (req, res, next) => {
      try {
        const driverId = req.user!.id;
        const rawField = String(req.params.field);
        const prismaField =
          DOCUMENT_FIELD_MAP[rawField] ??
          (Object.values(DOCUMENT_FIELD_MAP).includes(rawField as never)
            ? (rawField as (typeof DOCUMENT_FIELD_MAP)[string])
            : undefined);
        if (!prismaField) {
          throw new AppError(400, 'Invalid document field', 'INVALID_FIELD');
        }

        const now = new Date();
        await Promise.all([
          prisma.driverDocument.updateMany({
            where: { driverId, field: prismaField },
            data: { updatedAt: now },
          }),
          prisma.driverProfile.update({
            where: { id: driverId },
            data: { updatedAt: now },
            select: { id: true },
          }),
        ]);

        res.json({ confirmed: true, field: prismaField, updatedAt: now.toISOString() });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/:field/view-url',
    validate({ params: documentFieldParamSchema }),
    async (req, res, next) => {
      try {
        const driverId = req.user!.id;
        const rawField = String(req.params.field);
        const prismaField =
          DOCUMENT_FIELD_MAP[rawField] ??
          (Object.values(DOCUMENT_FIELD_MAP).includes(rawField as never)
            ? (rawField as (typeof DOCUMENT_FIELD_MAP)[string])
            : undefined);
        if (!prismaField) {
          throw new AppError(400, 'Invalid document field', 'INVALID_FIELD');
        }

        const doc = await prisma.driverDocument.findUnique({
          where: { driverId_field: { driverId, field: prismaField } },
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

  router.delete(
    '/:field',
    validate({ params: documentFieldParamSchema }),
    async (req, res, next) => {
      try {
        const driverId = req.user!.id;
        const rawField = String(req.params.field);
        const prismaField =
          DOCUMENT_FIELD_MAP[rawField] ??
          (Object.values(DOCUMENT_FIELD_MAP).includes(rawField as never)
            ? (rawField as (typeof DOCUMENT_FIELD_MAP)[string])
            : undefined);
        if (!prismaField) {
          throw new AppError(400, 'Invalid document field', 'INVALID_FIELD');
        }

        const existing = await prisma.driverDocument.findUnique({
          where: { driverId_field: { driverId, field: prismaField } },
          select: { storagePath: true },
        });

        if (existing) {
          await prisma.driverDocument.deleteMany({
            where: { driverId, field: prismaField },
          });
          await supabaseAdmin.storage
            .from(env.SUPABASE_STORAGE_BUCKET)
            .remove([existing.storagePath])
            .catch(() => {});
        }

        res.json({ deleted: true, field: prismaField });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const documentRouter = createDocumentRouter();
