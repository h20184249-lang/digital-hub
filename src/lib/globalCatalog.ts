import { CountryInfo, CurrencyInfo, LanguageOption, Product, ProductPackage } from '../types/marketplace';

export const GLOBAL_COUNTRIES: CountryInfo[] = [
  { code: 'BD', nameEn: 'Bangladesh', nameBn: 'বাংলাদেশ', dialCode: '+880', defaultCurrency: 'BDT', flag: '🇧🇩' },
  { code: 'US', nameEn: 'United States', nameBn: 'যুক্তরাষ্ট্র', dialCode: '+1', defaultCurrency: 'USD', flag: '🇺🇸' },
  { code: 'GB', nameEn: 'United Kingdom', nameBn: 'যুক্তরাজ্য', dialCode: '+44', defaultCurrency: 'GBP', flag: '🇬🇧' },
  { code: 'CA', nameEn: 'Canada', nameBn: 'কানাডা', dialCode: '+1', defaultCurrency: 'CAD', flag: '🇨🇦' },
  { code: 'AU', nameEn: 'Australia', nameBn: 'অস্ট্রেলিয়া', dialCode: '+61', defaultCurrency: 'AUD', flag: '🇦🇺' },
  { code: 'SA', nameEn: 'Saudi Arabia', nameBn: 'সৌদি আরব', dialCode: '+966', defaultCurrency: 'SAR', flag: '🇸🇦' },
  { code: 'AE', nameEn: 'United Arab Emirates', nameBn: 'সংযুক্ত আরব আমিরাত', dialCode: '+971', defaultCurrency: 'AED', flag: '🇦🇪' },
  { code: 'QA', nameEn: 'Qatar', nameBn: 'কাতার', dialCode: '+974', defaultCurrency: 'QAR', flag: '🇶🇦' },
  { code: 'KW', nameEn: 'Kuwait', nameBn: 'কুয়েত', dialCode: '+965', defaultCurrency: 'KWD', flag: '🇰🇼' },
  { code: 'OM', nameEn: 'Oman', nameBn: 'ওমান', dialCode: '+968', defaultCurrency: 'OMR', flag: '🇴🇲' },
  { code: 'BH', nameEn: 'Bahrain', nameBn: 'বাহরাইন', dialCode: '+973', defaultCurrency: 'USD', flag: '🇧🇭' },
  { code: 'MY', nameEn: 'Malaysia', nameBn: 'মালয়েশিয়া', dialCode: '+60', defaultCurrency: 'MYR', flag: '🇲🇾' },
  { code: 'SG', nameEn: 'Singapore', nameBn: 'সিঙ্গাপুর', dialCode: '+65', defaultCurrency: 'SGD', flag: '🇸🇬' },
  { code: 'IN', nameEn: 'India', nameBn: 'ভারত', dialCode: '+91', defaultCurrency: 'INR', flag: '🇮🇳' },
  { code: 'PK', nameEn: 'Pakistan', nameBn: 'পাকিস্তান', dialCode: '+92', defaultCurrency: 'PKR', flag: '🇵🇰' },
  { code: 'NP', nameEn: 'Nepal', nameBn: 'নেপাল', dialCode: '+977', defaultCurrency: 'NPR', flag: '🇳🇵' },
  { code: 'LK', nameEn: 'Sri Lanka', nameBn: 'শ্রীলঙ্কা', dialCode: '+94', defaultCurrency: 'LKR', flag: '🇱🇰' },
  { code: 'ID', nameEn: 'Indonesia', nameBn: 'ইন্দোনেশিয়া', dialCode: '+62', defaultCurrency: 'IDR', flag: '🇮🇩' },
  { code: 'PH', nameEn: 'Philippines', nameBn: 'ফিলিপাইন', dialCode: '+63', defaultCurrency: 'PHP', flag: '🇵🇭' },
  { code: 'TH', nameEn: 'Thailand', nameBn: 'থাইল্যান্ড', dialCode: '+66', defaultCurrency: 'THB', flag: '🇹🇭' },
  { code: 'VN', nameEn: 'Vietnam', nameBn: 'ভিয়েতনাম', dialCode: '+84', defaultCurrency: 'VND', flag: '🇻🇳' },
  { code: 'JP', nameEn: 'Japan', nameBn: 'জাপান', dialCode: '+81', defaultCurrency: 'JPY', flag: '🇯🇵' },
  { code: 'KR', nameEn: 'South Korea', nameBn: 'দক্ষিণ কোরিয়া', dialCode: '+82', defaultCurrency: 'KRW', flag: '🇰🇷' },
  { code: 'TR', nameEn: 'Turkey', nameBn: 'তুরস্ক', dialCode: '+90', defaultCurrency: 'TRY', flag: '🇹🇷' },
  { code: 'DE', nameEn: 'Germany', nameBn: 'জার্মানি', dialCode: '+49', defaultCurrency: 'EUR', flag: '🇩🇪' },
  { code: 'FR', nameEn: 'France', nameBn: 'ফ্রান্স', dialCode: '+33', defaultCurrency: 'EUR', flag: '🇫🇷' },
  { code: 'IT', nameEn: 'Italy', nameBn: 'ইতালি', dialCode: '+39', defaultCurrency: 'EUR', flag: '🇮🇹' },
  { code: 'ES', nameEn: 'Spain', nameBn: 'স্পেন', dialCode: '+34', defaultCurrency: 'EUR', flag: '🇪🇸' },
  { code: 'NL', nameEn: 'Netherlands', nameBn: 'নেদারল্যান্ডস', dialCode: '+31', defaultCurrency: 'EUR', flag: '🇳🇱' },
  { code: 'PT', nameEn: 'Portugal', nameBn: 'পর্তুগাল', dialCode: '+351', defaultCurrency: 'EUR', flag: '🇵🇹' },
  { code: 'IE', nameEn: 'Ireland', nameBn: 'আয়ারল্যান্ড', dialCode: '+353', defaultCurrency: 'EUR', flag: '🇮🇪' },
  { code: 'BE', nameEn: 'Belgium', nameBn: 'বেলজিয়াম', dialCode: '+32', defaultCurrency: 'EUR', flag: '🇧🇪' },
  { code: 'AT', nameEn: 'Austria', nameBn: 'অস্ট্রিয়া', dialCode: '+43', defaultCurrency: 'EUR', flag: '🇦🇹' },
  { code: 'SE', nameEn: 'Sweden', nameBn: 'সুইডেন', dialCode: '+46', defaultCurrency: 'EUR', flag: '🇸🇪' },
  { code: 'NO', nameEn: 'Norway', nameBn: 'নরওয়ে', dialCode: '+47', defaultCurrency: 'EUR', flag: '🇳🇴' },
  { code: 'DK', nameEn: 'Denmark', nameBn: 'ডেনমার্ক', dialCode: '+45', defaultCurrency: 'EUR', flag: '🇩🇰' },
  { code: 'CH', nameEn: 'Switzerland', nameBn: 'সুইজারল্যান্ড', dialCode: '+41', defaultCurrency: 'EUR', flag: '🇨🇭' },
  { code: 'PL', nameEn: 'Poland', nameBn: 'পোল্যান্ড', dialCode: '+48', defaultCurrency: 'EUR', flag: '🇵🇱' },
  { code: 'GR', nameEn: 'Greece', nameBn: 'গ্রিস', dialCode: '+30', defaultCurrency: 'EUR', flag: '🇬🇷' },
  { code: 'BR', nameEn: 'Brazil', nameBn: 'ব্রাজিল', dialCode: '+55', defaultCurrency: 'USD', flag: '🇧🇷' },
  { code: 'MX', nameEn: 'Mexico', nameBn: 'মেক্সিকো', dialCode: '+52', defaultCurrency: 'USD', flag: '🇲🇽' },
  { code: 'AR', nameEn: 'Argentina', nameBn: 'আর্জেন্টিনা', dialCode: '+54', defaultCurrency: 'USD', flag: '🇦🇷' },
  { code: 'ZA', nameEn: 'South Africa', nameBn: 'দক্ষিণ আফ্রিকা', dialCode: '+27', defaultCurrency: 'USD', flag: '🇿🇦' },
  { code: 'NG', nameEn: 'Nigeria', nameBn: 'নাইজেরিয়া', dialCode: '+234', defaultCurrency: 'USD', flag: '🇳🇬' },
  { code: 'EG', nameEn: 'Egypt', nameBn: 'মিশর', dialCode: '+20', defaultCurrency: 'USD', flag: '🇪🇬' },
  { code: 'KE', nameEn: 'Kenya', nameBn: 'কেনিয়া', dialCode: '+254', defaultCurrency: 'USD', flag: '🇰🇪' },
  { code: 'NZ', nameEn: 'New Zealand', nameBn: 'নিউজিল্যান্ড', dialCode: '+64', defaultCurrency: 'AUD', flag: '🇳🇿' },
  { code: 'CN', nameEn: 'China', nameBn: 'চীন', dialCode: '+86', defaultCurrency: 'USD', flag: '🇨🇳' },
  { code: 'HK', nameEn: 'Hong Kong', nameBn: 'হংকং', dialCode: '+852', defaultCurrency: 'USD', flag: '🇭🇰' },
  { code: 'TW', nameEn: 'Taiwan', nameBn: 'তাইওয়ান', dialCode: '+886', defaultCurrency: 'USD', flag: '🇹🇼' },
  { code: 'MV', nameEn: 'Maldives', nameBn: 'মালদ্বীপ', dialCode: '+960', defaultCurrency: 'USD', flag: '🇲🇻' },
  { code: 'BN', nameEn: 'Brunei', nameBn: 'ব্রুনেই', dialCode: '+673', defaultCurrency: 'SGD', flag: '🇧🇳' },
  { code: 'JO', nameEn: 'Jordan', nameBn: 'জর্ডান', dialCode: '+962', defaultCurrency: 'USD', flag: '🇯🇴' },
];

