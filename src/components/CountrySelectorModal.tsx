import { useMemo, useState } from 'react';
import { Check, Globe, MapPin, Search, X } from 'lucide-react';
import { Language } from '../types/marketplace';
import { useGlobalPreferences } from '../lib/currencyContext';
import { getCountryInfo } from '../lib/globalCatalog';

interface CountrySelectorModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  onCountryChosen?: (countryCode: string, currencyCode: string) => void;
}

export function CountrySelectorModal({ open, onClose, lang, onCountryChosen }: CountrySelectorModalProps) {
  const {
    countryCode,
    currencyCode,
    suggestedCountryCode,
    availableCountries,
    availableCurrencies,
    setCountryCode,
    setCurrencyCode,
    applySuggestedCountry,
  } = useGlobalPreferences();

  const [query, setQuery] = useState('');
  const [syncCurrencyWithCountry, setSyncCurrencyWithCountry] = useState(true);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return availableCountries;
    return availableCountries.filter(
      (c) =>
        c.nameEn.toLowerCase().includes(q) ||
        c.nameBn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dialCode.toLowerCase().includes(q) ||
        c.defaultCurrency.toLowerCase().includes(q)
    );
  }, [query, availableCountries]);

  if (!open) return null;

  const suggestedInfo = suggestedCountryCode ? getCountryInfo(suggestedCountryCode) : null;

  const handleSelectCountry = (code: string) => {
    setCountryCode(code, syncCurrencyWithCountry, true);
    const nextCurrency = syncCurrencyWithCountry ? getCountryInfo(code).defaultCurrency : currencyCode;
    onCountryChosen?.(code, nextCurrency);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#06142F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#D5E0F2] dark:border-[#263752] bg-[#F5F8FD] dark:bg-[#0B1933] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#FF9000]/15 border border-[#FF9000]/35 text-[#FF9000] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[#06142F] dark:text-white truncate">
                {lang === 'bn' ? 'দেশ ও মুদ্রা নির্বাচন করুন' : 'Select Country & Currency'}
              </h2>
              <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] truncate">
                {lang === 'bn'
                  ? 'আপনার দেশ অনুযায়ী মূল্য ও পেমেন্ট মাধ্যম দেখানো হবে'
                  : 'Localized pricing, dialing code & supported payment channels'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white hover:bg-[#D5E0F2]/50 dark:hover:bg-[#192943] transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 border-b border-[#D5E0F2] dark:border-[#263752]">
          {suggestedInfo && suggestedInfo.code !== countryCode && (
            <div className="rounded-xl bg-[#FF9000]/10 border border-[#FF9000]/35 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-[#FF9000] shrink-0" />
                <span className="text-xs font-semibold text-[#06142F] dark:text-white truncate">
                  {lang === 'bn' ? 'শনাক্তকৃত দেশ:' : 'Detected location:'} {suggestedInfo.flag}{' '}
                  {lang === 'bn' ? suggestedInfo.nameBn : suggestedInfo.nameEn}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  applySuggestedCountry();
                  onCountryChosen?.(suggestedInfo.code, suggestedInfo.defaultCurrency);
                  onClose();
                }}
                className="px-2.5 py-1 rounded-lg bg-[#FF9000] hover:bg-[#FFAA24] text-white text-[11px] font-bold shrink-0"
              >
                {lang === 'bn' ? 'ব্যবহার করুন' : 'Switch'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-[#52627A] dark:text-[#AAB4C5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'দেশ, কোড (+880, US) বা মুদ্রা খুঁজুন...'
                    : 'Search country, code (+1, GB) or currency...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#AAB4C5] focus:outline-none focus:border-[#FF9000]"
              />
            </div>

            <select
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              aria-label={lang === 'bn' ? 'মুদ্রা' : 'Currency'}
              className="px-2.5 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
            >
              {availableCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol.trim()})
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-[11px] text-[#52627A] dark:text-[#AAB4C5] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={syncCurrencyWithCountry}
              onChange={(e) => setSyncCurrencyWithCountry(e.target.checked)}
              className="rounded border-[#D5E0F2] dark:border-[#263752] accent-[#FF9000]"
            />
            <span>
              {lang === 'bn'
                ? 'দেশ পরিবর্তন করলে স্বয়ংক্রিয়ভাবে স্থানীয় মুদ্রা সেট করুন'
                : 'Automatically update display currency when selecting country'}
            </span>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {filteredCountries.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#52627A] dark:text-[#AAB4C5]">
              {lang === 'bn' ? 'কোনো দেশ পাওয়া যায়নি।' : 'No matching country found.'}
            </p>
          ) : (
            filteredCountries.map((c) => {
              const selected = c.code === countryCode;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => handleSelectCountry(c.code)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                    selected
                      ? 'bg-[#FF9000]/15 border border-[#FF9000]/45 text-[#06142F] dark:text-white'
                      : 'border border-transparent hover:bg-[#F5F8FD] dark:hover:bg-[#0B1933] text-[#06142F] dark:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg leading-none shrink-0">{c.flag}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {lang === 'bn' ? `${c.nameBn} (${c.nameEn})` : c.nameEn}
                      </p>
                      <p className="text-[11px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                        {c.code} · {c.dialCode}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-md bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-[10px] font-mono-num font-bold text-[#52627A] dark:text-[#AAB4C5]">
                      {c.defaultCurrency}
                    </span>
                    {selected && <Check className="w-4 h-4 text-[#FF9000]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
