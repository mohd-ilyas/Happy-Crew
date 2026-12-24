import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import {
  getActiveTermsFromDb,
  getOnboardingAudioFromDb,
} from './modules/drivers/termsAndMedia.service.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { customerRouter } from './modules/customers/customer.routes.js';
import { documentRouter } from './modules/documents/document.routes.js';
import { driverRouter } from './modules/drivers/driver.routes.js';

export const app = express();

app.set('trust proxy', 1);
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

app.get('/api/terms', async (_req, res, next) => {
  try {
    const terms = await getActiveTermsFromDb();
    res.json(terms);
  } catch (err) {
    next(err);
  }
});

app.get('/api/onboarding-media/audio', async (req, res, next) => {
  try {
    const lang = typeof req.query.lang === 'string' ? req.query.lang : 'en';
    const audio = await getOnboardingAudioFromDb(lang);
    if (!audio) {
      res.status(404).json({
        error: { code: 'AUDIO_NOT_FOUND', message: 'Onboarding audio not found' },
      });
      return;
    }

    const totalLength = audio.data.length;
    res.setHeader('Content-Type', audio.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=300');

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), totalLength - 1) : totalLength - 1;
        if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end && start < totalLength) {
          const chunk = audio.data.subarray(start, end + 1);
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
          res.setHeader('Content-Length', String(chunk.length));
          res.end(chunk);
          return;
        }
      }
      res.status(416);
      res.setHeader('Content-Range', `bytes */${totalLength}`);
      res.end();
      return;
    }

    res.setHeader('Content-Length', String(totalLength));
    res.end(audio.data);
  } catch (err) {
    next(err);
  }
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
