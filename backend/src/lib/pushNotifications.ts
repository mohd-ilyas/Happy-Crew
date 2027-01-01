import { prisma as defaultPrisma } from './prisma.js';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_TIMEOUT_MS = 8000;
const EXPO_TOKEN_REGEX = /^(?:ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;

export interface PushTokenStore {
  $executeRawUnsafe: (query: string, ...values: unknown[]) => Promise<unknown>;
  $queryRawUnsafe: <T = unknown>(query: string, ...values: unknown[]) => Promise<T>;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface PushServiceDeps {
  db?: PushTokenStore;
  fetchFn?: typeof fetch;
}

export function isValidExpoPushToken(token: string): boolean {
  return EXPO_TOKEN_REGEX.test(token.trim());
}

export function createPushNotificationService(deps: PushServiceDeps = {}) {
  const db = deps.db ?? defaultPrisma;
  const fetchFn = deps.fetchFn ?? fetch;
  let tableEnsured = false;

  async function ensurePushTokenTable() {
    if (tableEnsured) return;
    await db.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS public.driver_push_tokens (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        driver_id UUID NOT NULL REFERENCES public.driver_profiles(id) ON DELETE CASCADE,
        token TEXT NOT NULL UNIQUE,
        platform TEXT NOT NULL,
        device_name TEXT,
        active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await db.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_driver_push_tokens_driver_active
        ON public.driver_push_tokens (driver_id, active)
    `);
    tableEnsured = true;
  }

  async function registerPushToken(
    driverId: string,
    input: { token: string; platform: string; deviceName?: string | null },
  ) {
    const trimmedToken = input.token.trim();
    if (!isValidExpoPushToken(trimmedToken)) {
      return { registered: false as const, reason: 'INVALID_TOKEN' };
    }

    await ensurePushTokenTable();
    await db.$executeRawUnsafe(
      `INSERT INTO public.driver_push_tokens (
         driver_id, token, platform, device_name, active, created_at, updated_at
       )
       VALUES ($1::uuid, $2, $3, $4, true, NOW(), NOW())
       ON CONFLICT (token) DO UPDATE SET
         driver_id = EXCLUDED.driver_id,
         platform = EXCLUDED.platform,
         device_name = EXCLUDED.device_name,
         active = true,
         updated_at = NOW()`,
      driverId,
      trimmedToken,
      input.platform.trim(),
      input.deviceName?.trim() || null,
    );

    return { registered: true as const };
  }

  async function unregisterPushToken(driverId: string, token?: string | null) {
    await ensurePushTokenTable();
    const trimmedToken = token?.trim();
    if (trimmedToken) {
      await db.$executeRawUnsafe(
        `UPDATE public.driver_push_tokens
         SET active = false, updated_at = NOW()
         WHERE driver_id = $1::uuid AND token = $2`,
        driverId,
        trimmedToken,
      );
      return { unregistered: true as const };
    }

    await db.$executeRawUnsafe(
      `UPDATE public.driver_push_tokens
       SET active = false, updated_at = NOW()
       WHERE driver_id = $1::uuid`,
      driverId,
    );
    return { unregistered: true as const };
  }

  async function sendToDriver(driverId: string, payload: PushNotificationPayload) {
    try {
      await ensurePushTokenTable();
      const rows = await db.$queryRawUnsafe<{ token: string }[]>(
        `SELECT token
         FROM public.driver_push_tokens
         WHERE driver_id = $1::uuid AND active = true`,
        driverId,
      );

      const tokens = Array.from(
        new Set(rows.map((r) => r.token?.trim()).filter((t): t is string => Boolean(t && isValidExpoPushToken(t)))),
      );
      if (tokens.length === 0) {
        return { sentCount: 0, deactivatedCount: 0 };
      }

      let sentCount = 0;
      const tokensToDeactivate: string[] = [];

      for (let i = 0; i < tokens.length; i += 100) {
        const chunk = tokens.slice(i, i + 100);
        const messages = chunk.map((token) => ({
          to: token,
          sound: 'default',
          title: payload.title,
          body: payload.body,
          data: payload.data ?? {},
          channelId: 'default',
          priority: 'high',
        }));

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), EXPO_PUSH_TIMEOUT_MS);
        try {
          const response = await fetchFn(EXPO_PUSH_ENDPOINT, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Accept-Encoding': 'gzip, deflate',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(messages),
            signal: controller.signal,
          });
          if (!response.ok) {
            continue;
          }
          const result = (await response.json().catch(() => null)) as {
            data?: { status?: string; details?: { error?: string } }[];
          } | null;

          if (Array.isArray(result?.data)) {
            result.data.forEach((ticket, idx) => {
              if (ticket?.status === 'ok') {
                sentCount += 1;
              } else if (ticket?.details?.error === 'DeviceNotRegistered' && chunk[idx]) {
                tokensToDeactivate.push(chunk[idx]);
              }
            });
          } else {
            sentCount += chunk.length;
          }
        } catch {
          // Non-fatal: push delivery failure should never block core workflows
        } finally {
          clearTimeout(timer);
        }
      }

      for (const staleToken of tokensToDeactivate) {
        await db
          .$executeRawUnsafe(
            `UPDATE public.driver_push_tokens SET active = false, updated_at = NOW() WHERE token = $1`,
            staleToken,
          )
          .catch(() => {});
      }

      return { sentCount, deactivatedCount: tokensToDeactivate.length };
    } catch {
      return { sentCount: 0, deactivatedCount: 0 };
    }
  }

  return {
    registerPushToken,
    unregisterPushToken,
    sendToDriver,
  };
}

export const pushNotificationService = createPushNotificationService();
