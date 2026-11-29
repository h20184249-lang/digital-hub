import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Globe2,
  ImageIcon,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  AuthUser,
  CheckoutPaymentMethod,
  Language,
  PaymentMethod,
  PaymentMethodConfig,
  SiteSettings,
  UserProfile,
} from '../types/marketplace';
import { getPaymentBrandMeta, resolvePaymentLogoUrl } from './BrandLogos';
import {
  compressImageToDataUrl,
  submitAddMoneyDeposit,
  validateTransactionIdServer,
} from '../lib/firestoreService';
import { useGlobalPreferences } from '../lib/currencyContext';
import { t } from '../lib/i18n';

export function isPaymentMethodAllowedInCountry(
  pm: Pick<PaymentMethodConfig, 'code' | 'supportedCountries'> | undefined,
  countryCode: string,
  fallbackCountries: string[] = ['BD']
): boolean {
  const cc = (countryCode || 'BD').trim().toUpperCase();
  const list =
    pm?.supportedCountries && pm.supportedCountries.length > 0
      ? pm.supportedCountries
      : fallbackCountries;
  const upper = list.map((c) => String(c || '').trim().toUpperCase());
  return upper.includes('ALL') || upper.includes('*') || upper.includes(cc);
}

export function getEnabledPaymentMethods(
  settings: SiteSettings,
  paymentMethods?: PaymentMethodConfig[],
  countryCode = 'BD'
): PaymentMethod[] {
  const cc = (countryCode || 'BD').trim().toUpperCase();

  if (!paymentMethods || paymentMethods.length === 0) {
    if (cc !== 'BD') return [];
    return (['bkash', 'nagad', 'rocket'] as PaymentMethod[]).filter((m) =>
      m === 'bkash'
        ? settings.bkashEnabled !== false
        : m === 'nagad'
          ? settings.nagadEnabled !== false
          : settings.rocketEnabled !== false
    );
  }

  const byCode = new Map(paymentMethods.map((pm) => [pm.code.toLowerCase(), pm]));
  const result: PaymentMethod[] = [];

  for (const m of ['bkash', 'nagad', 'rocket'] as const) {
    const pm = byCode.get(m);
    const settingsEnabled =
      m === 'bkash'
        ? settings.bkashEnabled !== false
        : m === 'nagad'
          ? settings.nagadEnabled !== false
          : settings.rocketEnabled !== false;
    const pmEnabled = pm ? pm.enabled && pm.supportsDeposit : settingsEnabled;
    if (!settingsEnabled || !pmEnabled) continue;
    if (isPaymentMethodAllowedInCountry(pm, cc, ['BD'])) {
      result.push(m);
    }
  }

  const extras = paymentMethods
    .filter(
      (pm) =>
        pm.enabled &&
        pm.supportsDeposit &&
        pm.code !== 'bkash' &&
        pm.code !== 'nagad' &&
        pm.code !== 'rocket' &&
        pm.accountNumber.trim().length > 0 &&
        isPaymentMethodAllowedInCountry(pm, cc, pm.code === 'bank_transfer' ? ['BD', 'ALL'] : ['ALL'])
    )
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
    .map((pm) => pm.code as PaymentMethod);

  return [...result, ...extras];
}

