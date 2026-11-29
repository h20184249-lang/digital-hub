import type express from 'express';
import type { AppDatabase } from './db.ts';

export interface ServerCountryEntry {
  code: string;
  nameEn: string;
  nameBn: string;
  dialCode: string;
  defaultCurrency: string;
}

export const SERVER_COUNTRIES: ServerCountryEntry[] = [
  { code: 'BD', nameEn: 'Bangladesh', nameBn: 'বাংলাদেশ', dialCode: '+880', defaultCurrency: 'BDT' },
  { code: 'US', nameEn: 'United States', nameBn: 'যুক্তরাষ্ট্র', dialCode: '+1', defaultCurrency: 'USD' },
  { code: 'GB', nameEn: 'United Kingdom', nameBn: 'যুক্তরাজ্য', dialCode: '+44', defaultCurrency: 'GBP' },
  { code: 'CA', nameEn: 'Canada', nameBn: 'কানাডা', dialCode: '+1', defaultCurrency: 'CAD' },
  { code: 'AU', nameEn: 'Australia', nameBn: 'অস্ট্রেলিয়া', dialCode: '+61', defaultCurrency: 'AUD' },
  { code: 'SA', nameEn: 'Saudi Arabia', nameBn: 'সৌদি আরব', dialCode: '+966', defaultCurrency: 'SAR' },
  { code: 'AE', nameEn: 'United Arab Emirates', nameBn: 'সংযুক্ত আরব আমিরাত', dialCode: '+971', defaultCurrency: 'AED' },
  { code: 'QA', nameEn: 'Qatar', nameBn: 'কাতার', dialCode: '+974', defaultCurrency: 'QAR' },
  { code: 'KW', nameEn: 'Kuwait', nameBn: 'কুয়েত', dialCode: '+965', defaultCurrency: 'KWD' },
  { code: 'OM', nameEn: 'Oman', nameBn: 'ওমান', dialCode: '+968', defaultCurrency: 'OMR' },
  { code: 'BH', nameEn: 'Bahrain', nameBn: 'বাহরাইন', dialCode: '+973', defaultCurrency: 'USD' },
  { code: 'MY', nameEn: 'Malaysia', nameBn: 'মালয়েশিয়া', dialCode: '+60', defaultCurrency: 'MYR' },
  { code: 'SG', nameEn: 'Singapore', nameBn: 'সিঙ্গাপুর', dialCode: '+65', defaultCurrency: 'SGD' },
  { code: 'IN', nameEn: 'India', nameBn: 'ভারত', dialCode: '+91', defaultCurrency: 'INR' },
  { code: 'PK', nameEn: 'Pakistan', nameBn: 'পাকিস্তান', dialCode: '+92', defaultCurrency: 'PKR' },
  { code: 'NP', nameEn: 'Nepal', nameBn: 'নেপাল', dialCode: '+977', defaultCurrency: 'NPR' },
  { code: 'LK', nameEn: 'Sri Lanka', nameBn: 'শ্রীলঙ্কা', dialCode: '+94', defaultCurrency: 'LKR' },
  { code: 'ID', nameEn: 'Indonesia', nameBn: 'ইন্দোনেশিয়া', dialCode: '+62', defaultCurrency: 'IDR' },
  { code: 'PH', nameEn: 'Philippines', nameBn: 'ফিলিপাইন', dialCode: '+63', defaultCurrency: 'PHP' },
  { code: 'TH', nameEn: 'Thailand', nameBn: 'থাইল্যান্ড', dialCode: '+66', defaultCurrency: 'THB' },
  { code: 'VN', nameEn: 'Vietnam', nameBn: 'ভিয়েতনাম', dialCode: '+84', defaultCurrency: 'VND' },
  { code: 'JP', nameEn: 'Japan', nameBn: 'জাপান', dialCode: '+81', defaultCurrency: 'JPY' },
  { code: 'KR', nameEn: 'South Korea', nameBn: 'দক্ষিণ কোরিয়া', dialCode: '+82', defaultCurrency: 'KRW' },
  { code: 'TR', nameEn: 'Turkey', nameBn: 'তুরস্ক', dialCode: '+90', defaultCurrency: 'TRY' },
  { code: 'DE', nameEn: 'Germany', nameBn: 'জার্মানি', dialCode: '+49', defaultCurrency: 'EUR' },
  { code: 'FR', nameEn: 'France', nameBn: 'ফ্রান্স', dialCode: '+33', defaultCurrency: 'EUR' },
  { code: 'IT', nameEn: 'Italy', nameBn: 'ইতালি', dialCode: '+39', defaultCurrency: 'EUR' },
  { code: 'ES', nameEn: 'Spain', nameBn: 'স্পেন', dialCode: '+34', defaultCurrency: 'EUR' },
  { code: 'NL', nameEn: 'Netherlands', nameBn: 'নেদারল্যান্ডস', dialCode: '+31', defaultCurrency: 'EUR' },
  { code: 'PT', nameEn: 'Portugal', nameBn: 'পর্তুগাল', dialCode: '+351', defaultCurrency: 'EUR' },
  { code: 'IE', nameEn: 'Ireland', nameBn: 'আয়ারল্যান্ড', dialCode: '+353', defaultCurrency: 'EUR' },
  { code: 'BE', nameEn: 'Belgium', nameBn: 'বেলজিয়াম', dialCode: '+32', defaultCurrency: 'EUR' },
  { code: 'AT', nameEn: 'Austria', nameBn: 'অস্ট্রিয়া', dialCode: '+43', defaultCurrency: 'EUR' },
  { code: 'SE', nameEn: 'Sweden', nameBn: 'সুইডেন', dialCode: '+46', defaultCurrency: 'EUR' },
  { code: 'NO', nameEn: 'Norway', nameBn: 'নরওয়ে', dialCode: '+47', defaultCurrency: 'EUR' },
  { code: 'DK', nameEn: 'Denmark', nameBn: 'ডেনমার্ক', dialCode: '+45', defaultCurrency: 'EUR' },
  { code: 'CH', nameEn: 'Switzerland', nameBn: 'সুইজারল্যান্ড', dialCode: '+41', defaultCurrency: 'EUR' },
  { code: 'PL', nameEn: 'Poland', nameBn: 'পোল্যান্ড', dialCode: '+48', defaultCurrency: 'EUR' },
  { code: 'GR', nameEn: 'Greece', nameBn: 'গ্রিস', dialCode: '+30', defaultCurrency: 'EUR' },
  { code: 'BR', nameEn: 'Brazil', nameBn: 'ব্রাজিল', dialCode: '+55', defaultCurrency: 'USD' },
  { code: 'MX', nameEn: 'Mexico', nameBn: 'মেক্সিকো', dialCode: '+52', defaultCurrency: 'USD' },
  { code: 'AR', nameEn: 'Argentina', nameBn: 'আর্জেন্টিনা', dialCode: '+54', defaultCurrency: 'USD' },
  { code: 'ZA', nameEn: 'South Africa', nameBn: 'দক্ষিণ আফ্রিকা', dialCode: '+27', defaultCurrency: 'USD' },
  { code: 'NG', nameEn: 'Nigeria', nameBn: 'নাইজেরিয়া', dialCode: '+234', defaultCurrency: 'USD' },
  { code: 'EG', nameEn: 'Egypt', nameBn: 'মিশর', dialCode: '+20', defaultCurrency: 'USD' },
  { code: 'KE', nameEn: 'Kenya', nameBn: 'কেনিয়া', dialCode: '+254', defaultCurrency: 'USD' },
  { code: 'NZ', nameEn: 'New Zealand', nameBn: 'নিউজিল্যান্ড', dialCode: '+64', defaultCurrency: 'AUD' },
  { code: 'CN', nameEn: 'China', nameBn: 'চীন', dialCode: '+86', defaultCurrency: 'USD' },
  { code: 'HK', nameEn: 'Hong Kong', nameBn: 'হংকং', dialCode: '+852', defaultCurrency: 'USD' },
  { code: 'TW', nameEn: 'Taiwan', nameBn: 'তাইওয়ান', dialCode: '+886', defaultCurrency: 'USD' },
  { code: 'MV', nameEn: 'Maldives', nameBn: 'মালদ্বীপ', dialCode: '+960', defaultCurrency: 'USD' },
  { code: 'BN', nameEn: 'Brunei', nameBn: 'ব্রুনেই', dialCode: '+673', defaultCurrency: 'SGD' },
  { code: 'JO', nameEn: 'Jordan', nameBn: 'জর্ডান', dialCode: '+962', defaultCurrency: 'USD' },
];