export const GLOBAL_CURRENCIES: CurrencyInfo[] = [
  { code: 'BDT', symbol: '৳', nameEn: 'Bangladeshi Taka', nameBn: 'বাংলাদেশি টাকা', decimals: 0 },
  { code: 'USD', symbol: '$', nameEn: 'US Dollar', nameBn: 'মার্কিন ডলার', decimals: 2 },
  { code: 'EUR', symbol: '€', nameEn: 'Euro', nameBn: 'ইউরো', decimals: 2 },
  { code: 'GBP', symbol: '£', nameEn: 'British Pound', nameBn: 'ব্রিটিশ পাউন্ড', decimals: 2 },
  { code: 'SAR', symbol: 'SAR ', nameEn: 'Saudi Riyal', nameBn: 'সৌদি রিয়াল', decimals: 2 },
  { code: 'AED', symbol: 'AED ', nameEn: 'UAE Dirham', nameBn: 'দিরহাম', decimals: 2 },
  { code: 'QAR', symbol: 'QAR ', nameEn: 'Qatari Riyal', nameBn: 'কাতারি রিয়াল', decimals: 2 },
  { code: 'KWD', symbol: 'KWD ', nameEn: 'Kuwaiti Dinar', nameBn: 'কুয়েতি দিনার', decimals: 2 },
  { code: 'OMR', symbol: 'OMR ', nameEn: 'Omani Rial', nameBn: 'ওমানি রিয়াল', decimals: 2 },
  { code: 'INR', symbol: '₹', nameEn: 'Indian Rupee', nameBn: 'ভারতীয় রুপি', decimals: 0 },
  { code: 'PKR', symbol: 'Rs ', nameEn: 'Pakistani Rupee', nameBn: 'পাকিস্তানি রুপি', decimals: 0 },
  { code: 'MYR', symbol: 'RM ', nameEn: 'Malaysian Ringgit', nameBn: 'মালয়েশিয়ান রিঙ্গিত', decimals: 2 },
  { code: 'SGD', symbol: 'S$', nameEn: 'Singapore Dollar', nameBn: 'সিঙ্গাপুর ডলার', decimals: 2 },
  { code: 'CAD', symbol: 'C$', nameEn: 'Canadian Dollar', nameBn: 'কানাডিয়ান ডলার', decimals: 2 },
  { code: 'AUD', symbol: 'A$', nameEn: 'Australian Dollar', nameBn: 'অস্ট্রেলিয়ান ডলার', decimals: 2 },
  { code: 'JPY', symbol: '¥', nameEn: 'Japanese Yen', nameBn: 'জাপানি ইয়েন', decimals: 0 },
  { code: 'KRW', symbol: '₩', nameEn: 'South Korean Won', nameBn: 'দক্ষিণ কোরিয়ান ওন', decimals: 0 },
  { code: 'TRY', symbol: '₺', nameEn: 'Turkish Lira', nameBn: 'তুর্কি লিরা', decimals: 2 },
  { code: 'IDR', symbol: 'Rp ', nameEn: 'Indonesian Rupiah', nameBn: 'ইন্দোনেশিয়ান রুপিয়া', decimals: 0 },
  { code: 'PHP', symbol: '₱', nameEn: 'Philippine Peso', nameBn: 'ফিলিপাইন পেসো', decimals: 0 },
  { code: 'THB', symbol: '฿', nameEn: 'Thai Baht', nameBn: 'থাই বাট', decimals: 0 },
  { code: 'VND', symbol: '₫', nameEn: 'Vietnamese Dong', nameBn: 'ভিয়েতনামি ডং', decimals: 0 },
  { code: 'NPR', symbol: 'NPR ', nameEn: 'Nepalese Rupee', nameBn: 'নেপালি রুপি', decimals: 0 },
  { code: 'LKR', symbol: 'LKR ', nameEn: 'Sri Lankan Rupee', nameBn: 'শ্রীলঙ্কান রুপি', decimals: 0 },
];

