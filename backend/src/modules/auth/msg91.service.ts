import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';

const MSG91_FLOW_URL = 'https://control.msg91.com/api/v5/flow';
const MSG91_OTP_VARIABLE_KEY = 'num';

export interface Msg91SendOtpResult {
  accepted: true;
  requestId: string | null;
}

export interface Msg91Config {
  authKey: string;
  templateId: string;
  timeoutMs: number;
}

interface Msg91FlowResponse {
  type?: unknown;
  message?: unknown;
  request_id?: unknown;
}

export function normalizeIndianMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  const tenDigit = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(tenDigit)) {
    throw new AppError(400, 'Enter a valid 10-digit Indian mobile number', 'INVALID_MOBILE');
  }
  return tenDigit;
}

export function formatIndianMobileWithCountryCode(mobile: string): string {
  return `91${normalizeIndianMobile(mobile)}`;
}

export function generateNumericOtp(length = env.OTP_LENGTH): string {
  const min = 10 ** (length - 1);
  const max = 10 ** length;
  return String(crypto.randomInt(min, max));
}

function isPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  return !trimmed || trimmed.includes('[YOUR-');
}

export async function sendOtpViaMsg91Flow(
  mobile: string,
  otp: string,
  config: Msg91Config = {
    authKey: env.MSG91_AUTH_KEY,
    templateId: env.MSG91_FLOW_TEMPLATE_ID,
    timeoutMs: env.MSG91_API_TIMEOUT_MS,
  },
  fetchImpl: typeof fetch = fetch,
): Promise<Msg91SendOtpResult> {
  if (isPlaceholder(config.authKey) || isPlaceholder(config.templateId)) {
    throw new AppError(
      503,
      'SMS verification service is not configured',
      'OTP_PROVIDER_NOT_CONFIGURED',
    );
  }

  const mobiles = formatIndianMobileWithCountryCode(mobile);
  const templateId = config.templateId.trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  console.info('[MSG91] Sending Flow OTP', {
    templateId,
    variableKey: MSG91_OTP_VARIABLE_KEY,
    mobileSuffix: mobiles.slice(-4),
  });

  let response: Response;
  try {
    response = await fetchImpl(MSG91_FLOW_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        authkey: config.authKey.trim(),
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        template_id: templateId,
        short_url: '0',
        realTimeResponse: '1',
        recipients: [
          {
            mobiles,
            [MSG91_OTP_VARIABLE_KEY]: otp,
          },
        ],
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      console.warn('[MSG91] Flow API request timed out', {
        templateId,
        variableKey: MSG91_OTP_VARIABLE_KEY,
      });
      throw new AppError(504, 'SMS provider timed out. Please try again.', 'OTP_PROVIDER_TIMEOUT');
    }
    console.warn('[MSG91] Flow API network error', {
      templateId,
      variableKey: MSG91_OTP_VARIABLE_KEY,
    });
    throw new AppError(
      502,
      'Unable to reach SMS verification provider. Please try again.',
      'OTP_PROVIDER_UNREACHABLE',
    );
  } finally {
    clearTimeout(timer);
  }

  const parsed = (await response.json().catch(() => null)) as Msg91FlowResponse | null;

  const requestId =
    typeof parsed?.message === 'string' && parsed.message.trim().length > 0
      ? parsed.message.trim()
      : typeof parsed?.request_id === 'string' && parsed.request_id.trim().length > 0
        ? parsed.request_id.trim()
        : null;

  console.info('[MSG91] Flow API response', {
    templateId,
    variableKey: MSG91_OTP_VARIABLE_KEY,
    httpStatus: response.status,
    type: parsed?.type ?? null,
    requestId,
  });

  if (!response.ok) {
    throw new AppError(
      502,
      'SMS provider rejected the OTP request. Please try again.',
      'OTP_PROVIDER_REJECTED',
    );
  }

  if (!parsed || parsed.type !== 'success') {
    throw new AppError(
      502,
      'SMS provider did not accept the OTP request. Please try again.',
      'OTP_PROVIDER_REJECTED',
    );
  }

  return {
    accepted: true,
    requestId,
  };
}
