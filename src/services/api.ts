import type { RegistrationDocumentAsset } from '../features/authentication/components/signUpShared';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error?.message ?? `Request failed (${response.status})`;
    throw new Error(message);
  }

  return payload as T;
}

export function getAssetMetadata(asset: RegistrationDocumentAsset) {
  const mimeType =
    ('mimeType' in asset && asset.mimeType) || 'image/jpeg';
  const fileName =
    ('name' in asset && asset.name) ||
    ('fileName' in asset && asset.fileName) ||
    `document.${mimeType === 'application/pdf' ? 'pdf' : 'jpg'}`;
  const sizeBytes =
    ('size' in asset && typeof asset.size === 'number' ? asset.size : undefined) ??
    ('fileSize' in asset && typeof asset.fileSize === 'number' ? asset.fileSize : undefined);

  return { fileName, mimeType, sizeBytes };
}

export async function uploadToSignedUrl(
  uploadUrl: string,
  asset: RegistrationDocumentAsset,
  mimeType: string,
): Promise<void> {
  const fileResponse = await fetch(asset.uri);
  const blob = await fileResponse.blob();

  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: blob,
  });

  if (!uploadResponse.ok) {
    throw new Error(`Document upload failed (${uploadResponse.status})`);
  }
}
