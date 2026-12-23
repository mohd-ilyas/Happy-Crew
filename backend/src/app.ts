import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { customerRouter } from './modules/customers/customer.routes.js';
import { documentRouter } from './modules/documents/document.routes.js';
import { driverRouter } from './modules/drivers/driver.routes.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
const LOCAL_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) {
    return true;
  }
  const normalizedOrigin = origin.trim().replace(/\/+$/, '');
  if (env.corsOrigins.includes(normalizedOrigin)) {
    return true;
  }
  if (
    env.NODE_ENV !== 'production' &&
    (env.corsOrigins.length === 0 || LOCAL_ORIGIN_REGEX.test(normalizedOrigin))
  ) {
    return true;
  }
  return false;
}

const corsOptions: cors.CorsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    console.warn('[CORS] Rejected origin:', origin);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-api-key'],
  credentials: true,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

app.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch (err) {
    next(err);
  }
});

app.get('/api/terms', (_req, res) => {
  res.json({
    title: 'Terms & Conditions',
    version: '1.0',
    updatedAt: '2026-12-01',
    sections: [
      {
        heading: '1. Driver Onboarding & Verification',
        body: 'All information, identity documents (Aadhaar, PAN, Driving License), bank details, and vehicle documents submitted during registration must be accurate, valid, and belong to you or have documented owner authorization.',
      },
      {
        heading: '2. Vehicle Compliance & Safety',
        body: 'You must maintain valid vehicle registration (RC), insurance, and applicable commercial/transport permits where required by law, and keep your vehicle roadworthy at all times while operating on Happy Crew.',
      },
      {
        heading: '3. Account Usage & Conduct',
        body: 'Your Crew account is personal and non-transferable. You agree to follow all traffic laws, local transport regulations, and platform safety standards.',
      },
      {
        heading: '4. Data & Privacy',
        body: 'Happy Crew collects and verifies your onboarding documents solely for identity verification, compliance, payout processing, and platform operations.',
      },
    ],
  });
});

app.use('/api/auth', authRouter);
app.use('/api/drivers', driverRouter);
app.use('/api/documents', documentRouter);
app.use('/api/admin', adminRouter);
app.use('/api/customers', customerRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route not found' },
  });
});

app.use(errorHandler);
