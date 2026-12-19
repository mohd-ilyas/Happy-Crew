import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Authorizes admin requests via either:
 * 1. `x-admin-key` header matching `ADMIN_API_KEY`, or
 * 2. Supabase Bearer JWT with `app_metadata.role === 'admin'` (or `user_metadata.role === 'admin'`).
 */
export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const adminKeyHeader = req.headers['x-admin-key'];
  const providedKey = typeof adminKeyHeader === 'string' ? adminKeyHeader.trim() : '';

  if (env.ADMIN_API_KEY && providedKey && safeEqual(providedKey, env.ADMIN_API_KEY)) {
    return next();
  }

  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new AppError(401, 'Missing admin credentials', 'ADMIN_UNAUTHORIZED'));
  }

  const token = header.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'Missing bearer token', 'ADMIN_UNAUTHORIZED'));
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    return next(new AppError(401, 'Invalid or expired admin session', 'INVALID_TOKEN'));
  }

  const role = data.user.app_metadata?.role ?? data.user.user_metadata?.role;
  if (role !== 'admin') {
    return next(new AppError(403, 'Admin role required', 'FORBIDDEN'));
  }

  req.user = {
    id: data.user.id,
    email: data.user.email ?? undefined,
  };

  next();
}