export const SERVER_COUNTRY_MAP = new Map<string, ServerCountryEntry>(
  SERVER_COUNTRIES.map((c) => [c.code, c])
);

// Canonical exchange rates relative to 1 BDT
export const DEFAULT_BDT_EXCHANGE_RATES: Record<string, number> = {
  BDT: 1,
  USD: 0.00823,
  EUR: 0.00765,
  GBP: 0.00648,
  SAR: 0.03086,
  AED: 0.03023,
  QAR: 0.02996,
  KWD: 0.00253,
  OMR: 0.00317,
  INR: 0.701,
  PKR: 2.295,
  MYR: 0.0365,
  SGD: 0.01105,
  CAD: 0.01145,
  AUD: 0.01265,
  JPY: 1.255,
  KRW: 11.45,
  TRY: 0.289,
  IDR: 131.5,
  PHP: 0.478,
  THB: 0.282,
  VND: 209.5,
  NPR: 1.121,
  LKR: 2.42,
};

const EXCHANGE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export function normalizeCountryCode(raw: unknown, fallback = 'BD'): string {
  if (typeof raw !== 'string') return fallback;
  const code = raw.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  if (code.length === 2 && code !== 'XX' && code !== 'T1') return code;
  return fallback;
}

export function normalizeCurrencyCode(raw: unknown, fallback = 'BDT'): string {
  if (typeof raw !== 'string') return fallback;
  const code = raw.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (code.length === 3 && Object.prototype.hasOwnProperty.call(DEFAULT_BDT_EXCHANGE_RATES, code)) {
    return code;
  }
  return fallback;
}

