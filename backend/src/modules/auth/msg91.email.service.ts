import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';

const MSG91_EMAIL_SEND_URL = 'https://control.msg91.com/api/v5/email/send';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface Msg91SendEmailOtpResult {
  accepted: true;
  requestId: string | null;
}

export interface Msg91EmailConfig {
  authKey: string;
  integrationId: number;
  templateId: string;
  timeoutMs: number;
}

interface Msg91EmailResponse {
  status?: unknown;
  type?: unknown;
  hasError?: unknown;
  message?: unknown;
  request_id?: unknown;
  data?: {
    unique_id?: unknown;
  } | null;
}

export function normalizeEmail(rawEmail: string): string {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    throw new AppError(400, 'Enter a valid email address', 'INVALID_EMAIL');
  }
  return normalized;
}

function isPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  return !trimmed || trimmed.includes('[YOUR-');
}

export async function sendEmailOtpViaMsg91(
  rawEmail: string,
  name: string,
  otp: string,
  config: Msg91EmailConfig = {
    authKey: env.MSG91_AUTH_KEY,
    integrationId: env.MSG91_EMAIL_INTEGRATION_ID,
    templateId: env.MSG91_EMAIL_TEMPLATE_ID,
    timeoutMs: env.MSG91_API_TIMEOUT_MS,
  },
  fetchImpl: typeof fetch = fetch,
): Promise<Msg91SendEmailOtpResult> {
  if (
    isPlaceholder(config.authKey) ||
    isPlaceholder(config.templateId) ||
    !Number.isInteger(config.integrationId) ||
    config.integrationId <= 0
  ) {
    throw new AppError(
      503,
      'Email verification service is not configured',
      'EMAIL_OTP_PROVIDER_NOT_CONFIGURED',
    );
  }

  const email = normalizeEmail(rawEmail);
  const recipientName = name.trim() || 'Driver';
  const templateId = config.templateId.trim();
  const integrationId = config.integrationId;
  const emailDomain = email.split('@')[1] ?? '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  console.info('[MSG91 Email] Sending OTP email', {
    integrationId,
    templateId,
    emailDomain,
  });

  let response: Response;
  try {
    response = await fetchImpl(MSG91_EMAIL_SEND_URL, {
      method: 'POST',
      headers: {
        authkey: config.authKey.trim(),
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        recipients: [
          {
            to: [
              {
                name: recipientName,
                email,
              },
            ],
            variables: {
              name: recipientName,
              otp,
            },
          },
        ],
        integration_id: integrationId,
        template_id: templateId,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      console.warn('[MSG91 Email] API request timed out', {
        integrationId,
        templateId,
      });
      throw new AppError(
        504,
        'Email provider timed out. Please try again.',
        'EMAIL_OTP_PROVIDER_TIMEOUT',
      );
    }
    console.warn('[MSG91 Email] API network error', {
      integrationId,
      templateId,
    });
    throw new AppError(
      502,
      'Unable to reach email verification provider. Please try again.',
      'EMAIL_OTP_PROVIDER_UNREACHABLE',
    );
  } finally {
    clearTimeout(timer);
  }

  const parsed = (await response.json().catch(() => null)) as Msg91EmailResponse | null;

  const requestId =
    typeof parsed?.data?.unique_id === 'string' && parsed.data.unique_id.trim().length > 0
      ? parsed.data.unique_id.trim()
      : typeof parsed?.request_id === 'string' && parsed.request_id.trim().length > 0
        ? parsed.request_id.trim()
        : typeof parsed?.message === 'string' && parsed.message.trim().length > 0
          ? parsed.message.trim()
          : null;

  console.info('[MSG91 Email] API response', {
    integrationId,
    templateId,
    httpStatus: response.status,
    status: parsed?.status ?? null,
    type: parsed?.type ?? null,
    requestId,
  });

  if (!response.ok) {
    throw new AppError(
      502,
      'Email provider rejected the OTP request. Please try again.',
      'EMAIL_OTP_PROVIDER_REJECTED',
    );
  }

  const isSuccess =
    parsed !== null &&
    parsed.hasError !== true &&
    parsed.type !== 'error' &&
    (parsed.status === 'success' || parsed.type === 'success');

  if (!isSuccess) {
    throw new AppError(
      502,
      'Email provider did not accept the OTP request. Please try again.',
      'EMAIL_OTP_PROVIDER_REJECTED',
    );
  }

  return {
    accepted: true,
    requestId,
  };
}
