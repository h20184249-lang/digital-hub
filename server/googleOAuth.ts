import type express from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { normalizeEmailAddress } from './authCrypto.ts';
import { AppDatabase, getRuntimeEnvVar } from './db.ts';

export const GOOGLE_OAUTH_ONLY_PASSWORD_HASH = '__GOOGLE_OAUTH_NO_LOCAL_PASSWORD__';

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

export interface GoogleOAuthConfigRow {
  provider: string;
  enabled: number;
  client_id: string;
  client_secret: string;
  redirect_uri: string;
  updated_at: number;
  updated_by: string;
}

export interface ResolvedGoogleOAuthConfig {
  enabled: boolean;
  configured: boolean;
  source: 'env' | 'admin' | 'mixed' | 'none';
  clientId: string;
  clientSecret: string;
  hasClientSecret: boolean;
  redirectUri: string;
  defaultCallbackUrl: string;
}

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  name: string;
  picture: string;
  emailVerified: boolean;
}

function isNonPlaceholderValue(raw: string | undefined | null): boolean {
  const val = (raw || '').trim();
  if (!val) return false;
  const upper = val.toUpperCase();
  if (
    upper.startsWith('YOUR_') ||
    upper.startsWith('REPLACE_') ||
    upper.includes('YOUR_GOOGLE_') ||
    upper.includes('CHANGEME') ||
    val.startsWith('<')
  ) {
    return false;
  }
  return true;
}

export function isValidGoogleClientIdFormat(clientId: string): boolean {
  const trimmed = clientId.trim();
  if (!trimmed || trimmed.length < 12 || trimmed.length > 256 || /\s/.test(trimmed)) {
    return false;
  }
  return /^[a-zA-Z0-9._-]+$/.test(trimmed);
}

export function resolveRequestOrigin(req: express.Request): string {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto =
    forwardedProto === 'https' || forwardedProto === 'http'
      ? forwardedProto
      : req.secure
        ? 'https'
        : 'http';

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  if (host && /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(host)) {
    return `${proto}://${host}`;
  }

  const envAppUrl = getRuntimeEnvVar('APP_URL').trim();
  if (isNonPlaceholderValue(envAppUrl)) {
    try {
      return new URL(envAppUrl).origin;
    } catch {
      // ignore invalid APP_URL
    }
  }
  return 'http://localhost:3000';
}

export function isAllowedOAuthRedirectUri(
  candidate: string,
  req: express.Request,
  configuredRedirectUri: string
): boolean {
  try {
    const parsed = new URL(candidate);
    const isLocalHost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(isLocalHost && parsed.protocol === 'http:')) {
      return false;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    if (cleanPath !== '/api/auth/google/callback') {
      return false;
    }
    if (configuredRedirectUri) {
      try {
        if (new URL(configuredRedirectUri).origin === parsed.origin) return true;
      } catch {
        // ignore
      }
    }
    const reqOrigin = resolveRequestOrigin(req);
    if (parsed.origin === reqOrigin) return true;
    const reqOriginHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (reqOriginHeader) {
      try {
        if (new URL(reqOriginHeader).origin === parsed.origin) return true;
      } catch {
        // ignore
      }
    }
    if (parsed.hostname.endsWith('.run.app') || parsed.hostname.endsWith('.workers.dev')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function resolveGoogleOAuthConfig(
  db: AppDatabase,
  req: express.Request,
  siteGoogleEnabled = true
): Promise<ResolvedGoogleOAuthConfig> {
  const dbRow = await db
    .first<GoogleOAuthConfigRow>(
      `SELECT provider, enabled, client_id, client_secret, redirect_uri, updated_at, updated_by
       FROM oauth_provider_configs
       WHERE provider = 'google'
       LIMIT 1`
    )
    .catch(() => null);

  const envClientIdRaw = getRuntimeEnvVar('GOOGLE_CLIENT_ID').trim();
  const envClientSecretRaw = getRuntimeEnvVar('GOOGLE_CLIENT_SECRET').trim();
  const envRedirectUriRaw = getRuntimeEnvVar('GOOGLE_REDIRECT_URI').trim();

  const envClientId = isNonPlaceholderValue(envClientIdRaw) ? envClientIdRaw : '';
  const envClientSecret = isNonPlaceholderValue(envClientSecretRaw) ? envClientSecretRaw : '';
  const envRedirectUri = isNonPlaceholderValue(envRedirectUriRaw) ? envRedirectUriRaw : '';

  const dbClientId = (dbRow?.client_id || '').trim();
  const dbClientSecret = (dbRow?.client_secret || '').trim();
  const dbRedirectUri = (dbRow?.redirect_uri || '').trim();

  const clientId = dbClientId || envClientId;
  const clientSecret = dbClientSecret || envClientSecret;
  const defaultCallbackUrl = `${resolveRequestOrigin(req)}/api/auth/google/callback`;
  const redirectUri = dbRedirectUri || envRedirectUri || defaultCallbackUrl;

  const dbEnabled = dbRow ? Number(dbRow.enabled) === 1 : true;
  const enabled = Boolean(siteGoogleEnabled && dbEnabled);
  const hasClientSecret = Boolean(clientSecret);
  const configured = Boolean(
    clientId && hasClientSecret && isValidGoogleClientIdFormat(clientId)
  );

  let source: ResolvedGoogleOAuthConfig['source'] = 'none';
  const usesAdmin = Boolean(dbClientId || dbClientSecret || dbRedirectUri);
  const usesEnv = Boolean(
    (!dbClientId && envClientId) || (!dbClientSecret && envClientSecret) || (!dbRedirectUri && envRedirectUri)
  );
  if (usesAdmin && usesEnv) source = 'mixed';
  else if (usesAdmin) source = 'admin';
  else if (usesEnv || configured) source = 'env';

  return {
    enabled,
    configured,
    source,
    clientId,
    clientSecret,
    hasClientSecret,
    redirectUri,
    defaultCallbackUrl,
  };
}

export function buildGoogleAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
}): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT);
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('nonce', params.nonce);
  url.searchParams.set('prompt', 'select_account');
  url.searchParams.set('access_type', 'online');
  return url.toString();
}

