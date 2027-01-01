import { Platform, Share } from 'react-native';
import { showAlert } from '../../../services/api';

export function extractReferralCodeFromUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const queryIndex = url.indexOf('?');
    if (queryIndex === -1) return null;
    const params = new URLSearchParams(url.slice(queryIndex + 1));
    const raw = params.get('ref')?.trim();
    return raw ? raw.toUpperCase() : null;
  } catch {
    return null;
  }
}

export function getReferralJoinUrl(crewId: string): string {
  const encoded = encodeURIComponent(crewId.trim());
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?ref=${encoded}`;
  }
  const configuredUrl = process.env.EXPO_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
  if (configuredUrl) {
    return `${configuredUrl}/?ref=${encoded}`;
  }
  return `happycrew://signup?ref=${encoded}`;
}

export async function shareReferralInvite(crewId: string, driverName?: string): Promise<void> {
  const code = crewId.trim();
  if (!code) {
    showAlert(
      'Referral Code Unavailable',
      'Complete your registration to generate your Crew ID referral code.',
    );
    return;
  }

  const joinUrl = getReferralJoinUrl(code);
  const inviter = driverName?.trim()
    ? `${driverName.trim()} invites you to join Happy Crew!`
    : 'Join me on Happy Crew!';
  const message =
    `${inviter}\n` +
    `Use Referral Code: ${code}\n` +
    `Join here or enter Referral Code ${code} when signing up:\n${joinUrl}`;

  if (Platform.OS === 'web') {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join Happy Crew',
          text: message,
          url: joinUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(message).catch(() => {});
    }
    showAlert(
      'Referral Message Copied',
      `Your invite message with Referral Code ${code} has been copied. Share it in WhatsApp, SMS, or any chat so your friend can join directly.`,
    );
    return;
  }

  try {
    await Share.share({
      title: 'Join Happy Crew',
      message,
    });
  } catch (err) {
    showAlert(
      'Share Failed',
      err instanceof Error ? err.message : 'Unable to open share dialog right now.',
    );
  }
}