export function getPaymentMethodDetails(
  method: PaymentMethod,
  settings: SiteSettings,
  paymentMethods?: PaymentMethodConfig[]
) {
  const pmRow = paymentMethods?.find((pm) => pm.code === method);
  const brand = getPaymentBrandMeta(method, pmRow?.name);
  const number =
    pmRow?.accountNumber ||
    (method === 'bkash'
      ? settings.bkashNumber
      : method === 'nagad'
        ? settings.nagadNumber
        : method === 'rocket'
          ? settings.rocketNumber
          : '');
  const accountType =
    pmRow?.accountName ||
    (method === 'bkash'
      ? settings.bkashType || 'Personal'
      : method === 'nagad'
        ? settings.nagadType || 'Personal'
        : method === 'rocket'
          ? settings.rocketType || 'Personal'
          : 'Account');
  const noteBn =
    pmRow?.instructionsBn ||
    (method === 'bkash'
      ? settings.bkashNoteBn
      : method === 'nagad'
        ? settings.nagadNoteBn
        : settings.rocketNoteBn);
  const noteEn =
    pmRow?.instructionsEn ||
    (method === 'bkash'
      ? settings.bkashNoteEn
      : method === 'nagad'
        ? settings.nagadNoteEn
        : settings.rocketNoteEn);
  const logoUrl = resolvePaymentLogoUrl(method, settings);
  const currencyCode = pmRow?.currencyCode || 'BDT';
  const supportedCountries = pmRow?.supportedCountries || (method === 'bank_transfer' ? ['BD', 'ALL'] : ['BD']);

  return {
    brand,
    number,
    accountType,
    noteBn,
    noteEn,
    logoUrl,
    currencyCode,
    supportedCountries,
    pmRow,
  };
}

interface PaymentCardsGridProps {
  settings: SiteSettings;
  paymentMethods?: PaymentMethodConfig[];
  countryCode?: string;
  lang: Language;
  selectedMethod: CheckoutPaymentMethod;
  onSelect: (method: PaymentMethod) => void;
  compact?: boolean;
}

