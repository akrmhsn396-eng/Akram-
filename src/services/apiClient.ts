import { Capacitor } from '@capacitor/core';

const API_BASE_STORAGE_KEY = 'akram_whatsapp_api_base_url';

export function isNativeApp(): boolean {
  try {
    if (Capacitor.isNativePlatform()) {
      return true;
    }
    if (typeof window !== 'undefined') {
      const { protocol, hostname, port } = window.location;
      if (protocol === 'capacitor:' || protocol === 'file:') {
        return true;
      }
      // Capacitor Android WebView serves bundled web assets from https://localhost (with empty port)
      if (protocol === 'https:' && hostname === 'localhost' && !port) {
        return true;
      }
    }
  } catch {
    // ignore platform detection fallback
  }
  return false;
}

export function normalizeServerUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    // On native Android WebView, localhost points to the app container itself, not a remote server
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getApiBaseUrl(): string {
  if (!isNativeApp()) {
    return '';
  }

  try {
    const stored = window.localStorage?.getItem(API_BASE_STORAGE_KEY);
    if (stored) {
      const normalized = normalizeServerUrl(stored);
      if (normalized) return normalized;
    }
  } catch {
    // ignore storage access errors
  }

  const envBase = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (envBase) {
    const normalized = normalizeServerUrl(envBase);
    if (normalized) return normalized;
  }

  return '';
}

export function saveApiBaseUrl(raw: string): string | null {
  const normalized = normalizeServerUrl(raw);
  if (!normalized) return null;
  try {
    window.localStorage?.setItem(API_BASE_STORAGE_KEY, normalized);
  } catch {
    // ignore storage access errors
  }
  return normalized;
}

export function clearApiBaseUrl(): void {
  try {
    window.localStorage?.removeItem(API_BASE_STORAGE_KEY);
  } catch {
    // ignore storage access errors
  }
}

export function buildApiUrl(apiPath: string): string {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}
