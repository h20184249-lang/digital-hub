import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CountryInfo, CurrencyInfo, LanguageOption, Product, ProductPackage, SiteSettings } from '../types/marketplace';
import {
  DEFAULT_CLIENT_BDT_RATES,
  DEFAULT_SUPPORTED_LANGUAGES,
  GLOBAL_COUNTRIES,
  GLOBAL_CURRENCIES,
  convertBdtToCurrency,
  formatBdtInCurrency,
  formatCurrencyAmount,
  getCountryInfo,
  getCurrencyInfo,
  resolveProductPricing,
} from './globalCatalog';
import { fetchExchangeRatesServer, fetchGeoSuggestion } from './firestoreService';

const COUNTRY_STORAGE_KEY = 'dh_country_code';
const CURRENCY_STORAGE_KEY = 'dh_currency_code';
const MANUAL_COUNTRY_KEY = 'dh_country_manual_override';

interface GlobalPreferencesContextValue {
  countryCode: string;
  countryInfo: CountryInfo;
  suggestedCountryCode: string | null;
  currencyCode: string;
  currencyInfo: CurrencyInfo;
  exchangeRates: Record<string, number>;
  ratesSource: string;
  availableCountries: CountryInfo[];
  availableCurrencies: CurrencyInfo[];
  supportedLanguages: LanguageOption[];
  setCountryCode: (code: string, syncCurrency?: boolean, isManual?: boolean) => void;
  setCurrencyCode: (code: string) => void;
  applySuggestedCountry: () => void;
  syncFromUserAccount: (countryCode?: string, preferredCurrency?: string) => void;
  convertBdt: (amountBdt: number, overrideCurrency?: string) => number;
  formatBdt: (amountBdt: number, overrideCurrency?: string) => string;
  formatAmount: (amount: number, currencyCode?: string) => string;
  resolvePrice: (product: Product, pkg?: ProductPackage) => ReturnType<typeof resolveProductPricing>;
}

const GlobalPreferencesContext = createContext<GlobalPreferencesContextValue | null>(null);