export function PaymentMethodCardsGrid({
  settings,
  paymentMethods,
  countryCode,
  lang,
  selectedMethod,
  onSelect,
  compact = false,
}: PaymentCardsGridProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const globalPrefs = useGlobalPreferences();
  const activeCountry = (countryCode || globalPrefs.countryCode || 'BD').toUpperCase();
  const enabledMethods = getEnabledPaymentMethods(settings, paymentMethods, activeCountry);

  if (enabledMethods.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-[#FFF7EE] dark:bg-[#192943] border border-[#FF9000]/35 dark:border-[#263752] text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2.5">
        <Globe2 className="w-4 h-4 text-[#FF9000] shrink-0" />
        <span>{t(lang, 'noCountryMethodsNotice')}</span>
      </div>
    );
  }

  return (
    <div
      className={`grid gap-2.5 sm:gap-3 ${
        compact
          ? enabledMethods.length === 1
            ? 'grid-cols-1'
            : enabledMethods.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-3'
      }`}
    >
      {enabledMethods.map((m) => {
        const { brand, number, accountType, logoUrl, pmRow } = getPaymentMethodDetails(
          m,
          settings,
          paymentMethods
        );
        const isSelected = selectedMethod === m;
        const effectiveSrc = failedUrls[logoUrl] ? brand.defaultLogoPath : logoUrl;
        const isPresetMobile = m === 'bkash' || m === 'nagad' || m === 'rocket';

        return (
          <button
            key={m}
            type="button"
            onClick={() => onSelect(m)}
            aria-pressed={isSelected}
            style={{
              borderColor: isSelected ? '#FF9000' : undefined,
              boxShadow: isSelected
                ? '0 8px 24px -6px rgba(255, 144, 0, 0.32)'
                : undefined,
            }}
            className={`group relative rounded-xl border text-left transition-all duration-200 overflow-hidden cursor-pointer ${
              compact ? 'p-2.5' : 'p-4'
            } ${
              isSelected
                ? 'bg-[#FFF7EE]/70 dark:bg-[#0B1933] border-[#FF9000] ring-1 ring-[#FF9000]/40'
                : 'border-slate-200 dark:border-[#263752] bg-white dark:bg-[#192943] hover:border-[#FF9000]/60'
            }`}
          >
            <div
              className="absolute inset-x-0 top-0 h-1 transition-opacity"
              style={{
                background: isSelected
                  ? 'linear-gradient(90deg, #FF9000 0%, #FFAA24 100%)'
                  : brand.gradient,
                opacity: isSelected ? 1 : 0.65,
              }}
            />

            {isSelected && (
              <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#FF9000] text-white flex items-center justify-center shadow-xs">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            )}

            <div className={`flex flex-col ${compact ? 'items-center text-center gap-1.5 pt-1' : 'gap-2.5 pt-1'}`}>
              {isPresetMobile ? (
                <div
                  className={`rounded-lg bg-white border border-slate-200 dark:border-[#263752] flex items-center justify-center overflow-hidden ${
                    compact ? 'h-9 w-full px-1.5' : 'h-11 w-fit px-3'
                  }`}
                >
                  <img
                    src={effectiveSrc}
                    alt={brand.nameEn}
                    referrerPolicy="no-referrer"
                    onError={() => {
                      if (effectiveSrc !== brand.defaultLogoPath) {
                        setFailedUrls((prev) => ({ ...prev, [logoUrl]: true }));
                      }
                    }}
                    className={`${compact ? 'h-6 max-w-[72px]' : 'h-8 max-w-[110px]'} w-auto object-contain`}
                  />
                </div>
              ) : (
                <div
                  className={`rounded-lg bg-slate-100 dark:bg-[#06142F] border border-slate-200 dark:border-[#263752] text-[#FF9000] flex items-center justify-center ${
                    compact ? 'h-9 w-full px-2' : 'h-11 w-11'
                  }`}
                >
                  {pmRow?.type === 'bank_transfer' ? (
                    <Building2 className="w-5 h-5" />
                  ) : (
                    <CreditCard className="w-5 h-5" />
                  )}
                </div>
              )}

              <div className="min-w-0">
                <div className={`flex items-center gap-1.5 ${compact ? 'justify-center' : ''}`}>
                  <span className={`font-bold tracking-tight text-slate-900 dark:text-slate-100 ${compact ? 'text-xs' : 'text-sm'}`}>
                    {pmRow?.name || brand.nameEn}
                  </span>
                  {!compact && (
                    <span className="text-[10px] font-semibold text-[#FF9000]">
                      · {accountType}
                    </span>
                  )}
                </div>
                {!compact && number && (
                  <p className="text-xs font-mono-num font-bold text-slate-600 dark:text-slate-300 mt-1 truncate">
                    {number}
                  </p>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

interface SelectedPaymentInstructionCardProps {
  method: PaymentMethod;
  settings: SiteSettings;
  paymentMethods?: PaymentMethodConfig[];
  amountBdt: number;
  lang: Language;
  copied: boolean;
  onCopy: () => void;
}

export function SelectedPaymentInstructionCard({
  method,
  settings,
  paymentMethods,
  amountBdt,
  lang,
  copied,
  onCopy,
}: SelectedPaymentInstructionCardProps) {
  const [failedUrl, setFailedUrl] = useState('');
  const { formatBdt, currencyCode } = useGlobalPreferences();
  const { brand, number, accountType, noteBn, noteEn, logoUrl, pmRow } = getPaymentMethodDetails(
    method,
    settings,
    paymentMethods
  );
  const effectiveSrc = failedUrl === logoUrl ? brand.defaultLogoPath : logoUrl;
  const note = lang === 'bn' ? noteBn : noteEn;
  const isPresetMobile = method === 'bkash' || method === 'nagad' || method === 'rocket';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#263752] bg-slate-50 dark:bg-[#192943] p-4 transition-all duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {isPresetMobile ? (
            <div className="h-11 px-2.5 rounded-xl bg-white border border-slate-200 dark:border-[#263752] flex items-center justify-center shrink-0">
              <img
                src={effectiveSrc}
                alt={brand.nameEn}
                referrerPolicy="no-referrer"
                onError={() => {
                  if (effectiveSrc !== brand.defaultLogoPath) {
                    setFailedUrl(effectiveSrc);
                  }
                }}
                className="h-8 w-auto max-w-[90px] object-contain"
              />
            </div>
          ) : (
            <div className="h-11 w-11 rounded-xl bg-[#FF9000]/10 border border-[#FF9000]/30 text-[#FF9000] flex items-center justify-center shrink-0">
              {pmRow?.type === 'bank_transfer' ? <Building2 className="w-5 h-5" /> : <CreditCard className="w-5 h-5" />}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {pmRow?.name || brand.nameEn} ({accountType})
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#FF9000]/15 border border-[#FF9000]/30 text-[11px] font-bold font-mono-num text-[#FF9000] dark:text-[#FFAA24]">
                {lang === 'bn' ? 'পরিমাণ:' : 'Pay:'} {formatBdt(amountBdt)}
                {currencyCode !== 'BDT' ? ` (৳${amountBdt})` : ''}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5] mt-0.5">
              {t(lang, 'sendMoneyTo')}:
            </p>
            <p className="text-base sm:text-lg font-mono-num font-extrabold text-slate-900 dark:text-white tracking-wide break-all">
              {number || (lang === 'bn' ? 'সাপোর্ট থেকে নম্বর নিন' : 'Contact support for account details')}
            </p>
          </div>
        </div>

        {number && (
          <button
            type="button"
            onClick={onCopy}
            className={`px-3.5 py-2 rounded-lg text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shrink-0 self-start sm:self-center cursor-pointer ${
              copied ? 'bg-emerald-600' : 'dh-accent-gradient hover:opacity-95'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t(lang, 'copied') : t(lang, 'copyNumber')}</span>
          </button>
        )}
      </div>

      {note && (
        <p className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-[#263752] text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {note}
        </p>
      )}
    </div>
  );
}

interface ReceiptUploadBoxProps {
  receiptDataUrl: string;
  lang: Language;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}

export function ReceiptScreenshotUploadBox({
  receiptDataUrl,
  lang,
  onFileChange,
  onClear,
}: ReceiptUploadBoxProps) {
  return (
    <div className="space-y-2">
      <label className="flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-dashed border-[#FF9000]/50 bg-[#FFF7EE]/60 dark:bg-[#0B1933] hover:bg-[#FFF7EE] dark:hover:bg-[#192943] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-colors">
        <Upload className="w-4 h-4 text-[#FF9000] shrink-0" />
        <span>
          {receiptDataUrl
            ? lang === 'bn'
              ? 'পেমেন্ট স্ক্রিনশট পরিবর্তন করুন'
              : 'Change payment screenshot'
            : t(lang, 'receiptUploadLabel')}
        </span>
        <input type="file" accept="image/*" onChange={onFileChange} className="hidden" />
      </label>

      {receiptDataUrl && (
        <div className="p-2.5 rounded-xl bg-white dark:bg-[#192943] border border-slate-200 dark:border-[#263752] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={receiptDataUrl}
              alt="Payment Screenshot Preview"
              className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-[#263752] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'bn' ? 'স্ক্রিনশট সংযুক্ত হয়েছে' : 'Payment screenshot attached'}</span>
              </p>
              <p className="text-[10px] text-slate-500 dark:text-[#AAB4C5]">
                {lang === 'bn' ? 'অ্যাডমিন যাচাইয়ের জন্য প্রস্তুত' : 'Ready for admin verification'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="p-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-100 shrink-0"
            title="Remove screenshot"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

interface HomepagePaymentSectionProps {
  settings: SiteSettings;
  paymentMethods?: PaymentMethodConfig[];
  lang: Language;
  user: AuthUser | null;
  profile: UserProfile | null;
  onOpenAuth: () => void;
  onNavigateAddMoney: () => void;
}

export function HomepagePaymentSection({
  settings,
  paymentMethods,
  lang,
  user,
  profile,
  onOpenAuth,
  onNavigateAddMoney,
}: HomepagePaymentSectionProps) {
  const { countryCode, countryInfo, currencyCode, formatBdt } = useGlobalPreferences();
  const enabledMethods = useMemo(
    () => getEnabledPaymentMethods(settings, paymentMethods, countryCode),
    [settings, paymentMethods, countryCode]
  );
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(enabledMethods[0] || 'bkash');
  const [amount, setAmount] = useState('500');
  const [senderNumber, setSenderNumber] = useState(profile?.phone || '');
  const [txId, setTxId] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.includes(selectedMethod)) {
      const next = enabledMethods[0];
      if (next !== selectedMethod) setSelectedMethod(next);
    }
  }, [enabledMethods, selectedMethod]);

  useEffect(() => {
    if (profile?.phone && !senderNumber) {
      setSenderNumber((prev) => prev || profile.phone || '');
    }
  }, [profile?.phone, senderNumber]);

  const activeDetails = getPaymentMethodDetails(selectedMethod, settings, paymentMethods);
  const numericAmount = Math.max(10, Math.round(Number(amount) || 0));

  const handleCopy = () => {
    navigator.clipboard.writeText(activeDetails.number).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleScreenshotChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageToDataUrl(file);
      setReceiptDataUrl(url);
      setError('');
    } catch {
      setError(
        lang === 'bn' ? 'পেমেন্ট স্ক্রিনশট প্রক্রিয়া করা যায়নি।' : 'Could not process screenshot image.'
      );
    }
  };

  const handleQuickPaymentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!user) {
      onOpenAuth();
      return;
    }
    if (profile?.status === 'suspended') {
      setError(lang === 'bn' ? 'আপনার অ্যাকাউন্ট সাময়িকভাবে স্থগিত করা হয়েছে।' : 'Your account is suspended.');
      return;
    }
    if (enabledMethods.length === 0) {
      setError(t(lang, 'noCountryMethodsNotice'));
      return;
    }

    const amt = Math.round(Number(amount));
    if (!Number.isFinite(amt) || amt < 10) {
      setError(lang === 'bn' ? 'ন্যূনতম পরিমাণ ৳১০ লিখুন।' : 'Minimum payment amount is ৳10.');
      return;
    }

    setSubmitting(true);
    try {
      const cleanTx = await validateTransactionIdServer({
        transactionId: txId,
        senderNumber,
        method: selectedMethod,
      });

      const txDocId = await submitAddMoneyDeposit({
        userId: user.uid,
        userEmail: user.phone || user.email || '',
        amountBdt: amt,
        method: selectedMethod,
        receiverNumber: activeDetails.number,
        senderNumber,
        transactionId: cleanTx,
        receiptDataUrl,
        countryCode,
        displayCurrency: currencyCode,
      });

      setSuccessMsg(
        lang === 'bn'
          ? `পেমেন্ট অনুরোধ (${txDocId}) জমা হয়েছে! অ্যাডমিন যাচাইয়ের পর ওয়ালেটে ${formatBdt(amt)} যোগ হবে।`
          : `Payment submitted (${txDocId}) for Verification Pending. ${formatBdt(amt)} credits after admin review.`
      );
      setTxId('');
      setReceiptDataUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="dh-card rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[#FF9000] dark:text-[#FFAA24] text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {countryInfo.flag} {countryInfo.nameEn} ·{' '}
              {lang === 'bn' ? 'যাচাইকৃত পেমেন্ট চ্যানেল' : 'Verified Payment Channels'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            {countryCode === 'BD'
              ? lang === 'bn'
                ? 'দ্রুত ও নিরাপদ পেমেন্ট মাধ্যম (bKash · Nagad · Rocket)'
                : 'Verified Local Payment Channels (bKash · Nagad · Rocket)'
              : lang === 'bn'
                ? `${countryInfo.nameBn}-এর জন্য অনুমোদিত পেমেন্ট মাধ্যম`
                : `Available Payment Methods for ${countryInfo.nameEn}`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#AAB4C5]">
            {lang === 'bn'
              ? 'যেকোনো সক্রিয় মাধ্যম নির্বাচন করে নির্ধারিত নম্বরে পাঠান এবং TxID ও স্ক্রিনশট জমা দিন।'
              : 'Select an enabled payment channel below, send the exact amount, and submit your reference ID.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateAddMoney}
          className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold shadow-xs hover:opacity-95 transition-opacity flex items-center gap-1.5 self-start sm:self-auto shrink-0 cursor-pointer"
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>+ {t(lang, 'navAddMoney')}</span>
        </button>
      </div>

      <PaymentMethodCardsGrid
        settings={settings}
        paymentMethods={paymentMethods}
        countryCode={countryCode}
        lang={lang}
        selectedMethod={selectedMethod}
        onSelect={(m) => {
          setSelectedMethod(m);
          setError('');
          setSuccessMsg('');
        }}
      />

      {enabledMethods.length > 0 && (
        <form
          onSubmit={handleQuickPaymentSubmit}
          className="rounded-xl border border-slate-200 dark:border-[#263752] bg-slate-50/70 dark:bg-[#06142F]/70 p-4 sm:p-5 space-y-4 transition-all"
        >
          <SelectedPaymentInstructionCard
            method={selectedMethod}
            settings={settings}
            paymentMethods={paymentMethods}
            amountBdt={numericAmount}
            lang={lang}
            copied={copied}
            onCopy={handleCopy}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                {lang === 'bn' ? 'পরিশোধের পরিমাণ (BDT ৳) *' : 'Amount (Base BDT ৳) *'}
              </label>
              <input
                type="number"
                min={10}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-slate-200 dark:border-[#263752] text-sm font-bold font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#FF9000]"
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {[100, 200, 500, 1000, 2000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono-num transition-colors cursor-pointer ${
                      Number(amount) === preset
                        ? 'bg-[#FF9000] text-white'
                        : 'bg-slate-200/70 dark:bg-[#0B1933] text-slate-700 dark:text-slate-300 hover:text-[#FF9000]'
                    }`}
                  >
                    {formatBdt(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                {t(lang, 'senderNumberLabel')}
              </label>
              <input
                type="tel"
                required
                value={senderNumber}
                onChange={(e) => setSenderNumber(e.target.value)}
                placeholder={countryInfo.dialCode === '+880' ? '01XXXXXXXXX' : `${countryInfo.dialCode}...`}
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-slate-200 dark:border-[#263752] text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#FF9000]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                {t(lang, 'txIdLabel')}
              </label>
              <input
                type="text"
                required
                value={txId}
                onChange={(e) => setTxId(e.target.value.toUpperCase())}
                placeholder="TXN9B72K..."
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-slate-200 dark:border-[#263752] text-sm font-mono-num uppercase text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#FF9000]"
              />
            </div>
          </div>

          <ReceiptScreenshotUploadBox
            receiptDataUrl={receiptDataUrl}
            lang={lang}
            onFileChange={handleScreenshotChange}
            onClear={() => setReceiptDataUrl('')}
          />

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FF9000] shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'প্রতিটি লেনদেন অ্যাডমিন যাচাই করার পর ওয়ালেট ব্যালেন্সে যোগ হয়।'
                  : 'Payments enter Verification Pending & credit upon admin approval.'}
              </span>
            </p>
            <button
              type="submit"
              disabled={submitting || profile?.status === 'suspended'}
              className="px-5 py-2.5 rounded-xl dh-accent-gradient text-white font-bold text-xs sm:text-sm shadow-sm hover:opacity-95 disabled:opacity-60 transition-all shrink-0 cursor-pointer"
            >
              {submitting
                ? '...'
                : !user
                  ? lang === 'bn'
                    ? 'সাইন ইন করে পেমেন্ট জমা দিন'
                    : 'Sign In to Submit Payment'
                  : `${t(lang, 'submitPayment')} (${activeDetails.pmRow?.name || activeDetails.brand.nameEn}) · ${formatBdt(numericAmount)}`}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
