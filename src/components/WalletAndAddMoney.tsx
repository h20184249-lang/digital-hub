import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Coins,
  CreditCard,
  Film,
  Gift,
  Globe2,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import {
  AdRewardTransaction,
  AppRoute,
  AuthUser,
  Language,
  PaymentMethod,
  PaymentMethodConfig,
  SiteSettings,
  UserProfile,
  WalletAccount,
  WalletTransaction,
  WithdrawalRequest,
  WithdrawalStatus,
} from '../types/marketplace';
import { t } from '../lib/i18n';
import {
  compressImageToDataUrl,
  formatDateShort,
  submitAddMoneyDeposit,
  submitWithdrawalRequest,
  validateTransactionIdServer,
} from '../lib/firestoreService';
import { useGlobalPreferences } from '../lib/currencyContext';
import { PaymentProviderLogo } from './BrandLogos';
import {
  getEnabledPaymentMethods,
  getPaymentMethodDetails,
  isPaymentMethodAllowedInCountry,
  PaymentMethodCardsGrid,
  ReceiptScreenshotUploadBox,
  SelectedPaymentInstructionCard,
} from './PremiumPaymentSection';

interface WalletAndAddMoneyProps {
  initialTab: 'wallet' | 'add-money' | 'withdraw';
  lang: Language;
  user: AuthUser | null;
  profile: UserProfile | null;
  wallet: WalletAccount | null;
  walletTxs: WalletTransaction[];
  adRewardTransactions?: AdRewardTransaction[];
  withdrawals?: WithdrawalRequest[];
  paymentMethods?: PaymentMethodConfig[];
  settings: SiteSettings;
  onNavigate?: (r: AppRoute) => void;
  onOpenAuth: () => void;
}

const FALLBACK_WITHDRAW_METHODS: PaymentMethodConfig[] = [
  {
    id: 'pm_bkash',
    code: 'bkash',
    name: 'bKash',
    type: 'mobile_banking',
    accountNumber: '',
    accountName: 'Personal',
    instructionsBn: 'আপনার ব্যক্তিগত ১১ ডিজিটের বিকাশ নম্বর দিন।',
    instructionsEn: 'Enter your personal 11-digit bKash number.',
    requirementsBn: '১১ ডিজিট বিকাশ নম্বর',
    requirementsEn: '11-digit bKash number',
    minAmount: 50,
    maxAmount: 50000,
    supportsDeposit: true,
    supportsWithdrawal: true,
    supportedCountries: ['BD'],
    currencyCode: 'BDT',
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'pm_nagad',
    code: 'nagad',
    name: 'Nagad',
    type: 'mobile_banking',
    accountNumber: '',
    accountName: 'Personal',
    instructionsBn: 'আপনার ব্যক্তিগত ১১ ডিজিটের নগদ নম্বর দিন।',
    instructionsEn: 'Enter your personal 11-digit Nagad number.',
    requirementsBn: '১১ ডিজিট নগদ নম্বর',
    requirementsEn: '11-digit Nagad number',
    minAmount: 50,
    maxAmount: 50000,
    supportsDeposit: true,
    supportsWithdrawal: true,
    supportedCountries: ['BD'],
    currencyCode: 'BDT',
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'pm_rocket',
    code: 'rocket',
    name: 'Rocket',
    type: 'mobile_banking',
    accountNumber: '',
    accountName: 'Personal',
    instructionsBn: 'আপনার ব্যক্তিগত রকেট নম্বর দিন।',
    instructionsEn: 'Enter your personal Rocket number.',
    requirementsBn: 'রকেট নম্বর',
    requirementsEn: 'Rocket number',
    minAmount: 50,
    maxAmount: 50000,
    supportsDeposit: true,
    supportsWithdrawal: true,
    supportedCountries: ['BD'],
    currencyCode: 'BDT',
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'pm_bank',
    code: 'bank_transfer',
    name: 'Bank Transfer',
    type: 'bank_transfer',
    accountNumber: '',
    accountName: 'Bank Account',
    instructionsBn: 'ব্যাংকের নাম, শাখা, অ্যাকাউন্ট নম্বর ও অ্যাকাউন্টধারীর নাম দিন।',
    instructionsEn: 'Enter Bank Name, Branch, Account Number, and Account Holder Name.',
    requirementsBn: 'ব্যাংক ও অ্যাকাউন্ট নম্বর',
    requirementsEn: 'Bank Name, Account Number & Holder Name',
    minAmount: 500,
    maxAmount: 200000,
    supportsDeposit: false,
    supportsWithdrawal: true,
    supportedCountries: ['BD', 'ALL'],
    currencyCode: 'BDT',
    enabled: true,
    sortOrder: 4,
  },
];