export function getDialCodeForCountry(countryCode: string): string {
  return SERVER_COUNTRY_MAP.get(countryCode.toUpperCase())?.dialCode || '+880';
}

export function getDefaultCurrencyForCountry(countryCode: string): string {
  return SERVER_COUNTRY_MAP.get(countryCode.toUpperCase())?.defaultCurrency || 'USD';
}

export function parseSupportedCountries(raw: unknown, fallback: string[] = ['BD']): string[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = raw.split(',');
    }
  }
  const normalized = Array.from(
    new Set(
      list
        .map((item) => String(item || '').trim().toUpperCase())
        .filter((code) => code === 'ALL' || code === '*' || /^[A-Z]{2}$/.test(code))
        .map((code) => (code === '*' ? 'ALL' : code))
    )
  );
  return normalized.length > 0 ? normalized : fallback;
}

export function isCountryAllowedInList(countryCode: string, supportedCountries: string[]): boolean {
  const cleanCountry = normalizeCountryCode(countryCode, 'BD');
  if (!supportedCountries || supportedCountries.length === 0) return true;
  if (supportedCountries.includes('ALL') || supportedCountries.includes('*')) return true;
  return supportedCountries.includes(cleanCountry);
}

export function detectGeoCountryFromRequest(req: express.Request): {
  suggestedCountryCode: string;
  source: 'cloudflare' | 'accept-language' | 'default';
} {
  const cfCountry = req.headers['cf-ipcountry'];
  if (typeof cfCountry === 'string') {
    const clean = cfCountry.trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(clean) && clean !== 'XX' && clean !== 'T1') {
      return { suggestedCountryCode: clean, source: 'cloudflare' };
    }
  }

  const acceptLang = String(req.headers['accept-language'] || '');
  // Look for explicit region subtags like en-US, bn-BD, en-GB, ar-SA
  const regionMatches = acceptLang.match(/[a-z]{2,3}[-_]([A-Z]{2})\b/g);
  if (regionMatches && regionMatches.length > 0) {
    for (const tag of regionMatches) {
      const region = tag.slice(-2).toUpperCase();
      if (/^[A-Z]{2}$/.test(region) && region !== 'XX') {
        return { suggestedCountryCode: region, source: 'accept-language' };
      }
    }
  }

  if (acceptLang.toLowerCase().startsWith('bn')) {
    return { suggestedCountryCode: 'BD', source: 'accept-language' };
  }

  return { suggestedCountryCode: 'BD', source: 'default' };
}

