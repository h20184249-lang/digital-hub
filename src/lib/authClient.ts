import {
  apiFetch,
  clearCachedAuthHint,
  publishAuthSync,
  refreshAuthSession,
  writeCachedAuthHint,
} from './apiClient';
import {
  AdminGoogleAuthConfig,
  AuthUser,
  GoogleAuthPublicConfig,
  Language,
  UserProfile,
} from '../types/marketplace';

export class AuthApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
    this.status = status;
  }
}

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeBangladeshPhoneClient(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const ascii = raw.replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d] || d);
  const cleaned = ascii.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) return null;
  if (/^\+8801[3-9]\d{8}$/.test(cleaned)) return cleaned;
  if (/^8801[3-9]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^01[3-9]\d{8}$/.test(cleaned)) return `+88${cleaned}`;
  if (/^1[3-9]\d{8}$/.test(cleaned)) return `+880${cleaned}`;
  return null;
}

export function normalizePhoneForCountryClient(raw: string, dialCode = '+880'): string | null {
  if (typeof raw !== 'string') return null;
  const ascii = raw.replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d] || d);
  let cleaned = ascii.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) return null;
  if (cleaned.startsWith('00')) cleaned = `+${cleaned.slice(2)}`;
  const dial = dialCode.startsWith('+') ? dialCode.replace(/[^\d+]/g, '') : '+880';
  if (dial === '+880' && !cleaned.startsWith('+')) {
    return normalizeBangladeshPhoneClient(cleaned);
  }
  if (cleaned.startsWith('+880')) {
    return normalizeBangladeshPhoneClient(cleaned);
  }
  if (cleaned.startsWith('+')) {
    return /^\+[1-9]\d{6,14}$/.test(cleaned) ? cleaned : null;
  }
  const localDigits = cleaned.replace(/^0+/, '').replace(/\D/g, '');
  if (!localDigits) return null;
  const dialDigits = dial.replace(/\D/g, '');
  const fullDigits = cleaned.replace(/\D/g, '');
  if (dialDigits && fullDigits.startsWith(dialDigits) && fullDigits.length >= 8 && fullDigits.length <= 15) {
    return `+${fullDigits}`;
  }
  const combined = `${dial}${localDigits}`;
  return /^\+[1-9]\d{6,14}$/.test(combined) ? combined : null;
}

const CLIENT_EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function normalizeEmailAddressClient(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  if (!normalized || normalized.length > 254) return null;
  if (/\s/.test(normalized) || normalized.includes('..')) return null;
  const atIdx = normalized.indexOf('@');
  if (atIdx <= 0 || atIdx !== normalized.lastIndexOf('@')) return null;
  const localPart = normalized.slice(0, atIdx);
  const domainPart = normalized.slice(atIdx + 1);
  if (localPart.length > 64 || domainPart.length < 3 || domainPart.length > 253) return null;
  if (localPart.startsWith('.') || localPart.endsWith('.')) return null;
  if (!CLIENT_EMAIL_REGEX.test(normalized)) return null;
  return normalized;
}

async function postAuthJson<T>(
  path: string,
  body?: Record<string, unknown>,
  options?: { skipAutoRefresh?: boolean }
): Promise<T> {
  let resp: Response;
  try {
    resp = await apiFetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: body !== undefined ? JSON.stringify(body) : '{}',
      skipAutoRefresh: options?.skipAutoRefresh,
    });
  } catch {
    throw new AuthApiError(
      'auth/network-request-failed',
      'ইন্টারনেট বা সার্ভার সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
      0
    );
  }

  const data = (await resp.json().catch(() => ({}))) as T & {
    ok?: boolean;
    code?: string;
    error?: string;
  };

  if (!resp.ok || data.ok === false) {
    throw new AuthApiError(
      data.code || 'auth/request-failed',
      data.error || 'অনুরোধ সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      resp.status
    );
  }

  return data;
}

export interface RegisterAuthResult {
  ok: true;
  user: AuthUser;
  profile: UserProfile;
  recoveryCode: string;
}

export type RegisterPhoneResult = RegisterAuthResult;

export async function registerWithPhone(input: {
  fullName: string;
  phone: string;
  password: string;
  confirmPassword: string;
  referralCode?: string;
  language?: Language;
  countryCode?: string;
  preferredCurrency?: string;
}): Promise<RegisterAuthResult> {
  const res = await postAuthJson<RegisterAuthResult>(
    '/api/auth/register',
    {
      authMethod: 'phone',
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      password: input.password,
      confirmPassword: input.confirmPassword,
      referralCode: (input.referralCode || '').trim(),
      language: input.language || 'bn',
      ...(input.countryCode ? { countryCode: input.countryCode } : {}),
      ...(input.preferredCurrency ? { preferredCurrency: input.preferredCurrency } : {}),
    },
    { skipAutoRefresh: true }
  );
  writeCachedAuthHint(res.user, res.profile);
  publishAuthSync('LOGIN', { user: res.user, profile: res.profile });
  return res;
}

