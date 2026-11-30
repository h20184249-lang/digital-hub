import { Capacitor } from '@capacitor/core';
import type { AuthUser, UserProfile } from '../types/marketplace';

const NATIVE_FALLBACK_API_ORIGIN =
  'https://ais-pre-dl2jj6tadnbvqjdv56jzw4-957575354594.asia-southeast1.run.app';

function resolveConfiguredApiOrigin(): string {
  const envObj =
    typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ? (import.meta as unknown as { env: Record<string, string | undefined> }).env
      : undefined;
  const raw = (envObj?.VITE_API_BASE_URL || '').trim();
  if (!raw) return '';
  const upper = raw.toUpperCase();
  if (
    upper.includes('YOUR_') ||
    upper.includes('REPLACE_') ||
    upper.includes('MY_') ||
    upper.includes('EXAMPLE.COM') ||
    upper.includes('CHANGEME')
  ) {
    return '';
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

const CONFIGURED_API_ORIGIN = resolveConfiguredApiOrigin();

export function isNativeAndroidApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function apiUrl(path: string): string {
  if (!path.startsWith('/')) return path;
  if (CONFIGURED_API_ORIGIN) {
    return `${CONFIGURED_API_ORIGIN}${path}`;
  }
  if (isNativeAndroidApp()) {
    const base = NATIVE_FALLBACK_API_ORIGIN.replace(/\/+$/, '');
    return base ? `${base}${path}` : path;
  }
  return path;
}

// =========================================================================
// NON-SENSITIVE UI DISPLAY HINT CACHE (NO TOKENS OR SECRETS STORED HERE)
// =========================================================================

const USER_HINT_STORAGE_KEY = 'dh_auth_user_hint_v1';
const AUTH_SYNC_CHANNEL_NAME = 'dh_auth_sync';
const AUTH_SYNC_STORAGE_KEY = 'dh_auth_sync_event_v1';
const LAST_REFRESH_STORAGE_KEY = 'dh_auth_last_refresh_at_v1';

const TAB_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

export interface CachedAuthHint {
  user: AuthUser;
  profile: UserProfile | null;
  isAdmin: boolean;
  updatedAt: number;
}

export type AuthSyncEventType = 'LOGIN' | 'REFRESHED' | 'LOGOUT';

export interface AuthSyncEvent {
  type: AuthSyncEventType;
  tabId: string;
  ts: number;
  user?: AuthUser | null;
  profile?: UserProfile | null;
}

function sanitizeUserForUiHint(user: AuthUser): AuthUser {
  return {
    uid: String(user.uid || ''),
    phone: String(user.phone || ''),
    displayName: String(user.displayName || 'Customer'),
    ...(user.email ? { email: String(user.email) } : {}),
    ...(user.authMethod ? { authMethod: user.authMethod } : {}),
    ...(typeof user.hasPassword === 'boolean' ? { hasPassword: user.hasPassword } : {}),
    ...(user.photoURL ? { photoURL: String(user.photoURL) } : {}),
    role: user.role === 'super_admin' || user.role === 'admin' ? user.role : 'user',
    status: user.status === 'suspended' ? 'suspended' : 'active',
    ...(typeof user.verified === 'boolean' ? { verified: user.verified } : {}),
    referralCode: String(user.referralCode || ''),
    ...(user.countryCode ? { countryCode: String(user.countryCode) } : {}),
    ...(user.preferredCurrency ? { preferredCurrency: String(user.preferredCurrency) } : {}),
    ...(user.dialCode ? { dialCode: String(user.dialCode) } : {}),
    ...(user.language ? { language: user.language } : {}),
    ...(typeof user.createdAt === 'number' ? { createdAt: user.createdAt } : {}),
  };
}

function sanitizeProfileForUiHint(profile: UserProfile | null | undefined): UserProfile | null {
  if (!profile || !profile.uid) return null;
  return {
    uid: String(profile.uid),
    displayName: String(profile.displayName || 'Customer'),
    email: String(profile.email || ''),
    ...(profile.role ? { role: profile.role } : {}),
    ...(profile.authMethod ? { authMethod: profile.authMethod } : {}),
    ...(typeof profile.hasPassword === 'boolean' ? { hasPassword: profile.hasPassword } : {}),
    ...(profile.phone ? { phone: String(profile.phone) } : {}),
    ...(profile.photoUrl ? { photoUrl: String(profile.photoUrl) } : {}),
    referralCode: String(profile.referralCode || ''),
    ...(profile.referredBy ? { referredBy: String(profile.referredBy) } : {}),
    promotionalCredits: Number(profile.promotionalCredits || 0),
    ...(profile.language ? { language: profile.language } : {}),
    ...(profile.countryCode ? { countryCode: String(profile.countryCode) } : {}),
    ...(profile.preferredCurrency ? { preferredCurrency: String(profile.preferredCurrency) } : {}),
    ...(profile.dialCode ? { dialCode: String(profile.dialCode) } : {}),
    status: profile.status === 'suspended' ? 'suspended' : 'active',
    ...(typeof profile.verified === 'boolean' ? { verified: profile.verified } : {}),
    createdAt: profile.createdAt || Date.now(),
    updatedAt: profile.updatedAt || Date.now(),
  };
}

export function readCachedAuthHint(): CachedAuthHint | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_HINT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedAuthHint>;
    if (!parsed?.user?.uid) return null;
    const safeUser = sanitizeUserForUiHint(parsed.user);
    const isAdmin = safeUser.role === 'admin' || safeUser.role === 'super_admin';
    return {
      user: safeUser,
      profile: sanitizeProfileForUiHint(parsed.profile),
      isAdmin,
      updatedAt: Number(parsed.updatedAt || Date.now()),
    };
  } catch {
    return null;
  }
}

