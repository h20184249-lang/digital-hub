import { generateSecureId } from './authCrypto.ts';
import { AppDatabase, getRuntimeEnvVar } from './db.ts';
import type { GameZoneCategoryKey, GameZoneProviderKey } from './gameZoneCatalogSeed.ts';

export const GAME_ZONE_CATEGORIES: ReadonlySet<GameZoneCategoryKey> = new Set([
  'racing',
  'action',
  'shooting',
  'puzzle',
  'sports',
  'arcade',
  'multiplayer',
  'adventure',
  'strategy',
  'kids',
]);

export const GAME_ZONE_PROVIDERS: ReadonlySet<GameZoneProviderKey> = new Set([
  'gamedistribution',
  'playgama',
  'itchio',
]);

export interface GameZoneSettingsRow {
  id: string;
  trial_enabled: number;
  trial_duration_hours: number;
  auto_grant_trial_on_register: number;
  gateway_mode: string;
  updated_at: number;
}

export interface GameZoneSubscriptionRow {
  user_id: string;
  status: string;
  active_package_id: string;
  active_package_name: string;
  trial_used: number;
  trial_started_at: number;
  trial_expires_at: number;
  started_at: number;
  expires_at: number;
  last_payment_id: string;
  updated_at: number;
}

export interface ComputedGamePass {
  status: 'none' | 'trial_active' | 'trial_expired' | 'active' | 'expired';
  hasAccess: boolean;
  isTrial: boolean;
  trialUsed: boolean;
  trialEligible: boolean;
  trialEnabled: boolean;
  trialDurationHours: number;
  activePackageId: string;
  activePackageName: string;
  startedAt: number;
  expiresAt: number;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
  lastPaymentId: string;
}

export interface GameZoneProviderCapability {
  provider: GameZoneProviderKey;
  label: string;
  status: 'approved' | 'partner_key_required' | 'creator_opt_in';
  embeddable: boolean;
  notes: string;
}

export interface ExcludedGameProviderInfo {
  provider: string;
  reason: string;
}

export interface PaymentGatewayAdapter {
  readonly mode: 'manual_admin_verify' | 'sslcommerz_ready' | 'bkash_tokenized_ready';
  readonly supportsAutomatedCheckout: boolean;
  getCheckoutConfig(): {
    mode: string;
    supportsAutomatedCheckout: boolean;
    availableChannels: Array<'bkash' | 'nagad' | 'rocket'>;
  };
}

export function getActivePaymentGatewayAdapter(mode: string): PaymentGatewayAdapter {
  const normalized =
    mode === 'sslcommerz_ready' || mode === 'bkash_tokenized_ready' ? mode : 'manual_admin_verify';
  return {
    mode: normalized,
    supportsAutomatedCheckout: false,
    getCheckoutConfig() {
      return {
        mode: normalized,
        supportsAutomatedCheckout: false,
        availableChannels: ['bkash', 'nagad', 'rocket'],
      };
    },
  };
}

export function getGameZoneProviderStatuses(): {
  providers: GameZoneProviderCapability[];
  excluded: ExcludedGameProviderInfo[];
} {
  const playgamaClid = getRuntimeEnvVar('PLAYGAMA_CLID').trim();
  return {
    providers: [
      {
        provider: 'gamedistribution',
        label: 'GameDistribution HTML5 SDK',
        status: 'approved',
        embeddable: true,
        notes:
          'Public catalog & html5.gamedistribution.com HTML5 iframe verified with gd_sdk_referrer_url support.',
      },
      {
        provider: 'playgama',
        label: 'Playgama Partner Catalog',
        status: playgamaClid ? 'approved' : 'partner_key_required',
        embeddable: Boolean(playgamaClid),
        notes: playgamaClid
          ? 'Playgama Partner CLID configured.'
          : 'Requires registered Playgama Partner CLID (PLAYGAMA_CLID) before bulk API import.',
      },
      {
        provider: 'itchio',
        label: 'itch.io Indie Creator Embeds',
        status: 'creator_opt_in',
        embeddable: true,
        notes: 'Supported only when an individual creator explicitly grants an itch.io/embed-upload URL.',
      },
    ],
    excluded: [
      {
        provider: 'Poki (poki.com)',
        reason:
          'Strictly excluded: Poki enforces X-Frame-Options / CSP frame-ancestors blocking external website embedding.',
      },
      {
        provider: 'CrazyGames (crazygames.com)',
        reason:
          'Strictly excluded: CrazyGames enforces X-Frame-Options / CSP frame-ancestors against unauthorized third-party iframes.',
      },
    ],
  };
}