export async function registerWithEmail(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  referralCode?: string;
  language?: Language;
  countryCode?: string;
  preferredCurrency?: string;
}): Promise<RegisterAuthResult> {
  const res = await postAuthJson<RegisterAuthResult>(
    '/api/auth/register',
    {
      authMethod: 'email',
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      confirmPassword: input.confirmPassword,
      referralCode: (input.referralCode || '').trim(),
      language: input.language || 'bn',
      ...(input.countryCode ? { countryCode: input.countryCode } : {}),
      ...(input.preferredCurrency ? { preferredCurrency: input.preferredCurrency } : {}),
    },
    { skipAutoRefresh: true }
  );
  writeCachedAuthHint(res.user, res.profile);
  publishAuthSync('LOGIN', { user: res.user, profile: res.profile });
  return res;
}

export interface LoginAuthResult {
  ok: true;
  user: AuthUser;
  profile: UserProfile;
}

export type LoginPhoneResult = LoginAuthResult;

export async function loginWithPhone(input: {
  phone: string;
  password: string;
  countryCode?: string;
}): Promise<LoginAuthResult> {
  const res = await postAuthJson<LoginAuthResult>(
    '/api/auth/login',
    {
      authMethod: 'phone',
      phone: input.phone.trim(),
      password: input.password,
      ...(input.countryCode ? { countryCode: input.countryCode } : {}),
    },
    { skipAutoRefresh: true }
  );
  writeCachedAuthHint(res.user, res.profile);
  publishAuthSync('LOGIN', { user: res.user, profile: res.profile });
  return res;
}

export async function loginWithEmail(input: {
  email: string;
  password: string;
}): Promise<LoginAuthResult> {
  const res = await postAuthJson<LoginAuthResult>(
    '/api/auth/login',
    {
      authMethod: 'email',
      email: input.email.trim().toLowerCase(),
      password: input.password,
    },
    { skipAutoRefresh: true }
  );
  writeCachedAuthHint(res.user, res.profile);
  publishAuthSync('LOGIN', { user: res.user, profile: res.profile });
  return res;
}

export type SessionCheckStatus = 'authenticated' | 'unauthenticated' | 'network_error';

export interface CurrentSessionResult {
  status: SessionCheckStatus;
  authenticated: boolean;
  user: AuthUser | null;
  profile: UserProfile | null;
  isAdmin: boolean;
}

export async function fetchCurrentSession(): Promise<CurrentSessionResult> {
  try {
    let resp = await apiFetch('/api/auth/me', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (resp.status === 401) {
      const outcome = await refreshAuthSession(true);
      if (outcome === 'refreshed') {
        resp = await apiFetch('/api/auth/me', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          skipAutoRefresh: true,
        });
      } else if (outcome === 'invalid') {
        clearCachedAuthHint();
        return {
          status: 'unauthenticated',
          authenticated: false,
          user: null,
          profile: null,
          isAdmin: false,
        };
      } else {
        return {
          status: 'network_error',
          authenticated: false,
          user: null,
          profile: null,
          isAdmin: false,
        };
      }
    }

    if (!resp.ok) {
      return {
        status: 'network_error',
        authenticated: false,
        user: null,
        profile: null,
        isAdmin: false,
      };
    }

    const data = (await resp.json().catch(() => null)) as {
      authenticated?: boolean;
      user?: AuthUser | null;
      profile?: UserProfile | null;
      role?: string;
      adminRole?: string;
    } | null;

    if (!data) {
      return {
        status: 'network_error',
        authenticated: false,
        user: null,
        profile: null,
        isAdmin: false,
      };
    }

    if (!data.authenticated || !data.user) {
      clearCachedAuthHint();
      return {
        status: 'unauthenticated',
        authenticated: false,
        user: null,
        profile: null,
        isAdmin: false,
      };
    }

    const isAdmin =
      data.user.role === 'admin' ||
      data.user.role === 'super_admin' ||
      data.role === 'admin' ||
      data.adminRole === 'admin' ||
      data.adminRole === 'super_admin';

    writeCachedAuthHint(data.user, data.profile || null);

    return {
      status: 'authenticated',
      authenticated: true,
      user: data.user,
      profile: data.profile || null,
      isAdmin,
    };
  } catch {
    return {
      status: 'network_error',
      authenticated: false,
      user: null,
      profile: null,
      isAdmin: false,
    };
  }
}

export async function logoutSession(): Promise<void> {
  clearCachedAuthHint();
  publishAuthSync('LOGOUT');
  try {
    await apiFetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      skipAutoRefresh: true,
    });
  } catch {
    // Non-fatal
  }
}

export async function logoutAllSessions(): Promise<{ ok: true; revokedAt?: number }> {
  const res = await postAuthJson<{ ok: true; revokedAt?: number }>('/api/auth/logout-all');
  clearCachedAuthHint();
  publishAuthSync('LOGOUT');
  return res;
}

export async function changePasswordWithCurrent(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: true }> {
  return postAuthJson<{ ok: true }>('/api/auth/change-password', {
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
    confirmPassword: input.confirmPassword,
  });
}