function getWithdrawalBadgeStyle(status: WithdrawalStatus): string {
  switch (status) {
    case 'Paid':
      return 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-300';
    case 'Approved':
      return 'bg-[#FF9000]/15 text-[#FF9000] dark:text-[#FFAA24]';
    case 'Processing':
      return 'bg-amber-500/15 text-amber-600 dark:text-[#FFAA24]';
    case 'Rejected':
      return 'bg-rose-500/15 text-rose-600 dark:text-red-300';
    default:
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-300';
  }
}

const EMPTY_AD_REWARD_TXS: AdRewardTransaction[] = [];
const EMPTY_WITHDRAWALS: WithdrawalRequest[] = [];
const EMPTY_PAYMENT_METHODS: PaymentMethodConfig[] = [];

export function WalletAndAddMoney({
  initialTab,
  lang,
  user,
  profile,
  wallet,
  walletTxs,
  adRewardTransactions = EMPTY_AD_REWARD_TXS,
  withdrawals = EMPTY_WITHDRAWALS,
  paymentMethods = EMPTY_PAYMENT_METHODS,
  settings,
  onNavigate,
  onOpenAuth,
}: WalletAndAddMoneyProps) {
  const { countryCode, countryInfo, currencyCode, formatBdt, formatAmount } = useGlobalPreferences();
  const [tab, setTab] = useState<'wallet' | 'add-money' | 'withdraw'>(initialTab);
  const [amount, setAmount] = useState('500');
  const [method, setMethod] = useState<PaymentMethod>('bkash');
  const [senderNumber, setSenderNumber] = useState('');
  const [txId, setTxId] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');

  const enabledDepositMethods = useMemo(
    () => getEnabledPaymentMethods(settings, paymentMethods, countryCode),
    [settings, paymentMethods, countryCode]
  );

  const withdrawalMethods = useMemo(() => {
    const source = paymentMethods.length > 0 ? paymentMethods : FALLBACK_WITHDRAW_METHODS;
    return source.filter(
      (pm) =>
        pm.enabled &&
        pm.supportsWithdrawal &&
        isPaymentMethodAllowedInCountry(pm, countryCode, pm.code === 'bank_transfer' ? ['BD', 'ALL'] : ['BD'])
    );
  }, [paymentMethods, countryCode]);

  const [withdrawAmount, setWithdrawAmount] = useState('100');
  const [withdrawMethod, setWithdrawMethod] = useState<string>('bkash');
  const [withdrawAccount, setWithdrawAccount] = useState(profile?.phone || user?.phone || '');
  const [accountHolderName, setAccountHolderName] = useState(
    profile?.displayName || user?.displayName || ''
  );
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (enabledDepositMethods.length > 0 && !enabledDepositMethods.includes(method)) {
      const next = enabledDepositMethods[0];
      if (next !== method) setMethod(next);
    }
  }, [enabledDepositMethods, method]);

  useEffect(() => {
    if (withdrawalMethods.length > 0 && !withdrawalMethods.some((m) => m.code === withdrawMethod)) {
      const next = withdrawalMethods[0].code;
      if (next !== withdrawMethod) setWithdrawMethod(next);
    }
  }, [withdrawalMethods, withdrawMethod]);

  const selectedWithdrawPm = useMemo(
    () => withdrawalMethods.find((m) => m.code === withdrawMethod) || withdrawalMethods[0],
    [withdrawalMethods, withdrawMethod]
  );

  const effectiveMinWithdraw = Math.max(
    Number(settings.minWithdrawalBdt ?? 50) || 50,
    Number(selectedWithdrawPm?.minAmount ?? 50) || 50
  );
  const effectiveMaxWithdraw = Math.max(
    effectiveMinWithdraw,
    Number(selectedWithdrawPm?.maxAmount ?? 100000) || 100000
  );

  if (!user) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4">
        <div className="dh-card rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#FF9000]/15 text-[#FF9000] flex items-center justify-center mx-auto">
            <Wallet className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-[#FFFFFF]">
            {t(lang, 'loginRequiredTitle')}
          </h2>
          <p className="text-sm text-slate-500 dark:text-[#AAB4C5]">{t(lang, 'loginRequiredDesc')}</p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-2.5 rounded-xl dh-accent-gradient text-white font-bold text-sm"
          >
            {t(lang, 'signIn')}
          </button>
        </div>
      </div>
    );
  }

  const { number: receiverNumber } = getPaymentMethodDetails(method, settings, paymentMethods);

  const handleCopy = () => {
    navigator.clipboard.writeText(receiverNumber).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleReceipt = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageToDataUrl(file);
      setReceiptDataUrl(url);
    } catch {
      setError('Could not process receipt image');
    }
  };

  const handleDepositSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (enabledDepositMethods.length === 0 || !enabledDepositMethods.includes(method)) {
      setError(t(lang, 'noCountryMethodsNotice'));
      return;
    }

    const numericAmount = Math.round(Number(amount));
    if (!Number.isFinite(numericAmount) || numericAmount < 10) {
      setError(lang === 'bn' ? 'ন্যূনতম ১০ টাকা অ্যাড মানি করুন।' : 'Minimum deposit is ৳10.');
      return;
    }

    setSubmitting(true);
    try {
      const cleanTx = await validateTransactionIdServer({
        transactionId: txId,
        senderNumber,
        method,
      });

      const txDocId = await submitAddMoneyDeposit({
        userId: user.uid,
        userEmail: user.phone || user.email || '',
        amountBdt: numericAmount,
        method,
        receiverNumber,
        senderNumber,
        transactionId: cleanTx,
        receiptDataUrl,
        countryCode,
        displayCurrency: currencyCode,
      });

      setSuccessMsg(
        lang === 'bn'
          ? `অ্যাড মানি অনুরোধ (${txDocId}) জমা হয়েছে। অ্যাডমিন যাচাই করার পর ওয়ালেটে ব্যালেন্স যোগ হবে।`
          : `Add Money request (${txDocId}) submitted as Verification Pending. Balance updates after admin verification.`
      );
      setTxId('');
      setReceiptDataUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit deposit');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (settings.withdrawalsEnabled === false) {
      setError(
        lang === 'bn'
          ? 'উইথড্রয়াল সিস্টেম বর্তমানে সাময়িকভাবে বন্ধ আছে।'
          : 'Withdrawals are currently paused by the administrator.'
      );
      return;
    }
    if (withdrawalMethods.length === 0) {
      setError(t(lang, 'noCountryMethodsNotice'));
      return;
    }
    if (profile?.status === 'suspended') {
      setError(lang === 'bn' ? 'আপনার অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে।' : 'Your account is suspended.');
      return;
    }
    if (!wallet) {
      setError('Wallet is still syncing.');
      return;
    }

    const numericAmount = Math.round(Number(withdrawAmount));
    if (!Number.isFinite(numericAmount) || numericAmount < effectiveMinWithdraw) {
      setError(
        lang === 'bn'
          ? `এই মাধ্যমে ন্যূনতম উইথড্রয়াল পরিমাণ ৳${effectiveMinWithdraw}।`
          : `Minimum withdrawal amount for ${selectedWithdrawPm?.name || withdrawMethod} is ৳${effectiveMinWithdraw}.`
      );
      return;
    }
    if (numericAmount > effectiveMaxWithdraw) {
      setError(
        lang === 'bn'
          ? `এই মাধ্যমে সর্বোচ্চ উইথড্রয়াল পরিমাণ ৳${effectiveMaxWithdraw}।`
          : `Maximum withdrawal amount is ৳${effectiveMaxWithdraw}.`
      );
      return;
    }
    if (numericAmount > wallet.availableBalanceBdt) {
      setError(lang === 'bn' ? 'আপনার ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই।' : 'Insufficient available wallet balance.');
      return;
    }

    setSubmitting(true);
    try {
      const wId = await submitWithdrawalRequest({
        userId: user.uid,
        userEmail: user.phone || user.email || '',
        wallet,
        method: withdrawMethod,
        accountNumber: withdrawAccount,
        accountHolderName:
          selectedWithdrawPm?.type === 'bank_transfer' || selectedWithdrawPm?.type === 'custom'
            ? accountHolderName
            : '',
        amountBdt: numericAmount,
      });
      setSuccessMsg(
        lang === 'bn'
          ? `উইথড্রয়াল অনুরোধ (${wId}) জমা হয়েছে। অ্যাডমিন পেমেন্ট পাঠালে স্ট্যাটাস আপডেট হবে।`
          : `Withdrawal request (${wId}) submitted as Pending payout.`
      );
      setWithdrawAmount(String(effectiveMinWithdraw));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit withdrawal');
    } finally {
      setSubmitting(false);
    }
  };

  const promoCredits = Math.max(profile?.promotionalCredits || 0, wallet?.promotionalCreditsBdt || 0);
  const availBalance = wallet?.availableBalanceBdt || 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-[#FFFFFF]">
            {tab === 'add-money'
              ? t(lang, 'navAddMoney')
              : tab === 'withdraw'
                ? lang === 'bn'
                  ? 'ওয়ালেট উইথড্র'
                  : 'Withdraw Funds'
                : t(lang, 'navWallet')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#AAB4C5]">
            {countryInfo.flag} {countryInfo.nameEn} ({currencyCode}) ·{' '}
            {lang === 'bn'
              ? 'ভেরিফায়েড ম্যানুয়াল ডিপোজিট, উইথড্রয়াল এবং স্বচ্ছ ওয়ালেট লেনদেন ইতিহাস'
              : 'Verified manual deposits, withdrawals, and transparent transaction ledger'}
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-xl bg-white dark:bg-[#192943] border border-slate-200 dark:border-[#263752] gap-1">
          <button
            type="button"
            onClick={() => {
              setTab('wallet');
              setError('');
              setSuccessMsg('');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'wallet'
                ? 'dh-accent-gradient text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#0B1933]'
            }`}
          >
            {t(lang, 'navWallet')}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('add-money');
              setError('');
              setSuccessMsg('');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'add-money'
                ? 'dh-accent-gradient text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#0B1933]'
            }`}
          >
            + {t(lang, 'navAddMoney')}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('withdraw');
              setError('');
              setSuccessMsg('');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'withdraw'
                ? 'dh-accent-gradient text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#0B1933]'
            }`}
          >
            {lang === 'bn' ? 'উইথড্র করুন' : 'Withdraw'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="dh-card rounded-2xl p-4 bg-gradient-to-br from-[#E67E00] via-[#FF9000] to-[#FFAA24] text-white border-none">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-white/90">{t(lang, 'walletBalanceLabel')}</span>
            <Wallet className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold font-mono-num">{formatBdt(availBalance)}</p>
          <p className="text-[11px] text-white/85 mt-1">
            {currencyCode !== 'BDT' ? `৳${availBalance.toFixed(2)} · ` : ''}
            {lang === 'bn' ? 'অ্যাডমিন-যাচাইকৃত ব্যালেন্স' : 'Verified spendable balance'}
          </p>
        </div>

        <div className="dh-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-[#AAB4C5]">
              {t(lang, 'promoCreditsLabel')}
            </span>
            <Gift className="w-4 h-4 text-[#FF9000]" />
          </div>
          <p className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-[#FFFFFF]">
            {formatBdt(promoCredits)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5] mt-1">
            {lang === 'bn' ? 'রেফারেল ও বোনাস ক্রেডিট (পৃথক)' : 'Separate referral/bonus credits'}
          </p>
        </div>

        <div className="dh-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-[#AAB4C5]">
              {lang === 'bn' ? 'মোট অ্যাড মানি' : 'Total Added'}
            </span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-extrabold font-mono-num text-emerald-500">
            {formatBdt(wallet?.totalAddedBdt || 0)}
          </p>
        </div>

        <div className="dh-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-[#AAB4C5]">
              {lang === 'bn' ? 'মোট ব্যয়' : 'Total Spent'}
            </span>
            <ArrowUpRight className="w-4 h-4 text-slate-700 dark:text-slate-200" />
          </div>
          <p className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-[#FFFFFF]">
            {formatBdt(wallet?.totalSpentBdt || 0)}
          </p>
        </div>
      </div>

      <div className="dh-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#192943] text-white border-[#263752]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-[#FF9000]/15 border border-[#FF9000]/35 text-[#FFAA24] flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-[#AAB4C5] font-semibold">
              {lang === 'bn' ? 'ওয়াচ ও আর্ন কয়েন ব্যালেন্স' : 'Watch & Earn Coins Balance'}
            </p>
            <p className="text-lg font-extrabold font-mono-num text-[#FFAA24]">
              {wallet?.coinsAvailable ?? 0} {lang === 'bn' ? 'কয়েন' : 'Coins'}{' '}
              <span className="text-xs font-normal text-[#AAB4C5]">
                (≈ {formatBdt((wallet?.coinsAvailable ?? 0) / Math.max(1, settings.watchEarnCoinsPerBdt ?? 10))})
              </span>
            </p>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('watch-earn')}
            className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-auto cursor-pointer hover:opacity-95"
          >
            <Film className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'বিজ্ঞাপন দেখে কয়েন আয় / রিডিম' : 'Watch Ads & Redeem Coins'}</span>
          </button>
        )}
      </div>

      {tab === 'add-money' ? (
        <div className="dh-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <PlusCircle className="w-5 h-5 text-[#FF9000]" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#FFFFFF]">
              {lang === 'bn' ? 'ম্যানুয়াল অ্যাড মানি (Send Money)' : 'Add Money via Verified Channel'}
            </h2>
          </div>

          <form onSubmit={handleDepositSubmit} className="space-y-4">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                  {lang === 'bn' ? 'পরিমাণ (Base BDT ৳)' : 'Amount (Base BDT ৳)'}
                </label>
                <input
                  type="number"
                  min={10}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-slate-200 dark:border-[#263752] text-base font-bold font-mono-num text-slate-900 dark:text-[#FFFFFF] focus:outline-none focus:border-[#FF9000]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[200, 500, 1000, 2000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(String(preset))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono-num transition-colors ${
                        Number(amount) === preset
                          ? 'bg-[#FF9000] text-white'
                          : 'bg-slate-100 dark:bg-[#0B1933] text-slate-700 dark:text-slate-300 hover:text-[#FF9000]'
                      }`}
                    >
                      {formatBdt(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                  {t(lang, 'selectPaymentMethod')} ({countryInfo.flag} {countryInfo.nameEn})
                </label>
                <PaymentMethodCardsGrid
                  settings={settings}
                  paymentMethods={paymentMethods}
                  countryCode={countryCode}
                  lang={lang}
                  selectedMethod={method}
                  onSelect={(m) => {
                    setMethod(m);
                    setError('');
                    setSuccessMsg('');
                  }}
                />
              </div>
            </div>

            {enabledDepositMethods.length > 0 && (
              <>
                <SelectedPaymentInstructionCard
                  method={method}
                  settings={settings}
                  paymentMethods={paymentMethods}
                  amountBdt={Math.max(10, Math.round(Number(amount) || 0))}
                  lang={lang}
                  copied={copied}
                  onCopy={handleCopy}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                      {t(lang, 'senderNumberLabel')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={senderNumber}
                      onChange={(e) => setSenderNumber(e.target.value)}
                      placeholder={countryInfo.dialCode === '+880' ? '01XXXXXXXXX' : `${countryInfo.dialCode}...`}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-slate-200 dark:border-[#263752] text-sm font-mono-num text-slate-900 dark:text-[#FFFFFF] focus:outline-none focus:border-[#FF9000]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                      {t(lang, 'txIdLabel')}
                    </label>
                    <input
                      type="text"
                      required
                      value={txId}
                      onChange={(e) => setTxId(e.target.value.toUpperCase())}
                      placeholder="TXN7K21..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-slate-200 dark:border-[#263752] text-sm font-mono-num uppercase text-slate-900 dark:text-[#FFFFFF] focus:outline-none focus:border-[#FF9000]"
                    />
                  </div>
                </div>

                <ReceiptScreenshotUploadBox
                  receiptDataUrl={receiptDataUrl}
                  lang={lang}
                  onFileChange={handleReceipt}
                  onClear={() => setReceiptDataUrl('')}
                />

                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    {lang === 'bn'
                      ? 'অ্যাড মানি জমা দেওয়ার পর অবস্থা "Verification Pending" থাকবে। অ্যাডমিন প্রকৃত লেনদেন যাচাই করার পর ওয়ালেট ব্যালেন্স আপডেট হবে।'
                      : 'Submitted deposits enter "Verification Pending". Your wallet balance updates only after an administrator verifies the real transaction.'}
                  </span>
                </div>
              </>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-rose-600 dark:text-red-300 text-xs font-semibold">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || profile?.status === 'suspended' || enabledDepositMethods.length === 0}
              className="w-full py-3 rounded-xl dh-accent-gradient text-white font-bold text-sm shadow-md hover:opacity-95 disabled:opacity-60"
            >
              {submitting
                ? '...'
                : `${lang === 'bn' ? 'অ্যাড মানি অনুরোধ জমা দিন' : 'Submit Add Money Request'} · ${formatBdt(
                    Number(amount) || 0
                  )}`}
            </button>
          </form>
        </div>
      ) : tab === 'withdraw' ? (
        <div className="space-y-5">
          <div className="dh-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <ArrowUpRight className="w-5 h-5 text-[#FF9000]" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-[#FFFFFF]">
                  {lang === 'bn' ? 'ব্যালেন্স উইথড্রয়াল অনুরোধ' : 'Request Wallet Withdrawal'}
                </h2>
              </div>
              <span className="text-xs font-bold font-mono-num text-[#FF9000]">
                {lang === 'bn' ? 'উপলব্ধ ব্যালেন্স:' : 'Available:'} {formatBdt(availBalance)}
              </span>
            </div>

            {settings.withdrawalsEnabled === false ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                {lang === 'bn'
                  ? 'উইথড্রয়াল সিস্টেম বর্তমানে অ্যাডমিন কর্তৃক সাময়িকভাবে বন্ধ রাখা হয়েছে।'
                  : 'Withdrawals are temporarily paused by the administrator.'}
              </div>
            ) : withdrawalMethods.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FFF7EE] dark:bg-[#0B1933] border border-[#FF9000]/35 dark:border-[#263752] text-slate-700 dark:text-slate-300 text-xs font-medium flex items-center gap-2.5">
                <Globe2 className="w-4 h-4 text-[#FF9000] shrink-0" />
                <span>{t(lang, 'noCountryMethodsNotice')}</span>
              </div>
            ) : (
              <form onSubmit={handleWithdrawSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                    {lang === 'bn' ? 'পেমেন্ট মাধ্যম নির্বাচন করুন' : 'Select Payout Method'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                    {withdrawalMethods.map((pm) => {
                      const isBrand = pm.code === 'bkash' || pm.code === 'nagad' || pm.code === 'rocket';
                      const active = withdrawMethod === pm.code;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => {
                            setWithdrawMethod(pm.code);
                            setError('');
                          }}
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                            active
                              ? 'border-[#FF9000] bg-[#FFF7EE]/70 dark:bg-[#0B1933] ring-1 ring-[#FF9000]/40'
                              : 'border-slate-200 dark:border-[#263752] bg-white dark:bg-[#06142F] hover:border-[#FF9000]/50'
                          }`}
                        >
                          {isBrand ? (
                            <PaymentProviderLogo method={pm.code as PaymentMethod} settings={settings} />
                          ) : (
                            <div className="flex items-center gap-2">
                              {pm.type === 'bank_transfer' ? (
                                <Building2 className="w-5 h-5 text-[#FF9000] shrink-0" />
                              ) : (
                                <CreditCard className="w-5 h-5 text-[#FF9000] shrink-0" />
                              )}
                              <span className="text-xs font-extrabold text-slate-900 dark:text-[#FFFFFF] truncate">
                                {pm.name}
                              </span>
                            </div>
                          )}
                          <span className="text-[11px] font-mono-num text-slate-500 dark:text-[#AAB4C5]">
                            Min {formatBdt(Math.max(Number(settings.minWithdrawalBdt ?? 50), pm.minAmount))} · Max{' '}
                            {formatBdt(pm.maxAmount)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedWithdrawPm && (selectedWithdrawPm.instructionsBn || selectedWithdrawPm.instructionsEn) && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1933] border border-slate-200 dark:border-[#263752] text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p className="font-bold text-slate-900 dark:text-[#FFFFFF]">{selectedWithdrawPm.name}</p>
                    <p>
                      {lang === 'bn'
                        ? selectedWithdrawPm.instructionsBn || selectedWithdrawPm.instructionsEn
                        : selectedWithdrawPm.instructionsEn || selectedWithdrawPm.instructionsBn}
                    </p>
                    {(selectedWithdrawPm.requirementsBn || selectedWithdrawPm.requirementsEn) && (
                      <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5]">
                        {lang === 'bn' ? 'প্রয়োজনীয় তথ্য:' : 'Required:'}{' '}
                        {lang === 'bn'
                          ? selectedWithdrawPm.requirementsBn || selectedWithdrawPm.requirementsEn
                          : selectedWithdrawPm.requirementsEn || selectedWithdrawPm.requirementsBn}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      {lang === 'bn'
                        ? `উইথড্রয়াল পরিমাণ (৳${effectiveMinWithdraw} – ৳${effectiveMaxWithdraw})`
                        : `Withdrawal Amount (৳${effectiveMinWithdraw} – ৳${effectiveMaxWithdraw})`}
                    </label>
                    <input
                      type="number"
                      min={effectiveMinWithdraw}
                      max={Math.min(
                        effectiveMaxWithdraw,
                        Math.max(effectiveMinWithdraw, Math.floor(availBalance))
                      )}
                      required
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-slate-200 dark:border-[#263752] text-base font-bold font-mono-num text-slate-900 dark:text-[#FFFFFF] focus:outline-none focus:border-[#FF9000]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                      {selectedWithdrawPm?.type === 'bank_transfer'
                        ? lang === 'bn'
                          ? 'ব্যাংক অ্যাকাউন্ট নম্বর ও শাখা'
                          : 'Bank Account Number & Branch'
                        : lang === 'bn'
                          ? `আপনার ${selectedWithdrawPm?.name || withdrawMethod.toUpperCase()} অ্যাকাউন্ট / নম্বর`
                          : `Your ${selectedWithdrawPm?.name || withdrawMethod.toUpperCase()} Account / Number`}
                    </label>
                    <input
                      type="text"
                      required
                      value={withdrawAccount}
                      onChange={(e) => setWithdrawAccount(e.target.value)}
                      placeholder={
                        selectedWithdrawPm?.type === 'bank_transfer'
                          ? 'Bank / IBAN / Account Number'
                          : countryInfo.dialCode === '+880'
                            ? '01XXXXXXXXX'
                            : `${countryInfo.dialCode}...`
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-slate-200 dark:border-[#263752] text-sm font-mono-num text-slate-900 dark:text-[#FFFFFF] focus:outline-none focus:border-[#FF9000]"
                    />
                  </div>
                </div>

                {(selectedWithdrawPm?.type === 'bank_transfer' || selectedWithdrawPm?.type === 'custom') && (
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                      {lang === 'bn' ? 'অ্যাকাউন্টধারীর পূর্ণ নাম' : 'Account Holder Name'}
                    </label>
                    <input
                      type="text"
                      required
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder={lang === 'bn' ? 'ব্যাংক/অ্যাকাউন্টের নাম লিখুন' : 'Full name on account'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-slate-200 dark:border-[#263752] text-sm text-slate-900 dark:text-[#FFFFFF] focus:outline-none focus:border-[#FF9000]"
                    />
                  </div>
                )}

                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    {lang === 'bn'
                      ? 'উইথড্রয়াল জমা দেওয়ার সাথে সাথে অর্থ পেন্ডিং অবস্থায় সংরক্ষিত হবে। অ্যাডমিন বাতিল করলে সম্পূর্ণ অর্থ স্বয়ংক্রিয়ভাবে ওয়ালেটে ফেরত আসবে।'
                      : 'Requested funds are placed into Pending payout immediately. If rejected by the administrator, the full amount is refunded automatically.'}
                  </span>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-rose-600 dark:text-red-300 text-xs font-semibold">
                    {error}
                  </div>
                )}
                {successMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || profile?.status === 'suspended' || availBalance < effectiveMinWithdraw}
                  className="w-full py-3 rounded-xl dh-accent-gradient text-white font-bold text-sm shadow-md hover:opacity-95 disabled:opacity-60"
                >
                  {submitting
                    ? '...'
                    : `${lang === 'bn' ? 'উইথড্রয়াল অনুরোধ পাঠান' : 'Submit Withdrawal Request'} · ${formatBdt(
                        Number(withdrawAmount) || 0
                      )}`}
                </button>
              </form>
            )}
          </div>

          <div className="dh-card rounded-2xl p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-[#FFFFFF] mb-3">
              {lang === 'bn' ? 'উইথড্রয়াল ইতিহাস' : 'Withdrawal History'} ({withdrawals.length})
            </h3>
            {withdrawals.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#AAB4C5] py-6 text-center">
                {lang === 'bn' ? 'এখনো কোনো উইথড্রয়াল অনুরোধ নেই।' : 'No withdrawal requests yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1933] border border-slate-200 dark:border-[#263752] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-900 dark:text-[#FFFFFF]">
                        {w.methodName || w.method.toUpperCase()} · <span className="font-mono-num">{w.accountNumber}</span>
                        {w.accountHolderName ? ` (${w.accountHolderName})` : ''}
                      </p>
                      <p className="text-slate-500 dark:text-[#AAB4C5] font-mono-num">
                        ID: {w.id} · {formatDateShort(w.createdAt, lang)}
                        {w.payoutReference ? ` · Ref: ${w.payoutReference}` : ''}
                        {w.paidAt ? ` · Paid: ${formatDateShort(w.paidAt, lang)}` : ''}
                      </p>
                      {w.adminNote && <p className="text-slate-600 dark:text-slate-300">Note: {w.adminNote}</p>}
                      {w.rejectionReason && (
                        <p className="text-rose-500 dark:text-red-400 font-semibold">{w.rejectionReason}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="text-sm font-extrabold font-mono-num text-slate-900 dark:text-[#FFFFFF]">
                        {formatBdt(w.amountBdt)}
                      </span>
                      <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${getWithdrawalBadgeStyle(w.status)}`}>
                        {w.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="dh-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#FFFFFF]">
              {lang === 'bn' ? 'ওয়ালেট লেনদেনের ইতিহাস' : 'Wallet Transaction Ledger'}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('withdraw')}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0B1933] border border-slate-200 dark:border-[#263752] text-slate-900 dark:text-[#FFFFFF] text-xs font-bold hover:border-[#FF9000]"
              >
                {lang === 'bn' ? 'উইথড্র' : 'Withdraw'}
              </button>
              <button
                type="button"
                onClick={() => setTab('add-money')}
                className="px-3.5 py-1.5 rounded-xl dh-accent-gradient text-white text-xs font-bold"
              >
                + {t(lang, 'navAddMoney')}
              </button>
            </div>
          </div>

          {walletTxs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#AAB4C5] py-8 text-center">
              {lang === 'bn' ? 'এখনো কোনো ওয়ালেট লেনদেন নেই।' : 'No wallet transactions yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {walletTxs.map((tx) => {
                const isDebit =
                  tx.type === 'purchase' ||
                  tx.type === 'withdrawal' ||
                  (tx.type === 'admin_adjustment' &&
                    ((typeof tx.signedDeltaBdt === 'number' && tx.signedDeltaBdt < 0) ||
                      tx.note?.startsWith('[DEDUCT]')));
                const labelMap: Record<WalletTransaction['type'], { bn: string; en: string }> = {
                  deposit: { bn: 'অ্যাড মানি', en: 'Deposit' },
                  purchase: { bn: 'অর্ডার পেমেন্ট', en: 'Order Payment' },
                  cashback: { bn: 'ক্যাশব্যাক বোনাস', en: 'Order Cashback' },
                  referral: { bn: 'রেফারেল কমিশন', en: 'Referral Commission' },
                  rewarded_ad: { bn: 'রিওয়ার্ডেড অ্যাড', en: 'Rewarded Ad Payout' },
                  watch_earn_coin_redeem: { bn: 'অ্যাড কয়েন কনভার্সন', en: 'Watch & Earn Coin Redeem' },
                  withdrawal: { bn: 'উইথড্রয়াল', en: 'Withdrawal' },
                  withdrawal_refund: { bn: 'উইথড্রয়াল রিফান্ড', en: 'Withdrawal Refund' },
                  promo_credit: { bn: 'প্রমো ক্রেডিট', en: 'Promo Credit' },
                  refund: { bn: 'রিফান্ড', en: 'Refund' },
                  admin_adjustment: { bn: 'অ্যাডমিন সমন্বয়', en: 'Admin Adjustment' },
                };
                const lbl = labelMap[tx.type] || { bn: tx.type, en: tx.type };
                const formattedTxAmt =
                  tx.displayCurrency && typeof tx.displayAmount === 'number'
                    ? formatAmount(tx.displayAmount, tx.displayCurrency)
                    : formatBdt(tx.amountBdt);
                return (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1933] border border-slate-200 dark:border-[#263752] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase text-slate-900 dark:text-[#FFFFFF]">
                          {lang === 'bn' ? lbl.bn : lbl.en}
                        </span>
                        <span className="text-[11px] font-mono-num text-slate-500 dark:text-[#AAB4C5]">
                          {tx.transactionId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#AAB4C5] mt-0.5">
                        {String(tx.method || '').toUpperCase()} · {formatDateShort(tx.createdAt, lang)}
                        {tx.note ? ` · ${tx.note}` : ''}
                        {tx.rejectionReason ? ` · ${tx.rejectionReason}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <span
                        className={`text-sm font-extrabold font-mono-num ${
                          isDebit ? 'text-slate-900 dark:text-[#FFFFFF]' : 'text-emerald-500'
                        }`}
                      >
                        {isDebit ? '-' : '+'}
                        {formattedTxAmt}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          tx.status === 'Approved'
                            ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-300'
                            : tx.status === 'Rejected'
                              ? 'bg-rose-500/15 text-rose-500 dark:text-red-300'
                              : 'bg-amber-500/15 text-amber-500 dark:text-amber-300'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {adRewardTransactions.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-[#263752] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-[#FFFFFF] flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-[#FF9000]" />
                  {lang === 'bn' ? 'ওয়াচ ও আর্ন কয়েন ইতিহাস' : 'Watch & Earn Coin History'} (
                  {adRewardTransactions.length})
                </h3>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('watch-earn')}
                    className="text-xs font-bold text-[#FF9000] hover:underline"
                  >
                    {lang === 'bn' ? 'সব দেখুন →' : 'Open Watch & Earn →'}
                  </button>
                )}
              </div>
              {adRewardTransactions.slice(0, 12).map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1933] border border-slate-200 dark:border-[#263752] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-[#FFFFFF] truncate">
                      {tx.note || tx.type} ({tx.provider})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5]">
                      {formatDateShort(tx.createdAt, lang)} · {tx.status}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono-num">
                    <p className={`font-extrabold ${tx.coins >= 0 ? 'text-emerald-500' : 'text-[#FF9000]'}`}>
                      {tx.coins >= 0 ? `+${tx.coins}` : tx.coins} coins
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5]">
                      {formatBdt(tx.bdtEquivalent)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