export function validateApprovedGameEmbedUrl(
  rawUrl: unknown,
  provider?: string
): { valid: true; normalizedUrl: string; detectedProvider: GameZoneProviderKey } | { valid: false; error: string } {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, error: 'Embed URL is required.' };
  }
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid embed URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only secure HTTPS embed URLs are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  if (host === 'poki.com' || host.endsWith('.poki.com') || host === 'crazygames.com' || host.endsWith('.crazygames.com')) {
    return {
      valid: false,
      error: 'Poki and CrazyGames cannot be embedded due to X-Frame-Options and licensing restrictions.',
    };
  }

  const isGameDistribution = host === 'html5.gamedistribution.com' && /^\/[a-f0-9]{16,64}\/?$/i.test(pathname);
  const isPlaygama =
    host === 'widgets.playgama.com' ||
    ((host === 'playgama.com' || host.endsWith('.playgama.com')) && pathname.startsWith('/embed'));
  const isItchIo =
    ((host === 'itch.io' || host === 'www.itch.io') && pathname.startsWith('/embed-upload/')) ||
    host.endsWith('.itch.zone');

  if (!isGameDistribution && !isPlaygama && !isItchIo) {
    return {
      valid: false,
      error:
        'Embed URL must use an approved provider (html5.gamedistribution.com, widgets.playgama.com, or creator-authorized itch.io/embed-upload).',
    };
  }

  const detectedProvider: GameZoneProviderKey = isGameDistribution
    ? 'gamedistribution'
    : isPlaygama
      ? 'playgama'
      : 'itchio';

  if (provider && GAME_ZONE_PROVIDERS.has(provider as GameZoneProviderKey) && provider !== detectedProvider) {
    return {
      valid: false,
      error: `Selected provider (${provider}) does not match the embed URL host (${host}).`,
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    detectedProvider,
  };
}

export function validateSafeMediaOrThumbUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/api/media/') || trimmed.startsWith('/assets/')) {
    return trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // Reject unsafe or malformed URL
  }
  return '';
}

export function buildProviderLaunchUrl(
  baseEmbedUrl: string,
  provider: string,
  slug: string,
  requestOrigin: string
): string {
  try {
    const parsed = new URL(baseEmbedUrl);
    if (provider === 'gamedistribution') {
      const cleanOrigin = /^https?:\/\/[^/]+/i.test(requestOrigin)
        ? requestOrigin.replace(/\/$/, '')
        : 'https://digital-hub.h20184249.workers.dev';
      parsed.searchParams.set('gd_sdk_referrer_url', `${cleanOrigin}/games/${encodeURIComponent(slug)}`);
    }
    return parsed.toString();
  } catch {
    return baseEmbedUrl;
  }
}

export async function getGameZoneSettings(db: AppDatabase): Promise<GameZoneSettingsRow> {
  const row = await db.first<GameZoneSettingsRow>(
    `SELECT id, trial_enabled, trial_duration_hours, auto_grant_trial_on_register, gateway_mode, updated_at
     FROM game_zone_settings WHERE id = 'global' LIMIT 1`
  );
  if (row) return row;
  const now = Date.now();
  await db
    .run(
      `INSERT OR IGNORE INTO game_zone_settings (
        id, trial_enabled, trial_duration_hours, auto_grant_trial_on_register, gateway_mode, updated_at
      ) VALUES ('global', 1, 24, 1, 'manual_admin_verify', ?)`,
      [now]
    )
    .catch(() => {});
  return {
    id: 'global',
    trial_enabled: 1,
    trial_duration_hours: 24,
    auto_grant_trial_on_register: 1,
    gateway_mode: 'manual_admin_verify',
    updated_at: now,
  };
}