export async function resolveServerExchangeRates(
  db: AppDatabase,
  adminOverrides?: Record<string, number>
): Promise<{
  base: 'BDT';
  rates: Record<string, number>;
  source: string;
  updatedAt: number;
}> {
  const now = Date.now();
  let rates: Record<string, number> = { ...DEFAULT_BDT_EXCHANGE_RATES };
  let source = 'fallback';
  let updatedAt = now;

  try {
    const cached = await db.first<{ rates_json: string; source: string; updated_at: number }>(
      `SELECT rates_json, source, updated_at FROM exchange_rates_cache WHERE base_currency = 'BDT' LIMIT 1`
    );

    if (cached) {
      const parsed = JSON.parse(cached.rates_json) as Record<string, unknown>;
      for (const k of Object.keys(DEFAULT_BDT_EXCHANGE_RATES)) {
        const val = Number(parsed[k]);
        if (Number.isFinite(val) && val > 0) {
          rates[k] = val;
        }
      }
      source = cached.source || 'cache';
      updatedAt = Number(cached.updated_at || now);
    }

    const stale = !cached || now - Number(cached.updated_at || 0) > EXCHANGE_CACHE_TTL_MS;
    if (stale && typeof fetch === 'function') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2800);
      try {
        const resp = await fetch('https://open.er-api.com/v6/latest/BDT', {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (resp.ok) {
          const json = (await resp.json()) as { result?: string; rates?: Record<string, unknown> };
          if (json && json.rates && typeof json.rates === 'object') {
            const nextRates: Record<string, number> = { ...DEFAULT_BDT_EXCHANGE_RATES };
            for (const code of Object.keys(DEFAULT_BDT_EXCHANGE_RATES)) {
              const liveRate = Number(json.rates[code]);
              if (Number.isFinite(liveRate) && liveRate > 0) {
                nextRates[code] = code === 'BDT' ? 1 : Number(liveRate.toPrecision(6));
              }
            }
            rates = nextRates;
            source = 'live';
            updatedAt = now;
            await db.run(
              `INSERT INTO exchange_rates_cache (base_currency, rates_json, source, updated_at)
               VALUES ('BDT', ?, 'live', ?)
               ON CONFLICT(base_currency) DO UPDATE SET rates_json = excluded.rates_json, source = 'live', updated_at = excluded.updated_at`,
              [JSON.stringify(rates), now]
            );
          }
        }
      } catch {
        // Non-blocking fallback to cache/default rates
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    // Use fallback rates
  }

  if (adminOverrides && typeof adminOverrides === 'object') {
    for (const [k, v] of Object.entries(adminOverrides)) {
      const code = k.trim().toUpperCase();
      const num = Number(v);
      if (code && code !== 'BDT' && Number.isFinite(num) && num > 0) {
        rates[code] = num;
      }
    }
  }
  rates.BDT = 1;

  return { base: 'BDT', rates, source, updatedAt };
}

export function convertFromBdtServer(
  amountBdt: number,
  currencyCode: string,
  rates: Record<string, number>
): { currencyCode: string; amount: number; rateUsed: number } {
  const cleanCurrency = normalizeCurrencyCode(currencyCode, 'BDT');
  const rate = cleanCurrency === 'BDT' ? 1 : Number(rates[cleanCurrency] || DEFAULT_BDT_EXCHANGE_RATES[cleanCurrency] || 1);
  const zeroDecimal = cleanCurrency === 'JPY' || cleanCurrency === 'KRW' || cleanCurrency === 'VND' || cleanCurrency === 'IDR';
  const raw = amountBdt * rate;
  const rounded = zeroDecimal ? Math.round(raw) : Math.round(raw * 100) / 100;
  return { currencyCode: cleanCurrency, amount: rounded, rateUsed: rate };
}
