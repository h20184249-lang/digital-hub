import type express from 'express';
import { getRuntimeEnvVar } from './db.ts';

const PBKDF2_ITERATIONS = 100000;
const PBKDF2_HASH_BYTES = 32;
const PBKDF2_SALT_BYTES = 16;

export const ACCESS_COOKIE_NAME = 'dh_access';
export const ACCESS_TTL_SECONDS = 60 * 15; // 15 minutes
export const REFRESH_COOKIE_NAME = 'dh_refresh';
export const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 180; // 180 days (sliding persistent login)

// Legacy session cookie name preserved for seamless migration & cleanup
export const SESSION_COOKIE_NAME = 'dh_session';
export const SESSION_TTL_SECONDS = REFRESH_TTL_SECONDS;

const BENGALI_DIGITS_MAP: Record<string, string> = {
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

const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function normalizeBangladeshPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const ascii = raw.replace(/[০-৯]/g, (d) => BENGALI_DIGITS_MAP[d] || d);
  const cleaned = ascii.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) return null;

  if (/^\+8801[3-9]\d{8}$/.test(cleaned)) return cleaned;
  if (/^8801[3-9]\d{8}$/.test(cleaned)) return `+${cleaned}`;
  if (/^01[3-9]\d{8}$/.test(cleaned)) return `+88${cleaned}`;
  if (/^1[3-9]\d{8}$/.test(cleaned)) return `+880${cleaned}`;
  return null;
}

export function normalizeInternationalPhone(raw: unknown, defaultDialCode = '+880'): string | null {
  if (typeof raw !== 'string') return null;
  const ascii = raw.replace(/[০-৯]/g, (d) => BENGALI_DIGITS_MAP[d] || d);
  let cleaned = ascii.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) return null;

  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  const dial = typeof defaultDialCode === 'string' && defaultDialCode.startsWith('+')
    ? defaultDialCode.replace(/[^\d+]/g, '')
    : '+880';

  if (dial === '+880' && !cleaned.startsWith('+')) {
    const bd = normalizeBangladeshPhone(cleaned);
    if (bd) return bd;
  }

  if (cleaned.startsWith('+880')) {
    return normalizeBangladeshPhone(cleaned);
  }

  if (cleaned.startsWith('+')) {
    return /^\+[1-9]\d{6,14}$/.test(cleaned) ? cleaned : null;
  }

  const localDigits = cleaned.replace(/^0+/, '').replace(/\D/g, '');
  if (!localDigits) return null;

  // If user already included dial digits without '+'
  const dialDigits = dial.replace(/\D/g, '');
  const fullDigits = cleaned.replace(/\D/g, '');
  if (dialDigits && fullDigits.startsWith(dialDigits) && fullDigits.length >= 8 && fullDigits.length <= 15) {
    return `+${fullDigits}`;
  }

  const combined = `${dial}${localDigits}`;
  return /^\+[1-9]\d{6,14}$/.test(combined) ? combined : null;
}

const EMAIL_VALIDATION_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function normalizeEmailAddress(raw: unknown): string | null {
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
  if (!EMAIL_VALIDATION_REGEX.test(normalized)) return null;
  return normalized;
}

export function evaluatePasswordStrength(password: string): { score: number; acceptable: boolean } {
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    return { score: 0, acceptable: false };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  // Require at least Fair strength (8+ chars OR mix of letters + digits/symbols)
  const hasLetterAndNumberOrSymbol =
    /[A-Za-z]/.test(password) && (/\d/.test(password) || /[^A-Za-z0-9]/.test(password));
  const acceptable = password.length >= 8 || hasLetterAndNumberOrSymbol;
  return { score, acceptable };
}

export function normalizeRecoveryCodeInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function generateRecoveryCode(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  let chars = '';
  for (let i = 0; i < bytes.length; i += 1) {
    chars += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `DH-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function generateSecureId(prefix: string, byteLen = 12): string {
  const bytes = new Uint8Array(byteLen);
  globalThis.crypto.getRandomValues(bytes);
  return `${prefix}_${bytesToHex(bytes)}`;
}

export function generateReferralCode(): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  let out = 'DH';
  for (let i = 0; i < bytes.length; i += 1) {
    out += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return out;
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

async function derivePbkdf2Bits(
  secret: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBuf = new Uint8Array(salt).buffer as ArrayBuffer;
  const bits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: saltBuf,
      iterations,
    },
    keyMaterial,
    PBKDF2_HASH_BYTES * 8
  );
  return new Uint8Array(bits);
}

export async function hashSecretPbkdf2(secret: string): Promise<string> {
  const salt = new Uint8Array(PBKDF2_SALT_BYTES);
  globalThis.crypto.getRandomValues(salt);
  const derived = await derivePbkdf2Bits(secret, salt, PBKDF2_ITERATIONS);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(derived)}`;
}

export async function verifySecretPbkdf2(secret: string, storedHash: string): Promise<boolean> {
  if (typeof storedHash !== 'string' || !storedHash.startsWith('pbkdf2_sha256$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 4) return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10000 || iterations > 100000) {
    return false;
  }
  try {
    const salt = base64UrlToBytes(parts[2]);
    const expected = base64UrlToBytes(parts[3]);
    const actual = await derivePbkdf2Bits(secret, salt, iterations);
    return timingSafeEqualBytes(actual, expected);
  } catch {
    return false;
  }
}

// Dummy verification executed when an account is not found to equalize response timing
const DUMMY_PBKDF2_HASH =
  'pbkdf2_sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export async function runDummyPasswordWork(password: string): Promise<void> {
  await verifySecretPbkdf2(password, DUMMY_PBKDF2_HASH).catch(() => false);
}

export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    globalThis.crypto.subtle.digest('SHA-256', enc.encode(a)),
    globalThis.crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return timingSafeEqualBytes(new Uint8Array(digestA), new Uint8Array(digestB));
}

export interface AccessTokenPayload {
  sid: string;
  uid: string;
  iat: number;
  exp: number;
}

function utf8ToBase64Url(input: string): string {
  return bytesToBase64Url(new TextEncoder().encode(input));
}