export async function computeAndSyncUserGamePass(
  db: AppDatabase,
  userId: string | null | undefined,
  preloadedSettings?: GameZoneSettingsRow
): Promise<ComputedGamePass> {
  const settings = preloadedSettings || (await getGameZoneSettings(db));
  const trialEnabled = Number(settings.trial_enabled) === 1;
  const trialDurationHours = Math.max(1, Math.min(168, Number(settings.trial_duration_hours || 24) || 24));

  if (!userId) {
    return {
      status: 'none',
      hasAccess: false,
      isTrial: false,
      trialUsed: false,
      trialEligible: false,
      trialEnabled,
      trialDurationHours,
      activePackageId: '',
      activePackageName: '',
      startedAt: 0,
      expiresAt: 0,
      remainingMs: 0,
      remainingDays: 0,
      remainingHours: 0,
      lastPaymentId: '',
    };
  }

  const now = Date.now();
  const sub = await db.first<GameZoneSubscriptionRow>(
    `SELECT * FROM game_zone_subscriptions WHERE user_id = ? LIMIT 1`,
    [userId]
  );

  if (!sub) {
    return {
      status: 'none',
      hasAccess: false,
      isTrial: false,
      trialUsed: false,
      trialEligible: trialEnabled,
      trialEnabled,
      trialDurationHours,
      activePackageId: '',
      activePackageName: '',
      startedAt: 0,
      expiresAt: 0,
      remainingMs: 0,
      remainingDays: 0,
      remainingHours: 0,
      lastPaymentId: '',
    };
  }

  let effectiveStatus = (sub.status || 'none') as ComputedGamePass['status'];
  const expiresAt = Number(sub.expires_at || 0);
  const startedAt = Number(sub.started_at || 0);
  const trialUsed = Number(sub.trial_used || 0) === 1;

  // Enforce server-side expiration lock whenever clock passes expires_at
  if (effectiveStatus === 'active' && expiresAt <= now) {
    effectiveStatus = 'expired';
    await db
      .run(
        `UPDATE game_zone_subscriptions SET status = 'expired', updated_at = ? WHERE user_id = ? AND status = 'active'`,
        [now, userId]
      )
      .catch(() => {});
  } else if (effectiveStatus === 'trial_active' && expiresAt <= now) {
    effectiveStatus = 'trial_expired';
    await db
      .run(
        `UPDATE game_zone_subscriptions SET status = 'trial_expired', updated_at = ? WHERE user_id = ? AND status = 'trial_active'`,
        [now, userId]
      )
      .catch(() => {});
  }

  const hasAccess =
    (effectiveStatus === 'active' || effectiveStatus === 'trial_active') && expiresAt > now;
  const remainingMs = hasAccess ? Math.max(0, expiresAt - now) : 0;
  const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));
  const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));

  return {
    status: effectiveStatus,
    hasAccess,
    isTrial: effectiveStatus === 'trial_active',
    trialUsed,
    trialEligible: !trialUsed && trialEnabled && !hasAccess,
    trialEnabled,
    trialDurationHours,
    activePackageId: sub.active_package_id || '',
    activePackageName: sub.active_package_name || '',
    startedAt,
    expiresAt,
    remainingMs,
    remainingDays,
    remainingHours,
    lastPaymentId: sub.last_payment_id || '',
  };
}

export async function grantInitialGameZoneTrial(
  db: AppDatabase,
  userId: string
): Promise<{ granted: boolean; expiresAt: number }> {
  const settings = await getGameZoneSettings(db);
  if (Number(settings.trial_enabled) !== 1 || Number(settings.auto_grant_trial_on_register) !== 1) {
    return { granted: false, expiresAt: 0 };
  }
  const existing = await db.first<{ user_id: string; trial_used: number; status: string }>(
    `SELECT user_id, trial_used, status FROM game_zone_subscriptions WHERE user_id = ? LIMIT 1`,
    [userId]
  );
  if (existing && (Number(existing.trial_used) === 1 || existing.status === 'active')) {
    return { granted: false, expiresAt: 0 };
  }

  const now = Date.now();
  const durationHours = Math.max(1, Math.min(168, Number(settings.trial_duration_hours || 24) || 24));
  const expiresAt = now + durationHours * 60 * 60 * 1000;

  await db.run(
    `INSERT INTO game_zone_subscriptions (
      user_id, status, active_package_id, active_package_name, trial_used,
      trial_started_at, trial_expires_at, started_at, expires_at, last_payment_id, updated_at
    ) VALUES (?, 'trial_active', 'trial_free', ?, 1, ?, ?, ?, ?, '', ?)
    ON CONFLICT(user_id) DO NOTHING`,
    [userId, `${durationHours}h Free Trial Pass`, now, expiresAt, now, expiresAt, now]
  );

  return { granted: true, expiresAt };
}

export function slugifyGameTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `game-${generateSecureId('gz', 4)}`;
}