export const GlobalPreferencesProvider: React.FC<{
  settings: SiteSettings;
  children: React.ReactNode;
}> = ({ settings, children }) => {
  const [countryCode, setCountryState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(COUNTRY_STORAGE_KEY);
      if (saved && /^[A-Z]{2}$/i.test(saved)) return saved.toUpperCase();
    } catch {
      // Ignore
    }
    return (settings.defaultCountryCode || 'BD').toUpperCase();
  });

  const [currencyCode, setCurrencyState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (saved && /^[A-Z]{3}$/i.test(saved)) return saved.toUpperCase();
    } catch {
      // Ignore
    }
    return (settings.defaultCurrencyCode || 'BDT').toUpperCase();
  });

  const [suggestedCountryCode, setSuggestedCountryCode] = useState<string | null>(null);
  const [serverRates, setServerRates] = useState<Record<string, number>>(DEFAULT_CLIENT_BDT_RATES);
  const [ratesSource, setRatesSource] = useState<string>('default');

  useEffect(() => {
    let active = true;
    fetchExchangeRatesServer().then((res) => {
      if (!active || !res) return;
      setServerRates((prev) => ({ ...prev, ...res.rates }));
      setRatesSource(res.source || 'live');
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (settings.autoDetectCountry === false) return;
    fetchGeoSuggestion().then((geo) => {
      if (!active || !geo?.suggestedCountryCode) return;
      const suggested = geo.suggestedCountryCode.toUpperCase();
      setSuggestedCountryCode(suggested);
      try {
        const hasManual = localStorage.getItem(MANUAL_COUNTRY_KEY) === '1';
        const hasSaved = Boolean(localStorage.getItem(COUNTRY_STORAGE_KEY));
        if (!hasManual && !hasSaved) {
          setCountryState(suggested);
          const defCur = getCountryInfo(suggested).defaultCurrency;
          setCurrencyState(defCur);
          localStorage.setItem(COUNTRY_STORAGE_KEY, suggested);
          localStorage.setItem(CURRENCY_STORAGE_KEY, defCur);
        }
      } catch {
        // Ignore
      }
    });
    return () => {
      active = false;
    };
  }, [settings.autoDetectCountry]);

  const exchangeRates = useMemo(() => {
    const merged: Record<string, number> = { ...DEFAULT_CLIENT_BDT_RATES, ...serverRates };
    if (settings.exchangeRatesOverride && typeof settings.exchangeRatesOverride === 'object') {
      for (const [k, v] of Object.entries(settings.exchangeRatesOverride)) {
        const num = Number(v);
        if (k && k !== 'BDT' && Number.isFinite(num) && num > 0) {
          merged[k.toUpperCase()] = num;
        }
      }
    }
    merged.BDT = 1;
    return merged;
  }, [serverRates, settings.exchangeRatesOverride]);

  const availableCurrencies = useMemo(() => {
    if (!settings.supportedCurrencies || settings.supportedCurrencies.length === 0) {
      return GLOBAL_CURRENCIES;
    }
    const allowed = new Set(settings.supportedCurrencies.map((c) => c.toUpperCase()));
    allowed.add('BDT');
    const filtered = GLOBAL_CURRENCIES.filter((c) => allowed.has(c.code));
    return filtered.length > 0 ? filtered : GLOBAL_CURRENCIES;
  }, [settings.supportedCurrencies]);

  const supportedLanguages = useMemo(() => {
    const raw = settings.supportedLanguages;
    if (!raw || raw.length === 0) return DEFAULT_SUPPORTED_LANGUAGES;
    const enabled = raw.filter((l) => l.enabled !== false && l.code);
    return enabled.length > 0 ? enabled : DEFAULT_SUPPORTED_LANGUAGES;
  }, [settings.supportedLanguages]);

  const setCountryCode = useCallback(
    (code: string, syncCurrency = true, isManual = true) => {
      const clean = getCountryInfo(code).code;
      setCountryState(clean);
      try {
        localStorage.setItem(COUNTRY_STORAGE_KEY, clean);
        if (isManual) localStorage.setItem(MANUAL_COUNTRY_KEY, '1');
      } catch {
        // Ignore
      }
      if (syncCurrency) {
        const defaultCur = getCountryInfo(clean).defaultCurrency;
        const allowedSet = new Set(availableCurrencies.map((c) => c.code));
        const finalCur = allowedSet.has(defaultCur) ? defaultCur : 'USD';
        setCurrencyState(finalCur);
        try {
          localStorage.setItem(CURRENCY_STORAGE_KEY, finalCur);
        } catch {
          // Ignore
        }
      }
    },
    [availableCurrencies]
  );

  const setCurrencyCode = useCallback((code: string) => {
    const clean = getCurrencyInfo(code).code;
    setCurrencyState(clean);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, clean);
      localStorage.setItem(MANUAL_COUNTRY_KEY, '1');
    } catch {
      // Ignore
    }
  }, []);

  const applySuggestedCountry = useCallback(() => {
    if (suggestedCountryCode) {
      setCountryCode(suggestedCountryCode, true, true);
    }
  }, [suggestedCountryCode, setCountryCode]);

  const syncFromUserAccount = useCallback((accountCountry?: string, accountCurrency?: string) => {
    try {
      // Respect explicit pre-login manual selection if already stored, otherwise apply saved account preferences
      const hasManual = localStorage.getItem(MANUAL_COUNTRY_KEY) === '1';
      if (hasManual) return;
      if (accountCountry && /^[A-Z]{2}$/i.test(accountCountry)) {
        const cleanCountry = getCountryInfo(accountCountry).code;
        setCountryState(cleanCountry);
        localStorage.setItem(COUNTRY_STORAGE_KEY, cleanCountry);
      }
      if (accountCurrency && /^[A-Z]{3}$/i.test(accountCurrency)) {
        const cleanCurrency = getCurrencyInfo(accountCurrency).code;
        setCurrencyState(cleanCurrency);
        localStorage.setItem(CURRENCY_STORAGE_KEY, cleanCurrency);
      }
    } catch {
      // Ignore
    }
  }, []);

  const convertBdt = useCallback(
    (amountBdt: number, overrideCurrency?: string) => {
      return convertBdtToCurrency(amountBdt, overrideCurrency || currencyCode, exchangeRates);
    },
    [currencyCode, exchangeRates]
  );

  const formatBdt = useCallback(
    (amountBdt: number, overrideCurrency?: string) => {
      return formatBdtInCurrency(amountBdt, overrideCurrency || currencyCode, exchangeRates);
    },
    [currencyCode, exchangeRates]
  );

  const formatAmount = useCallback(
    (amount: number, code?: string) => {
      return formatCurrencyAmount(amount, code || currencyCode);
    },
    [currencyCode]
  );

  const resolvePrice = useCallback(
    (product: Product, pkg?: ProductPackage) => {
      return resolveProductPricing(product, pkg, countryCode, currencyCode, exchangeRates);
    },
    [countryCode, currencyCode, exchangeRates]
  );

  const value = useMemo<GlobalPreferencesContextValue>(
    () => ({
      countryCode,
      countryInfo: getCountryInfo(countryCode),
      suggestedCountryCode,
      currencyCode,
      currencyInfo: getCurrencyInfo(currencyCode),
      exchangeRates,
      ratesSource,
      availableCountries: GLOBAL_COUNTRIES,
      availableCurrencies,
      supportedLanguages,
      setCountryCode,
      setCurrencyCode,
      applySuggestedCountry,
      syncFromUserAccount,
      convertBdt,
      formatBdt,
      formatAmount,
      resolvePrice,
    }),
    [
      countryCode,
      suggestedCountryCode,
      currencyCode,
      exchangeRates,
      ratesSource,
      availableCurrencies,
      supportedLanguages,
      setCountryCode,
      setCurrencyCode,
      applySuggestedCountry,
      syncFromUserAccount,
      convertBdt,
      formatBdt,
      formatAmount,
      resolvePrice,
    ]
  );

  return (
    <GlobalPreferencesContext.Provider value={value}>
      {children}
    </GlobalPreferencesContext.Provider>
  );
};

export function useGlobalPreferences(): GlobalPreferencesContextValue {
  const ctx = useContext(GlobalPreferencesContext);
  if (!ctx) {
    return {
      countryCode: 'BD',
      countryInfo: getCountryInfo('BD'),
      suggestedCountryCode: null,
      currencyCode: 'BDT',
      currencyInfo: getCurrencyInfo('BDT'),
      exchangeRates: DEFAULT_CLIENT_BDT_RATES,
      ratesSource: 'default',
      availableCountries: GLOBAL_COUNTRIES,
      availableCurrencies: GLOBAL_CURRENCIES,
      supportedLanguages: DEFAULT_SUPPORTED_LANGUAGES,
      setCountryCode: () => {},
      setCurrencyCode: () => {},
      applySuggestedCountry: () => {},
      syncFromUserAccount: () => {},
      convertBdt: (amt) => amt,
      formatBdt: (amt) => formatCurrencyAmount(amt, 'BDT'),
      formatAmount: (amt, cur) => formatCurrencyAmount(amt, cur || 'BDT'),
      resolvePrice: (product, pkg) =>
        resolveProductPricing(product, pkg, 'BD', 'BDT', DEFAULT_CLIENT_BDT_RATES),
    };
  }
  return ctx;
}
