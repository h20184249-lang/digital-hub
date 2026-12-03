import express from 'express';
import { generateSecureId } from './authCrypto.ts';
import { AppDatabase } from './db.ts';
import { GameZoneCategoryKey, GameZoneProviderKey } from './gameZoneCatalogSeed.ts';
import {
  buildProviderLaunchUrl,
  computeAndSyncUserGamePass,
  GAME_ZONE_CATEGORIES,
  GAME_ZONE_PROVIDERS,
  getActivePaymentGatewayAdapter,
  getGameZoneProviderStatuses,
  getGameZoneSettings,
  slugifyGameTitle,
  validateApprovedGameEmbedUrl,
  validateSafeMediaOrThumbUrl,
} from './gameZoneService.ts';
import {
  handleRouteError,
  insertAuditLog,
  insertNotification,
  normalizeTxIdKey,
  resolveSessionFromRequest,
  SessionAuthUser,
} from './phoneAuthRoutes.ts';

interface GameZoneGameRow {
  id: string;
  slug: string;
  title_en: string;
  title_bn: string;
  description_en: string;
  description_bn: string;
  category: string;
  provider: string;
  provider_game_id: string;
  thumbnail_url: string;
  embed_url: string;
  attribution_text: string;
  instructions_en: string;
  instructions_bn: string;
  access_tier: string;
  featured: number;
  enabled: number;
  mobile_supported: number;
  requires_landscape: number;
  aspect_ratio: string;
  sort_order: number;
  play_count: number;
  favorite_count: number;
  created_at: number;
  updated_at: number;
}

interface GameZonePackageRow {
  id: string;
  slug: string;
  name_en: string;
  name_bn: string;
  duration_days: number;
  price_bdt: number;
  badge_text_en: string;
  badge_text_bn: string;
  features_en_json: string;
  features_bn_json: string;
  enabled: number;
  sort_order: number;
  updated_at: number;
}

interface GameZonePaymentRow {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  package_id: string;
  package_name: string;
  duration_days: number;
  amount_bdt: number;
  payment_method: string;
  receiver_number: string;
  sender_number: string;
  transaction_id: string;
  normalized_tx_key: string;
  screenshot_url: string;
  note: string;
  status: string;
  admin_note: string;
  reviewed_by: string;
  reviewed_at: number;
  created_at: number;
  updated_at: number;
}

interface PaymentMethodRow {
  id: string;
  code: string;
  name: string;
  account_number: string;
  account_name: string;
  instructions_bn: string;
  instructions_en: string;
  enabled: number;
  supports_deposit: number;
  sort_order: number;
}

