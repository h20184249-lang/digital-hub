import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Globe2,
  Layers,
  PackageCheck,
  ShieldCheck,
  ShoppingCart,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdNetworkConfig,
  Advertisement,
  AuthUser,
  Banner,
  CheckoutPaymentMethod,
  Language,
  PaymentMethod,
  PaymentMethodConfig,
  Product,
  ProductPackage,
  Review,
  SiteSettings,
  UserProfile,
  WalletAccount,
} from '../types/marketplace';
import { t } from '../lib/i18n';
import { PaymentProviderLogo, ProductVisualArtwork, ServiceBrandLogo } from './BrandLogos';
import {
  getEnabledPaymentMethods,
  getPaymentMethodDetails,
  PaymentMethodCardsGrid,
  ReceiptScreenshotUploadBox,
  SelectedPaymentInstructionCard,
} from './PremiumPaymentSection';
import {
  compressImageToDataUrl,
  submitOrderWithManualPayment,
  submitOrderWithWalletBalance,
  validateTransactionIdServer,
} from '../lib/firestoreService';
import {
  getEffectiveProductAvailability,
  getFirstAvailablePackage,
  getNormalizedPackages,
  getPackageAvailability,
  getProductOrderFormType,
  getProductStockCount,
  getRulesAndRefundPoints,
  hasGenuineDiscount,
  isPackagePurchasable,
} from '../lib/catalogHelpers';
import { isProductAvailableInCountry } from '../lib/globalCatalog';
import { useGlobalPreferences } from '../lib/currencyContext';
import {
  buildServiceDeliveryNote,
  createInitialServiceOrderValues,
  ServiceOrderFieldValues,
  ServiceOrderFormFields,
  validateServiceOrderValues,
} from './ServiceOrderFormFields';
import { BannerSlotView } from './BannerSlotView';
import { NativeAdRow } from './AutomaticAdEngine';

interface ProductCheckoutModalProps {
  product: Product | null;
  allProducts?: Product[];
  initialTab?: 'details' | 'checkout';
  initialPackageId?: string;
  onClose: () => void;
  lang: Language;
  settings: SiteSettings;
  paymentMethods?: PaymentMethodConfig[];
  user: AuthUser | null;
  profile: UserProfile | null;
  wallet: WalletAccount | null;
  banners: Banner[];
  advertisements?: Advertisement[];
  adNetworks?: AdNetworkConfig[];
  reviews: Review[];
  onAddToCart: (product: Product, quantity: number, selectedPackage?: ProductPackage) => void;
  onOpenAuth: () => void;
  onOrderSuccess: () => void;
}

const EMPTY_PRODUCTS_LIST: Product[] = [];
const EMPTY_PAYMENT_METHODS: PaymentMethodConfig[] = [];
const EMPTY_ADVERTISEMENTS: Advertisement[] = [];
const EMPTY_AD_NETWORKS: AdNetworkConfig[] = [];

