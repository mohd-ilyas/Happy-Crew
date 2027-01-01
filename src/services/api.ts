import { Alert, Platform } from 'react-native';
import type {
  RegistrationDocumentAsset,
  RegistrationDocumentField,
} from '../features/authentication/components/signUpShared';
import { supabase } from '../features/authentication/screens/supabase';

export function showAlert(title: string, message: string): void {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

export function resolveApiUrl(pathOrUrl?: string | null): string | null {
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${API_BASE_URL}${cleanPath}`;
}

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

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error(
      `Unable to reach server (${API_BASE_URL}). Check your internet connection or backend CORS configuration.`,
    );
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.error?.message ?? `Request failed (${response.status})`;
    throw new Error(message);
  }

  return payload as T;
}

export async function requireSessionToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Session not found. Please save Personal Details first.');
  }
  return token;
}

export function getAssetMetadata(asset: RegistrationDocumentAsset) {
  const mimeType = ('mimeType' in asset && asset.mimeType) || 'image/jpeg';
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

export async function uploadSelectedDocuments(
  documents: Partial<Record<RegistrationDocumentField, RegistrationDocumentAsset>>,
  fields: readonly RegistrationDocumentField[],
  token: string,
): Promise<void> {
  for (const field of fields) {
    const asset = documents[field];
    if (!asset) continue;

    const { fileName, mimeType, sizeBytes } = getAssetMetadata(asset);
    const signed = await apiRequest<{ uploadUrl: string }>('/api/documents/upload-url', {
      method: 'POST',
      token,
      body: { field, fileName, mimeType, sizeBytes },
    });
    await uploadToSignedUrl(signed.uploadUrl, asset, mimeType);
    await apiRequest(`/api/documents/${encodeURIComponent(field)}/confirm`, {
      method: 'POST',
      token,
    }).catch(() => {});
  }
}