export async function regenerateRecoveryCode(
  currentPassword: string
): Promise<{ ok: true; recoveryCode: string }> {
  return postAuthJson<{ ok: true; recoveryCode: string }>('/api/auth/recovery-code/regenerate', {
    currentPassword,
  });
}

export async function resetPasswordWithRecoveryCode(input: {
  authMethod?: 'phone' | 'email';
  phone?: string;
  email?: string;
  recoveryCode: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: true; newRecoveryCode: string }> {
  return postAuthJson<{ ok: true; newRecoveryCode: string }>('/api/auth/forgot-password/reset', {
    authMethod: input.authMethod || (input.email && !input.phone ? 'email' : 'phone'),
    phone: (input.phone || '').trim(),
    email: (input.email || '').trim().toLowerCase(),
    recoveryCode: input.recoveryCode.trim(),
    newPassword: input.newPassword,
    confirmPassword: input.confirmPassword,
  });
}

export async function fetchGoogleAuthConfig(): Promise<GoogleAuthPublicConfig> {
  const originFallback =
    typeof window !== 'undefined' && window.location ? window.location.origin : '';
  try {
    const resp = await apiFetch('/api/auth/google/config', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      skipAutoRefresh: true,
    });
    if (!resp.ok) {
      return {
        enabled: true,
        configured: false,
        clientId: '',
        redirectUri: `${originFallback}/api/auth/google/callback`,
        defaultCallbackUrl: `${originFallback}/api/auth/google/callback`,
      };
    }
    const data = (await resp.json().catch(() => ({}))) as Partial<GoogleAuthPublicConfig>;
    return {
      enabled: data.enabled !== false,
      configured: Boolean(data.configured),
      clientId: typeof data.clientId === 'string' ? data.clientId : '',
      redirectUri:
        typeof data.redirectUri === 'string'
          ? data.redirectUri
          : `${originFallback}/api/auth/google/callback`,
      defaultCallbackUrl:
        typeof data.defaultCallbackUrl === 'string'
          ? data.defaultCallbackUrl
          : `${originFallback}/api/auth/google/callback`,
    };
  } catch {
    return {
      enabled: true,
      configured: false,
      clientId: '',
      redirectUri: `${originFallback}/api/auth/google/callback`,
      defaultCallbackUrl: `${originFallback}/api/auth/google/callback`,
    };
  }
}

export async function requestGoogleAuthUrl(input: {
  mode: 'login' | 'register';
  referralCode?: string;
  language?: Language;
  countryCode?: string;
  preferredCurrency?: string;
}): Promise<{ ok: true; authUrl: string; redirectUri: string }> {
  return postAuthJson<{ ok: true; authUrl: string; redirectUri: string }>(
    '/api/auth/google/url',
    {
      mode: input.mode,
      referralCode: (input.referralCode || '').trim().toUpperCase(),
      language: input.language || 'bn',
      ...(input.countryCode ? { countryCode: input.countryCode } : {}),
      ...(input.preferredCurrency ? { preferredCurrency: input.preferredCurrency } : {}),
      redirectUri: `${window.location.origin}/api/auth/google/callback`,
      openerOrigin: window.location.origin,
    },
    { skipAutoRefresh: true }
  );
}

export interface GoogleCompleteAuthResult {
  ok: true;
  isNewAccount: boolean;
  user: AuthUser;
  profile: UserProfile;
}

export async function completeGoogleOAuthTicket(ticket: string): Promise<GoogleCompleteAuthResult> {
  const res = await postAuthJson<GoogleCompleteAuthResult>(
    '/api/auth/google/complete',
    {
      ticket: ticket.trim(),
    },
    { skipAutoRefresh: true }
  );
  writeCachedAuthHint(res.user, res.profile);
  publishAuthSync('LOGIN', { user: res.user, profile: res.profile });
  return res;
}

export async function fetchAdminGoogleAuthConfig(): Promise<AdminGoogleAuthConfig> {
  const resp = await apiFetch('/api/admin/google-auth-config', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    code?: string;
    config?: AdminGoogleAuthConfig;
  };
  if (!resp.ok || !data.ok || !data.config) {
    throw new AuthApiError(
      data.code || 'admin/google-config-load-failed',
      data.error || 'Failed to load Google OAuth configuration.',
      resp.status
    );
  }
  return data.config;
}

export async function saveAdminGoogleAuthConfig(input: {
  enabled: boolean;
  clientId: string;
  clientSecret?: string;
  clearClientSecret?: boolean;
  redirectUri?: string;
}): Promise<AdminGoogleAuthConfig> {
  const data = await postAuthJson<{ ok: true; config: AdminGoogleAuthConfig }>(
    '/api/admin/google-auth-config',
    {
      enabled: input.enabled,
      clientId: input.clientId.trim(),
      ...(input.clientSecret !== undefined && input.clientSecret.trim()
        ? { clientSecret: input.clientSecret.trim() }
        : {}),
      ...(input.clearClientSecret ? { clearClientSecret: true } : {}),
      ...(input.redirectUri !== undefined ? { redirectUri: input.redirectUri.trim() } : {}),
    }
  );
  return data.config;
}