export const DEFAULT_CLIENT_BDT_RATES: Record<string, number> = {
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

export const DEFAULT_SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'bn', label: 'Bangla', nativeLabel: 'বাংলা', enabled: true },
  { code: 'en', label: 'English', nativeLabel: 'English', enabled: true },
];

export const COUNTRY_BY_CODE = new Map<string, CountryInfo>(
  GLOBAL_COUNTRIES.map((c) => [c.code, c])
);

export const CURRENCY_BY_CODE = new Map<string, CurrencyInfo>(
  GLOBAL_CURRENCIES.map((c) => [c.code, c])
);

export function getCountryInfo(code?: string): CountryInfo {
  const clean = (code || 'BD').trim().toUpperCase();
  return COUNTRY_BY_CODE.get(clean) || GLOBAL_COUNTRIES[0];
}

export function getCurrencyInfo(code?: string): CurrencyInfo {
  const clean = (code || 'BDT').trim().toUpperCase();
  return CURRENCY_BY_CODE.get(clean) || GLOBAL_CURRENCIES[0];
}

export function convertBdtToCurrency(
  amountBdt: number,
  targetCurrency: string,
  rates: Record<string, number> = DEFAULT_CLIENT_BDT_RATES
): number {
  const code = (targetCurrency || 'BDT').trim().toUpperCase();
  if (!Number.isFinite(amountBdt)) return 0;
  if (code === 'BDT') return Math.round(amountBdt);
  const info = getCurrencyInfo(code);
  const rate = Number(rates[code] || DEFAULT_CLIENT_BDT_RATES[code] || 1);
  const raw = amountBdt * rate;
  if (info.decimals === 0) return Math.round(raw);
  return Math.round(raw * 100) / 100;
}