export function writeCachedAuthHint(user: AuthUser | null, profile?: UserProfile | null): void {
  if (typeof localStorage === 'undefined') return;
  if (!user || !user.uid) {
    clearCachedAuthHint();
    return;
  }
  try {
    const safeUser = sanitizeUserForUiHint(user);
    const payload: CachedAuthHint = {
      user: safeUser,
      profile: sanitizeProfileForUiHint(profile),
      isAdmin: safeUser.role === 'admin' || safeUser.role === 'super_admin',
      updatedAt: Date.now(),
    };
    localStorage.setItem(USER_HINT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Non-fatal storage quota error
  }
}

export function clearCachedAuthHint(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(USER_HINT_STORAGE_KEY);
  } catch {
    // Non-fatal
  }
}

// =========================================================================
// MULTI-TAB AUTH SYNCHRONIZATION (BroadcastChannel + localStorage fallback)
// =========================================================================

let authSyncChannel: BroadcastChannel | null = null;

function getAuthSyncChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!authSyncChannel) {
    try {
      authSyncChannel = new BroadcastChannel(AUTH_SYNC_CHANNEL_NAME);
    } catch {
      authSyncChannel = null;
    }
  }
  return authSyncChannel;
}

export function publishAuthSync(
  type: AuthSyncEventType,
  payload?: { user?: AuthUser | null; profile?: UserProfile | null }
): void {
  const event: AuthSyncEvent = {
    type,
    tabId: TAB_ID,
    ts: Date.now(),
    ...(payload?.user ? { user: sanitizeUserForUiHint(payload.user) } : {}),
    ...(payload?.profile ? { profile: sanitizeProfileForUiHint(payload.profile) } : {}),
  };

  try {
    const ch = getAuthSyncChannel();
    if (ch) {
      ch.postMessage(event);
    }
  } catch {
    // Non-fatal
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify(event));
    } catch {
      // Non-fatal
    }
  }
}

export function subscribeAuthSync(listener: (event: AuthSyncEvent) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let lastHandledKey = '';

  const handleEvent = (raw: AuthSyncEvent | null | undefined) => {
    if (!raw || typeof raw !== 'object') return;
    if (!raw.type || raw.tabId === TAB_ID) return;
    const dedupeKey = `${raw.tabId}:${raw.type}:${raw.ts}`;
    if (dedupeKey === lastHandledKey) return;
    lastHandledKey = dedupeKey;
    listener(raw);
  };

  const ch = getAuthSyncChannel();
  const onChannelMessage = (e: MessageEvent<AuthSyncEvent>) => {
    handleEvent(e.data);
  };
  if (ch) {
    ch.addEventListener('message', onChannelMessage);
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key !== AUTH_SYNC_STORAGE_KEY || !e.newValue) return;
    try {
      handleEvent(JSON.parse(e.newValue) as AuthSyncEvent);
    } catch {
      // Ignore malformed storage payload
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    if (ch) {
      ch.removeEventListener('message', onChannelMessage);
    }
    window.removeEventListener('storage', onStorage);
  };
}

// =========================================================================
// SESSION INVALIDATION LISTENERS & SINGLE-FLIGHT REFRESH INTERCEPTOR
// =========================================================================

const sessionInvalidatedListeners = new Set<() => void>();

export function onSessionInvalidated(listener: () => void): () => void {
  sessionInvalidatedListeners.add(listener);
  return () => {
    sessionInvalidatedListeners.delete(listener);
  };
}

