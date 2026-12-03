-- Migration 0010: DIGITAL HUB BD - Premium Game Zone Tables & Indexes

CREATE TABLE IF NOT EXISTS game_zone_games (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_bn TEXT NOT NULL,
  description_en TEXT NOT NULL DEFAULT '',
  description_bn TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'gamedistribution',
  provider_game_id TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL,
  embed_url TEXT NOT NULL,
  attribution_text TEXT NOT NULL DEFAULT 'Licensed via GameDistribution HTML5 SDK',
  instructions_en TEXT NOT NULL DEFAULT '',
  instructions_bn TEXT NOT NULL DEFAULT '',
  access_tier TEXT NOT NULL DEFAULT 'premium',
  featured INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1,
  mobile_supported INTEGER NOT NULL DEFAULT 1,
  requires_landscape INTEGER NOT NULL DEFAULT 0,
  aspect_ratio TEXT NOT NULL DEFAULT '16:9',
  sort_order INTEGER NOT NULL DEFAULT 0,
  play_count INTEGER NOT NULL DEFAULT 0,
  favorite_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gz_games_cat_enabled ON game_zone_games(enabled, category, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_gz_games_plays ON game_zone_games(play_count DESC);

CREATE TABLE IF NOT EXISTS game_zone_packages (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  price_bdt REAL NOT NULL,
  badge_text_en TEXT NOT NULL DEFAULT '',
  badge_text_bn TEXT NOT NULL DEFAULT '',
  features_en_json TEXT NOT NULL DEFAULT '[]',
  features_bn_json TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS game_zone_settings (
  id TEXT PRIMARY KEY,
  trial_enabled INTEGER NOT NULL DEFAULT 1,
  trial_duration_hours INTEGER NOT NULL DEFAULT 24,
  auto_grant_trial_on_register INTEGER NOT NULL DEFAULT 1,
  gateway_mode TEXT NOT NULL DEFAULT 'manual_admin_verify',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS game_zone_subscriptions (
  user_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'none',
  active_package_id TEXT NOT NULL DEFAULT '',
  active_package_name TEXT NOT NULL DEFAULT '',
  trial_used INTEGER NOT NULL DEFAULT 0,
  trial_started_at INTEGER NOT NULL DEFAULT 0,
  trial_expires_at INTEGER NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL DEFAULT 0,
  last_payment_id TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_gz_subs_status_exp ON game_zone_subscriptions(status, expires_at DESC);

CREATE TABLE IF NOT EXISTS game_zone_payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  user_email TEXT NOT NULL DEFAULT '',
  user_phone TEXT NOT NULL DEFAULT '',
  package_id TEXT NOT NULL,
  package_name TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  amount_bdt REAL NOT NULL,
  payment_method TEXT NOT NULL,
  receiver_number TEXT NOT NULL DEFAULT '',
  sender_number TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  normalized_tx_key TEXT NOT NULL UNIQUE,
  screenshot_url TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  admin_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gz_pay_user ON game_zone_payments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gz_pay_status ON game_zone_payments(status, created_at DESC);

CREATE TABLE IF NOT EXISTS game_zone_favorites (
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, game_id)
);
CREATE INDEX IF NOT EXISTS idx_gz_fav_user ON game_zone_favorites(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS game_zone_recent_plays (
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  play_count INTEGER NOT NULL DEFAULT 1,
  last_played_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, game_id)
);
CREATE INDEX IF NOT EXISTS idx_gz_recent_user ON game_zone_recent_plays(user_id, last_played_at DESC);
