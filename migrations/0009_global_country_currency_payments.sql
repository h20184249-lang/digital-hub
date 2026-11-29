-- 0009_global_country_currency_payments.sql
-- Adds international country/currency preferences on users,
-- country filtering & currency on payment_methods,
-- and cached live exchange rates table.

ALTER TABLE users ADD COLUMN country_code TEXT NOT NULL DEFAULT 'BD';
ALTER TABLE users ADD COLUMN preferred_currency TEXT NOT NULL DEFAULT 'BDT';
ALTER TABLE users ADD COLUMN dial_code TEXT NOT NULL DEFAULT '+880';

ALTER TABLE payment_methods ADD COLUMN country_codes_json TEXT NOT NULL DEFAULT '["BD"]';
ALTER TABLE payment_methods ADD COLUMN currency_code TEXT NOT NULL DEFAULT 'BDT';

UPDATE payment_methods
SET country_codes_json = '["BD"]', currency_code = 'BDT'
WHERE code IN ('bkash', 'nagad', 'rocket');

UPDATE payment_methods
SET country_codes_json = '["BD","ALL"]', currency_code = 'BDT'
WHERE code = 'bank_transfer' AND (country_codes_json IS NULL OR country_codes_json = '["BD"]');

CREATE TABLE IF NOT EXISTS exchange_rates_cache (
  base_currency TEXT PRIMARY KEY,
  rates_json TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'fallback',
  updated_at INTEGER NOT NULL
);