export function ProductCheckoutModal({
  product: initialProduct,
  allProducts = EMPTY_PRODUCTS_LIST,
  initialTab = 'details',
  initialPackageId,
  onClose,
  lang,
  settings,
  paymentMethods = EMPTY_PAYMENT_METHODS,
  user,
  profile,
  wallet,
  banners,
  advertisements = EMPTY_ADVERTISEMENTS,
  adNetworks = EMPTY_AD_NETWORKS,
  reviews,
  onAddToCart,
  onOpenAuth,
  onOrderSuccess,
}: ProductCheckoutModalProps) {
  const { countryCode, countryInfo, currencyCode, formatBdt, formatAmount, resolvePrice } =
    useGlobalPreferences();
  const [activeProductOverride, setActiveProductOverride] = useState<Product | null>(null);
  const product = activeProductOverride || initialProduct;
  const [tab, setTab] = useState<'details' | 'checkout'>(initialTab);
  const [selectedPackage, setSelectedPackage] = useState<ProductPackage | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [method, setMethod] = useState<CheckoutPaymentMethod>('bkash');
  const [senderNumber, setSenderNumber] = useState('');
  const [txId, setTxId] = useState('');
  const [serviceValues, setServiceValues] = useState<ServiceOrderFieldValues>(() =>
    createInitialServiceOrderValues(user?.email || '', initialProduct || undefined)
  );
  const [referenceAttachmentUrl, setReferenceAttachmentUrl] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneOrderNumber, setDoneOrderNumber] = useState('');

  useEffect(() => {
    setActiveProductOverride(null);
    const pkgs = initialProduct ? getNormalizedPackages(initialProduct) : [];
    const matchedPkg = initialPackageId ? pkgs.find((p) => p.id === initialPackageId) : undefined;
    const defaultPkg = initialProduct ? getFirstAvailablePackage(initialProduct) || pkgs[0] || null : null;
    setTab(initialTab);
    setQuantity(1);
    setError('');
    setDoneOrderNumber('');
    setReferenceAttachmentUrl('');
    setSelectedPackage(matchedPkg || defaultPkg);
    setServiceValues(createInitialServiceOrderValues(user?.email || '', initialProduct || undefined));
  }, [initialProduct?.id, initialTab, initialPackageId]);

  useEffect(() => {
    if (user?.email && !serviceValues.deliveryEmail) {
      setServiceValues((prev) => ({ ...prev, deliveryEmail: user.email || '' }));
    }
  }, [user?.email]);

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

  const productReviews = useMemo(
    () => (product ? reviews.filter((r) => r.productId === product.id && r.approved) : []),
    [reviews, product]
  );

  const siblingFfPackages = useMemo(() => {
    if (!product || product.categoryId !== 'cat_ff_membership') return [];
    return allProducts
      .filter(
        (p) =>
          p.active &&
          p.categoryId === 'cat_ff_membership' &&
          isProductAvailableInCountry(p, countryCode)
      )
      .sort((a, b) => {
        const sortDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
        if (sortDiff !== 0) return sortDiff;
        return (a.priceBdt || 0) - (b.priceBdt || 0);
      });
  }, [product, allProducts, countryCode]);

  if (!product) return null;

  const packages = getNormalizedPackages(product);
  const effectiveAvail = getEffectiveProductAvailability(product);
  const stockCount = getProductStockCount(product);
  const isProductOutOfStock = effectiveAvail === 'out_of_stock' || stockCount <= 0;
  const availableInCountry = isProductAvailableInCountry(product, countryCode);
  const activePackage = selectedPackage || packages[0];
  const activePkgPurchasable =
    availableInCountry && !isProductOutOfStock && isPackagePurchasable(activePackage, product);
  const unitPricing = resolvePrice(product, activePackage);
  const unitPriceBdt = unitPricing.baseBdt;
  const originalUnitPriceBdt = unitPricing.originalBdt || activePackage?.originalPriceBdt || product.originalPriceBdt;
  const showGenuineDiscount = hasGenuineDiscount(unitPriceBdt, originalUnitPriceBdt);
  const discountPct =
    showGenuineDiscount && originalUnitPriceBdt
      ? Math.min(
          95,
          Math.max(1, Math.round(((originalUnitPriceBdt - unitPriceBdt) / originalUnitPriceBdt) * 100))
        )
      : 0;
  const totalCostBdt = Math.max(1, unitPriceBdt * quantity);
  const totalDisplayFormatted = formatAmount(unitPricing.displayPrice * quantity, unitPricing.displayCurrency);
  const formType = getProductOrderFormType(product);
  const { rules, refundPolicy } = getRulesAndRefundPoints(product, lang);
  const walletBalance = wallet?.availableBalanceBdt || 0;
  const walletSufficient = walletBalance >= totalCostBdt;

  const receiverNumber =
    method === 'wallet' ? '' : getPaymentMethodDetails(method, settings, paymentMethods).number;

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
      setError('Failed to process receipt image');
    }
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setError('');
    if (!availableInCountry) {
      setError(t(lang, 'notAvailableInCountry'));
      return;
    }
    if (!activePkgPurchasable) {
      setError(
        lang === 'bn'
          ? 'নির্বাচিত প্যাকেজটি বর্তমানে Out of Stock। অনুগ্রহ করে অন্য একটি উপলব্ধ প্যাকেজ নির্বাচন করুন।'
          : 'The selected package is currently Out of Stock. Please choose an available package.'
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

    const validationErr = validateServiceOrderValues(formType, serviceValues, lang, product);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    const formattedDeliveryNote = buildServiceDeliveryNote(
      formType,
      serviceValues,
      product,
      activePackage,
      quantity
    );

    setSubmitting(true);
    try {
      if (method === 'wallet') {
        if (!wallet || wallet.availableBalanceBdt < totalCostBdt) {
          throw new Error(
            lang === 'bn'
              ? 'পর্যাপ্ত ভেরিফায়েড ওয়ালেট ব্যালেন্স নেই।'
              : 'Insufficient verified wallet balance.'
          );
        }
        const res = await submitOrderWithWalletBalance({
          customerId: user.uid,
          customerEmail: user.phone || user.email || '',
          customerName: profile?.displayName || user.displayName || 'Customer',
          wallet,
          items: [{ product, quantity, selectedPackage: activePackage }],
          totalPriceBdt: totalCostBdt,
          deliveryNote: formattedDeliveryNote,
          referenceAttachmentUrl,
          countryCode,
          displayCurrency: currencyCode,
        });
        setDoneOrderNumber(res.orderNumber);
      } else {
        const cleanTx = await validateTransactionIdServer({
          transactionId: txId,
          senderNumber: senderNumber.trim(),
          method,
        });
        const res = await submitOrderWithManualPayment({
          customerId: user.uid,
          customerEmail: user.phone || user.email || '',
          customerName: profile?.displayName || user.displayName || 'Customer',
          items: [{ product, quantity, selectedPackage: activePackage }],
          totalPriceBdt: totalCostBdt,
          method: method as PaymentMethod,
          receiverNumber,
          senderNumber,
          transactionId: cleanTx,
          deliveryNote: formattedDeliveryNote,
          receiptDataUrl,
          referenceAttachmentUrl,
          countryCode,
          displayCurrency: currencyCode,
        });
        setDoneOrderNumber(res.orderNumber);
      }
      onOrderSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#06142F]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl bg-white dark:bg-[#192943] rounded-2xl border border-[#D5E0F2] dark:border-[#263752] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#D5E0F2] dark:border-[#263752] bg-[#F5F8FD] dark:bg-[#0B1933] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('details')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                tab === 'details'
                  ? 'dh-accent-gradient text-white'
                  : 'bg-white dark:bg-[#06142F] text-[#06142F] dark:text-[#AAB4C5] border border-[#D5E0F2] dark:border-[#263752]'
              }`}
            >
              {lang === 'bn' ? 'সার্ভিস বিবরণ' : 'Details'}
            </button>
            <button
              type="button"
              onClick={() => setTab('checkout')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                tab === 'checkout'
                  ? 'dh-accent-gradient text-white'
                  : 'bg-white dark:bg-[#06142F] text-[#06142F] dark:text-[#AAB4C5] border border-[#D5E0F2] dark:border-[#263752]'
              }`}
            >
              {t(lang, 'buyNow')}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {doneOrderNumber ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="text-xl font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'অর্ডার জমা হয়েছে' : 'Order Submitted'}
              </h3>
              <p className="text-sm font-mono-num font-bold text-[#FF9000]">#{doneOrderNumber}</p>
              <p className="text-xs sm:text-sm text-[#52627A] dark:text-[#AAB4C5] max-w-md mx-auto">
                {method === 'wallet'
                  ? lang === 'bn'
                    ? 'ওয়ালেট পেমেন্ট সম্পন্ন হয়ে অর্ডার প্রসেসিং-এ আছে।'
                    : 'Wallet payment processed. Your order is now Processing.'
                  : t(lang, 'manualVerificationNotice')}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl dh-accent-gradient text-white font-bold text-sm"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          ) : tab === 'details' ? (
            <>
              {!availableInCountry && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
                  <Globe2 className="w-4 h-4 shrink-0" />
                  <span>
                    {countryInfo.flag} {countryInfo.nameEn}: {t(lang, 'notAvailableInCountry')}
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-4">
                <div className="w-full sm:w-44 h-44 rounded-2xl overflow-hidden border border-[#D5E0F2] dark:border-[#263752] shrink-0">
                  <ProductVisualArtwork product={product} lang={lang} variant="card" />
                </div>
                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {product.subcategoryEn && (
                      <span className="text-[#FF9000] dark:text-[#FFAA24] text-[10px] font-bold uppercase tracking-wide">
                        {lang === 'bn' ? product.subcategoryBn || product.subcategoryEn : product.subcategoryEn}
                      </span>
                    )}
                    {!isProductOutOfStock && discountPct > 0 ? (
                      <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-bold">
                        -{discountPct}%
                      </span>
                    ) : null}
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                        isProductOutOfStock
                          ? 'text-rose-500'
                          : effectiveAvail === 'limited'
                            ? 'text-amber-500'
                            : 'text-emerald-500'
                      }`}
                    >
                      <PackageCheck className="w-3.5 h-3.5" />
                      {isProductOutOfStock
                        ? t(lang, 'outOfStock')
                        : effectiveAvail === 'limited'
                          ? t(lang, 'limited')
                          : t(lang, 'inStock')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#52627A] dark:text-[#AAB4C5]">
                      <Clock className="w-3.5 h-3.5 text-[#FF9000]" />
                      {lang === 'bn' ? product.deliveryDurationBn : product.deliveryDurationEn}
                    </span>
                  </div>

                  <div className="flex items-start gap-2.5">
                    {(product.brandKey || product.customLogoUrl) && (
                      <ServiceBrandLogo
                        brandKey={product.brandKey}
                        customLogoUrl={product.customLogoUrl}
                        size={42}
                      />
                    )}
                    <h2 className="text-lg sm:text-xl font-bold text-[#06142F] dark:text-white leading-snug">
                      {lang === 'bn' ? product.titleBn : product.titleEn}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-2xl font-extrabold font-mono-num text-[#FF9000] dark:text-[#FFAA24]">
                      {unitPricing.formattedPrice}
                    </span>
                    {unitPricing.formattedOriginalPrice && (
                      <span className="px-2 py-0.5 rounded-md bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num text-[#52627A] dark:text-[#AAB4C5] line-through">
                        {unitPricing.formattedOriginalPrice}
                      </span>
                    )}
                    {activePackage && (
                      <span className="text-xs font-bold text-[#06142F] dark:text-white bg-[#FFF7EE] dark:bg-[#0B1933] border border-[#FF9000]/35 dark:border-[#263752] px-2 py-0.5 rounded-md">
                        {lang === 'bn' ? activePackage.nameBn : activePackage.nameEn}
                      </span>
                    )}
                  </div>

                  {(product.validityBn || product.validityEn) && (
                    <p className="text-xs font-semibold text-[#06142F] dark:text-white bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] px-3 py-1.5 rounded-xl">
                      {t(lang, 'validityLabel')}:{' '}
                      {lang === 'bn' ? product.validityBn || product.validityEn : product.validityEn || product.validityBn}
                    </p>
                  )}

                  <p className="text-xs sm:text-sm text-[#52627A] dark:text-[#AAB4C5] leading-relaxed">
                    {lang === 'bn' ? product.descriptionBn : product.descriptionEn}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#06142F] dark:text-white uppercase tracking-wide">
                  <Layers className="w-4 h-4 text-[#FF9000]" />
                  <span>{t(lang, 'selectPackage')}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {packages.map((pkg) => {
                    const isSel = activePackage?.id === pkg.id;
                    const pkgAvail = getPackageAvailability(pkg, product);
                    const pkgOut = isProductOutOfStock || pkgAvail === 'out_of_stock';
                    const pkgPrice = resolvePrice(product, pkg);
                    const pkgDuration =
                      lang === 'bn' ? pkg.durationBn || pkg.durationEn : pkg.durationEn || pkg.durationBn;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        disabled={pkgOut}
                        onClick={() => {
                          if (!pkgOut) setSelectedPackage(pkg);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all relative ${
                          pkgOut
                            ? 'border-red-200 dark:border-red-900/40 bg-red-50/40 dark:bg-red-950/20 opacity-65 cursor-not-allowed'
                            : isSel
                              ? 'border-[#FF9000] bg-[#FFF7EE]/70 dark:bg-[#0B1933] ring-1 ring-[#FF9000]/40'
                              : 'border-[#D5E0F2] dark:border-[#263752] bg-[#F5F8FD] dark:bg-[#06142F] hover:border-[#FF9000]/60'
                        }`}
                      >
                        <div className="mb-1 min-h-[16px]">
                          {pkgOut ? (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold uppercase">
                              {t(lang, 'outOfStock')}
                            </span>
                          ) : pkg.tag ? (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-[#FF9000] text-white text-[9px] font-extrabold uppercase">
                              {pkg.tag}
                            </span>
                          ) : pkgAvail === 'limited' ? (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[9px] font-extrabold uppercase">
                              {t(lang, 'limited')}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs font-bold text-[#06142F] dark:text-white leading-snug">
                          {lang === 'bn' ? pkg.nameBn : pkg.nameEn}
                        </p>
                        {pkgDuration && (
                          <p className="text-[10px] text-[#52627A] dark:text-[#AAB4C5] mt-0.5 truncate">{pkgDuration}</p>
                        )}
                        <div className="flex items-baseline gap-1.5 mt-1">
                          <span
                            className={`text-sm font-extrabold font-mono-num ${
                              pkgOut ? 'text-[#52627A] dark:text-[#AAB4C5]' : 'text-[#FF9000] dark:text-[#FFAA24]'
                            }`}
                          >
                            {pkgPrice.formattedPrice}
                          </span>
                          {pkgPrice.formattedOriginalPrice && (
                            <span className="text-[10px] font-mono-num text-[#52627A] dark:text-[#AAB4C5] line-through">
                              {pkgPrice.formattedOriginalPrice}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(product.benefitsBn || product.benefitsEn || product.instructionsBn || product.instructionsEn) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {(product.benefitsBn || product.benefitsEn) && (
                    <div className="p-3.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752]">
                      <p className="font-bold text-[#06142F] dark:text-white mb-1">
                        {lang === 'bn' ? 'সুবিধাসমূহ' : 'Key Benefits'}
                      </p>
                      <p className="text-[#52627A] dark:text-[#AAB4C5]">
                        {lang === 'bn' ? product.benefitsBn : product.benefitsEn}
                      </p>
                    </div>
                  )}
                  {(product.instructionsBn || product.instructionsEn) && (
                    <div className="p-3.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752]">
                      <p className="font-bold text-[#06142F] dark:text-white mb-1">
                        {lang === 'bn' ? 'ডেলিভারি নির্দেশনা' : 'Delivery Instructions'}
                      </p>
                      <p className="text-[#52627A] dark:text-[#AAB4C5]">
                        {lang === 'bn' ? product.instructionsBn : product.instructionsEn}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-1.5">
                  <p className="font-bold text-[#06142F] dark:text-white flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#FF9000]" />
                    {t(lang, 'rulesAndConditions')}
                  </p>
                  <ul className="space-y-1 text-[#52627A] dark:text-[#AAB4C5] list-disc pl-4">
                    {rules.slice(0, 2).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-1.5">
                  <p className="font-bold text-[#06142F] dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    {t(lang, 'refundPolicyTitle')}
                  </p>
                  <ul className="space-y-1 text-[#52627A] dark:text-[#AAB4C5] list-disc pl-4">
                    {refundPolicy.slice(0, 2).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <div className="flex items-center gap-2 bg-[#F5F8FD] dark:bg-[#0B1933] px-3 py-1.5 rounded-xl border border-[#D5E0F2] dark:border-[#263752]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-7 h-7 rounded-lg bg-white dark:bg-[#06142F] font-bold text-[#06142F] dark:text-white"
                  >
                    -
                  </button>
                  <span className="w-6 text-center text-sm font-bold font-mono-num text-[#06142F] dark:text-white">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="w-7 h-7 rounded-lg bg-white dark:bg-[#06142F] font-bold text-[#06142F] dark:text-white"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!activePkgPurchasable}
                  onClick={() => {
                    onAddToCart(product, quantity, activePackage);
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#0B1933] border border-[#263752] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 hover:border-[#FF9000] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ShoppingCart className="w-4 h-4" />
                  {!availableInCountry
                    ? t(lang, 'outOfStock')
                    : !activePkgPurchasable
                      ? t(lang, 'outOfStock')
                      : t(lang, 'addToCart')}
                </button>

                <button
                  type="button"
                  disabled={!activePkgPurchasable}
                  onClick={() => setTab('checkout')}
                  className="flex-1 py-2.5 px-4 rounded-xl dh-accent-gradient text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {!activePkgPurchasable ? t(lang, 'outOfStock') : `${t(lang, 'buyNow')} · ${totalDisplayFormatted}`}
                </button>
              </div>

              <BannerSlotView
                slot="product_page"
                banners={banners}
                adNetworks={adNetworks}
                adsEnabled={settings.adsEnabled}
                lang={lang}
              />

              <NativeAdRow
                placement="product_page"
                advertisements={advertisements}
                adNetworks={adNetworks}
                adsEnabled={settings.adsEnabled}
                lang={lang}
                maxCards={2}
              />

              {productReviews.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <h4 className="text-sm font-bold text-[#06142F] dark:text-white">
                    {t(lang, 'customerReviews')}
                  </h4>
                  {productReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-[#06142F] dark:text-white">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-0.5 text-[#FF9000] font-bold">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {rev.rating}/5
                        </span>
                      </div>
                      <p className="text-[#52627A] dark:text-[#AAB4C5]">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSubmitOrder} className="space-y-4">
              {!availableInCountry && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
                  <Globe2 className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'notAvailableInCountry')}</span>
                </div>
              )}

              {/* Selected Package & Package Price Summary */}
              <div className="p-3.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {(product.brandKey || product.customLogoUrl) && (
                    <ServiceBrandLogo
                      brandKey={product.brandKey}
                      customLogoUrl={product.customLogoUrl}
                      size={36}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#06142F] dark:text-white truncate">
                      {lang === 'bn' ? product.titleBn : product.titleEn}
                      {activePackage && product.categoryId !== 'cat_ff_membership'
                        ? ` — ${lang === 'bn' ? activePackage.nameBn : activePackage.nameEn}`
                        : ''}{' '}
                      × {quantity}
                    </p>
                    <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                      {lang === 'bn' ? product.deliveryDurationBn : product.deliveryDurationEn}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#52627A] dark:text-[#AAB4C5]">
                    {lang === 'bn' ? 'প্যাকেজ মূল্য' : 'Package Price'}
                  </p>
                  <p className="text-xl font-extrabold font-mono-num text-[#FF9000] dark:text-[#FFAA24]">
                    {totalDisplayFormatted}
                  </p>
                  {unitPricing.displayCurrency !== 'BDT' && (
                    <p className="text-[10px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                      ≈ ৳{totalCostBdt}
                    </p>
                  )}
                </div>
              </div>

              {/* Package Selection Switcher (for Free Fire Membership & Top Up or multi-tier products) */}
              {siblingFfPackages.length > 1 ? (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                    {lang === 'bn' ? 'প্যাকেজ নির্বাচন (Package Selection)' : 'Package Selection'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {siblingFfPackages.map((sib) => {
                      const isSel = sib.id === product.id;
                      const sibPrice = resolvePrice(sib);
                      return (
                        <button
                          key={sib.id}
                          type="button"
                          onClick={() => {
                            setActiveProductOverride(sib);
                            const pkgs = getNormalizedPackages(sib);
                            setSelectedPackage(getFirstAvailablePackage(sib) || pkgs[0] || null);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            isSel
                              ? 'border-[#FF9000] bg-[#FFF7EE] dark:bg-[#0B1933] ring-1 ring-[#FF9000]/40'
                              : 'border-[#D5E0F2] dark:border-[#263752] bg-white dark:bg-[#06142F] hover:border-[#FF9000]/60'
                          }`}
                        >
                          <p className="text-xs font-extrabold text-[#06142F] dark:text-white truncate">
                            {lang === 'bn' ? sib.titleBn || sib.titleEn : sib.titleEn}
                          </p>
                          <p className="text-sm font-extrabold font-mono-num text-[#FF9000] dark:text-[#FFAA24] mt-0.5">
                            {sibPrice.formattedPrice}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : packages.length > 1 ? (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                    {lang === 'bn' ? 'প্যাকেজ নির্বাচন (Package Selection)' : 'Package Selection'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {packages.map((pkg) => {
                      const isSel = activePackage?.id === pkg.id;
                      const pkgAvail = getPackageAvailability(pkg, product);
                      const pkgOut = isProductOutOfStock || pkgAvail === 'out_of_stock';
                      const pkgPrice = resolvePrice(product, pkg);
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          disabled={pkgOut}
                          onClick={() => {
                            if (!pkgOut) setSelectedPackage(pkg);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            pkgOut
                              ? 'opacity-50 cursor-not-allowed border-red-300 dark:border-red-900/40'
                              : isSel
                                ? 'border-[#FF9000] bg-[#FFF7EE] dark:bg-[#0B1933] ring-1 ring-[#FF9000]/40 cursor-pointer'
                                : 'border-[#D5E0F2] dark:border-[#263752] bg-white dark:bg-[#06142F] hover:border-[#FF9000]/60 cursor-pointer'
                          }`}
                        >
                          <p className="text-[11px] font-extrabold text-[#06142F] dark:text-white truncate">
                            {lang === 'bn' ? pkg.nameBn : pkg.nameEn}
                          </p>
                          <p className="text-xs font-extrabold font-mono-num text-[#FF9000] dark:text-[#FFAA24] mt-0.5">
                            {pkgPrice.formattedPrice}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {!user && (
                <div className="p-3 rounded-xl bg-[#FFF7EE] dark:bg-[#0B1933] border border-[#FF9000]/35 dark:border-[#263752] flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#06142F] dark:text-white">{t(lang, 'loginRequiredDesc')}</span>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-3.5 py-1.5 rounded-lg dh-accent-gradient text-white font-bold shrink-0"
                  >
                    {t(lang, 'signIn')}
                  </button>
                </div>
              )}

              <ServiceOrderFormFields
                product={product}
                selectedPackage={activePackage}
                quantity={quantity}
                lang={lang}
                values={serviceValues}
                onChange={setServiceValues}
                referenceAttachmentUrl={referenceAttachmentUrl}
                onReferenceAttachmentChange={setReferenceAttachmentUrl}
              />

              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                  {t(lang, 'selectPaymentMethod')} ({countryInfo.flag} {countryInfo.nameEn})
                </label>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setMethod('wallet')}
                    className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                      method === 'wallet'
                        ? 'border-[#FF9000] bg-[#FFF7EE]/70 dark:bg-[#0B1933] ring-1 ring-[#FF9000]/40'
                        : 'border-[#D5E0F2] dark:border-[#263752] bg-white dark:bg-[#06142F] hover:border-[#FF9000]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <PaymentProviderLogo method="wallet" compact settings={settings} />
                      <span className="text-xs font-mono-num font-bold text-[#06142F] dark:text-white">
                        {formatBdt(walletBalance)}
                      </span>
                    </div>
                  </button>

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

              {method === 'wallet' ? (
                <div className="p-3.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs flex items-center gap-2.5">
                  <Wallet className="w-4 h-4 text-[#FF9000] shrink-0" />
                  <p className={walletSufficient ? 'text-[#06142F] dark:text-white' : 'text-rose-500 font-semibold'}>
                    {walletSufficient
                      ? lang === 'bn'
                        ? `যাচাইকৃত ব্যালেন্স ${formatBdt(walletBalance)} থেকে ${totalDisplayFormatted} তাৎক্ষণিক পরিশোধ হবে।`
                        : `${totalDisplayFormatted} will be deducted from your verified ${formatBdt(walletBalance)} wallet balance.`
                      : lang === 'bn'
                        ? `পর্যাপ্ত ব্যালেন্স নেই (আরও ${formatBdt(totalCostBdt - walletBalance)} প্রয়োজন)।`
                        : `Insufficient wallet balance (short by ${formatBdt(totalCostBdt - walletBalance)}).`}
                  </p>
                </div>
              ) : (
                <>
                  <SelectedPaymentInstructionCard
                    method={method}
                    settings={settings}
                    paymentMethods={paymentMethods}
                    amountBdt={totalCostBdt}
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
                        placeholder="TXN9B72K..."
                        className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num uppercase text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                      />
                    </div>
                  </div>

                  <ReceiptScreenshotUploadBox
                    receiptDataUrl={receiptDataUrl}
                    lang={lang}
                    onFileChange={handleReceiptChange}
                    onClear={() => setReceiptDataUrl('')}
                  />

                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-[11px] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                    <span>{t(lang, 'manualVerificationNotice')}</span>
                  </div>
                </>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 text-rose-600 dark:text-red-300 text-xs font-semibold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !activePkgPurchasable || (method === 'wallet' && !walletSufficient)}
                className="w-full py-3 rounded-xl dh-accent-gradient text-white font-bold text-sm shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? '...'
                  : !activePkgPurchasable
                    ? t(lang, 'outOfStock')
                    : lang === 'bn'
                      ? `অর্ডার কনফার্ম করুন · ${totalDisplayFormatted}`
                      : `Confirm Order · ${totalDisplayFormatted}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
