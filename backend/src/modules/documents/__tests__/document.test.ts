import assert from 'node:assert/strict';
import http from 'node:http';
import { after, beforeEach, describe, it } from 'node:test';
import express, { type RequestHandler } from 'express';
import { errorHandler } from '../../../middleware/errorHandler.js';
import { verifyDocumentParamsSchema } from '../../admin/admin.schema.js';
import { createDocumentRouter } from '../document.routes.js';
import {
  DOCUMENT_FIELD_MAP,
  documentFieldParamSchema,
  uploadUrlSchema,
} from '../document.schema.js';

interface StoredDocument {
  driverId: string;
  field: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number | null;
  verified: boolean;
}

describe('RC front and back document validation and routes', () => {
  const driverId = '11111111-1111-4111-8111-111111111111';
  const docStore = new Map<string, StoredDocument>();
  const removedPaths: string[] = [];

  const keyFor = (dId: string, field: string) => `${dId}:${field}`;

  const stubRequireAuth: RequestHandler = (req, res, next) => {
    if (req.headers.authorization !== 'Bearer valid-token') {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } });
      return;
    }
    req.user = { id: driverId, email: 'crew@example.com' };
    next();
  };

  const stubPrisma = {
    async $transaction(ops: Promise<unknown>[]) {
      return Promise.all(ops);
    },
    driverProfile: {
      async findUnique(args: { where: { id: string } }) {
        return args.where.id === driverId ? { id: driverId } : null;
      },
      async update(args: { where: { id: string }; data: { updatedAt: Date } }) {
        return { id: args.where.id, updatedAt: args.data.updatedAt };
      },
    },
    driverDocument: {
      async upsert(args: {
        where: { driverId_field: { driverId: string; field: string } };
        create: StoredDocument;
        update: Partial<StoredDocument>;
      }) {
        const k = keyFor(args.where.driverId_field.driverId, args.where.driverId_field.field);
        const existing = docStore.get(k);
        const next: StoredDocument = existing
          ? { ...existing, ...args.update }
          : { ...args.create, verified: false };
        docStore.set(k, next);
        return next;
      },
      async findUnique(args: { where: { driverId_field: { driverId: string; field: string } } }) {
        const k = keyFor(args.where.driverId_field.driverId, args.where.driverId_field.field);
        return docStore.get(k) ?? null;
      },
      async updateMany(args: { where: { driverId: string; field: string } }) {
        const existing = docStore.get(keyFor(args.where.driverId, args.where.field));
        return { count: existing ? 1 : 0 };
      },
      async deleteMany(args: { where: { driverId: string; field: string } }) {
        const deleted = docStore.delete(keyFor(args.where.driverId, args.where.field));
        return { count: deleted ? 1 : 0 };
      },
    },
  };

  const stubSupabaseAdmin = {
    storage: {
      async getBucket() {
        return { data: { id: 'driver-documents' }, error: null };
      },
      async createBucket() {
        return { data: { name: 'driver-documents' }, error: null };
      },
      from() {
        return {
          async createSignedUploadUrl(storagePath: string) {
            return {
              data: {
                signedUrl: `https://storage.test/upload/${storagePath}`,
                token: `tok-${storagePath}`,
                path: storagePath,
              },
              error: null,
            };
          },
          async createSignedUrl(storagePath: string) {
            return {
              data: {
                signedUrl: `https://storage.test/view/${storagePath}`,
              },
              error: null,
            };
          },
          async remove(paths: string[]) {
            removedPaths.push(...paths);
            return { data: paths, error: null };
          },
        };
      },
    },
  };

  const app = express();
  app.use(express.json());
  app.use(
    '/api/documents',
    createDocumentRouter({
      prisma: stubPrisma as never,
      supabaseAdmin: stubSupabaseAdmin as never,
      requireAuth: stubRequireAuth,
    }),
  );
  app.use(errorHandler);

  let server: http.Server | undefined;
  let baseUrl = '';

  beforeEach(() => {
    docStore.clear();
    removedPaths.length = 0;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
  });

  async function ensureServer() {
    if (server) return;
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server!.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  }

  it('1. validates vehicleRcFront, vehicleRcBack, and legacy vehicleRc in schemas', () => {
    assert.equal(DOCUMENT_FIELD_MAP.vehicleRcFront, 'vehicle_rc_front');
    assert.equal(DOCUMENT_FIELD_MAP.vehicleRcBack, 'vehicle_rc_back');
    assert.equal(DOCUMENT_FIELD_MAP.vehicleRc, 'vehicle_rc');

    for (const field of ['vehicleRcFront', 'vehicleRcBack', 'vehicleRc'] as const) {
      const parsed = uploadUrlSchema.safeParse({
        field,
        fileName: `${field}.jpg`,
        mimeType: 'image/jpeg',
        sizeBytes: 2048,
      });
      assert.equal(parsed.success, true, `Expected ${field} to pass uploadUrlSchema`);
    }

    const invalid = uploadUrlSchema.safeParse({
      field: 'unknownField',
      fileName: 'bad.jpg',
      mimeType: 'image/jpeg',
    });
    assert.equal(invalid.success, false);

    assert.equal(documentFieldParamSchema.safeParse({ field: 'vehicleRcFront' }).success, true);
    assert.equal(documentFieldParamSchema.safeParse({ field: 'vehicleRcBack' }).success, true);

    for (const prismaField of ['vehicle_rc_front', 'vehicle_rc_back', 'vehicle_rc'] as const) {
      const adminParsed = verifyDocumentParamsSchema.safeParse({
        id: driverId,
        field: prismaField,
      });
      assert.equal(adminParsed.success, true, `Expected ${prismaField} in admin schema`);
    }
  });

  it('2. uploads vehicleRcFront and vehicleRcBack independently without overwriting each other', async () => {
    await ensureServer();

    const frontRes = await fetch(`${baseUrl}/api/documents/upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        field: 'vehicleRcFront',
        fileName: 'rc-front.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 12000,
      }),
    });
    assert.equal(frontRes.status, 201);
    const frontJson = (await frontRes.json()) as { path: string; uploadUrl: string };
    assert.equal(frontJson.path, `${driverId}/vehicle_rc_front.jpg`);

    const backRes = await fetch(`${baseUrl}/api/documents/upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        field: 'vehicleRcBack',
        fileName: 'rc-back.png',
        mimeType: 'image/png',
        sizeBytes: 15000,
      }),
    });
    assert.equal(backRes.status, 201);
    const backJson = (await backRes.json()) as { path: string; uploadUrl: string };
    assert.equal(backJson.path, `${driverId}/vehicle_rc_back.png`);

    assert.equal(docStore.size, 2);
    assert.equal(docStore.get(keyFor(driverId, 'vehicle_rc_front'))?.fileName, 'rc-front.jpg');
    assert.equal(docStore.get(keyFor(driverId, 'vehicle_rc_back'))?.fileName, 'rc-back.png');

    // Re-uploading front replaces only front, leaving back intact
    const replaceFrontRes = await fetch(`${baseUrl}/api/documents/upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        field: 'vehicleRcFront',
        fileName: 'rc-front-v2.webp',
        mimeType: 'image/webp',
      }),
    });
    assert.equal(replaceFrontRes.status, 201);
    assert.equal(docStore.get(keyFor(driverId, 'vehicle_rc_front'))?.fileName, 'rc-front-v2.webp');
    assert.equal(docStore.get(keyFor(driverId, 'vehicle_rc_back'))?.fileName, 'rc-back.png');
  });

  it('3. retrieves and deletes vehicleRcFront, vehicleRcBack, and legacy vehicleRc independently', async () => {
    await ensureServer();

    docStore.set(keyFor(driverId, 'vehicle_rc'), {
      driverId,
      field: 'vehicle_rc',
      storagePath: `${driverId}/vehicle_rc.jpg`,
      fileName: 'legacy-rc.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1000,
      verified: false,
    });
    docStore.set(keyFor(driverId, 'vehicle_rc_front'), {
      driverId,
      field: 'vehicle_rc_front',
      storagePath: `${driverId}/vehicle_rc_front.jpg`,
      fileName: 'front.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 2000,
      verified: false,
    });
    docStore.set(keyFor(driverId, 'vehicle_rc_back'), {
      driverId,
      field: 'vehicle_rc_back',
      storagePath: `${driverId}/vehicle_rc_back.jpg`,
      fileName: 'back.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 3000,
      verified: false,
    });

    for (const [param, expectedFile, expectedPath] of [
      ['vehicleRcFront', 'front.jpg', `${driverId}/vehicle_rc_front.jpg`],
      ['vehicle_rc_front', 'front.jpg', `${driverId}/vehicle_rc_front.jpg`],
      ['vehicleRcBack', 'back.jpg', `${driverId}/vehicle_rc_back.jpg`],
      ['vehicle_rc_back', 'back.jpg', `${driverId}/vehicle_rc_back.jpg`],
      ['vehicleRc', 'legacy-rc.jpg', `${driverId}/vehicle_rc.jpg`],
      ['vehicle_rc', 'legacy-rc.jpg', `${driverId}/vehicle_rc.jpg`],
    ] as const) {
      const viewRes = await fetch(`${baseUrl}/api/documents/${param}/view-url`, {
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(viewRes.status, 200, `Expected view-url 200 for ${param}`);
      const viewJson = (await viewRes.json()) as { fileName: string; viewUrl: string };
      assert.equal(viewJson.fileName, expectedFile);
      assert.equal(viewJson.viewUrl, `https://storage.test/view/${expectedPath}`);
    }

    // Delete only front; back and legacy must remain accessible
    const delRes = await fetch(`${baseUrl}/api/documents/vehicleRcFront`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(delRes.status, 200);
    assert.deepEqual(removedPaths, [`${driverId}/vehicle_rc_front.jpg`]);

    const missingFrontRes = await fetch(`${baseUrl}/api/documents/vehicleRcFront/view-url`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(missingFrontRes.status, 404);

    const stillBackRes = await fetch(`${baseUrl}/api/documents/vehicleRcBack/view-url`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(stillBackRes.status, 200);

    const stillLegacyRes = await fetch(`${baseUrl}/api/documents/vehicleRc/view-url`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(stillLegacyRes.status, 200);
  });

  it('4. replaces old profile_photo file in storage when updated and confirms upload completion', async () => {
    await ensureServer();

    const firstRes = await fetch(`${baseUrl}/api/documents/upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        field: 'profilePhoto',
        fileName: 'selfie-v1.jpg',
        mimeType: 'image/jpeg',
      }),
    });
    assert.equal(firstRes.status, 201);
    assert.equal(removedPaths.length, 0);

    // Replace with PNG -> old .jpg must be removed from Supabase storage
    const secondRes = await fetch(`${baseUrl}/api/documents/upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-token',
      },
      body: JSON.stringify({
        field: 'profilePhoto',
        fileName: 'selfie-v2.png',
        mimeType: 'image/png',
      }),
    });
    assert.equal(secondRes.status, 201);
    assert.deepEqual(removedPaths, [`${driverId}/profile_photo.jpg`]);
    assert.equal(docStore.get(keyFor(driverId, 'profile_photo'))?.storagePath, `${driverId}/profile_photo.png`);

    const confirmRes = await fetch(`${baseUrl}/api/documents/profilePhoto/confirm`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(confirmRes.status, 200);
    const confirmJson = (await confirmRes.json()) as { confirmed: boolean; field: string };
    assert.equal(confirmJson.confirmed, true);
    assert.equal(confirmJson.field, 'profile_photo');
  });
});
