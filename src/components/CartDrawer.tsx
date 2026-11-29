import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lock,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AuthUser,
  CartItem,
  CheckoutPaymentMethod,
  Coupon,
  Language,
  PaymentMethod,
  PaymentMethodConfig,
  SiteSettings,
  UserProfile,
  WalletAccount,
} from '../types/marketplace';
import { t } from '../lib/i18n';
import { PaymentProviderLogo, ProductVisualArtwork } from './BrandLogos';
import {
  getEnabledPaymentMethods,
  getPaymentMethodDetails,
  PaymentMethodCardsGrid,
  ReceiptScreenshotUploadBox,
  SelectedPaymentInstructionCard,
} from './PremiumPaymentSection';
import { getProductOrderFormType, isPackagePurchasable } from '../lib/catalogHelpers';
import { isProductAvailableInCountry } from '../lib/globalCatalog';
import { useGlobalPreferences } from '../lib/currencyContext';
import {
  compressImageToDataUrl,
  submitOrderWithManualPayment,
  submitOrderWithWalletBalance,
  validateTransactionIdServer,
} from '../lib/firestoreService';

export function getCartItemKey(item: CartItem): string {
  return `${item.product.id}::${item.selectedPackage?.id || 'base'}`;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (cartKey: string, qty: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  coupons: Coupon[];
  settings: SiteSettings;
  paymentMethods?: PaymentMethodConfig[];
  lang: Language;
  user: AuthUser | null;
  profile: UserProfile | null;
  wallet: WalletAccount | null;
  onOpenAuth: () => void;
  onOrderSuccess: () => void;
}

const EMPTY_PAYMENT_METHODS: PaymentMethodConfig[] = [];

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  coupons,
  settings,
  paymentMethods = EMPTY_PAYMENT_METHODS,
  lang,
  user,
  profile,
  wallet,
  onOpenAuth,
  onOrderSuccess,
}: CartDrawerProps) {
  const { countryCode, countryInfo, currencyCode, formatBdt, resolvePrice } = useGlobalPreferences();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [method, setMethod] = useState<CheckoutPaymentMethod>('bkash');
  const [senderNumber, setSenderNumber] = useState('');
  const [txId, setTxId] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [referenceAttachmentUrl, setReferenceAttachmentUrl] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<{ orderNumber: string; method: string } | null>(
    null
  );

  const enabledCountryMethods = useMemo(
    () => getEnabledPaymentMethods(settings, paymentMethods, countryCode),
    [settings, paymentMethods, countryCode]
  );

  useEffect(() => {
    if (method === 'wallet') return;
    if (!enabledCountryMethods.includes(method)) {
      const next = enabledCountryMethods[0] || 'wallet';
      if (next !== method) setMethod(next);
    }
  }, [enabledCountryMethods, method]);

  const hasDesignItem = useMemo(
    () => items.some((it) => getProductOrderFormType(it.product) === 'design'),
    [items]
  );

  const hasOutOfStockItem = useMemo(
    () =>
      items.some(
        (it) =>
          !isPackagePurchasable(it.selectedPackage, it.product) ||
          !isProductAvailableInCountry(it.product, countryCode)
      ),
    [items, countryCode]
  );

  const itemRequirementLines = useMemo(
    () =>
      items.map((it) => {
        const ft = getProductOrderFormType(it.product);
        const bk = (it.product.brandKey || '').toLowerCase();
        const pid = (it.product.id || '').toLowerCase();
        const title = lang === 'bn' ? it.product.titleBn : it.product.titleEn;
        const pkg = it.selectedPackage
          ? ` (${lang === 'bn' ? it.selectedPackage.nameBn : it.selectedPackage.nameEn})`
          : '';
        let reqText = '';
        let templateLine = '';
        if (ft === 'freefire') {
          const isIndo = pid === 'prod_ff_indo' || bk === 'freefire_indo';
          reqText = lang === 'bn' ? 'Player UID + গেম সার্ভার' : 'Player UID + Game Server';
          templateLine = `${title}${pkg} x${it.quantity} — UID: [ENTER_UID], Server: ${isIndo ? 'Indonesia' : 'BD'}`;
        } else if (ft === 'pubg_uid') {
          if (pid === 'prod_efootball_iphone' || bk === 'efootball_iphone') {
            reqText = lang === 'bn' ? 'eFootball iPhone ID + iOS' : 'eFootball iPhone ID + iOS';
            templateLine = `${title}${pkg} x${it.quantity} — Konami ID: [ENTER_ID], Platform: iPhone / iOS`;
          } else if (pid === 'prod_efootball_coins' || bk === 'efootball_android' || bk === 'efootball') {
            reqText = lang === 'bn' ? 'eFootball Android ID + Android' : 'eFootball Android ID + Android';
            templateLine = `${title}${pkg} x${it.quantity} — Konami ID: [ENTER_ID], Platform: Android`;
          } else {
            reqText = lang === 'bn' ? 'Player ID / Tag + রিজিওন' : 'Player ID / Tag + Region';
            templateLine = `${title}${pkg} x${it.quantity} — Player ID: [ENTER_ID], Region: Global`;
          }
        } else if (ft === 'telegram') {
          if (pid === 'prod_smm_telegram_members') {
            reqText = lang === 'bn' ? 'Telegram চ্যানেল/গ্রুপ লিংক' : 'Telegram Channel / Group Link';
            templateLine = `${title}${pkg} x${it.quantity} — Channel Link: https://t.me/[CHANNEL]`;
          } else {
            reqText = lang === 'bn' ? 'Telegram @username' : 'Telegram @username';
            templateLine = `${title}${pkg} x${it.quantity} — Telegram: @[USERNAME]`;
          }
        } else if (ft === 'giftcard') {
          reqText = lang === 'bn' ? 'রিজিওন + ডেলিভারি ইমেইল' : 'Region + Delivery Email';
          templateLine = `${title}${pkg} x${it.quantity} — Region: USA, Email: ${user?.email || '[EMAIL]'}`;
        } else if (ft === 'social') {
          reqText = lang === 'bn' ? '@ইউজারনেম বা পোস্ট/প্রোফাইল লিংক' : '@Username or Public Link';
          templateLine = `${title}${pkg} x${it.quantity} — Account/Link: [@username or https://...]`;
        } else if (ft === 'design') {
          reqText = lang === 'bn' ? 'প্রজেক্ট নির্দেশনা + ডেলিভারি ইমেইল' : 'Project Brief + Delivery Email';
          templateLine = `${title}${pkg} x${it.quantity} — Brief: [DETAILS], Email: ${user?.email || '[EMAIL]'}`;
        } else {
          reqText = lang === 'bn' ? 'WhatsApp নম্বর + ডেলিভারি ইমেইল' : 'WhatsApp Number + Email';
          templateLine = `${title}${pkg} x${it.quantity} — WhatsApp: [${countryInfo.dialCode}XXXXXXXXX], Email: ${user?.email || '[EMAIL]'}`;
        }
        return { key: getCartItemKey(it), title: `${title}${pkg}`, reqText, templateLine };
      }),
    [items, lang, user?.email, countryInfo.dialCode]
  );

  const subtotalBdt = useMemo(
    () => items.reduce((sum, it) => sum + resolvePrice(it.product, it.selectedPackage).baseBdt * it.quantity, 0),
    [items, resolvePrice]
  );

  const discountBdt = useMemo(() => {
    if (!appliedCoupon || subtotalBdt < appliedCoupon.minOrderBdt) return 0;
    if (appliedCoupon.discountType === 'percent') {
      return Math.min(subtotalBdt, Math.round((subtotalBdt * appliedCoupon.discountValue) / 100));
    }
    return Math.min(subtotalBdt, appliedCoupon.discountValue);
  }, [appliedCoupon, subtotalBdt]);

  const finalTotalBdt = Math.max(1, subtotalBdt - discountBdt);

  const receiverNumber =
    method === 'wallet' ? '' : getPaymentMethodDetails(method, settings, paymentMethods).number;

  if (!open) return null;

  const handleApplyCoupon = () => {
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    const today = new Date().toISOString().slice(0, 10);
    const found = coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!found) {
      setAppliedCoupon(null);
      setCouponError(lang === 'bn' ? 'সঠিক কুপন কোড নয়' : 'Invalid or inactive coupon code');
      return;
    }
    if (found.expiresAt && found.expiresAt < today) {
      setAppliedCoupon(null);
      setCouponError(lang === 'bn' ? 'কুপনের মেয়াদ শেষ হয়েছে' : 'This coupon has expired');
      return;
    }
    if (found.usedCount >= found.usageLimit) {
      setAppliedCoupon(null);
      setCouponError(lang === 'bn' ? 'কুপন ব্যবহারের সীমা শেষ' : 'Coupon usage limit reached');
      return;
    }
    if (subtotalBdt < found.minOrderBdt) {
      setAppliedCoupon(null);
      setCouponError(
        lang === 'bn'
          ? `ন্যূনতম অর্ডার ${formatBdt(found.minOrderBdt)} প্রয়োজন`
          : `Minimum order ${formatBdt(found.minOrderBdt)} required`
      );
      return;
    }
    setAppliedCoupon(found);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(receiverNumber).catch(() => {});
    setCopiedNum(true);
    setTimeout(() => setCopiedNum(false), 1800);
  };

  const handleReceiptChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageToDataUrl(file);
      setReceiptDataUrl(url);
    } catch {
      setError(lang === 'bn' ? 'রিসিট ছবি প্রক্রিয়া করা যায়নি' : 'Failed to process receipt image');
    }
  };

  const handleReferenceChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageToDataUrl(file, 960);
      setReferenceAttachmentUrl(url);
    } catch {
      setError(lang === 'bn' ? 'রেফারেন্স ছবি প্রক্রিয়া করা যায়নি' : 'Failed to process reference image');
    }
  };

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (items.length === 0) return;
    if (hasOutOfStockItem) {
      setError(
        lang === 'bn'
          ? 'আপনার কার্টে স্টক শেষ বা নির্বাচিত দেশে অনুপলব্ধ আইটেম আছে। অনুগ্রহ করে সেটি মুছে ফেলুন।'
          : 'Your cart contains an Out of Stock or country-restricted item. Please remove it before checking out.'
      );
      return;
    }
    if (!user) {
      onOpenAuth();
      return;
    }
    if (method !== 'wallet' && !enabledCountryMethods.includes(method)) {
      setError(t(lang, 'noCountryMethodsNotice'));
      return;
    }

    setSubmitting(true);
    try {
      if (method === 'wallet') {
        if (!wallet || wallet.availableBalanceBdt < finalTotalBdt) {
          throw new Error(
            lang === 'bn'
              ? 'পর্যাপ্ত ভেরিফায়েড ওয়ালেট ব্যালেন্স নেই। অনুগ্রহ করে অ্যাড মানি করুন বা অন্য পেমেন্ট মাধ্যম ব্যবহার করুন।'
              : 'Insufficient verified wallet balance. Please Add Money or select another payment method.'
          );
        }
        const res = await submitOrderWithWalletBalance({
          customerId: user.uid,
          customerEmail: user.phone || user.email || '',
          customerName: profile?.displayName || user.displayName || 'Customer',
          wallet,
          items,
          couponCode: appliedCoupon?.code,
          discountBdt,
          totalPriceBdt: finalTotalBdt,
          deliveryNote,
          referenceAttachmentUrl,
          countryCode,
          displayCurrency: currencyCode,
        });
        setCompletedOrder({ orderNumber: res.orderNumber, method: 'Wallet Balance' });
      } else {
        const cleanTx = await validateTransactionIdServer({
          transactionId: txId,
          senderNumber,
          method,
        });
        const res = await submitOrderWithManualPayment({
          customerId: user.uid,
          customerEmail: user.phone || user.email || '',
          customerName: profile?.displayName || user.displayName || 'Customer',
          items,
          couponCode: appliedCoupon?.code,
          discountBdt,
          totalPriceBdt: finalTotalBdt,
          method: method as PaymentMethod,
          receiverNumber,
          senderNumber,
          transactionId: cleanTx,
          deliveryNote,
          receiptDataUrl,
          referenceAttachmentUrl,
          countryCode,
          displayCurrency: currencyCode,
        });
        setCompletedOrder({ orderNumber: res.orderNumber, method: method.toUpperCase() });
      }
      setReferenceAttachmentUrl('');
      onClearCart();
      onOrderSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#06142F]/80 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-lg bg-white dark:bg-[#192943] border-l border-[#D5E0F2] dark:border-[#263752] h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between bg-[#F5F8FD] dark:bg-[#0B1933]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl dh-accent-gradient text-white flex items-center justify-center">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#06142F] dark:text-white">{t(lang, 'checkoutTitle')}</h2>
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                {items.length} {lang === 'bn' ? 'টি আইটেম' : 'item(s) in cart'} · {countryInfo.flag} {currencyCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {completedOrder ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="text-xl font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'অর্ডার সফলভাবে জমা হয়েছে!' : 'Order Submitted Successfully!'}
              </h3>
              <p className="text-sm font-mono-num font-bold text-[#FF9000]">
                #{completedOrder.orderNumber}
              </p>
              <p className="text-xs sm:text-sm text-[#52627A] dark:text-[#AAB4C5] max-w-sm mx-auto">
                {completedOrder.method === 'Wallet Balance'
                  ? lang === 'bn'
                    ? 'আপনার ওয়ালেট থেকে পেমেন্ট সম্পন্ন হয়েছে এবং অর্ডার প্রসেসিং-এ রয়েছে।'
                    : 'Paid via Wallet Balance. Your order is now Processing.'
                  : t(lang, 'manualVerificationNotice')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCompletedOrder(null);
                  onClose();
                }}
                className="px-6 py-2.5 rounded-xl dh-accent-gradient text-white font-bold text-sm"
              >
                {lang === 'bn' ? 'ঠিক আছে' : 'Done'}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingCart className="w-12 h-12 text-[#52627A]/50 mx-auto" />
              <p className="text-sm font-semibold text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn' ? 'আপনার কার্ট বর্তমানে খালি।' : 'Your shopping cart is empty.'}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {items.map((item) => {
                  const key = getCartItemKey(item);
                  const unitPricing = resolvePrice(item.product, item.selectedPackage);
                  const itemCountryRestricted = !isProductAvailableInCountry(item.product, countryCode);
                  const itemUnavailable =
                    itemCountryRestricted || !isPackagePurchasable(item.selectedPackage, item.product);
                  return (
                    <div
                      key={key}
                      className={`p-3 rounded-xl border flex items-center gap-3 ${
                        itemUnavailable
                          ? 'bg-red-50/70 dark:bg-red-950/20 border-red-200 dark:border-red-900/50'
                          : 'bg-[#F5F8FD] dark:bg-[#0B1933] border-[#D5E0F2] dark:border-[#263752]'
                      }`}
                    >
                      <div className="w-16 h-12 rounded-lg overflow-hidden shrink-0 border border-[#D5E0F2] dark:border-[#263752] bg-[#192943]">
                        <ProductVisualArtwork product={item.product} lang={lang} variant="card" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#06142F] dark:text-white truncate">
                          {lang === 'bn' ? item.product.titleBn : item.product.titleEn}
                        </p>
                        <div className="flex flex-wrap items-center gap-1 mb-0.5">
                          {item.selectedPackage && (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-[#FF9000]/15 text-[#FF9000] text-[10px] font-bold">
                              {lang === 'bn' ? item.selectedPackage.nameBn : item.selectedPackage.nameEn}
                            </span>
                          )}
                          {itemUnavailable && (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase">
                              {itemCountryRestricted ? countryCode : t(lang, 'outOfStock')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono-num font-bold text-[#FF9000] dark:text-[#FFAA24]">
                          {unitPricing.formattedPrice} × {item.quantity} ={' '}
                          {formatBdt(unitPricing.baseBdt * item.quantity)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(key, item.quantity - 1)}
                          className="w-7 h-7 rounded-lg bg-white dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-center text-[#06142F] dark:text-white"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold font-mono-num text-[#06142F] dark:text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={itemUnavailable}
                          onClick={() => onUpdateQty(key, item.quantity + 1)}
                          className="w-7 h-7 rounded-lg bg-white dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-center text-[#06142F] dark:text-white disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(key)}
                          className="p-1.5 text-rose-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg ml-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl border border-[#D5E0F2] dark:border-[#263752] bg-white dark:bg-[#0B1933] space-y-2">
                <label className="text-xs font-bold text-[#06142F] dark:text-white flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#FF9000]" />
                  {lang === 'bn' ? 'কুপন / প্রোমো কোড' : 'Coupon / Promo Code'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="WELCOME50 / HUB10"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num uppercase text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold hover:opacity-95 transition-opacity"
                  >
                    {lang === 'bn' ? 'প্রয়োগ করুন' : 'Apply'}
                  </button>
                </div>
                {couponError && <p className="text-xs text-rose-500 font-semibold">{couponError}</p>}
                {appliedCoupon && (
                  <p className="text-xs text-emerald-500 font-semibold">
                    {appliedCoupon.code}: -{formatBdt(discountBdt)}{' '}
                    {lang === 'bn' ? 'ছাড় প্রয়োগ হয়েছে' : 'discount applied'}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-1.5 text-sm">
                <div className="flex justify-between text-[#52627A] dark:text-[#AAB4C5]">
                  <span>{lang === 'bn' ? 'মোট মূল্য' : 'Subtotal'}</span>
                  <span className="font-mono-num font-semibold">{formatBdt(subtotalBdt)}</span>
                </div>
                {discountBdt > 0 && (
                  <div className="flex justify-between text-emerald-500">
                    <span>{lang === 'bn' ? 'কুপন ছাড়' : 'Discount'}</span>
                    <span className="font-mono-num font-semibold">-{formatBdt(discountBdt)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#06142F] dark:text-white font-extrabold text-base pt-1.5 border-t border-[#D5E0F2] dark:border-[#263752]">
                  <span>{lang === 'bn' ? 'সর্বমোট পরিশোধযোগ্য' : 'Total Payable'}</span>
                  <span className="font-mono-num text-[#FF9000] dark:text-[#FFAA24]">
                    {formatBdt(finalTotalBdt)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleCheckout} className="space-y-4">
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                    {t(lang, 'selectPaymentMethod')} ({countryInfo.flag} {countryInfo.nameEn})
                  </label>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-emerald-500 uppercase tracking-wider">
                      {lang === 'bn' ? 'অপশন ১: ওয়ালেট পে (তাৎক্ষণিক)' : 'Option 1: Wallet Pay (Instant)'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setMethod('wallet')}
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                        method === 'wallet'
                          ? 'border-[#FF9000] bg-[#FFF7EE]/70 dark:bg-[#0B1933] ring-1 ring-[#FF9000]/40'
                          : 'border-[#D5E0F2] dark:border-[#263752] bg-white dark:bg-[#06142F] hover:border-[#FF9000]/50'
                      }`}
                    >
                      <PaymentProviderLogo method="wallet" compact settings={settings} />
                      <span
                        className={`text-xs font-mono-num font-bold ${
                          (wallet?.availableBalanceBdt || 0) >= finalTotalBdt
                            ? 'text-emerald-500'
                            : 'text-rose-500'
                        }`}
                      >
                        {formatBdt(wallet?.availableBalanceBdt || 0)}
                      </span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#52627A] dark:text-[#AAB4C5] uppercase tracking-wider">
                      {lang === 'bn'
                        ? 'অপশন ২: ম্যানুয়াল / স্থানীয় পেমেন্ট'
                        : 'Option 2: Local / Manual Payment'}
                    </p>
                    <PaymentMethodCardsGrid
                      settings={settings}
                      paymentMethods={paymentMethods}
                      countryCode={countryCode}
                      lang={lang}
                      selectedMethod={method}
                      onSelect={(m) => setMethod(m)}
                      compact
                    />
                  </div>
                </div>

                {method !== 'wallet' ? (
                  <>
                    <SelectedPaymentInstructionCard
                      method={method}
                      settings={settings}
                      paymentMethods={paymentMethods}
                      amountBdt={finalTotalBdt}
                      lang={lang}
                      copied={copiedNum}
                      onCopy={handleCopy}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#06142F] dark:text-white mb-1">
                          {t(lang, 'senderNumberLabel')}
                        </label>
                        <input
                          type="tel"
                          required
                          value={senderNumber}
                          onChange={(e) => setSenderNumber(e.target.value)}
                          placeholder={countryInfo.dialCode === '+880' ? '01XXXXXXXXX' : `${countryInfo.dialCode}...`}
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#06142F] dark:text-white mb-1">
                          {t(lang, 'txIdLabel')}
                        </label>
                        <input
                          type="text"
                          required
                          value={txId}
                          onChange={(e) => setTxId(e.target.value.toUpperCase())}
                          placeholder="TXN8A92K..."
                          className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num uppercase text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#06142F] dark:text-white mb-1">
                        {t(lang, 'receiptUploadLabel')}
                      </label>
                      <ReceiptScreenshotUploadBox
                        receiptDataUrl={receiptDataUrl}
                        lang={lang}
                        onFileChange={handleReceiptChange}
                        onClear={() => setReceiptDataUrl('')}
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-[11px] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                      <span>{t(lang, 'manualVerificationNotice')}</span>
                    </div>
                  </>
                ) : (
                  <div
                    className={`p-3.5 rounded-xl border text-xs ${
                      (wallet?.availableBalanceBdt || 0) >= finalTotalBdt
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-300'
                        : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800/60 text-rose-600 dark:text-red-300'
                    }`}
                  >
                    {(wallet?.availableBalanceBdt || 0) >= finalTotalBdt
                      ? lang === 'bn'
                        ? `আপনার যাচাইকৃত ওয়ালেট ব্যালেন্স: ${formatBdt(wallet?.availableBalanceBdt || 0)}। কনফার্ম করলে ${formatBdt(finalTotalBdt)} সরাসরি কাটা হবে।`
                        : `Verified Wallet Balance: ${formatBdt(wallet?.availableBalanceBdt || 0)}. Submitting will debit ${formatBdt(finalTotalBdt)}.`
                      : lang === 'bn'
                        ? `পর্যাপ্ত ব্যালেন্স নেই (${formatBdt(wallet?.availableBalanceBdt || 0)})। আরও ${formatBdt(Math.max(1, Math.ceil(finalTotalBdt - (wallet?.availableBalanceBdt || 0))))} অ্যাড মানি করুন।`
                        : `Insufficient balance (${formatBdt(wallet?.availableBalanceBdt || 0)}). Short by ${formatBdt(Math.max(1, Math.ceil(finalTotalBdt - (wallet?.availableBalanceBdt || 0))))}.`}
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[#06142F] dark:text-white flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#FF9000]" />
                        {lang === 'bn' ? 'প্রয়োজনীয় অ্যাকাউন্ট তথ্য' : 'Required Info per Item'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDeliveryNote(
                            itemRequirementLines.map((ln) => ln.templateLine).join('\n').slice(0, 1150)
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#06142F] border border-[#FF9000]/40 text-[10px] font-bold text-[#FF9000] hover:bg-[#FFF7EE] dark:hover:bg-[#192943]"
                      >
                        {lang === 'bn' ? 'টেমপ্লেট পূরণ করুন' : 'Insert Template'}
                      </button>
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                      {itemRequirementLines.map((ln) => (
                        <li key={ln.key} className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-[#06142F] dark:text-white truncate">
                            {ln.title}
                          </span>
                          <span className="shrink-0 font-mono-num text-[10px] text-[#FF9000]">
                            {ln.reqText}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                        {t(lang, 'deliveryNoteLabel')}
                      </label>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-500">
                        <Lock className="w-3 h-3" />
                        {lang === 'bn' ? 'পাসওয়ার্ড নয়' : 'Zero Passwords'}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-500 font-semibold mb-1.5">
                      {lang === 'bn'
                        ? 'নিরাপত্তা গ্যারান্টি: কখনোই পাসওয়ার্ড লিখবেন না (শুধু UID / @ইউজারনেম / ডেলিভারি ইমেইল বা লিংক দিন)।'
                        : 'Security notice: Never enter passwords — only Player UID, Server/Region, Telegram @username, URL, or Delivery Email.'}
                    </p>
                    <textarea
                      rows={3}
                      required
                      maxLength={1150}
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'প্রতিটি সার্ভিসের জন্য: Free Fire UID + Server, PUBG ID + Region, Telegram @username বা Delivery Email লিখুন...'
                          : 'For each item: Player UID + Server/Region, Telegram @username, Profile URL, or Delivery Email...'
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                    />
                  </div>

                  {hasDesignItem && (
                    <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#FF9000]/50 bg-[#FFF7EE]/50 dark:bg-[#0B1933] text-xs font-semibold text-[#06142F] dark:text-white cursor-pointer">
                      <Upload className="w-4 h-4 text-[#FF9000]" />
                      <span>
                        {referenceAttachmentUrl
                          ? lang === 'bn'
                            ? 'ডিজাইন রেফারেন্স ছবি সংযুক্ত হয়েছে'
                            : 'Design reference image attached'
                          : lang === 'bn'
                            ? 'ডিজাইন / ওয়েব রেফারেন্স ছবি (ঐচ্ছিক)'
                            : 'Design Reference Image / Sketch (Optional)'}
                      </span>
                      <input type="file" accept="image/*" onChange={handleReferenceChange} className="hidden" />
                    </label>
                  )}
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 text-rose-600 dark:text-red-300 text-xs font-semibold">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || hasOutOfStockItem}
                  className="w-full py-3 rounded-xl dh-accent-gradient text-white font-bold text-sm shadow-md hover:opacity-95 disabled:opacity-60"
                >
                  {submitting
                    ? '...'
                    : hasOutOfStockItem
                      ? t(lang, 'outOfStock')
                      : `${t(lang, 'submitPayment')} · ${formatBdt(finalTotalBdt)}`}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