function parseJsonArray(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function mapGameRowForClient(
  row: GameZoneGameRow,
  options: {
    includeEmbedUrl: boolean;
    favorited?: boolean;
  }
) {
  const accessTier = row.access_tier === 'free' ? ('free' as const) : ('premium' as const);
  const canRevealEmbed = accessTier === 'free' || options.includeEmbedUrl;
  return {
    id: row.id,
    slug: row.slug,
    titleEn: row.title_en,
    titleBn: row.title_bn,
    descriptionEn: row.description_en || '',
    descriptionBn: row.description_bn || '',
    category: row.category as GameZoneCategoryKey,
    provider: row.provider as GameZoneProviderKey,
    providerGameId: row.provider_game_id || '',
    thumbnailUrl: row.thumbnail_url,
    embedUrl: canRevealEmbed ? row.embed_url : '',
    attributionText: row.attribution_text || 'Licensed HTML5 Game',
    instructionsEn: row.instructions_en || '',
    instructionsBn: row.instructions_bn || '',
    accessTier,
    featured: Number(row.featured) === 1,
    enabled: Number(row.enabled) === 1,
    mobileSupported: Number(row.mobile_supported) === 1,
    requiresLandscape: Number(row.requires_landscape) === 1,
    aspectRatio: row.aspect_ratio || '16:9',
    sortOrder: Number(row.sort_order || 0),
    playCount: Number(row.play_count || 0),
    favoriteCount: Number(row.favorite_count || 0),
    favorited: Boolean(options.favorited),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapPackageRowForClient(row: GameZonePackageRow) {
  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.name_en,
    nameBn: row.name_bn,
    durationDays: Number(row.duration_days || 7),
    priceBdt: Number(row.price_bdt || 0),
    badgeTextEn: row.badge_text_en || '',
    badgeTextBn: row.badge_text_bn || '',
    featuresEn: parseJsonArray(row.features_en_json),
    featuresBn: parseJsonArray(row.features_bn_json),
    enabled: Number(row.enabled) === 1,
    sortOrder: Number(row.sort_order || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapPaymentRowForClient(row: GameZonePaymentRow) {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    userPhone: row.user_phone,
    packageId: row.package_id,
    packageName: row.package_name,
    durationDays: Number(row.duration_days || 0),
    amountBdt: Number(row.amount_bdt || 0),
    paymentMethod: row.payment_method,
    receiverNumber: row.receiver_number,
    senderNumber: row.sender_number,
    transactionId: row.transaction_id,
    screenshotUrl: row.screenshot_url || '',
    note: row.note || '',
    status: (row.status || 'pending') as 'pending' | 'approved' | 'rejected',
    adminNote: row.admin_note || '',
    reviewedBy: row.reviewed_by || '',
    reviewedAt: Number(row.reviewed_at || 0),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

async function fetchGameZonePaymentMethods(db: AppDatabase) {
  const rows = await db.all<PaymentMethodRow>(
    `SELECT id, code, name, account_number, account_name, instructions_bn, instructions_en, enabled, supports_deposit, sort_order
     FROM payment_methods
     WHERE LOWER(code) IN ('bkash', 'nagad', 'rocket') AND enabled = 1 AND supports_deposit = 1
     ORDER BY sort_order ASC, name ASC`
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code.toLowerCase(),
    name: r.name,
    accountNumber: r.account_number,
    accountName: r.account_name || 'Personal',
    instructionsBn: r.instructions_bn,
    instructionsEn: r.instructions_en,
  }));
}

async function requireAuthenticatedSession(
  req: express.Request,
  res: express.Response
): Promise<{ db: AppDatabase; user: SessionAuthUser } | null> {
  const resolved = await resolveSessionFromRequest(req, res, { allowRefresh: true });
  if (!resolved) {
    res.status(401).json({
      ok: false,
      code: 'auth/unauthenticated',
      error: 'অনুগ্রহ করে প্রথমে আপনার অ্যাকাউন্টে লগইন করুন।',
    });
    return null;
  }
  return { db: resolved.db, user: resolved.user };
}

async function requireAdminSession(
  req: express.Request,
  res: express.Response
): Promise<{ db: AppDatabase; user: SessionAuthUser } | null> {
  const resolved = await resolveSessionFromRequest(req, res, { allowRefresh: true });
  if (!resolved) {
    res.status(401).json({
      ok: false,
      code: 'auth/unauthenticated',
      error: 'Administrator login required.',
    });
    return null;
  }
  if (resolved.user.role !== 'admin' && resolved.user.role !== 'super_admin') {
    res.status(403).json({
      ok: false,
      code: 'auth/forbidden',
      error: 'Administrator authorization required.',
    });
    return null;
  }
  return { db: resolved.db, user: resolved.user };
}

function getRequestOrigin(req: express.Request): string {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (/^https?:\/\/[^/]+$/i.test(originHeader)) return originHeader;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  if (host) return `${proto}://${host}`;
  return 'https://digital-hub.h20184249.workers.dev';
}

function mapGdCategoryToZoneCategory(rawCats: unknown): GameZoneCategoryKey {
  const arr = Array.isArray(rawCats) ? rawCats.map((c) => String(c).toLowerCase()) : [];
  const joined = arr.join(' ');
  if (joined.includes('racing') || joined.includes('driving') || joined.includes('car')) return 'racing';
  if (joined.includes('shoot')) return 'shooting';
  if (joined.includes('soccer') || joined.includes('football') || joined.includes('sport') || joined.includes('cricket')) return 'sports';
  if (joined.includes('multiplayer') || joined.includes('.io')) return 'multiplayer';
  if (joined.includes('strategy') || joined.includes('tower') || joined.includes('defense')) return 'strategy';
  if (joined.includes('puzzle') || joined.includes('match')) return 'puzzle';
  if (joined.includes('adventure') || joined.includes('rpg')) return 'adventure';
  if (joined.includes('kids') || joined.includes('educational') || joined.includes('junior')) return 'kids';
  if (joined.includes('arcade') || joined.includes('clicker')) return 'arcade';
  return 'action';
}

export function createGameZoneRouter(): express.Router {
  const router = express.Router();

  // 1. Public + Session-Aware Game Zone Catalog, Packages, Trial Settings & Provider Compliance
  router.get('/catalog', async (req, res) => {
    try {
      const resolved = await resolveSessionFromRequest(req, res, { allowRefresh: true });
      const db = resolved?.db || (await (await import('./db.ts')).getAppDatabase());
      const settings = await getGameZoneSettings(db);
      const pass = await computeAndSyncUserGamePass(db, resolved?.user.uid, settings);

      const [gameRows, pkgRows, paymentMethods] = await Promise.all([
        db.all<GameZoneGameRow>(
          `SELECT * FROM game_zone_games WHERE enabled = 1 ORDER BY featured DESC, sort_order ASC, play_count DESC`
        ),
        db.all<GameZonePackageRow>(
          `SELECT * FROM game_zone_packages WHERE enabled = 1 ORDER BY sort_order ASC, price_bdt ASC`
        ),
        fetchGameZonePaymentMethods(db),
      ]);

      let favoriteSet = new Set<string>();
      let recentGameIds: string[] = [];
      if (resolved?.user.uid) {
        const [favRows, recentRows] = await Promise.all([
          db.all<{ game_id: string }>(
            `SELECT game_id FROM game_zone_favorites WHERE user_id = ? ORDER BY created_at DESC`,
            [resolved.user.uid]
          ),
          db.all<{ game_id: string }>(
            `SELECT game_id FROM game_zone_recent_plays WHERE user_id = ? ORDER BY last_played_at DESC LIMIT 20`,
            [resolved.user.uid]
          ),
        ]);
        favoriteSet = new Set(favRows.map((r) => r.game_id));
        recentGameIds = recentRows.map((r) => r.game_id);
      }

      const gatewayConfig = getActivePaymentGatewayAdapter(settings.gateway_mode).getCheckoutConfig();
      const providerInfo = getGameZoneProviderStatuses();

      res.json({
        ok: true,
        games: gameRows.map((row) =>
          mapGameRowForClient(row, {
            includeEmbedUrl: pass.hasAccess,
            favorited: favoriteSet.has(row.id),
          })
        ),
        packages: pkgRows.map(mapPackageRowForClient),
        pass,
        settings: {
          trialEnabled: Number(settings.trial_enabled) === 1,
          trialDurationHours: Number(settings.trial_duration_hours || 24),
          autoGrantTrialOnRegister: Number(settings.auto_grant_trial_on_register) === 1,
          gatewayMode: settings.gateway_mode || 'manual_admin_verify',
        },
        favoriteIds: Array.from(favoriteSet),
        recentGameIds,
        paymentMethods,
        gatewayConfig,
        providerStatuses: providerInfo.providers,
        excludedProviders: providerInfo.excluded,
      });
    } catch (err) {
      handleRouteError(res, err, 'গেম জোন ক্যাটালগ লোড করা যায়নি।');
    }
  });

  // 2. Claim One-Time 24-Hour Free Trial (Strictly server-enforced once per account)
  router.post('/trial/claim', async (req, res) => {
    try {
      const auth = await requireAuthenticatedSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const settings = await getGameZoneSettings(db);
      if (Number(settings.trial_enabled) !== 1) {
        res.status(403).json({
          ok: false,
          code: 'game_zone/trial_disabled',
          error: 'ফ্রি ট্রায়াল সুবিধাটি বর্তমানে সাময়িকভাবে বন্ধ আছে।',
        });
        return;
      }

      const currentPass = await computeAndSyncUserGamePass(db, user.uid, settings);
      if (currentPass.status === 'active') {
        res.status(409).json({
          ok: false,
          code: 'game_zone/subscription_already_active',
          error: 'আপনার প্রিমিয়াম গেম পাস ইতিমধ্যেই সক্রিয় রয়েছে।',
        });
        return;
      }
      if (currentPass.trialUsed) {
        res.status(409).json({
          ok: false,
          code: 'game_zone/trial_already_used',
          error: 'আপনি ইতিমধ্যেই আপনার এককালীন ২৪ ঘণ্টার ফ্রি ট্রায়াল ব্যবহার করেছেন।',
        });
        return;
      }

      const now = Date.now();
      const durationHours = Math.max(1, Math.min(168, Number(settings.trial_duration_hours || 24) || 24));
      const expiresAt = now + durationHours * 60 * 60 * 1000;
      const packageName = `${durationHours}h Free Trial Pass`;

      await db.run(
        `INSERT INTO game_zone_subscriptions (
          user_id, status, active_package_id, active_package_name, trial_used,
          trial_started_at, trial_expires_at, started_at, expires_at, last_payment_id, updated_at
        ) VALUES (?, 'trial_active', 'trial_free', ?, 1, ?, ?, ?, ?, '', ?)
        ON CONFLICT(user_id) DO UPDATE SET
          status = 'trial_active',
          active_package_id = 'trial_free',
          active_package_name = excluded.active_package_name,
          trial_used = 1,
          trial_started_at = excluded.trial_started_at,
          trial_expires_at = excluded.trial_expires_at,
          started_at = excluded.started_at,
          expires_at = excluded.expires_at,
          updated_at = excluded.updated_at
        WHERE game_zone_subscriptions.trial_used = 0`,
        [user.uid, packageName, now, expiresAt, now, expiresAt, now]
      );

      const updatedPass = await computeAndSyncUserGamePass(db, user.uid, settings);
      await insertNotification(
        db,
        user.uid,
        `${durationHours} ঘণ্টার ফ্রি ট্রায়াল চালু হয়েছে!`,
        `${durationHours}-Hour Game Zone Trial Activated!`,
        `আপনি আগামী ${durationHours} ঘণ্টা সব প্রিমিয়াম গেম খেলতে পারবেন।`,
        `All premium games in Game Zone are unlocked for the next ${durationHours} hours.`,
        'reward',
        { link: '/games' }
      ).catch(() => {});

      res.json({ ok: true, pass: updatedPass });
    } catch (err) {
      handleRouteError(res, err, 'ফ্রি ট্রায়াল চালু করা যায়নি।');
    }
  });

  // 3. Secure Launch Gate: Verifies Free Tier OR Active Server Subscription/Trial before returning embed URL
  router.post('/games/:id/launch', async (req, res) => {
    try {
      const gameId = String(req.params.id || '').trim();
      const resolved = await resolveSessionFromRequest(req, res, { allowRefresh: true });
      const db = resolved?.db || (await (await import('./db.ts')).getAppDatabase());

      const game = await db.first<GameZoneGameRow>(
        `SELECT * FROM game_zone_games WHERE id = ? OR slug = ? LIMIT 1`,
        [gameId, gameId]
      );
      if (!game || Number(game.enabled) !== 1) {
        res.status(404).json({
          ok: false,
          code: 'game_zone/not_found',
          error: 'গেমটি পাওয়া যায়নি অথবা বর্তমানে বন্ধ আছে।',
        });
        return;
      }

      const settings = await getGameZoneSettings(db);
      const pass = await computeAndSyncUserGamePass(db, resolved?.user.uid, settings);
      const isFree = game.access_tier === 'free';

      if (!isFree) {
        if (!resolved?.user.uid) {
          res.status(401).json({
            ok: false,
            code: 'auth/unauthenticated',
            error: 'প্রিমিয়াম গেম খেলতে প্রথমে লগইন করুন এবং ফ্রি ট্রায়াল বা পাস সক্রিয় করুন।',
            pass,
          });
          return;
        }
        if (!pass.hasAccess) {
          res.status(403).json({
            ok: false,
            code: pass.status === 'trial_expired' || pass.status === 'expired'
              ? 'game_zone/pass_expired'
              : 'game_zone/pass_required',
            error:
              pass.status === 'trial_expired' || pass.status === 'expired'
                ? 'আপনার গেম জোন ট্রায়াল/মেম্বারশিপের মেয়াদ শেষ হয়েছে। চালিয়ে যেতে প্যাকেজ নবায়ন করুন।'
                : 'এই প্রিমিয়াম গেমটি খেলতে সক্রিয় গেম জোন মেম্বারশিপ প্রয়োজন।',
            pass,
          });
          return;
        }
      }

      const urlCheck = validateApprovedGameEmbedUrl(game.embed_url, game.provider);
      if (!urlCheck.valid) {
        res.status(422).json({
          ok: false,
          code: 'game_zone/unapproved_embed',
          error: urlCheck.error,
        });
        return;
      }

      const now = Date.now();
      await db
        .run(`UPDATE game_zone_games SET play_count = play_count + 1, updated_at = ? WHERE id = ?`, [now, game.id])
        .catch(() => {});

      if (resolved?.user.uid) {
        await db
          .run(
            `INSERT INTO game_zone_recent_plays (user_id, game_id, play_count, last_played_at)
             VALUES (?, ?, 1, ?)
             ON CONFLICT(user_id, game_id) DO UPDATE SET
               play_count = game_zone_recent_plays.play_count + 1,
               last_played_at = excluded.last_played_at`,
            [resolved.user.uid, game.id, now]
          )
          .catch(() => {});
      }

      const launchUrl = buildProviderLaunchUrl(
        urlCheck.normalizedUrl,
        game.provider,
        game.slug,
        getRequestOrigin(req)
      );

      res.json({
        ok: true,
        game: {
          ...mapGameRowForClient(game, { includeEmbedUrl: true }),
          embedUrl: launchUrl,
          playCount: Number(game.play_count || 0) + 1,
        },
        pass,
      });
    } catch (err) {
      handleRouteError(res, err, 'গেম চালু করতে সমস্যা হয়েছে।');
    }
  });

  // 4. Toggle Favorite Game
  router.post('/favorites/:id', async (req, res) => {
    try {
      const auth = await requireAuthenticatedSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const gameId = String(req.params.id || '').trim();
      const game = await db.first<{ id: string }>(
        `SELECT id FROM game_zone_games WHERE id = ? LIMIT 1`,
        [gameId]
      );
      if (!game) {
        res.status(404).json({ ok: false, error: 'Game not found.' });
        return;
      }

      const existing = await db.first<{ game_id: string }>(
        `SELECT game_id FROM game_zone_favorites WHERE user_id = ? AND game_id = ? LIMIT 1`,
        [user.uid, gameId]
      );

      let favorited = false;
      const now = Date.now();
      if (existing) {
        await db.run(`DELETE FROM game_zone_favorites WHERE user_id = ? AND game_id = ?`, [user.uid, gameId]);
        favorited = false;
      } else {
        await db.run(
          `INSERT OR IGNORE INTO game_zone_favorites (user_id, game_id, created_at) VALUES (?, ?, ?)`,
          [user.uid, gameId, now]
        );
        favorited = true;
      }

      const cntRow = await db.first<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM game_zone_favorites WHERE game_id = ?`,
        [gameId]
      );
      const favoriteCount = Number(cntRow?.cnt || 0);
      await db.run(`UPDATE game_zone_games SET favorite_count = ? WHERE id = ?`, [favoriteCount, gameId]);

      res.json({ ok: true, gameId, favorited, favoriteCount });
    } catch (err) {
      handleRouteError(res, err, 'ফেভারিট আপডেট করা যায়নি।');
    }
  });

  // 5. User Dashboard "My Game Pass" Summary
  router.get('/pass', async (req, res) => {
    try {
      const auth = await requireAuthenticatedSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const settings = await getGameZoneSettings(db);
      const pass = await computeAndSyncUserGamePass(db, user.uid, settings);

      const [packages, paymentMethods, paymentRows, favRows, recentRows] = await Promise.all([
        db.all<GameZonePackageRow>(
          `SELECT * FROM game_zone_packages WHERE enabled = 1 ORDER BY sort_order ASC, price_bdt ASC`
        ),
        fetchGameZonePaymentMethods(db),
        db.all<GameZonePaymentRow>(
          `SELECT * FROM game_zone_payments WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`,
          [user.uid]
        ),
        db.all<GameZoneGameRow>(
          `SELECT g.* FROM game_zone_favorites f
           INNER JOIN game_zone_games g ON g.id = f.game_id
           WHERE f.user_id = ? AND g.enabled = 1
           ORDER BY f.created_at DESC LIMIT 40`,
          [user.uid]
        ),
        db.all<GameZoneGameRow & { last_played_at: number; user_play_count: number }>(
          `SELECT g.*, r.last_played_at, r.play_count AS user_play_count
           FROM game_zone_recent_plays r
           INNER JOIN game_zone_games g ON g.id = r.game_id
           WHERE r.user_id = ? AND g.enabled = 1
           ORDER BY r.last_played_at DESC LIMIT 20`,
          [user.uid]
        ),
      ]);

      res.json({
        ok: true,
        pass,
        packages: packages.map(mapPackageRowForClient),
        paymentMethods,
        payments: paymentRows.map(mapPaymentRowForClient),
        favoriteGames: favRows.map((g) =>
          mapGameRowForClient(g, { includeEmbedUrl: pass.hasAccess, favorited: true })
        ),
        recentGames: recentRows.map((g) => ({
          ...mapGameRowForClient(g, { includeEmbedUrl: pass.hasAccess }),
          lastPlayedAt: Number(g.last_played_at || 0),
          userPlayCount: Number(g.user_play_count || 1),
        })),
        gatewayConfig: getActivePaymentGatewayAdapter(settings.gateway_mode).getCheckoutConfig(),
      });
    } catch (err) {
      handleRouteError(res, err, 'গেম পাস তথ্য লোড করা যায়নি।');
    }
  });

  // 6. Submit Manual Subscription Payment (bKash / Nagad / Rocket -> Admin Approval Queue)
  router.post('/payments/submit', async (req, res) => {
    try {
      const auth = await requireAuthenticatedSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const body = (req.body || {}) as Record<string, unknown>;

      const packageId = typeof body.packageId === 'string' ? body.packageId.trim() : '';
      const paymentMethod = typeof body.paymentMethod === 'string' ? body.paymentMethod.trim().toLowerCase() : '';
      const senderNumber = typeof body.senderNumber === 'string' ? body.senderNumber.trim() : '';
      const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : '';
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : '';
      const screenshotUrl = validateSafeMediaOrThumbUrl(body.screenshotUrl);

      if (!packageId) {
        res.status(400).json({ ok: false, error: 'অনুগ্রহ করে একটি সাবস্ক্রিপশন প্যাকেজ নির্বাচন করুন।' });
        return;
      }
      if (!['bkash', 'nagad', 'rocket'].includes(paymentMethod)) {
        res.status(400).json({ ok: false, error: 'বৈধ পেমেন্ট মেথড (bKash / Nagad / Rocket) নির্বাচন করুন।' });
        return;
      }
      const digitsOnlySender = senderNumber.replace(/\D/g, '');
      if (digitsOnlySender.length < 8 || digitsOnlySender.length > 16) {
        res.status(400).json({ ok: false, error: 'সঠিক প্রেরক মোবাইল নম্বর লিখুন।' });
        return;
      }
      const txKey = normalizeTxIdKey(transactionId);
      if (txKey.length < 5 || txKey.length > 48) {
        res.status(400).json({ ok: false, error: 'সঠিক Transaction ID (TrxID) লিখুন।' });
        return;
      }

      const pkg = await db.first<GameZonePackageRow>(
        `SELECT * FROM game_zone_packages WHERE (id = ? OR slug = ?) AND enabled = 1 LIMIT 1`,
        [packageId, packageId]
      );
      if (!pkg || Number(pkg.price_bdt) <= 0 || Number(pkg.duration_days) <= 0) {
        res.status(404).json({ ok: false, error: 'নির্বাচিত সাবস্ক্রিপশন প্যাকেজটি বর্তমানে সক্রিয় নয়।' });
        return;
      }

      // Duplicate TrxID prevention globally across wallet/orders & game_zone_payments
      const [existingGlobalTx, existingGzTx] = await Promise.all([
        db.first<{ tx_key: string }>(`SELECT tx_key FROM used_transaction_ids WHERE tx_key = ? LIMIT 1`, [txKey]),
        db.first<{ id: string }>(`SELECT id FROM game_zone_payments WHERE normalized_tx_key = ? LIMIT 1`, [txKey]),
      ]);
      if (existingGlobalTx || existingGzTx) {
        res.status(409).json({
          ok: false,
          code: 'payment/duplicate_trxid',
          error: 'এই Transaction ID ইতিমধ্যে ব্যবহৃত হয়েছে। প্রতিটি পেমেন্টের জন্য নতুন TrxID দিন।',
        });
        return;
      }

      const pmRow = await db.first<PaymentMethodRow>(
        `SELECT account_number, enabled FROM payment_methods WHERE LOWER(code) = ? LIMIT 1`,
        [paymentMethod]
      );
      if (!pmRow || Number(pmRow.enabled) !== 1 || !pmRow.account_number) {
        res.status(400).json({ ok: false, error: `${paymentMethod.toUpperCase()} পেমেন্ট নম্বর বর্তমানে সক্রিয় নয়।` });
        return;
      }

      const now = Date.now();
      const paymentId = generateSecureId('gzpay', 8);
      const amountBdt = Number(pkg.price_bdt);
      const durationDays = Number(pkg.duration_days);

      try {
        await db.run(
          `INSERT INTO used_transaction_ids (tx_key, kind, ref_id, user_id, created_at)
           VALUES (?, 'game_zone_subscription', ?, ?, ?)`,
          [txKey, paymentId, user.uid, now]
        );
      } catch {
        res.status(409).json({
          ok: false,
          code: 'payment/duplicate_trxid',
          error: 'এই Transaction ID ইতিমধ্যে ব্যবহৃত হয়েছে।',
        });
        return;
      }

      await db.run(
        `INSERT INTO game_zone_payments (
          id, user_id, user_name, user_email, user_phone, package_id, package_name,
          duration_days, amount_bdt, payment_method, receiver_number, sender_number,
          transaction_id, normalized_tx_key, screenshot_url, note, status,
          admin_note, reviewed_by, reviewed_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', '', 0, ?, ?)`,
        [
          paymentId,
          user.uid,
          user.displayName,
          user.email,
          user.phone,
          pkg.id,
          pkg.name_en,
          durationDays,
          amountBdt,
          paymentMethod,
          pmRow.account_number,
          senderNumber,
          transactionId,
          txKey,
          screenshotUrl,
          note,
          now,
          now,
        ]
      );

      await insertNotification(
        db,
        user.uid,
        'গেম পাস পেমেন্ট জমা হয়েছে',
        'Game Pass Payment Submitted',
        `${pkg.name_bn} (৳${amountBdt}) পেমেন্ট যাচাইয়ের জন্য জমা হয়েছে। অনুমোদনের সাথে সাথে মেম্বারশিপ সক্রিয় হবে।`,
        `Your ${pkg.name_en} (৳${amountBdt}) payment with TrxID ${transactionId} is pending admin verification.`,
        'payment',
        { link: '/account?tab=game-pass' }
      ).catch(() => {});

      const adminUsers = await db.all<{ uid: string }>(
        `SELECT uid FROM users WHERE status = 'active' AND role IN ('admin', 'super_admin') LIMIT 20`
      );
      for (const au of adminUsers) {
        await insertNotification(
          db,
          au.uid,
          'নতুন গেম জোন সাবস্ক্রিপশন পেমেন্ট!',
          'New Game Zone Pass Payment!',
          `${user.displayName} (${pkg.name_en} · ৳${amountBdt}) — TrxID: ${transactionId}`,
          `${user.displayName} submitted ৳${amountBdt} for ${pkg.name_en} via ${paymentMethod.toUpperCase()} (${transactionId}).`,
          'payment',
          { link: '/?route=admin&section=game_zone' }
        ).catch(() => {});
      }

      const createdRow = await db.first<GameZonePaymentRow>(
        `SELECT * FROM game_zone_payments WHERE id = ? LIMIT 1`,
        [paymentId]
      );

      res.status(201).json({
        ok: true,
        payment: createdRow ? mapPaymentRowForClient(createdRow) : null,
      });
    } catch (err) {
      handleRouteError(res, err, 'পেমেন্ট জমা দেওয়া যায়নি।');
    }
  });

  // 7. Future Automated Gateway Hook Info
  router.get('/gateway-config', async (_req, res) => {
    try {
      const db = await (await import('./db.ts')).getAppDatabase();
      const settings = await getGameZoneSettings(db);
      res.json({
        ok: true,
        gateway: getActivePaymentGatewayAdapter(settings.gateway_mode).getCheckoutConfig(),
      });
    } catch (err) {
      handleRouteError(res, err, 'Gateway info error.');
    }
  });

  // =========================================================================
  // ADMIN GAME ZONE MANAGEMENT ROUTES (Server-Verified Admin / Super Admin)
  // =========================================================================

  router.get('/admin/overview', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db } = auth;
      const now = Date.now();
      const settings = await getGameZoneSettings(db);

      // Sync expired passes in batch before reporting
      await db
        .run(
          `UPDATE game_zone_subscriptions SET status = 'expired', updated_at = ? WHERE status = 'active' AND expires_at <= ?`,
          [now, now]
        )
        .catch(() => {});
      await db
        .run(
          `UPDATE game_zone_subscriptions SET status = 'trial_expired', updated_at = ? WHERE status = 'trial_active' AND expires_at <= ?`,
          [now, now]
        )
        .catch(() => {});

      const [gameRows, pkgRows, subRows, payRows] = await Promise.all([
        db.all<GameZoneGameRow>(
          `SELECT * FROM game_zone_games ORDER BY sort_order ASC, play_count DESC, created_at DESC`
        ),
        db.all<GameZonePackageRow>(`SELECT * FROM game_zone_packages ORDER BY sort_order ASC`),
        db.all<{
          user_id: string;
          status: string;
          active_package_id: string;
          active_package_name: string;
          trial_used: number;
          trial_started_at: number;
          trial_expires_at: number;
          started_at: number;
          expires_at: number;
          updated_at: number;
          display_name: string;
          email: string;
          phone_e164: string | null;
        }>(
          `SELECT s.*, u.display_name, u.email, u.phone_e164
           FROM game_zone_subscriptions s
           LEFT JOIN users u ON u.uid = s.user_id
           ORDER BY s.updated_at DESC LIMIT 250`
        ),
        db.all<GameZonePaymentRow>(
          `SELECT * FROM game_zone_payments ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 250`
        ),
      ]);

      const providerInfo = getGameZoneProviderStatuses();
      const mostPlayedGames = [...gameRows]
        .sort((a, b) => Number(b.play_count || 0) - Number(a.play_count || 0))
        .slice(0, 10)
        .map((g) => mapGameRowForClient(g, { includeEmbedUrl: true }));

      const activePaidMembers = subRows.filter((s) => s.status === 'active' && Number(s.expires_at) > now).length;
      const activeTrialMembers = subRows.filter((s) => s.status === 'trial_active' && Number(s.expires_at) > now).length;
      const expiredMembers = subRows.filter((s) => s.status === 'expired' || s.status === 'trial_expired').length;
      const pendingPaymentsCount = payRows.filter((p) => p.status === 'pending').length;
      const totalRevenueBdt = payRows
        .filter((p) => p.status === 'approved')
        .reduce((sum, p) => sum + Number(p.amount_bdt || 0), 0);

      res.json({
        ok: true,
        games: gameRows.map((g) => mapGameRowForClient(g, { includeEmbedUrl: true })),
        packages: pkgRows.map(mapPackageRowForClient),
        settings: {
          trialEnabled: Number(settings.trial_enabled) === 1,
          trialDurationHours: Number(settings.trial_duration_hours || 24),
          autoGrantTrialOnRegister: Number(settings.auto_grant_trial_on_register) === 1,
          gatewayMode: settings.gateway_mode || 'manual_admin_verify',
        },
        members: subRows.map((s) => ({
          userId: s.user_id,
          displayName: s.display_name || 'User',
          email: s.email || '',
          phone: s.phone_e164 && !String(s.phone_e164).startsWith('email:') ? s.phone_e164 : '',
          status: s.status,
          activePackageId: s.active_package_id,
          activePackageName: s.active_package_name,
          trialUsed: Number(s.trial_used) === 1,
          startedAt: Number(s.started_at || 0),
          expiresAt: Number(s.expires_at || 0),
          updatedAt: Number(s.updated_at || 0),
        })),
        payments: payRows.map(mapPaymentRowForClient),
        mostPlayedGames,
        kpis: {
          totalGames: gameRows.length,
          enabledGames: gameRows.filter((g) => Number(g.enabled) === 1).length,
          freeGames: gameRows.filter((g) => g.access_tier === 'free').length,
          activePaidMembers,
          activeTrialMembers,
          expiredMembers,
          pendingPaymentsCount,
          totalRevenueBdt,
        },
        providerStatuses: providerInfo.providers,
        excludedProviders: providerInfo.excluded,
      });
    } catch (err) {
      handleRouteError(res, err, 'Game Zone Admin overview failed.');
    }
  });

  router.post('/admin/games', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const body = (req.body || {}) as Record<string, unknown>;

      const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim().slice(0, 120) : '';
      const titleBn = typeof body.titleBn === 'string' && body.titleBn.trim()
        ? body.titleBn.trim().slice(0, 120)
        : titleEn;
      const descriptionEn = typeof body.descriptionEn === 'string' ? body.descriptionEn.trim().slice(0, 600) : '';
      const descriptionBn = typeof body.descriptionBn === 'string' ? body.descriptionBn.trim().slice(0, 600) : descriptionEn;
      const categoryRaw = typeof body.category === 'string' ? body.category.trim().toLowerCase() : '';
      const providerRaw = typeof body.provider === 'string' ? body.provider.trim().toLowerCase() : '';

      if (!titleEn) {
        res.status(400).json({ ok: false, error: 'Game English title is required.' });
        return;
      }
      if (!GAME_ZONE_CATEGORIES.has(categoryRaw as GameZoneCategoryKey)) {
        res.status(400).json({ ok: false, error: 'Invalid Game Zone category.' });
        return;
      }

      const embedValidation = validateApprovedGameEmbedUrl(
        body.embedUrl,
        GAME_ZONE_PROVIDERS.has(providerRaw as GameZoneProviderKey) ? providerRaw : undefined
      );
      if (!embedValidation.valid) {
        res.status(400).json({ ok: false, error: embedValidation.error });
        return;
      }

      const thumbUrl = validateSafeMediaOrThumbUrl(body.thumbnailUrl);
      if (!thumbUrl) {
        res.status(400).json({ ok: false, error: 'Valid HTTPS or uploaded media thumbnail URL is required.' });
        return;
      }

      const accessTier = body.accessTier === 'free' ? 'free' : 'premium';
      const featured = body.featured ? 1 : 0;
      const enabled = body.enabled === false ? 0 : 1;
      const mobileSupported = body.mobileSupported === false ? 0 : 1;
      const requiresLandscape = body.requiresLandscape ? 1 : 0;
      const aspectRatio = typeof body.aspectRatio === 'string' && body.aspectRatio.trim() ? body.aspectRatio.trim().slice(0, 16) : '16:9';
      const sortOrder = Math.max(0, Math.floor(Number(body.sortOrder ?? 50) || 50));
      const instructionsEn = typeof body.instructionsEn === 'string' ? body.instructionsEn.trim().slice(0, 300) : '';
      const instructionsBn = typeof body.instructionsBn === 'string' ? body.instructionsBn.trim().slice(0, 300) : instructionsEn;
      const attributionText =
        typeof body.attributionText === 'string' && body.attributionText.trim()
          ? body.attributionText.trim().slice(0, 180)
          : embedValidation.detectedProvider === 'gamedistribution'
            ? 'Licensed HTML5 Game via GameDistribution'
            : embedValidation.detectedProvider === 'playgama'
              ? 'Licensed HTML5 Game via Playgama'
              : 'Creator-Authorized HTML5 Embed (itch.io)';

      const now = Date.now();
      const id = generateSecureId('gz', 6);
      const slug = `${slugifyGameTitle(titleEn)}-${id.slice(-4)}`;
      const providerGameId =
        typeof body.providerGameId === 'string' ? body.providerGameId.trim().slice(0, 80) : '';

      await db.run(
        `INSERT INTO game_zone_games (
          id, slug, title_en, title_bn, description_en, description_bn, category, provider, provider_game_id,
          thumbnail_url, embed_url, attribution_text, instructions_en, instructions_bn, access_tier,
          featured, enabled, mobile_supported, requires_landscape, aspect_ratio, sort_order,
          play_count, favorite_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
        [
          id,
          slug,
          titleEn,
          titleBn,
          descriptionEn,
          descriptionBn,
          categoryRaw,
          embedValidation.detectedProvider,
          providerGameId,
          thumbUrl,
          embedValidation.normalizedUrl,
          attributionText,
          instructionsEn,
          instructionsBn,
          accessTier,
          featured,
          enabled,
          mobileSupported,
          requiresLandscape,
          aspectRatio,
          sortOrder,
          now,
          now,
        ]
      );

      await insertAuditLog(
        db,
        user.uid,
        user.email || user.phone || user.uid,
        'game_zone_create_game',
        'game_zone_games',
        id,
        `Added Game Zone title: ${titleEn} (${categoryRaw}, ${accessTier})`
      ).catch(() => {});

      const created = await db.first<GameZoneGameRow>(`SELECT * FROM game_zone_games WHERE id = ?`, [id]);
      res.status(201).json({
        ok: true,
        game: created ? mapGameRowForClient(created, { includeEmbedUrl: true }) : null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to add game.');
    }
  });

  router.put('/admin/games/:id', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const gameId = String(req.params.id || '').trim();
      const existing = await db.first<GameZoneGameRow>(`SELECT * FROM game_zone_games WHERE id = ? LIMIT 1`, [gameId]);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'Game not found.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const titleEn = typeof body.titleEn === 'string' && body.titleEn.trim() ? body.titleEn.trim().slice(0, 120) : existing.title_en;
      const titleBn = typeof body.titleBn === 'string' && body.titleBn.trim() ? body.titleBn.trim().slice(0, 120) : existing.title_bn;
      const descriptionEn = typeof body.descriptionEn === 'string' ? body.descriptionEn.trim().slice(0, 600) : existing.description_en;
      const descriptionBn = typeof body.descriptionBn === 'string' ? body.descriptionBn.trim().slice(0, 600) : existing.description_bn;
      const categoryRaw = typeof body.category === 'string' ? body.category.trim().toLowerCase() : existing.category;
      const providerRaw = typeof body.provider === 'string' ? body.provider.trim().toLowerCase() : existing.provider;

      if (!GAME_ZONE_CATEGORIES.has(categoryRaw as GameZoneCategoryKey)) {
        res.status(400).json({ ok: false, error: 'Invalid Game Zone category.' });
        return;
      }

      const rawEmbed = typeof body.embedUrl === 'string' ? body.embedUrl : existing.embed_url;
      const embedValidation = validateApprovedGameEmbedUrl(
        rawEmbed,
        GAME_ZONE_PROVIDERS.has(providerRaw as GameZoneProviderKey) ? providerRaw : undefined
      );
      if (!embedValidation.valid) {
        res.status(400).json({ ok: false, error: embedValidation.error });
        return;
      }

      const thumbUrl =
        body.thumbnailUrl !== undefined
          ? validateSafeMediaOrThumbUrl(body.thumbnailUrl)
          : existing.thumbnail_url;
      if (!thumbUrl) {
        res.status(400).json({ ok: false, error: 'Valid HTTPS or uploaded media thumbnail URL is required.' });
        return;
      }

      const accessTier =
        body.accessTier === 'free' ? 'free' : body.accessTier === 'premium' ? 'premium' : existing.access_tier;
      const featured = body.featured !== undefined ? (body.featured ? 1 : 0) : existing.featured;
      const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : existing.enabled;
      const mobileSupported = body.mobileSupported !== undefined ? (body.mobileSupported ? 1 : 0) : existing.mobile_supported;
      const requiresLandscape = body.requiresLandscape !== undefined ? (body.requiresLandscape ? 1 : 0) : existing.requires_landscape;
      const aspectRatio = typeof body.aspectRatio === 'string' && body.aspectRatio.trim() ? body.aspectRatio.trim().slice(0, 16) : existing.aspect_ratio;
      const sortOrder = body.sortOrder !== undefined ? Math.max(0, Math.floor(Number(body.sortOrder) || 0)) : existing.sort_order;
      const instructionsEn = typeof body.instructionsEn === 'string' ? body.instructionsEn.trim().slice(0, 300) : existing.instructions_en;
      const instructionsBn = typeof body.instructionsBn === 'string' ? body.instructionsBn.trim().slice(0, 300) : existing.instructions_bn;
      const attributionText =
        typeof body.attributionText === 'string' && body.attributionText.trim()
          ? body.attributionText.trim().slice(0, 180)
          : existing.attribution_text;

      const now = Date.now();
      await db.run(
        `UPDATE game_zone_games SET
          title_en = ?, title_bn = ?, description_en = ?, description_bn = ?,
          category = ?, provider = ?, thumbnail_url = ?, embed_url = ?,
          attribution_text = ?, instructions_en = ?, instructions_bn = ?,
          access_tier = ?, featured = ?, enabled = ?, mobile_supported = ?,
          requires_landscape = ?, aspect_ratio = ?, sort_order = ?, updated_at = ?
         WHERE id = ?`,
        [
          titleEn,
          titleBn,
          descriptionEn,
          descriptionBn,
          categoryRaw,
          embedValidation.detectedProvider,
          thumbUrl,
          embedValidation.normalizedUrl,
          attributionText,
          instructionsEn,
          instructionsBn,
          accessTier,
          featured,
          enabled,
          mobileSupported,
          requiresLandscape,
          aspectRatio,
          sortOrder,
          now,
          gameId,
        ]
      );

      await insertAuditLog(
        db,
        user.uid,
        user.email || user.phone || user.uid,
        'game_zone_update_game',
        'game_zone_games',
        gameId,
        `Updated Game Zone title: ${titleEn} (enabled=${enabled}, tier=${accessTier})`
      ).catch(() => {});

      const updated = await db.first<GameZoneGameRow>(`SELECT * FROM game_zone_games WHERE id = ?`, [gameId]);
      res.json({
        ok: true,
        game: updated ? mapGameRowForClient(updated, { includeEmbedUrl: true }) : null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update game.');
    }
  });

  router.patch('/admin/games/:id/toggle', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db } = auth;
      const gameId = String(req.params.id || '').trim();
      const existing = await db.first<GameZoneGameRow>(`SELECT * FROM game_zone_games WHERE id = ? LIMIT 1`, [gameId]);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'Game not found.' });
        return;
      }
      const body = (req.body || {}) as { enabled?: boolean; accessTier?: 'free' | 'premium'; featured?: boolean };
      const nextEnabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : existing.enabled;
      const nextTier = body.accessTier === 'free' || body.accessTier === 'premium' ? body.accessTier : existing.access_tier;
      const nextFeatured = body.featured !== undefined ? (body.featured ? 1 : 0) : existing.featured;
      await db.run(
        `UPDATE game_zone_games SET enabled = ?, access_tier = ?, featured = ?, updated_at = ? WHERE id = ?`,
        [nextEnabled, nextTier, nextFeatured, Date.now(), gameId]
      );
      const updated = await db.first<GameZoneGameRow>(`SELECT * FROM game_zone_games WHERE id = ?`, [gameId]);
      res.json({
        ok: true,
        game: updated ? mapGameRowForClient(updated, { includeEmbedUrl: true }) : null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to toggle game.');
    }
  });

  router.delete('/admin/games/:id', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const gameId = String(req.params.id || '').trim();
      const existing = await db.first<{ id: string; title_en: string }>(
        `SELECT id, title_en FROM game_zone_games WHERE id = ? LIMIT 1`,
        [gameId]
      );
      if (!existing) {
        res.status(404).json({ ok: false, error: 'Game not found.' });
        return;
      }
      await Promise.all([
        db.run(`DELETE FROM game_zone_games WHERE id = ?`, [gameId]),
        db.run(`DELETE FROM game_zone_favorites WHERE game_id = ?`, [gameId]),
        db.run(`DELETE FROM game_zone_recent_plays WHERE game_id = ?`, [gameId]),
      ]);
      await insertAuditLog(
        db,
        user.uid,
        user.email || user.phone || user.uid,
        'game_zone_delete_game',
        'game_zone_games',
        gameId,
        `Deleted Game Zone title: ${existing.title_en}`
      ).catch(() => {});
      res.json({ ok: true, deletedId: gameId });
    } catch (err) {
      handleRouteError(res, err, 'Failed to delete game.');
    }
  });

  // Sync additional approved games directly from GameDistribution public RSS feed
  router.post('/admin/sync-gamedistribution', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const body = (req.body || {}) as { page?: number; amount?: number };
      const page = Math.max(1, Math.min(20, Math.floor(Number(body.page || 1) || 1)));
      const amount = Math.max(1, Math.min(20, Math.floor(Number(body.amount || 10) || 10)));

      const feedUrl = `https://catalog.api.gamedistribution.com/api/v2.0/rss/All/?format=json&page=${page}&amount=${amount}`;
      const resp = await fetch(feedUrl, { headers: { Accept: 'application/json' } });
      if (!resp.ok) {
        res.status(502).json({ ok: false, error: `GameDistribution API returned HTTP ${resp.status}.` });
        return;
      }
      const items = (await resp.json()) as Array<{
        Title?: string;
        Md5?: string;
        Description?: string;
        Instructions?: string;
        Category?: string[];
        Asset?: string[];
        Url?: string;
        Mobile?: string;
        Height?: string;
        Width?: string;
      }>;

      if (!Array.isArray(items)) {
        res.status(502).json({ ok: false, error: 'Unexpected GameDistribution catalog format.' });
        return;
      }

      const now = Date.now();
      let inserted = 0;
      let skipped = 0;

      for (const item of items) {
        const md5 = String(item.Md5 || '').trim().toLowerCase();
        const title = String(item.Title || '').trim().slice(0, 120);
        if (!md5 || !title || !/^[a-f0-9]{16,64}$/.test(md5)) {
          skipped += 1;
          continue;
        }
        const existing = await db.first<{ id: string }>(
          `SELECT id FROM game_zone_games WHERE provider_game_id = ? LIMIT 1`,
          [md5]
        );
        if (existing) {
          skipped += 1;
          continue;
        }

        const embedCheck = validateApprovedGameEmbedUrl(`https://html5.gamedistribution.com/${md5}/`, 'gamedistribution');
        if (!embedCheck.valid) {
          skipped += 1;
          continue;
        }

        const candidateThumb =
          (Array.isArray(item.Asset) && item.Asset.find((u) => typeof u === 'string' && u.includes('512x384'))) ||
          `https://img.gamedistribution.com/${md5}-512x384.jpg`;
        const thumbUrl = validateSafeMediaOrThumbUrl(candidateThumb);
        if (!thumbUrl) {
          skipped += 1;
          continue;
        }

        const w = Number(item.Width || 1280) || 1280;
        const h = Number(item.Height || 720) || 720;
        const id = generateSecureId('gz', 6);
        const slug = `${slugifyGameTitle(title)}-${md5.slice(0, 6)}`;
        const category = mapGdCategoryToZoneCategory(item.Category);

        await db.run(
          `INSERT OR IGNORE INTO game_zone_games (
            id, slug, title_en, title_bn, description_en, description_bn, category, provider, provider_game_id,
            thumbnail_url, embed_url, attribution_text, instructions_en, instructions_bn, access_tier,
            featured, enabled, mobile_supported, requires_landscape, aspect_ratio, sort_order,
            play_count, favorite_count, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'gamedistribution', ?, ?, ?, 'Licensed HTML5 Game via GameDistribution', ?, ?, 'premium', 0, 1, ?, ?, ?, 100, 0, 0, ?, ?)`,
          [
            id,
            slug,
            title,
            title,
            String(item.Description || '').trim().slice(0, 500),
            String(item.Description || '').trim().slice(0, 500),
            category,
            md5,
            thumbUrl,
            embedCheck.normalizedUrl,
            String(item.Instructions || '').trim().slice(0, 300),
            String(item.Instructions || '').trim().slice(0, 300),
            String(item.Mobile || '').toLowerCase() === 'false' ? 0 : 1,
            w > h ? 1 : 0,
            w > h ? '16:9' : '4:3',
            now,
            now,
          ]
        );
        inserted += 1;
      }

      await insertAuditLog(
        db,
        user.uid,
        user.email || user.phone || user.uid,
        'game_zone_gd_sync',
        'game_zone_games',
        'gamedistribution',
        `Synced GameDistribution feed (page=${page}): inserted=${inserted}, skipped=${skipped}`
      ).catch(() => {});

      res.json({ ok: true, inserted, skipped });
    } catch (err) {
      handleRouteError(res, err, 'GameDistribution sync failed.');
    }
  });

  router.put('/admin/packages/:id', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const pkgId = String(req.params.id || '').trim();
      const existing = await db.first<GameZonePackageRow>(
        `SELECT * FROM game_zone_packages WHERE id = ? LIMIT 1`,
        [pkgId]
      );
      if (!existing) {
        res.status(404).json({ ok: false, error: 'Subscription package not found.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const nameEn = typeof body.nameEn === 'string' && body.nameEn.trim() ? body.nameEn.trim().slice(0, 80) : existing.name_en;
      const nameBn = typeof body.nameBn === 'string' && body.nameBn.trim() ? body.nameBn.trim().slice(0, 80) : existing.name_bn;
      const durationDays =
        body.durationDays !== undefined
          ? Math.max(1, Math.min(3650, Math.floor(Number(body.durationDays) || existing.duration_days)))
          : existing.duration_days;
      const priceBdt =
        body.priceBdt !== undefined
          ? Math.max(1, Math.min(100000, Number(Number(body.priceBdt).toFixed(2)) || existing.price_bdt))
          : existing.price_bdt;
      const badgeTextEn = typeof body.badgeTextEn === 'string' ? body.badgeTextEn.trim().slice(0, 40) : existing.badge_text_en;
      const badgeTextBn = typeof body.badgeTextBn === 'string' ? body.badgeTextBn.trim().slice(0, 40) : existing.badge_text_bn;
      const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : existing.enabled;
      const featuresEnJson = Array.isArray(body.featuresEn)
        ? JSON.stringify(body.featuresEn.filter((x): x is string => typeof x === 'string').slice(0, 8))
        : existing.features_en_json;
      const featuresBnJson = Array.isArray(body.featuresBn)
        ? JSON.stringify(body.featuresBn.filter((x): x is string => typeof x === 'string').slice(0, 8))
        : existing.features_bn_json;

      const now = Date.now();
      await db.run(
        `UPDATE game_zone_packages SET
          name_en = ?, name_bn = ?, duration_days = ?, price_bdt = ?,
          badge_text_en = ?, badge_text_bn = ?, features_en_json = ?, features_bn_json = ?,
          enabled = ?, updated_at = ?
         WHERE id = ?`,
        [
          nameEn,
          nameBn,
          durationDays,
          priceBdt,
          badgeTextEn,
          badgeTextBn,
          featuresEnJson,
          featuresBnJson,
          enabled,
          now,
          pkgId,
        ]
      );

      await insertAuditLog(
        db,
        user.uid,
        user.email || user.phone || user.uid,
        'game_zone_update_package',
        'game_zone_packages',
        pkgId,
        `Updated Game Zone package ${nameEn}: ৳${priceBdt} / ${durationDays} days`
      ).catch(() => {});

      const updated = await db.first<GameZonePackageRow>(`SELECT * FROM game_zone_packages WHERE id = ?`, [pkgId]);
      res.json({ ok: true, package: updated ? mapPackageRowForClient(updated) : null });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update Game Zone package.');
    }
  });

  router.put('/admin/settings', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const current = await getGameZoneSettings(db);
      const body = (req.body || {}) as Record<string, unknown>;

      const trialEnabled = body.trialEnabled !== undefined ? (body.trialEnabled ? 1 : 0) : current.trial_enabled;
      const trialDurationHours =
        body.trialDurationHours !== undefined
          ? Math.max(1, Math.min(168, Math.floor(Number(body.trialDurationHours) || 24)))
          : current.trial_duration_hours;
      const autoGrantTrialOnRegister =
        body.autoGrantTrialOnRegister !== undefined
          ? body.autoGrantTrialOnRegister
            ? 1
            : 0
          : current.auto_grant_trial_on_register;
      const gatewayMode =
        typeof body.gatewayMode === 'string' &&
        ['manual_admin_verify', 'sslcommerz_ready', 'bkash_tokenized_ready'].includes(body.gatewayMode)
          ? body.gatewayMode
          : current.gateway_mode;

      const now = Date.now();
      await db.run(
        `UPDATE game_zone_settings SET
          trial_enabled = ?, trial_duration_hours = ?, auto_grant_trial_on_register = ?,
          gateway_mode = ?, updated_at = ?
         WHERE id = 'global'`,
        [trialEnabled, trialDurationHours, autoGrantTrialOnRegister, gatewayMode, now]
      );

      await insertAuditLog(
        db,
        user.uid,
        user.email || user.phone || user.uid,
        'game_zone_update_settings',
        'game_zone_settings',
        'global',
        `Updated Game Zone trial settings (enabled=${trialEnabled}, hours=${trialDurationHours}, autoOnRegister=${autoGrantTrialOnRegister})`
      ).catch(() => {});

      res.json({
        ok: true,
        settings: {
          trialEnabled: trialEnabled === 1,
          trialDurationHours,
          autoGrantTrialOnRegister: autoGrantTrialOnRegister === 1,
          gatewayMode,
        },
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to update Game Zone settings.');
    }
  });

  router.post('/admin/payments/review', async (req, res) => {
    try {
      const auth = await requireAdminSession(req, res);
      if (!auth) return;
      const { db, user } = auth;
      const body = (req.body || {}) as {
        paymentId?: unknown;
        decision?: unknown;
        adminNote?: unknown;
      };
      const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
      const decision = body.decision === 'approved' || body.decision === 'rejected' ? body.decision : null;
      const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 300) : '';

      if (!paymentId || !decision) {
        res.status(400).json({ ok: false, error: 'paymentId and valid decision (approved/rejected) are required.' });
        return;
      }

      const payRow = await db.first<GameZonePaymentRow>(
        `SELECT * FROM game_zone_payments WHERE id = ? LIMIT 1`,
        [paymentId]
      );
      if (!payRow) {
        res.status(404).json({ ok: false, error: 'Payment request not found.' });
        return;
      }
      if (payRow.status !== 'pending') {
        res.status(409).json({ ok: false, error: `Payment was already ${payRow.status}.` });
        return;
      }

      const now = Date.now();
      const reviewerLabel = user.email || user.phone || user.uid;
      const upd = await db.run(
        `UPDATE game_zone_payments
         SET status = ?, admin_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
         WHERE id = ? AND status = 'pending'`,
        [decision, adminNote, reviewerLabel, now, now, paymentId]
      );
      if (upd.changes !== 1) {
        res.status(409).json({ ok: false, error: 'Payment was already processed.' });
        return;
      }

      if (decision === 'approved') {
        const existingSub = await db.first<{
          status: string;
          expires_at: number;
          trial_used: number;
          trial_started_at: number;
          trial_expires_at: number;
        }>(
          `SELECT status, expires_at, trial_used, trial_started_at, trial_expires_at
           FROM game_zone_subscriptions WHERE user_id = ? LIMIT 1`,
          [payRow.user_id]
        );

        // Extend cleanly from existing active paid expiration if still valid, otherwise start from now
        const baseTimestamp =
          existingSub && existingSub.status === 'active' && Number(existingSub.expires_at) > now
            ? Number(existingSub.expires_at)
            : now;
        const durationMs = Math.max(1, Number(payRow.duration_days || 7)) * 24 * 60 * 60 * 1000;
        const nextExpiresAt = baseTimestamp + durationMs;

        await db.run(
          `INSERT INTO game_zone_subscriptions (
            user_id, status, active_package_id, active_package_name, trial_used,
            trial_started_at, trial_expires_at, started_at, expires_at, last_payment_id, updated_at
          ) VALUES (?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET
            status = 'active',
            active_package_id = excluded.active_package_id,
            active_package_name = excluded.active_package_name,
            started_at = excluded.started_at,
            expires_at = excluded.expires_at,
            last_payment_id = excluded.last_payment_id,
            updated_at = excluded.updated_at`,
          [
            payRow.user_id,
            payRow.package_id,
            payRow.package_name,
            existingSub ? Number(existingSub.trial_used || 0) : 0,
            existingSub ? Number(existingSub.trial_started_at || 0) : 0,
            existingSub ? Number(existingSub.trial_expires_at || 0) : 0,
            now,
            nextExpiresAt,
            payRow.id,
            now,
          ]
        );

        await insertNotification(
          db,
          payRow.user_id,
          'গেম পাস সক্রিয় হয়েছে!',
          'Game Pass Activated!',
          `আপনার ${payRow.package_name} (৳${payRow.amount_bdt}) পেমেন্ট অনুমোদিত হয়েছে। এখন সব প্রিমিয়াম গেম আনলক!`,
          `Your ${payRow.package_name} (৳${payRow.amount_bdt}) payment was approved. All premium games are now unlocked!`,
          'payment',
          { link: '/games' }
        ).catch(() => {});
      } else {
        await insertNotification(
          db,
          payRow.user_id,
          'গেম পাস পেমেন্ট বাতিল হয়েছে',
          'Game Pass Payment Rejected',
          `আপনার ${payRow.package_name} পেমেন্ট (${payRow.transaction_id}) বাতিল করা হয়েছে।${adminNote ? ` কারণ: ${adminNote}` : ''}`,
          `Your ${payRow.package_name} payment (${payRow.transaction_id}) was rejected.${adminNote ? ` Reason: ${adminNote}` : ''}`,
          'payment',
          { link: '/account?tab=game-pass' }
        ).catch(() => {});
      }

      await insertAuditLog(
        db,
        user.uid,
        reviewerLabel,
        `game_zone_payment_${decision}`,
        'game_zone_payments',
        paymentId,
        `${decision === 'approved' ? 'Approved' : 'Rejected'} Game Zone payment ${payRow.transaction_id} (৳${payRow.amount_bdt}) for ${payRow.user_id}`,
        {
          targetUserId: payRow.user_id,
          reason: adminNote,
          transactionId: payRow.transaction_id,
        }
      ).catch(() => {});

      const updatedPay = await db.first<GameZonePaymentRow>(
        `SELECT * FROM game_zone_payments WHERE id = ?`,
        [paymentId]
      );
      res.json({
        ok: true,
        payment: updatedPay ? mapPaymentRowForClient(updatedPay) : null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Failed to review Game Zone payment.');
    }
  });

  return router;
}
