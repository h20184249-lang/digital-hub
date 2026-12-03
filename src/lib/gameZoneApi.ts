import { apiFetch } from './apiClient';
import type {
  GameZoneAdminOverviewPayload,
  GameZoneCatalogPayload,
  GameZoneGame,
  GameZonePackage,
  GameZonePassState,
  GameZonePaymentRecord,
  GameZoneSettingsState,
  GameZoneUserPassPayload,
} from '../types/gameZone';

async function parseApiJson<T extends { ok?: boolean; error?: string; code?: string }>(
  resp: Response,
  fallbackError: string
): Promise<T> {
  const data = (await resp.json().catch(() => ({}))) as T;
  if (!resp.ok || data.ok === false) {
    const err = new Error(data.error || fallbackError) as Error & { code?: string; status?: number };
    err.code = data.code;
    err.status = resp.status;
    throw err;
  }
  return data;
}

export async function fetchGameZoneCatalog(): Promise<GameZoneCatalogPayload> {
  const resp = await apiFetch('/api/game-zone/catalog', { method: 'GET' });
  return parseApiJson<GameZoneCatalogPayload>(resp, 'Failed to load Game Zone catalog.');
}

export async function claimGameZoneTrial(): Promise<{ ok: true; pass: GameZonePassState }> {
  const resp = await apiFetch('/api/game-zone/trial/claim', { method: 'POST' });
  return parseApiJson<{ ok: true; pass: GameZonePassState }>(resp, 'Could not activate free trial.');
}

export async function launchGameZoneGame(
  gameId: string
): Promise<{ ok: true; game: GameZoneGame; pass: GameZonePassState }> {
  const resp = await apiFetch(`/api/game-zone/games/${encodeURIComponent(gameId)}/launch`, {
    method: 'POST',
  });
  return parseApiJson<{ ok: true; game: GameZoneGame; pass: GameZonePassState }>(
    resp,
    'Could not launch this game.'
  );
}

export async function toggleGameZoneFavorite(
  gameId: string
): Promise<{ ok: true; gameId: string; favorited: boolean; favoriteCount: number }> {
  const resp = await apiFetch(`/api/game-zone/favorites/${encodeURIComponent(gameId)}`, {
    method: 'POST',
  });
  return parseApiJson<{ ok: true; gameId: string; favorited: boolean; favoriteCount: number }>(
    resp,
    'Could not update favorite status.'
  );
}

export async function fetchMyGamePass(): Promise<GameZoneUserPassPayload> {
  const resp = await apiFetch('/api/game-zone/pass', { method: 'GET' });
  return parseApiJson<GameZoneUserPassPayload>(resp, 'Could not load My Game Pass.');
}

export async function submitGameZonePayment(payload: {
  packageId: string;
  paymentMethod: string;
  senderNumber: string;
  transactionId: string;
  screenshotUrl?: string;
  note?: string;
}): Promise<{ ok: true; payment: GameZonePaymentRecord }> {
  const resp = await apiFetch('/api/game-zone/payments/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return parseApiJson<{ ok: true; payment: GameZonePaymentRecord }>(
    resp,
    'Failed to submit subscription payment.'
  );
}

// Admin API helpers
export async function fetchGameZoneAdminOverview(): Promise<GameZoneAdminOverviewPayload> {
  const resp = await apiFetch('/api/game-zone/admin/overview', { method: 'GET' });
  return parseApiJson<GameZoneAdminOverviewPayload>(resp, 'Failed to load Game Zone admin panel.');
}

export async function adminCreateGameZoneGame(payload: {
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  category: string;
  provider: string;
  providerGameId?: string;
  thumbnailUrl: string;
  embedUrl: string;
  attributionText?: string;
  instructionsEn?: string;
  instructionsBn?: string;
  accessTier: 'free' | 'premium';
  featured: boolean;
  enabled: boolean;
  mobileSupported: boolean;
  requiresLandscape: boolean;
  aspectRatio?: string;
  sortOrder?: number;
}): Promise<{ ok: true; game: GameZoneGame }> {
  const resp = await apiFetch('/api/game-zone/admin/games', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return parseApiJson<{ ok: true; game: GameZoneGame }>(resp, 'Failed to create game.');
}

export async function adminUpdateGameZoneGame(
  gameId: string,
  payload: Partial<{
    titleEn: string;
    titleBn: string;
    descriptionEn: string;
    descriptionBn: string;
    category: string;
    provider: string;
    thumbnailUrl: string;
    embedUrl: string;
    attributionText: string;
    instructionsEn: string;
    instructionsBn: string;
    accessTier: 'free' | 'premium';
    featured: boolean;
    enabled: boolean;
    mobileSupported: boolean;
    requiresLandscape: boolean;
    aspectRatio: string;
    sortOrder: number;
  }>
): Promise<{ ok: true; game: GameZoneGame }> {
  const resp = await apiFetch(`/api/game-zone/admin/games/${encodeURIComponent(gameId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return parseApiJson<{ ok: true; game: GameZoneGame }>(resp, 'Failed to update game.');
}

export async function adminToggleGameZoneGame(
  gameId: string,
  payload: { enabled?: boolean; accessTier?: 'free' | 'premium'; featured?: boolean }
): Promise<{ ok: true; game: GameZoneGame }> {
  const resp = await apiFetch(`/api/game-zone/admin/games/${encodeURIComponent(gameId)}/toggle`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return parseApiJson<{ ok: true; game: GameZoneGame }>(resp, 'Failed to update game state.');
}

export async function adminDeleteGameZoneGame(gameId: string): Promise<{ ok: true }> {
  const resp = await apiFetch(`/api/game-zone/admin/games/${encodeURIComponent(gameId)}`, {
    method: 'DELETE',
  });
  return parseApiJson<{ ok: true }>(resp, 'Failed to delete game.');
}

export async function adminSyncGameDistributionFeed(params?: {
  page?: number;
  amount?: number;
}): Promise<{ ok: true; inserted: number; skipped: number }> {
  const resp = await apiFetch('/api/game-zone/admin/sync-gamedistribution', {
    method: 'POST',
    body: JSON.stringify(params || { page: 1, amount: 12 }),
  });
  return parseApiJson<{ ok: true; inserted: number; skipped: number }>(
    resp,
    'Failed to sync GameDistribution feed.'
  );
}

export async function adminUpdateGameZonePackage(
  packageId: string,
  payload: Partial<GameZonePackage>
): Promise<{ ok: true; package: GameZonePackage }> {
  const resp = await apiFetch(`/api/game-zone/admin/packages/${encodeURIComponent(packageId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return parseApiJson<{ ok: true; package: GameZonePackage }>(resp, 'Failed to update package.');
}

export async function adminUpdateGameZoneSettings(
  payload: Partial<GameZoneSettingsState>
): Promise<{ ok: true; settings: GameZoneSettingsState }> {
  const resp = await apiFetch('/api/game-zone/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return parseApiJson<{ ok: true; settings: GameZoneSettingsState }>(
    resp,
    'Failed to update Game Zone settings.'
  );
}

export async function adminReviewGameZonePayment(
  paymentId: string,
  decision: 'approved' | 'rejected',
  adminNote = ''
): Promise<{ ok: true; payment: GameZonePaymentRecord }> {
  const resp = await apiFetch('/api/game-zone/admin/payments/review', {
    method: 'POST',
    body: JSON.stringify({ paymentId, decision, adminNote }),
  });
  return parseApiJson<{ ok: true; payment: GameZonePaymentRecord }>(
    resp,
    'Failed to process payment review.'
  );
}