function base64UrlToUtf8(input: string): string {
  return new TextDecoder().decode(base64UrlToBytes(input));
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

export async function signAccessToken(
  payload: AccessTokenPayload,
  secret: string
): Promise<string> {
  const headerAndPayload = `dh1.${utf8ToBase64Url(JSON.stringify(payload))}`;
  const key = await importHmacKey(secret);
  const sigBuf = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(headerAndPayload)
  );
  return `${headerAndPayload}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;
}

export async function verifyAccessToken(
  token: string,
  secret: string
): Promise<AccessTokenPayload | null> {
  if (!token || typeof token !== 'string' || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'dh1' || !parts[1] || !parts[2]) {
    return null;
  }
  try {
    const signingInput = `${parts[0]}.${parts[1]}`;
    const key = await importHmacKey(secret);
    const expectedSigBuf = await globalThis.crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(signingInput)
    );
    const expectedSig = new Uint8Array(expectedSigBuf);
    const actualSig = base64UrlToBytes(parts[2]);
    if (!timingSafeEqualBytes(actualSig, expectedSig)) {
      return null;
    }
    const parsed = JSON.parse(base64UrlToUtf8(parts[1])) as Partial<AccessTokenPayload>;
    if (
      !parsed ||
      typeof parsed.sid !== 'string' ||
      !parsed.sid ||
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    return {
      sid: parsed.sid,
      uid: parsed.uid,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function getRequestHost(req: express.Request): string {
  return String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
}

function isLocalhostHost(host: string): boolean {
  return (
    host === 'localhost' ||
    host.startsWith('localhost:') ||
    host === '127.0.0.1' ||
    host.startsWith('127.0.0.1:') ||
    host === '[::1]' ||
    host.startsWith('[::1]:')
  );
}

function isHttpsRequest(req: express.Request): boolean {
  if (req.secure || req.protocol === 'https') return true;
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https') return true;
  const cfVisitor = String(req.headers['cf-visitor'] || '');
  if (cfVisitor.includes('"https"')) return true;
  const origin = String(req.headers.origin || '').toLowerCase();
  if (origin.startsWith('https://')) return true;
  const referer = String(req.headers.referer || '').toLowerCase();
  if (referer.startsWith('https://')) return true;
  const host = getRequestHost(req);
  if (host && !isLocalhostHost(host) && getRuntimeEnvVar('APP_URL').startsWith('https://')) {
    return true;
  }
  return false;
}

function isCrossSiteOrEmbeddedRequest(req: express.Request): boolean {
  const host = getRequestHost(req);
  const origin = String(req.headers.origin || '').trim().toLowerCase();
  if (host.includes('.run.app') || origin.includes('.run.app')) return true;
  if (origin.startsWith('capacitor://')) return true;
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') return true;
  const secFetchDest = String(req.headers['sec-fetch-dest'] || '').trim().toLowerCase();
  if (secFetchDest === 'iframe') return true;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost !== host) return true;
    } catch {
      // ignore malformed origin
    }
  }
  return false;
}

function buildCookieString(
  req: express.Request,
  name: string,
  value: string,
  maxAgeSeconds: number
): string {
  const isHttps = isHttpsRequest(req);
  const crossSite = isHttps && isCrossSiteOrEmbeddedRequest(req);
  const clampedMaxAge = Math.max(0, Math.floor(maxAgeSeconds));
  const expiresUtc =
    clampedMaxAge <= 0
      ? 'Thu, 01 Jan 1970 00:00:00 GMT'
      : new Date(Date.now() + clampedMaxAge * 1000).toUTCString();

  const parts = [
    `${name}=${clampedMaxAge <= 0 ? '' : encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${clampedMaxAge}`,
    `Expires=${expiresUtc}`,
  ];
  if (crossSite) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
    if (isHttps) parts.push('Secure');
  }
  return parts.join('; ');
}

export function setAccessCookieOnly(
  req: express.Request,
  res: express.Response,
  accessToken: string,
  maxAgeSeconds = ACCESS_TTL_SECONDS
): void {
  res.append('Set-Cookie', buildCookieString(req, ACCESS_COOKIE_NAME, accessToken, maxAgeSeconds));
}

export function setAuthCookies(
  req: express.Request,
  res: express.Response,
  accessToken: string,
  refreshToken: string,
  accessMaxAgeSeconds = ACCESS_TTL_SECONDS,
  refreshMaxAgeSeconds = REFRESH_TTL_SECONDS
): void {
  res.append('Set-Cookie', buildCookieString(req, ACCESS_COOKIE_NAME, accessToken, accessMaxAgeSeconds));
  res.append('Set-Cookie', buildCookieString(req, REFRESH_COOKIE_NAME, refreshToken, refreshMaxAgeSeconds));
  // Clear legacy single-cookie name if present so future requests use dh_access + dh_refresh cleanly
  res.append('Set-Cookie', buildCookieString(req, SESSION_COOKIE_NAME, '', 0));
}

export function clearAuthCookies(req: express.Request, res: express.Response): void {
  res.append('Set-Cookie', buildCookieString(req, ACCESS_COOKIE_NAME, '', 0));
  res.append('Set-Cookie', buildCookieString(req, REFRESH_COOKIE_NAME, '', 0));
  res.append('Set-Cookie', buildCookieString(req, SESSION_COOKIE_NAME, '', 0));
}

export function setSessionCookie(
  req: express.Request,
  res: express.Response,
  rawToken: string,
  maxAgeSeconds = SESSION_TTL_SECONDS
): void {
  res.append('Set-Cookie', buildCookieString(req, SESSION_COOKIE_NAME, rawToken, maxAgeSeconds));
}

export function clearSessionCookie(req: express.Request, res: express.Response): void {
  clearAuthCookies(req, res);
}