export async function exchangeGoogleAuthorizationCode(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<{ idToken: string }> {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: 'authorization_code',
  });

  const resp = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    id_token?: unknown;
    error?: unknown;
    error_description?: unknown;
  };

  if (!resp.ok || typeof payload.id_token !== 'string' || !payload.id_token) {
    const detail =
      typeof payload.error_description === 'string'
        ? payload.error_description
        : typeof payload.error === 'string'
          ? payload.error
          : `HTTP ${resp.status}`;
    throw new Error(`Google token exchange failed: ${detail}`);
  }

  return { idToken: payload.id_token };
}

function constantTimeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyGoogleIdTokenStrict(params: {
  idToken: string;
  clientId: string;
  expectedNonce: string;
}): Promise<VerifiedGoogleIdentity> {
  const { payload } = await jwtVerify(params.idToken, GOOGLE_JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: params.clientId,
    clockTolerance: 30,
  });

  const nonceClaim = typeof payload.nonce === 'string' ? payload.nonce : '';
  if (!nonceClaim || !constantTimeStringEqual(nonceClaim, params.expectedNonce)) {
    throw new Error('Google ID token nonce mismatch.');
  }

  const emailVerified = payload.email_verified === true;
  if (!emailVerified) {
    throw new Error('Google account email is not verified.');
  }

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  const email = normalizeEmailAddress(payload.email);
  if (!sub || sub.length > 128 || !email) {
    throw new Error('Google ID token missing verified subject or email.');
  }

  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  const givenName = typeof payload.given_name === 'string' ? payload.given_name.trim() : '';
  const name = (rawName || givenName || email.split('@')[0] || 'Google User').slice(0, 120);

  const rawPicture = typeof payload.picture === 'string' ? payload.picture.trim() : '';
  const picture =
    rawPicture.startsWith('https://') && rawPicture.length <= 512 ? rawPicture : '';

  return {
    sub,
    email,
    name,
    picture,
    emailVerified: true,
  };
}

function escapeJsonForHtmlScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderGoogleCallbackPopupHtml(params: {
  ok: boolean;
  ticket?: string;
  code?: string;
  error?: string;
  targetOrigin: string;
  fallbackUrl: string;
}): string {
  const messagePayload = params.ok
    ? { type: 'DH_GOOGLE_AUTH_SUCCESS', ticket: params.ticket || '' }
    : {
        type: 'DH_GOOGLE_AUTH_ERROR',
        code: params.code || 'auth/google-failed',
        error: params.error || 'Google Sign-In failed.',
      };

  const statusHeadline = params.ok
    ? 'Google Sign-In Successful'
    : 'Google Sign-In Could Not Complete';
  const statusDetail = params.ok
    ? 'Completing secure sign-in to DIGITAL HUB...'
    : params.error || 'Please close this window and try again.';

  const serializedMessage = escapeJsonForHtmlScript(messagePayload);
  const serializedOrigin = escapeJsonForHtmlScript(params.targetOrigin);
  const serializedFallback = escapeJsonForHtmlScript(params.fallbackUrl);
  const safeHeadline = statusHeadline.replace(/[<>&"]/g, '');
  const safeDetail = statusDetail.replace(/[<>&"]/g, '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DIGITAL HUB — Google Authentication</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #06142F;
      color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 20px;
      text-align: center;
    }
    .card {
      max-width: 360px;
      width: 100%;
      background: #192943;
      border: 1px solid #263752;
      border-radius: 18px;
      padding: 24px 20px;
    }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 8px;
      background: rgba(255, 144, 0, 0.16);
      color: #FFAA24;
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 10px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 16px;
      font-weight: 800;
    }
    p {
      margin: 0;
      font-size: 13px;
      line-height: 1.5;
      color: #AAB4C5;
    }
    button {
      margin-top: 16px;
      padding: 9px 16px;
      border-radius: 10px;
      border: none;
      background: #FF9000;
      color: #FFFFFF;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">DIGITAL HUB</div>
    <h1>${safeHeadline}</h1>
    <p>${safeDetail}</p>
    <button type="button" id="closeBtn" style="display:none" onclick="window.close()">Close Window</button>
  </div>
  <script>
    (function () {
      var payload = ${serializedMessage};
      var targetOrigin = ${serializedOrigin};
      var fallbackUrl = ${serializedFallback};
      var delivered = false;
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(payload, targetOrigin || '*');
          delivered = true;
        }
      } catch (e) {
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(payload, '*');
            delivered = true;
          }
        } catch (ignored) {}
      }
      if (delivered) {
        setTimeout(function () {
          try { window.close(); } catch (ignored) {}
          var btn = document.getElementById('closeBtn');
          if (btn) btn.style.display = 'inline-block';
        }, 120);
      } else if (fallbackUrl) {
        setTimeout(function () {
          window.location.replace(fallbackUrl);
        }, 150);
      } else {
        var btn = document.getElementById('closeBtn');
        if (btn) btn.style.display = 'inline-block';
      }
    })();
  </script>
</body>
</html>`;
}