function emitSessionInvalidated(): void {
  sessionInvalidatedListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Non-fatal
    }
  });
}

export type RefreshSessionOutcome = 'refreshed' | 'invalid' | 'network_error';

let refreshInFlight: Promise<RefreshSessionOutcome> | null = null;
let lastSuccessfulRefreshAt = 0;

function readCrossTabLastRefreshAt(): number {
  let latest = lastSuccessfulRefreshAt;
  if (typeof localStorage !== 'undefined') {
    try {
      const val = Number(localStorage.getItem(LAST_REFRESH_STORAGE_KEY) || 0);
      if (Number.isFinite(val) && val > latest) latest = val;
    } catch {
      // Non-fatal
    }
  }
  return latest;
}

function recordSuccessfulRefreshAt(ts: number): void {
  lastSuccessfulRefreshAt = ts;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LAST_REFRESH_STORAGE_KEY, String(ts));
    } catch {
      // Non-fatal
    }
  }
}

async function performRefreshRequest(): Promise<RefreshSessionOutcome> {
  const execute = async (): Promise<RefreshSessionOutcome> => {
    try {
      const resp = await fetch(apiUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: '{}',
      });

      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        authenticated?: boolean;
        sessionInvalidated?: boolean;
        code?: string;
        user?: AuthUser | null;
        profile?: UserProfile | null;
      };

      if (resp.ok && data.ok !== false && data.authenticated !== false && data.user?.uid) {
        writeCachedAuthHint(data.user, data.profile || null);
        recordSuccessfulRefreshAt(Date.now());
        publishAuthSync('REFRESHED', {
          user: data.user,
          profile: data.profile || null,
        });
        return 'refreshed';
      }

      if (resp.status === 401 || resp.status === 403) {
        const hadCached = Boolean(readCachedAuthHint());
        clearCachedAuthHint();
        if (data.sessionInvalidated || hadCached) {
          publishAuthSync('LOGOUT');
          emitSessionInvalidated();
        }
        return 'invalid';
      }

      // 429 rate-limit or 5xx transient worker/proxy failure -> preserve existing login
      return 'network_error';
    } catch {
      // Offline / DNS / socket error -> preserve existing login
      return 'network_error';
    }
  };

  const navLocks =
    typeof navigator !== 'undefined' &&
    'locks' in navigator &&
    typeof (navigator as Navigator & { locks?: LockManager }).locks?.request === 'function'
      ? (navigator as Navigator & { locks: LockManager }).locks
      : null;

  if (navLocks) {
    try {
      return await navLocks.request('dh_auth_refresh_lock', async () => {
        // Another tab may have rotated cookies immediately before releasing the lock
        if (Date.now() - readCrossTabLastRefreshAt() < 2000 && readCachedAuthHint()) {
          return 'refreshed';
        }
        return await execute();
      });
    } catch {
      return await execute();
    }
  }

  return await execute();
}

export async function refreshAuthSession(force = false): Promise<RefreshSessionOutcome> {
  if (!force && Date.now() - lastSuccessfulRefreshAt < 1500 && readCachedAuthHint()) {
    return 'refreshed';
  }
  if (refreshInFlight) {
    return refreshInFlight;
  }
  refreshInFlight = (async () => {
    try {
      return await performRefreshRequest();
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

function isAuthBypassEndpoint(path: string): boolean {
  const clean = path.split('?')[0];
  return (
    clean === '/api/auth/login' ||
    clean === '/api/auth/register' ||
    clean === '/api/auth/forgot-password/reset' ||
    clean === '/api/auth/refresh' ||
    clean === '/api/auth/logout' ||
    clean === '/api/auth/google/complete'
  );
}

export interface ApiFetchInit extends RequestInit {
  skipAutoRefresh?: boolean;
}

export async function apiFetch(path: string, init: ApiFetchInit = {}): Promise<Response> {
  const { skipAutoRefresh = false, cache, credentials, ...rest } = init;
  const requestInit: RequestInit = {
    ...rest,
    credentials: credentials ?? 'include',
    cache: cache ?? (path.startsWith('/api/') ? 'no-store' : 'default'),
  };

  const resp = await fetch(apiUrl(path), requestInit);

  if (resp.status === 401 && !skipAutoRefresh && !isAuthBypassEndpoint(path)) {
    const outcome = await refreshAuthSession(false);
    if (outcome === 'refreshed') {
      return fetch(apiUrl(path), requestInit);
    }
  }

  return resp;
}

export function resetApiClientStateForTests(): void {
  refreshInFlight = null;
  lastSuccessfulRefreshAt = 0;
  sessionInvalidatedListeners.clear();
}
