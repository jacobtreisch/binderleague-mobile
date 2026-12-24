import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { config } from './config';
import type { AuthResponse } from './types';

/** From EXPO_PUBLIC_API_URL (see src/lib/config.ts). */
export const API_URL = config.apiUrl;

const ACCESS_KEY = 'bl.access';
const REFRESH_KEY = 'bl.refresh';

let accessToken: string | null = null;
let refreshToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSignedOut: (() => void) | null = null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function mediaUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return path.startsWith('http') ? path : `${API_URL}${path}`;
}

export async function loadTokens(): Promise<boolean> {
  accessToken = await SecureStore.getItemAsync(ACCESS_KEY);
  refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
  return Boolean(refreshToken);
}

export async function saveTokens(auth: AuthResponse) {
  accessToken = auth.accessToken;
  refreshToken = auth.refreshToken;
  // Readable after the phone's first unlock, so the widgets' background refresh can sign in while it's locked.
  const opts = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
  await SecureStore.setItemAsync(ACCESS_KEY, auth.accessToken, opts);
  await SecureStore.setItemAsync(REFRESH_KEY, auth.refreshToken, opts);
}

export async function clearTokens() {
  accessToken = null;
  refreshToken = null;
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}

export function getRefreshToken() {
  return refreshToken;
}

export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler;
}

async function refresh(): Promise<boolean> {
  if (!refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      await saveTokens((await res.json()) as AuthResponse);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

type Options = { method?: string; body?: unknown; form?: FormData; auth?: boolean };

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const send = () => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    let body: BodyInit | undefined;
    if (opts.form) body = opts.form;
    else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    return fetch(`${API_URL}${path}`, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body });
  };

  let res: Response;
  try {
    res = await send();
  } catch (e) {
    if (__DEV__) console.warn(`Request to ${path} failed before reaching the server`, e);
    throw new ApiError(0, "Can't reach Binder League. Check your connection.");
  }

  if (res.status === 401 && opts.auth !== false) {
    if (await refresh()) res = await send();
    else {
      await clearTokens();
      onSignedOut?.();
      throw new ApiError(401, 'Please sign in again.');
    }
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? safeJson(text) : undefined;
  if (!res.ok) {
    const serverMessage = (data as { error?: unknown } | undefined)?.error;
    const message =
      typeof serverMessage === 'string' && serverMessage
        ? serverMessage
        : res.status === 404
          ? "That isn't here anymore."
          : 'Something went wrong. Try again.';
    throw new ApiError(res.status, message);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** A photo from the camera or library, as a multipart file. */
/**
 * A photo on the phone, ready for FormData. Expo's fetch reads the bytes from an expo-file-system File;
 * the older React Native { uri, name, type } object makes it throw before the request is sent.
 */
export function photoPart(uri: string, _name?: string) {
  return new File(uri);
}