export function formatCurrencyAmount(amount: number, currencyCode = 'BDT'): string {
  const info = getCurrencyInfo(currencyCode);
  const clean = Number.isFinite(amount) ? amount : 0;
  if (info.code === 'BDT') {
    return `৳${Math.round(clean).toLocaleString('en-US')}`;
  }
  const formatted = clean.toLocaleString('en-US', {
    minimumFractionDigits: info.decimals,
    maximumFractionDigits: info.decimals,
  });
  return `${info.symbol}${formatted}`;
}

export function formatBdtInCurrency(
  amountBdt: number,
  currencyCode: string,
  rates: Record<string, number>
): string {
  const converted = convertBdtToCurrency(amountBdt, currencyCode, rates);
  return formatCurrencyAmount(converted, currencyCode);
}

export function isProductAvailableInCountry(
  product: Pick<Product, 'availableCountries'>,
  countryCode: string
): boolean {
  const list = product.availableCountries;
  if (!list || list.length === 0) return true;
  const upper = list.map((c) => String(c || '').trim().toUpperCase());
  if (upper.includes('ALL') || upper.includes('*')) return true;
  return upper.includes((countryCode || 'BD').trim().toUpperCase());
}

export function resolveProductPricing(
  product: Product,
  pkg: ProductPackage | undefined,
  countryCode: string,
  currencyCode: string,
  rates: Record<string, number>
): {
  baseBdt: number;
  originalBdt: number;
  displayPrice: number;
  displayOriginalPrice: number;
  displayCurrency: string;
  formattedPrice: string;
  formattedOriginalPrice: string;
  isCustomCountryPrice: boolean;
} {
  const cc = (countryCode || 'BD').trim().toUpperCase();
  const baseBdt = Number(pkg ? pkg.priceBdt : product.priceBdt) || 0;
  const originalBdt = Number(pkg ? pkg.originalPriceBdt || 0 : product.originalPriceBdt || 0) || 0;

  const override = (pkg?.countryPrices && pkg.countryPrices[cc]) || (product.countryPrices && product.countryPrices[cc]);
  if (override && Number(override.price) > 0) {
    const overrideCurrency = (override.currency || getCountryInfo(cc).defaultCurrency).toUpperCase();
    // If user explicitly switched display currency away from override currency, convert via BDT rate ratio or show override directly when matching
    if (overrideCurrency === currencyCode.toUpperCase()) {
      const displayOrig = Number(override.originalPrice || 0);
      return {
        baseBdt,
        originalBdt,
        displayPrice: override.price,
        displayOriginalPrice: displayOrig,
        displayCurrency: overrideCurrency,
        formattedPrice: formatCurrencyAmount(override.price, overrideCurrency),
        formattedOriginalPrice: displayOrig > override.price ? formatCurrencyAmount(displayOrig, overrideCurrency) : '',
        isCustomCountryPrice: true,
      };
    }
    const overrideRate = Number(rates[overrideCurrency] || DEFAULT_CLIENT_BDT_RATES[overrideCurrency] || 1);
    const impliedBdt = overrideRate > 0 ? override.price / overrideRate : baseBdt;
    const targetDisplay = convertBdtToCurrency(impliedBdt, currencyCode, rates);
    const origImpliedBdt = override.originalPrice && overrideRate > 0 ? override.originalPrice / overrideRate : originalBdt;
    const targetOrig = origImpliedBdt > impliedBdt ? convertBdtToCurrency(origImpliedBdt, currencyCode, rates) : 0;
    return {
      baseBdt: Math.max(1, Math.round(impliedBdt)),
      originalBdt: origImpliedBdt > impliedBdt ? Math.round(origImpliedBdt) : 0,
      displayPrice: targetDisplay,
      displayOriginalPrice: targetOrig,
      displayCurrency: currencyCode.toUpperCase(),
      formattedPrice: formatCurrencyAmount(targetDisplay, currencyCode),
      formattedOriginalPrice: targetOrig > targetDisplay ? formatCurrencyAmount(targetOrig, currencyCode) : '',
      isCustomCountryPrice: true,
    };
  }

  const displayPrice = convertBdtToCurrency(baseBdt, currencyCode, rates);
  const displayOriginalPrice =
    originalBdt > baseBdt ? convertBdtToCurrency(originalBdt, currencyCode, rates) : 0;

  return {
    baseBdt,
    originalBdt,
    displayPrice,
    displayOriginalPrice,
    displayCurrency: currencyCode.toUpperCase(),
    formattedPrice: formatCurrencyAmount(displayPrice, currencyCode),
    formattedOriginalPrice:
      displayOriginalPrice > displayPrice ? formatCurrencyAmount(displayOriginalPrice, currencyCode) : '',
    isCustomCountryPrice: false,
  };
}
