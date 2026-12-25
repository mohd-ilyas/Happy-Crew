import type { NextFunction, Request, Response } from 'express';
import {
  ACCOUNT_DELETED_MESSAGE,
  formatBlockedMessage,
  getDriverBlockStatus,
} from '../lib/driverBlock.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { supabaseAdmin } from '../lib/supabase.js';

export interface AuthenticatedUser {
  id: string;
  email?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new AppError(401, 'Missing or invalid authorization header', 'UNAUTHORIZED'));
  }

  const token = header.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'Missing bearer token', 'UNAUTHORIZED'));
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    return next(new AppError(401, 'Invalid or expired session', 'INVALID_TOKEN'));
  }

  const profile = await prisma.driverProfile.findUnique({
    where: { id: data.user.id },
    select: { id: true },
  });
  if (!profile) {
    return next(
      new AppError(
        401,
        'Driver profile not found in database. Please register again.',
        'PROFILE_NOT_FOUND',
      ),
    );
  }

  const blockStatus = await getDriverBlockStatus(data.user.id);
  if (blockStatus.isDeleted) {
    return next(new AppError(403, ACCOUNT_DELETED_MESSAGE, 'ACCOUNT_DELETED'));
  }
  if (blockStatus.isBlocked) {
    return next(new AppError(403, formatBlockedMessage(blockStatus.blockReason), 'ACCOUNT_BLOCKED'));
  }

  req.user = {
    id: data.user.id,
    email: data.user.email ?? undefined,
  };

  next();
}
