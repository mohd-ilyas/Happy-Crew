import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createPushNotificationService,
  isValidExpoPushToken,
} from '../../../lib/pushNotifications.js';

describe('Device Push Notification Service', () => {
  it('1. validates Expo push token formats cleanly', () => {
    assert.equal(isValidExpoPushToken('ExponentPushToken[abc123_XYZ-9]'), true);
    assert.equal(isValidExpoPushToken('ExpoPushToken[abc123_XYZ-9]'), true);
    assert.equal(isValidExpoPushToken('not-a-valid-token'), false);
    assert.equal(isValidExpoPushToken(''), false);
  });

  it('2. registers and unregisters push tokens in driver_push_tokens', async () => {
    const queries: { sql: string; values: unknown[] }[] = [];
    const service = createPushNotificationService({
      db: {
        $executeRawUnsafe: async (sql: string, ...values: unknown[]) => {
          queries.push({ sql, values });
          return 1;
        },
        $queryRawUnsafe: async <T = unknown>() => [] as T,
      },
    });

    const invalid = await service.registerPushToken('driver-1', {
      token: 'bad-token',
      platform: 'android',
    });
    assert.equal(invalid.registered, false);

    const registered = await service.registerPushToken('driver-1', {
      token: 'ExponentPushToken[test-device-token-1]',
      platform: 'android',
      deviceName: 'Pixel 8',
    });
    assert.equal(registered.registered, true);
    assert.ok(queries.some((q) => q.sql.includes('INSERT INTO public.driver_push_tokens')));

    const unregistered = await service.unregisterPushToken(
      'driver-1',
      'ExponentPushToken[test-device-token-1]',
    );
    assert.equal(unregistered.unregistered, true);
    assert.ok(queries.some((q) => q.sql.includes('SET active = false')));
  });

  it('3. sends push notification to active driver devices and deactivates DeviceNotRegistered tokens', async () => {
    const executed: { sql: string; values: unknown[] }[] = [];
    const fetchCalls: { url: string; body: unknown }[] = [];

    const service = createPushNotificationService({
      db: {
        $executeRawUnsafe: async (sql: string, ...values: unknown[]) => {
          executed.push({ sql, values });
          return 1;
        },
        $queryRawUnsafe: async <T = unknown>() =>
          [
            { token: 'ExponentPushToken[active-device]' },
            { token: 'ExponentPushToken[uninstalled-device]' },
          ] as unknown as T,
      },
      fetchFn: (async (url: string | URL | Request, init?: RequestInit) => {
        fetchCalls.push({
          url: String(url),
          body: init?.body ? JSON.parse(String(init.body)) : null,
        });
        return new Response(
          JSON.stringify({
            data: [
              { status: 'ok', id: 'ticket-1' },
              { status: 'error', details: { error: 'DeviceNotRegistered' } },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }) as typeof fetch,
    });

    const res = await service.sendToDriver('driver-uuid-1', {
      title: 'Personal KYC Approved',
      body: 'Your Personal KYC has been approved.',
      data: { type: 'kyc', section: 'personal', status: 'APPROVED' },
    });

    assert.equal(res.sentCount, 1);
    assert.equal(res.deactivatedCount, 1);
    assert.equal(fetchCalls.length, 1);
    assert.equal(fetchCalls[0]?.url, 'https://exp.host/--/api/v2/push/send');
    assert.ok(
      executed.some(
        (q) =>
          q.sql.includes('SET active = false') &&
          q.values.includes('ExponentPushToken[uninstalled-device]'),
      ),
    );
  });

  it('4. returns gracefully without throwing when Expo Push API fails', async () => {
    const service = createPushNotificationService({
      db: {
        $executeRawUnsafe: async () => 1,
        $queryRawUnsafe: async <T = unknown>() =>
          [{ token: 'ExponentPushToken[device-1]' }] as unknown as T,
      },
      fetchFn: (async () => {
        throw new Error('Network error');
      }) as typeof fetch,
    });

    const res = await service.sendToDriver('driver-1', {
      title: 'Test',
      body: 'Test body',
    });
    assert.deepEqual(res, { sentCount: 0, deactivatedCount: 0 });
  });
});
