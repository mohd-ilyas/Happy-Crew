import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';

import { apiRequest } from './api';

const PUSH_TOKEN_STORAGE_KEY = 'happy_crew_registered_push_token';
const DEFAULT_CHANNEL_ID = 'default';

let handlerConfigured = false;
let lastRegisteredKey: string | null = null;
let registerInFlight: Promise<string | null> | null = null;

export function configureForegroundNotificationHandler(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  handlerConfigured = true;
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

configureForegroundNotificationHandler();

async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
    name: 'Happy Crew Alerts',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#000000',
    sound: 'default',
  });
}

export async function ensureDeviceNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureAndroidNotificationChannel();
    const { status: existingStatus } = await getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await requestPermissionsAsync();
      finalStatus = status;
    }
    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

export async function registerDeviceForPushNotifications(
  accessToken: string,
  driverId?: string | null,
): Promise<string | null> {
  if (Platform.OS === 'web' || !accessToken) return null;

  const sessionKey = `${driverId ?? 'current'}:${accessToken.slice(-12)}`;
  if (lastRegisteredKey === sessionKey) {
    return AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY).catch(() => null);
  }
  if (registerInFlight) return registerInFlight;

  registerInFlight = (async () => {
    try {
      const granted = await ensureDeviceNotificationPermission();
      if (!granted || !Device.isDevice) {
        return null;
      }

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;
      if (!projectId) {
        return null;
      }

      const tokenResponse = await getExpoPushTokenAsync({ projectId });
      const expoToken = tokenResponse?.data?.trim();
      if (!expoToken) return null;

      await apiRequest('/api/drivers/push-token', {
        method: 'POST',
        token: accessToken,
        body: {
          token: expoToken,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          deviceName: Device.modelName ?? Device.deviceName ?? null,
        },
      });

      await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, expoToken).catch(() => {});
      lastRegisteredKey = sessionKey;
      return expoToken;
    } catch (err) {
      console.warn('[Push] Device notification registration skipped:', err);
      return null;
    } finally {
      registerInFlight = null;
    }
  })();

  return registerInFlight;
}

export async function unregisterDevicePushToken(accessToken?: string | null): Promise<void> {
  lastRegisteredKey = null;
  if (Platform.OS === 'web') return;
  try {
    const storedToken = await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY).catch(() => null);
    if (accessToken) {
      await apiRequest('/api/drivers/push-token', {
        method: 'DELETE',
        token: accessToken,
        body: storedToken ? { token: storedToken } : {},
      }).catch(() => {});
    }
    await AsyncStorage.removeItem(PUSH_TOKEN_STORAGE_KEY).catch(() => {});
  } catch {
    // Non-fatal
  }
}

export async function presentLocalDeviceNotification(input: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const { status } = await getPermissionsAsync();
    if (status !== 'granted') return;
    await ensureAndroidNotificationChannel();
    await scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        sound: 'default',
        data: input.data ?? {},
      },
      trigger: null,
    });
  } catch {
    // Non-fatal
  }
}

export function subscribeToNotificationInteractions(
  onNotificationTap: (data: Record<string, unknown>) => void,
): () => void {
  if (Platform.OS === 'web') return () => {};
  const subscription = addNotificationResponseReceivedListener((response) => {
    const data = response?.notification?.request?.content?.data;
    onNotificationTap(
      data && typeof data === 'object' && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : {},
    );
  });
  return () => {
    subscription.remove();
  };
}
