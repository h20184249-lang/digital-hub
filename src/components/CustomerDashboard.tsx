import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  Film,
  Gift,
  Globe,
  Heart,
  HelpCircle,
  History,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  MessageSquare,
  Moon,
  Package,
  Phone,
  PlusCircle,
  RefreshCw,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Star,
  Sun,
  Tag,
  Ticket,
  Trash2,
  Upload,
  User as UserIcon,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  changePasswordWithCurrent,
  regenerateRecoveryCode,
} from '../lib/authClient';
import {
  AdNetworkConfig,
  AdRewardTransaction,
  Advertisement,
  Announcement,
  AppNotification,
  AppRoute,
  AuthUser,
  Banner,
  Coupon,
  DownloadHistoryItem,
  GameItem,
  Language,
  ManagedAdUnitConfig,
  Order,
  Payment,
  PushNotificationPreferences,
  Referral,
  RewardedAdClaim,
  SiteSettings,
  SupportTicket,
  UserProfile,
  WalletAccount,
  WalletTransaction,
  WithdrawalRequest,
} from '../types/marketplace';
import type { MobileAppItem } from '../lib/mobileAppsCatalog';
import { t } from '../lib/i18n';
import {
  cancelCustomerOrder,
  compressImageToDataUrl,
  createSupportTicket,
  fetchMyCoinHistoryServer,
  formatDateShort,
  getTimeMs,
  markAllNotificationsRead,
  markNotificationRead,
  normalizeBangladeshPhoneClient,
  submitAccountDeletionRequestServer,
  submitCustomerReview,
  submitRewardedAdClaimServer,
  toggleAppFavorite,
  triggerLogoutAllDevicesServer,
  updateUserProfileFields,
} from '../lib/firestoreService';
import {
  fetchPushPreferences,
  getExistingSubscription,
  getNotificationPermission,
  isPushSupported,
  requestAndSubscribePush,
  savePushPreferences,
  unsubscribePush,
} from '../lib/pushClient';
import { BannerSlotView } from './BannerSlotView';
import { NativeAdRow } from './AutomaticAdEngine';
import { ManagedPlacementSlot } from './AdUnitFrame';
import { PaymentProviderLogo } from './BrandLogos';
import { getDhakaDateString } from '../lib/adProviderConfig';
import { DeveloperTeamSection } from './DeveloperTeamSection';
import { CountrySelectorModal } from './CountrySelectorModal';
import { useGlobalPreferences } from '../lib/currencyContext';

interface CustomerDashboardProps {
  initialTab?:
    | 'overview'
    | 'orders'
    | 'payments'
    | 'referrals'
    | 'rewards'
    | 'favorites'
    | 'downloads'
    | 'coupons'
    | 'notifications'
    | 'support'
    | 'profile';
  lang: Language;
  setLang: (l: Language) => void;
  user: AuthUser | null;
  profile: UserProfile | null;
  wallet: WalletAccount | null;
  walletTxs?: WalletTransaction[];
  adRewardTransactions?: AdRewardTransaction[];
  favoriteAppIds?: string[];
  downloadHistory?: DownloadHistoryItem[];
  totalDownloads?: number;
  mobileApps?: MobileAppItem[];
  games?: GameItem[];
  orders: Order[];
  payments: Payment[];
  referrals: Referral[];
  withdrawals?: WithdrawalRequest[];
  rewardClaims?: RewardedAdClaim[];
  announcements?: Announcement[];
  coupons: Coupon[];
  notifications: AppNotification[];
  tickets: SupportTicket[];
  banners: Banner[];
  advertisements?: Advertisement[];
  adNetworks?: AdNetworkConfig[];
  managedAdUnits?: ManagedAdUnitConfig[];
  settings: SiteSettings;
  isAdmin: boolean;
  onNavigate: (r: AppRoute) => void;
  onOpenAuth: () => void;
  onLogout: () => Promise<void>;
  tabRequest?: {
    tab: NonNullable<CustomerDashboardProps['initialTab']>;
    subFilter?: 'active' | 'history' | 'all';
    scrollTarget?: string;
    nonce: number;
  };
  onDeepLink?: (url: string) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  analyticsOptOut?: boolean;
  onToggleAnalyticsOptOut?: () => void;
}

const EMPTY_WALLET_TXS: WalletTransaction[] = [];
const EMPTY_AD_REWARD_TXS: AdRewardTransaction[] = [];
const EMPTY_STRING_IDS: string[] = [];
const EMPTY_DOWNLOAD_HISTORY: DownloadHistoryItem[] = [];
const EMPTY_MOBILE_APPS: MobileAppItem[] = [];
const EMPTY_GAMES: GameItem[] = [];
const EMPTY_WITHDRAWALS: WithdrawalRequest[] = [];
const EMPTY_REWARD_CLAIMS: RewardedAdClaim[] = [];
const EMPTY_ANNOUNCEMENTS: Announcement[] = [];
const EMPTY_ADVERTISEMENTS: Advertisement[] = [];
const EMPTY_AD_NETWORKS: AdNetworkConfig[] = [];
const EMPTY_MANAGED_AD_UNITS: ManagedAdUnitConfig[] = [];

const DEFAULT_PUSH_PREFS: PushNotificationPreferences = {
  userId: '',
  newOffers: true,
  importantAnnouncements: true,
  serviceUpdates: true,
  orderNotifications: true,
  paymentNotifications: true,
  accountNotifications: true,
  updatedAt: 0,
};

export function CustomerDashboard({
  initialTab = 'overview',
  lang,
  setLang,
  user,
  profile,
  wallet,
  walletTxs = EMPTY_WALLET_TXS,
  adRewardTransactions = EMPTY_AD_REWARD_TXS,
  favoriteAppIds = EMPTY_STRING_IDS,
  downloadHistory = EMPTY_DOWNLOAD_HISTORY,
  totalDownloads = 0,
  mobileApps = EMPTY_MOBILE_APPS,
  games = EMPTY_GAMES,
  orders,
  payments,
  referrals,
  withdrawals = EMPTY_WITHDRAWALS,
  rewardClaims = EMPTY_REWARD_CLAIMS,
  announcements = EMPTY_ANNOUNCEMENTS,
  coupons,
  notifications,
  tickets,
  banners,
  advertisements = EMPTY_ADVERTISEMENTS,
  adNetworks = EMPTY_AD_NETWORKS,
  managedAdUnits = EMPTY_MANAGED_AD_UNITS,
  settings,
  isAdmin,
  onNavigate,
  onOpenAuth,
  onLogout,
  tabRequest,
  onDeepLink,
  theme = 'dark',
  onToggleTheme,
  analyticsOptOut = false,
  onToggleAnalyticsOptOut,
}: CustomerDashboardProps) {
  const { countryInfo, currencyInfo } = useGlobalPreferences();
  const [tab, setTab] = useState(initialTab);
  const [ordersFilter, setOrdersFilter] = useState<'all' | 'active' | 'history'>('all');
  const appliedTabReqRef = useRef(0);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const [expandedFaqIdx, setExpandedFaqIdx] = useState<number | null>(0);
  const [notifFilter, setNotifFilter] = useState<'all' | 'new_app' | 'app_update' | 'announcement' | 'download' | 'payment' | 'support' | 'reward'>('all');
  const [coinFilter, setCoinFilter] = useState<'all' | 'daily_login' | 'watch_earn' | 'bonus' | 'redemption'>('all');
  const [liveCoinHistory, setLiveCoinHistory] = useState<AdRewardTransaction[] | null>(null);
  const [liveCoinBalance, setLiveCoinBalance] = useState<number | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [unfavoritingId, setUnfavoritingId] = useState('');

  // Push Notification Opt-In & Category Preferences state
  const pushSupported = isPushSupported();
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState('');
  const [pushPrefs, setPushPrefs] = useState<PushNotificationPreferences>(DEFAULT_PUSH_PREFS);

  useEffect(() => {
    if (!tabRequest?.nonce || appliedTabReqRef.current === tabRequest.nonce) return;
    appliedTabReqRef.current = tabRequest.nonce;
    setTab(tabRequest.tab);
    if (tabRequest.subFilter) {
      setOrdersFilter(tabRequest.subFilter);
    }
    if (tabRequest.scrollTarget) {
      setTimeout(() => {
        document.getElementById(tabRequest.scrollTarget!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [tabRequest]);

  useEffect(() => {
    if (tab !== 'notifications' || !user?.uid) return;
    let cancelled = false;
    setPushLoading(true);
    setPushError('');
    setPushPermission(getNotificationPermission());
    Promise.all([
      pushSupported ? getExistingSubscription() : Promise.resolve(null),
      fetchPushPreferences(),
    ])
      .then(([sub, prefs]) => {
        if (cancelled) return;
        setPushSubscribed(Boolean(sub));
        setPushPrefs(prefs);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPushLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, user?.uid, pushSupported]);

  useEffect(() => {
    if (tab !== 'rewards' || !user) return;
    fetchMyCoinHistoryServer()
      .then((res) => {
        if (res) {
          setLiveCoinHistory(res.transactions);
          setLiveCoinBalance(res.coinsAvailable);
        }
      })
      .catch(() => {});
  }, [tab, user?.uid, adRewardTransactions.length]);

  // Support ticket state
  const [ticketCategory, setTicketCategory] = useState('general');
  const [subject, setSubject] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [message, setMessage] = useState('');
  const [ticketScreenshot, setTicketScreenshot] = useState('');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);

  // Review & Order details modal state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [claimingNetId, setClaimingNetId] = useState('');

  // Profile form state
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || user?.phone || '');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [revokingSessions, setRevokingSessions] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const [deletionOpen, setDeletionOpen] = useState(false);
  const [deletionSubmitting, setDeletionSubmitting] = useState(false);
  const [deletionSubmittedId, setDeletionSubmittedId] = useState('');
  const [pwdFormOpen, setPwdFormOpen] = useState(false);
  const [localPwdSet, setLocalPwdSet] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenCurrentPwd, setRegenCurrentPwd] = useState('');
  const [regenBusy, setRegenBusy] = useState(false);
  const [freshRecoveryCode, setFreshRecoveryCode] = useState('');

  useEffect(() => {
    if (profile?.displayName && !displayName) setDisplayName(profile.displayName);
    if ((profile?.phone || user?.phone) && !phone) setPhone(profile?.phone || user?.phone || '');
    if (profile?.photoUrl && !photoUrl) setPhotoUrl(profile.photoUrl);
  }, [profile?.displayName, profile?.phone, profile?.photoUrl, user?.phone]);

  const orderStats = useMemo(() => {
    const pending = orders.filter(
      (o) => o.status === 'Verification Pending' || o.status === 'Pending Payment' || o.status === 'Processing'
    ).length;
    const completed = orders.filter((o) => o.status === 'Completed').length;
    const rejected = orders.filter((o) => o.status === 'Rejected' || o.status === 'Cancelled').length;
    return { total: orders.length, pending, completed, rejected };
  }, [orders]);

  const earningStats = useMemo(() => {
    const cashbackEarned = walletTxs
      .filter((tx) => tx.type === 'cashback' && tx.status === 'Approved')
      .reduce((s, tx) => s + (tx.amountBdt || 0), 0);
    const referralEarned = walletTxs
      .filter((tx) => tx.type === 'referral' && tx.status === 'Approved')
      .reduce((s, tx) => s + (tx.amountBdt || 0), 0);
    const adRewardsEarned = walletTxs
      .filter(
        (tx) =>
          (tx.type === 'rewarded_ad' || tx.type === 'watch_earn_coin_redeem') &&
          tx.status === 'Approved'
      )
      .reduce((s, tx) => s + (tx.amountBdt || 0), 0);
    const promoEarned = walletTxs
      .filter((tx) => tx.type === 'promo_credit' && tx.status === 'Approved')
      .reduce((s, tx) => s + (tx.amountBdt || 0), 0);
    const totalEarnings = cashbackEarned + referralEarned + adRewardsEarned + promoEarned;
    const totalWithdrawn = withdrawals
      .filter((w) => w.status === 'Paid' || w.status === 'Approved')
      .reduce((s, w) => s + (w.amountBdt || 0), 0);
    const pendingWithdrawal = withdrawals
      .filter((w) => w.status === 'Pending' || w.status === 'Processing')
      .reduce((s, w) => s + (w.amountBdt || 0), 0);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayStartMs = todayStart.getTime();

    const todaysBdtEarnings = walletTxs
      .filter(
        (tx) =>
          tx.status === 'Approved' &&
          ['cashback', 'referral', 'rewarded_ad', 'watch_earn_coin_redeem', 'promo_credit'].includes(tx.type) &&
          getTimeMs(tx.createdAt) >= todayStartMs
      )
      .reduce((s, tx) => s + (tx.amountBdt || 0), 0);

    const todaysCoinsEarned = adRewardTransactions
      .filter((tx) => tx.coins > 0 && tx.type !== 'coin_redemption' && getTimeMs(tx.createdAt) >= todayStartMs)
      .reduce((s, tx) => s + (tx.coins || 0), 0);

    return {
      totalEarnings,
      cashbackEarned,
      referralEarned,
      adRewardsEarned,
      totalWithdrawn,
      pendingWithdrawal,
      todaysBdtEarnings,
      todaysCoinsEarned,
    };
  }, [walletTxs, withdrawals, adRewardTransactions]);

  const favoriteApps = useMemo(() => {
    const idSet = new Set(favoriteAppIds);
    return mobileApps.filter((a) => idSet.has(a.id));
  }, [favoriteAppIds, mobileApps]);

  const appById = useMemo(() => {
    const map = new Map<string, MobileAppItem>();
    mobileApps.forEach((a) => map.set(a.id, a));
    return map;
  }, [mobileApps]);

  const gameById = useMemo(() => {
    const map = new Map<string, GameItem>();
    games.forEach((g) => map.set(g.id, g));
    return map;
  }, [games]);

  const filteredNotifications = useMemo(() => {
    if (notifFilter === 'all') return notifications;
    return notifications.filter((n) => {
      if (notifFilter === 'reward') return n.type === 'reward' || n.type === 'wallet' || n.type === 'referral';
      if (notifFilter === 'payment') return n.type === 'payment' || n.type === 'order';
      return n.type === notifFilter;
    });
  }, [notifications, notifFilter]);

  const recentActivity = useMemo(() => {
    type ActivityItem = {
      id: string;
      kind: 'wallet' | 'withdrawal' | 'order' | 'coin';
      title: string;
      subtitle: string;
      amountLabel?: string;
      amountTone?: 'credit' | 'debit' | 'neutral';
      status: string;
      ts: number;
    };
    const items: ActivityItem[] = [];

    walletTxs.slice(0, 6).forEach((tx) => {
      const isCredit =
        typeof tx.signedDeltaBdt === 'number'
          ? tx.signedDeltaBdt >= 0
          : !['purchase', 'withdrawal'].includes(tx.type);
      items.push({
        id: `tx_${tx.id}`,
        kind: 'wallet',
        title: tx.note || tx.type.replace(/_/g, ' '),
        subtitle: `${String(tx.method || 'wallet').toUpperCase()} · ${tx.transactionId}`,
        amountLabel: `${isCredit ? '+' : '-'}৳${Math.abs(tx.amountBdt || 0)}`,
        amountTone: isCredit ? 'credit' : 'debit',
        status: tx.status,
        ts: getTimeMs(tx.createdAt),
      });
    });

    adRewardTransactions.slice(0, 4).forEach((ct) => {
      const isRedeem = ct.type === 'coin_redemption' || ct.coins < 0;
      items.push({
        id: `coin_${ct.id}`,
        kind: 'coin',
        title: ct.note || ct.type.replace(/_/g, ' '),
        subtitle: `${ct.provider.toUpperCase()} · ${ct.bdtEquivalent ? `৳${ct.bdtEquivalent}` : 'Coins'}`,
        amountLabel: `${isRedeem ? '-' : '+'}${Math.abs(ct.coins)} Coins`,
        amountTone: isRedeem ? 'debit' : 'credit',
        status: ct.status,
        ts: getTimeMs(ct.createdAt),
      });
    });

    withdrawals.slice(0, 4).forEach((w) => {
      items.push({
        id: `wd_${w.id}`,
        kind: 'withdrawal',
        title:
          lang === 'bn'
            ? `উইথড্র রিকোয়েস্ট (${w.methodName || w.method.toUpperCase()})`
            : `Withdrawal (${w.methodName || w.method.toUpperCase()})`,
        subtitle: `${w.accountNumber}${w.payoutReference ? ` · Ref: ${w.payoutReference}` : ''}`,
        amountLabel: `৳${w.amountBdt}`,
        amountTone: w.status === 'Rejected' ? 'credit' : 'debit',
        status: w.status,
        ts: getTimeMs(w.createdAt),
      });
    });

    orders.slice(0, 4).forEach((o) => {
      items.push({
        id: `ord_${o.id}`,
        kind: 'order',
        title: lang === 'bn' ? o.productTitleBn || o.productTitleEn || 'অর্ডার' : o.productTitleEn || 'Order',
        subtitle: `#${o.orderNumber} · ${o.paymentMethod.toUpperCase()}`,
        amountLabel: `৳${o.totalPriceBdt}`,
        amountTone: 'neutral',
        status: o.status,
        ts: getTimeMs(o.createdAt),
      });
    });

    return items.sort((a, b) => b.ts - a.ts).slice(0, 10);
  }, [walletTxs, adRewardTransactions, withdrawals, orders, lang]);

  const incentivizedNetworks = useMemo(
    () =>
      adNetworks.filter(
        (n) =>
          n.enabled &&
          n.approvalStatus === 'active' &&
          n.supportsIncentivizedRewards === true &&
          n.provider !== 'adsense'
      ),
    [adNetworks]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto py-10 px-4 sm:px-6 space-y-8">
        <div className="max-w-xl mx-auto">
          <div className="dh-card rounded-3xl p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 text-[#FF9000] flex items-center justify-center mx-auto">
              <UserIcon className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-[#06142F] dark:text-white">{t(lang, 'loginRequiredTitle')}</h2>
            <p className="text-sm text-[#52627A] dark:text-[#AAB4C5]">{t(lang, 'loginRequiredDesc')}</p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-6 py-2.5 rounded-xl dh-accent-gradient text-white font-bold text-sm"
            >
              {t(lang, 'signIn')}
            </button>
          </div>
        </div>
        {initialTab !== 'orders' && <DeveloperTeamSection lang={lang} />}
      </div>
    );
  }

  const refCode = profile?.referralCode || `DH${user.uid.slice(0, 6).toUpperCase()}`;
  const referralUrl = `${window.location.origin}/register?ref=${refCode}`;

  const handleCopyRef = () => {
    navigator.clipboard.writeText(referralUrl).catch(() => {});
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1800);
  };

  const handleCopyUid = () => {
    navigator.clipboard.writeText(user.uid).catch(() => {});
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1800);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(refCode).catch(() => {});
    setFeedback(lang === 'bn' ? `রেফারেল কোড ${refCode} কপি হয়েছে।` : `Copied referral code ${refCode}.`);
  };

  const handleShareRef = async () => {
    const text =
      lang === 'bn'
        ? `DIGITAL HUB-এ জয়েন করুন আমার রেফারেল লিংক দিয়ে: ${referralUrl}`
        : `Join DIGITAL HUB with my invite link: ${referralUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'DIGITAL HUB Referral', text, url: referralUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopyRef();
  };

  const handleTicketScreenshotUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 0.78);
      setTicketScreenshot(dataUrl);
    } catch {
      setFeedback(lang === 'bn' ? 'স্ক্রিনশট আপলোড ব্যর্থ হয়েছে।' : 'Failed to process screenshot.');
    }
  };

  const handleTicketSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTicketSubmitting(true);
    setFeedback('');
    try {
      await createSupportTicket({
        userId: user.uid,
        userEmail: user.phone || user.email || '',
        subject,
        message,
        orderNumber,
        category: ticketCategory,
        screenshotDataUrl: ticketScreenshot || undefined,
      });
      setSubject('');
      setOrderNumber('');
      setMessage('');
      setTicketScreenshot('');
      setTicketCategory('general');
      setFeedback(lang === 'bn' ? 'সাপোর্ট টিকেট সফলভাবে জমা হয়েছে।' : 'Support ticket submitted successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Ticket submission failed.');
    } finally {
      setTicketSubmitting(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAllRead || unreadCount === 0) return;
    setMarkingAllRead(true);
    try {
      await markAllNotificationsRead();
      setFeedback(lang === 'bn' ? 'সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত হয়েছে।' : 'All notifications marked as read.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to mark notifications read.');
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleUnfavoriteApp = async (appId: string) => {
    if (unfavoritingId) return;
    setUnfavoritingId(appId);
    try {
      await toggleAppFavorite(appId);
    } catch {
      // Ignore transient error
    } finally {
      setUnfavoritingId('');
    }
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await compressImageToDataUrl(file, 400, 0.72);
    setPhotoUrl(url);
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setFeedback('');
    try {
      const normalizedBdPhone = normalizeBangladeshPhoneClient(phone);
      const phoneToSave = normalizedBdPhone || phone.trim();
      await updateUserProfileFields(user.uid, {
        displayName: displayName || user.displayName || 'Customer',
        phone: phoneToSave,
        language: lang,
        photoUrl,
      });
      if (normalizedBdPhone) {
        setPhone(normalizedBdPhone);
      }
      setFeedback(lang === 'bn' ? 'প্রোফাইল সফলভাবে আপডেট হয়েছে।' : 'Profile updated successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdBusy) return;
    if (newPwd.length < 6) {
      setFeedback(lang === 'bn' ? 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'New password must be at least 6 characters.');
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setFeedback(lang === 'bn' ? 'নতুন পাসওয়ার্ড দুটি মেলেনি।' : 'New passwords do not match.');
      return;
    }
    setPwdBusy(true);
    setFeedback('');
    try {
      await changePasswordWithCurrent({
        currentPassword: currentPwd,
        newPassword: newPwd,
        confirmPassword: confirmNewPwd,
      });
      setLocalPwdSet(true);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      setPwdFormOpen(false);
      setFeedback(lang === 'bn' ? 'পাসওয়ার্ড সফলভাবে সংরক্ষণ করা হয়েছে।' : 'Password updated successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setPwdBusy(false);
    }
  };

  const handleRegenerateRecoveryCode = async (e: FormEvent) => {
    e.preventDefault();
    if (regenBusy) return;
    setRegenBusy(true);
    setFeedback('');
    try {
      const res = await regenerateRecoveryCode(regenCurrentPwd);
      setFreshRecoveryCode(res.recoveryCode);
      setRegenCurrentPwd('');
      setRegenOpen(false);
      setFeedback(
        lang === 'bn'
          ? 'নতুন ব্যাকআপ রিকভারি কোড তৈরি হয়েছে। নিচ থেকে কপি করে নিরাপদে রাখুন।'
          : 'New backup recovery code generated. Copy and store it safely below.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not regenerate recovery code.');
    } finally {
      setRegenBusy(false);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    setReviewSubmitting(true);
    try {
      await submitCustomerReview({
        productId: reviewOrder.productId,
        orderId: reviewOrder.id,
        userId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Verified Buyer',
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewOrder(null);
      setReviewComment('');
      setFeedback(
        lang === 'bn'
          ? 'রিভিউ জমা হয়েছে! অ্যাডমিন অনুমোদনের পর প্রদর্শিত হবে।'
          : 'Review submitted! It will appear after admin approval.'
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleClaimRewardedAd = async (networkId: string) => {
    setFeedback('');
    setClaimingNetId(networkId);
    try {
      const res = await submitRewardedAdClaimServer(networkId);
      setFeedback(
        lang === 'bn'
          ? `৳${res.amountBdt} রিওয়ার্ড ক্লেইম জমা হয়েছে (${res.dailyCount}/${res.dailyLimit} আজকের সীমা)।`
          : `Submitted ৳${res.amountBdt} rewarded ad claim (${res.dailyCount}/${res.dailyLimit} today). Credits settle after admin verification.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setClaimingNetId('');
    }
  };

  const tabs = [
    { id: 'overview', label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: t(lang, 'navOrders'), icon: Package },
    { id: 'payments', label: lang === 'bn' ? 'পেমেন্ট' : 'Payments', icon: CreditCard },
    { id: 'rewards', label: lang === 'bn' ? 'কয়েন ও রিওয়ার্ড' : 'Coins & Rewards', icon: Star },
    {
      id: 'favorites',
      label: `${lang === 'bn' ? 'পছন্দের অ্যাপস' : 'Favorites'}${favoriteApps.length ? ` (${favoriteApps.length})` : ''}`,
      icon: Heart,
    },
    {
      id: 'downloads',
      label: `${lang === 'bn' ? 'ডাউনলোড হিস্টোরি' : 'Downloads'}${downloadHistory.length ? ` (${downloadHistory.length})` : ''}`,
      icon: Download,
    },
    { id: 'referrals', label: lang === 'bn' ? 'রেফারেল' : 'Referrals', icon: Gift },
    { id: 'coupons', label: lang === 'bn' ? 'কোড ও কুপন' : 'My Codes', icon: Ticket },
    {
      id: 'notifications',
      label: `${lang === 'bn' ? 'নোটিফিকেশন' : 'Alerts'}${unreadCount + announcements.length ? ` (${unreadCount})` : ''}`,
      icon: Bell,
    },
    { id: 'support', label: t(lang, 'navSupport'), icon: MessageSquare },
    { id: 'profile', label: lang === 'bn' ? 'প্রোফাইল' : 'Profile', icon: UserIcon },
  ] as const;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Dark Navy Profile Header Card */}
      <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#06183D] via-[#081A3B] to-[#0E2452] border border-[#263752] text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {profile?.photoUrl || photoUrl || user.photoURL ? (
            <img
              src={profile?.photoUrl || photoUrl || user.photoURL || ''}
              alt={profile?.displayName || 'Customer'}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#FF9800] shrink-0 shadow-md"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#FF9800] to-[#FFAA24] text-white flex items-center justify-center text-2xl font-extrabold shrink-0 shadow-md">
              {(profile?.displayName || user.displayName || user.phone || user.email || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FF9800]">
                DIGITAL HUB BD
              </span>
              {user.role === 'super_admin' && (
                <span className="px-2 py-0.5 rounded-md bg-[#FF9800] text-white text-[10px] font-extrabold uppercase tracking-wider">
                  Super Admin
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
                {profile?.displayName || user.displayName || 'DIGITAL HUB Customer'}
              </h1>
              {(profile?.verified === true || user.verified === true) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'ভেরিফাইড' : 'Verified'}</span>
                </span>
              )}
            </div>
            <p className="text-xs font-mono-num text-[#AAB4C5] truncate">
              {[profile?.email || user.email, profile?.phone || user.phone].filter(Boolean).join(' · ')}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleCopyUid}
                title={lang === 'bn' ? 'ইউজার আইডি কপি করুন' : 'Copy Unique User ID'}
                className="px-2.5 py-0.5 rounded-lg bg-[#06142F]/80 border border-[#263752] text-white text-[11px] font-mono-num font-bold inline-flex items-center gap-1 hover:border-[#FF9800] transition-colors cursor-pointer"
              >
                <span>ID: {user.uid}</span>
                <Copy className="w-3 h-3 text-[#FF9800]" />
                {copiedUid && (
                  <span className="text-emerald-400 ml-0.5">{lang === 'bn' ? 'কপিড' : 'Copied'}</span>
                )}
              </button>
              <span
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                  profile?.status === 'suspended'
                    ? 'bg-red-500/20 border border-red-400/40 text-red-300'
                    : 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-300'
                }`}
              >
                {profile?.status === 'suspended'
                  ? lang === 'bn'
                    ? 'সাসপেন্ডেড'
                    : 'Suspended'
                  : lang === 'bn'
                    ? 'সক্রিয় অ্যাকাউন্ট'
                    : 'Active'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="px-4 py-2.5 rounded-xl bg-[#FF9800] hover:bg-[#FFAA24] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'প্রোফাইল এডিট' : 'Edit Profile'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add-money')}
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5 text-[#FF9800]" />
            <span>{t(lang, 'navAddMoney')}</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="px-3.5 py-2.5 rounded-xl bg-[#06142F] border border-[#FF9800]/50 text-[#FF9800] hover:bg-[#FF9800] hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t(lang, 'navAdmin')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Scrollable Section Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#FF9800] text-white shadow-xs'
                  : 'bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] text-[#06183D] dark:text-[#AAB4C5] hover:border-[#FF9800] dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-[#16A34A] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-5">
          {/* 4 Core Statistics Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: lang === 'bn' ? 'ওয়ালেট ব্যালেন্স' : 'Wallet Balance',
                val: `৳${(wallet?.availableBalanceBdt || 0).toFixed(2)}`,
                sub: `${lang === 'bn' ? 'উইথড্র:' : 'Withdrawn:'} ৳${earningStats.totalWithdrawn.toFixed(0)}`,
                icon: Wallet,
                onClick: () => onNavigate('wallet'),
              },
              {
                label: lang === 'bn' ? 'মোট কয়েন' : 'Total Coins',
                val: `${(wallet?.coinsAvailable || 0).toLocaleString()}`,
                sub: `${lang === 'bn' ? 'আজীবন:' : 'Lifetime:'} ${(wallet?.coinsLifetimeEarned || 0).toLocaleString()}`,
                icon: Coins,
                onClick: () => setTab('rewards'),
              },
              {
                label: lang === 'bn' ? 'মোট অর্ডার' : 'Total Orders',
                val: `${orderStats.total}`,
                sub: `${orderStats.completed} ${lang === 'bn' ? 'সম্পন্ন' : 'completed'} · ${orderStats.pending} ${lang === 'bn' ? 'চলমান' : 'active'}`,
                icon: Package,
                onClick: () => setTab('orders'),
              },
              {
                label: lang === 'bn' ? 'রেফারেল আয়' : 'Referral Earnings',
                val: `৳${earningStats.referralEarned.toFixed(0)}`,
                sub: `${referrals.length} ${lang === 'bn' ? 'জন রেফার্ড' : 'referred'}`,
                icon: Users,
                onClick: () => setTab('referrals'),
              },
            ].map((stat) => {
              const StatIcon = stat.icon;
              return (
                <button
                  key={stat.label}
                  type="button"
                  onClick={stat.onClick}
                  className="text-left rounded-2xl p-4 bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] hover:border-[#FF9800] transition-all flex items-start justify-between gap-2.5 shadow-xs cursor-pointer group"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#64748B] dark:text-[#AAB4C5] truncate">
                      {stat.label}
                    </p>
                    <p className="text-xl sm:text-2xl font-extrabold font-mono-num text-[#06183D] dark:text-white mt-1 group-hover:text-[#FF9800] transition-colors">
                      {stat.val}
                    </p>
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#AAB4C5] mt-0.5 truncate">
                      {stat.sub}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                    <StatIcon className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* 4 Structured Profile Menu Sections (2-Column Desktop Grid, Clean Mobile Rows) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* MY ACCOUNT */}
            <div className="rounded-3xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] overflow-hidden shadow-xs">
              <div className="px-4 sm:px-5 py-3 bg-[#F3F6FC] dark:bg-[#081A3B] border-b border-[#DCE4F2] dark:border-[#263752]">
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C5]">
                  {lang === 'bn' ? 'আমার অ্যাকাউন্ট (MY ACCOUNT)' : 'MY ACCOUNT'}
                </h2>
              </div>
              <div className="divide-y divide-[#DCE4F2] dark:divide-[#263752]">
                {[
                  {
                    id: 'personal-info',
                    label: lang === 'bn' ? 'ব্যক্তিগত তথ্য' : 'Personal Information',
                    sub: [profile?.displayName || user.displayName, profile?.phone || user.phone || profile?.email || user.email]
                      .filter(Boolean)
                      .join(' · '),
                    icon: UserIcon,
                    onClick: () => setTab('profile'),
                  },
                  {
                    id: 'edit-profile',
                    label: lang === 'bn' ? 'প্রোফাইল এডিট' : 'Edit Profile',
                    sub: lang === 'bn' ? 'নাম, মোবাইল ও প্রোফাইল ছবি আপডেট' : 'Update name, phone & avatar',
                    icon: Edit3,
                    onClick: () => setTab('profile'),
                  },
                  {
                    id: 'change-password',
                    label: lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password',
                    sub: lang === 'bn' ? 'অ্যাকাউন্ট পাসওয়ার্ড আপডেট করুন' : 'Update your sign-in password',
                    icon: KeyRound,
                    onClick: () => {
                      setTab('profile');
                      setPwdFormOpen(true);
                      setTimeout(() => {
                        document
                          .getElementById('customer-security-section')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 90);
                    },
                  },
                  {
                    id: 'login-security',
                    label: lang === 'bn' ? 'লগইন ও নিরাপত্তা' : 'Login & Security',
                    sub: lang === 'bn' ? 'রিকভারি কোড ও সব ডিভাইস সেশন' : 'Recovery codes & active sessions',
                    icon: Shield,
                    onClick: () => {
                      setTab('profile');
                      setTimeout(() => {
                        document
                          .getElementById('customer-security-section')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 90);
                    },
                  },
                ].map((row) => {
                  const RowIcon = row.icon;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={row.onClick}
                      className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                          <RowIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] transition-colors truncate">
                            {row.label}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">{row.sub}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 group-hover:text-[#FF9800]" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* MY ACTIVITY */}
            <div className="rounded-3xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] overflow-hidden shadow-xs">
              <div className="px-4 sm:px-5 py-3 bg-[#F3F6FC] dark:bg-[#081A3B] border-b border-[#DCE4F2] dark:border-[#263752]">
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C5]">
                  {lang === 'bn' ? 'আমার কার্যক্রম (MY ACTIVITY)' : 'MY ACTIVITY'}
                </h2>
              </div>
              <div className="divide-y divide-[#DCE4F2] dark:divide-[#263752]">
                {[
                  {
                    id: 'orders',
                    label: lang === 'bn' ? 'আমার অর্ডারসমূহ' : 'My Orders',
                    sub: `${orderStats.completed} ${lang === 'bn' ? 'সম্পন্ন' : 'completed'} · ${orderStats.pending} ${lang === 'bn' ? 'চলমান' : 'active'}`,
                    badge: orderStats.pending > 0 ? String(orderStats.pending) : undefined,
                    icon: Package,
                    onClick: () => {
                      setOrdersFilter('all');
                      setTab('orders');
                    },
                  },
                  {
                    id: 'transactions',
                    label: lang === 'bn' ? 'আমার লেনদেন' : 'My Transactions',
                    sub: `${payments.length + walletTxs.length} ${lang === 'bn' ? 'টি রেকর্ড' : 'transactions recorded'}`,
                    icon: CreditCard,
                    onClick: () => setTab('payments'),
                  },
                  {
                    id: 'wallet',
                    label: lang === 'bn' ? 'আমার ওয়ালেট' : 'My Wallet',
                    sub: `${lang === 'bn' ? 'ব্যালেন্স:' : 'Balance:'} ৳${(wallet?.availableBalanceBdt || 0).toFixed(2)}`,
                    icon: Wallet,
                    onClick: () => onNavigate('wallet'),
                  },
                  {
                    id: 'referrals',
                    label: lang === 'bn' ? 'আমার রেফারেল' : 'My Referrals',
                    sub: `${referrals.length} ${lang === 'bn' ? 'জন বন্ধু' : 'friends'} · ৳${earningStats.referralEarned.toFixed(0)}`,
                    icon: Users,
                    onClick: () => setTab('referrals'),
                  },
                  {
                    id: 'reward-history',
                    label: lang === 'bn' ? 'রিওয়ার্ড ও কয়েন হিস্টোরি' : 'Reward History',
                    sub: `${(wallet?.coinsAvailable || 0).toLocaleString()} ${lang === 'bn' ? 'কয়েন উপলব্ধ' : 'coins available'}`,
                    icon: Star,
                    onClick: () => setTab('rewards'),
                  },
                  {
                    id: 'my-codes',
                    label: lang === 'bn' ? 'আমার কোড ও কুপন' : 'My Codes',
                    sub: `${orders.filter((o) => Boolean(o.adminNote?.trim())).length} ${lang === 'bn' ? 'ডেলিভার্ড কোড' : 'codes'} · ${coupons.length} ${lang === 'bn' ? 'কুপন' : 'coupons'}`,
                    icon: Ticket,
                    onClick: () => setTab('coupons'),
                  },
                ].map((row) => {
                  const RowIcon = row.icon;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={row.onClick}
                      className="w-full px-4 sm:px-5 py-3 min-h-[50px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                          <RowIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] transition-colors truncate">
                            {row.label}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">{row.sub}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {row.badge && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FF9800] text-white text-[10px] font-extrabold font-mono-num">
                            {row.badge}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] group-hover:text-[#FF9800]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SETTINGS */}
            <div className="rounded-3xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] overflow-hidden shadow-xs">
              <div className="px-4 sm:px-5 py-3 bg-[#F3F6FC] dark:bg-[#081A3B] border-b border-[#DCE4F2] dark:border-[#263752]">
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C5]">
                  {lang === 'bn' ? 'সেটিংস (SETTINGS)' : 'SETTINGS'}
                </h2>
              </div>
              <div className="divide-y divide-[#DCE4F2] dark:divide-[#263752]">
                {/* Language Settings */}
                <div className="px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white truncate">
                        {lang === 'bn' ? 'ভাষা সেটিংস' : 'Language Settings'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {lang === 'bn' ? 'বাংলা বা ইংরেজি নির্বাচন করুন' : 'Switch between English & Bangla'}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex rounded-xl bg-[#F3F6FC] dark:bg-[#0B1933] border border-[#DCE4F2] dark:border-[#263752] p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                        lang === 'en' ? 'bg-[#FF9800] text-white' : 'text-[#64748B] dark:text-[#AAB4C5]'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('bn')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                        lang === 'bn' ? 'bg-[#FF9800] text-white' : 'text-[#64748B] dark:text-[#AAB4C5]'
                      }`}
                    >
                      বাংলা
                    </button>
                  </div>
                </div>

                {/* Dark / Light Mode */}
                <div className="px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                      {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white truncate">
                        {lang === 'bn' ? 'ডার্ক / লাইট মোড' : 'Dark / Light Mode'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {theme === 'dark'
                          ? lang === 'bn'
                            ? 'বর্তমান: ডার্ক নেভি থিম'
                            : 'Active: Dark Navy Theme'
                          : lang === 'bn'
                            ? 'বর্তমান: লাইট ক্লিন থিম'
                            : 'Active: Clean Light Theme'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={theme === 'dark'}
                    onClick={() => onToggleTheme?.()}
                    className={`relative w-12 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                      theme === 'dark' ? 'bg-[#FF9800]' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        theme === 'dark' ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Country & Currency */}
                <button
                  type="button"
                  onClick={() => setCountryModalOpen(true)}
                  className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0 text-base">
                      {countryInfo.flag}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                        {lang === 'bn' ? 'দেশ ও কারেন্সি' : 'Country & Currency'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {lang === 'bn' ? countryInfo.nameBn : countryInfo.nameEn} · {currencyInfo.code} ({currencyInfo.symbol})
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 group-hover:text-[#FF9800]" />
                </button>

                {/* Notification Settings */}
                <button
                  type="button"
                  onClick={() => setTab('notifications')}
                  className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                      <BellRing className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                        {lang === 'bn' ? 'নোটিফিকেশন সেটিংস' : 'Notification Settings'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {unreadCount > 0
                          ? lang === 'bn'
                            ? `${unreadCount}টি অপঠিত বার্তা ও পুশ অ্যালার্ট`
                            : `${unreadCount} unread alerts & push preferences`
                          : lang === 'bn'
                            ? 'পুশ অ্যালার্ট ও অফার পছন্দ'
                            : 'Manage push & order alert channels'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FF9800] text-white text-[10px] font-extrabold font-mono-num">
                        {unreadCount}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] group-hover:text-[#FF9800]" />
                  </div>
                </button>

                {/* Privacy Settings */}
                <div>
                  <button
                    type="button"
                    onClick={() => setPrivacyOpen((v) => !v)}
                    className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                          {lang === 'bn' ? 'প্রাইভেসি সেটিংস' : 'Privacy Settings'}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                          {lang === 'bn' ? 'অ্যানালিটিক্স প্রাইভেসি, সেশন ও ডেটা' : 'Telemetry control, sessions & data'}
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 transition-transform ${
                        privacyOpen ? 'rotate-180 text-[#FF9800]' : ''
                      }`}
                    />
                  </button>
                  {privacyOpen && (
                    <div className="px-4 sm:px-5 pb-4 pt-2 bg-[#F3F6FC] dark:bg-[#0B1933]/60 border-t border-[#DCE4F2] dark:border-[#263752] space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752]">
                        <div>
                          <p className="font-bold text-[#06183D] dark:text-white">
                            {lang === 'bn' ? 'অ্যানালিটিক্স ট্র্যাকিং বন্ধ রাখুন' : 'Opt Out of Optional Analytics'}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5]">
                            {lang === 'bn'
                              ? 'চালু করলে ব্যক্তিগত ব্রাউজিং ইভেন্ট সংরক্ষণ করা হবে না'
                              : 'Disables optional storefront usage analytics'}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={analyticsOptOut}
                          onClick={() => onToggleAnalyticsOptOut?.()}
                          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                            analyticsOptOut ? 'bg-[#FF9800]' : 'bg-[#CBD5E1] dark:bg-[#263752]'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                              analyticsOptOut ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('profile');
                          setTimeout(() => {
                            document
                              .getElementById('customer-security-section')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 90);
                        }}
                        className="text-[11px] font-bold text-[#FF9800] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {lang === 'bn'
                            ? 'সেশন পরিচালনা ও অ্যাকাউন্ট ডিলিট অপশন দেখুন'
                            : 'Open Session Control & Account Deletion'}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* HELP & SUPPORT */}
            <div className="rounded-3xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] overflow-hidden shadow-xs">
              <div className="px-4 sm:px-5 py-3 bg-[#F3F6FC] dark:bg-[#081A3B] border-b border-[#DCE4F2] dark:border-[#263752]">
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C5]">
                  {lang === 'bn' ? 'হেল্প ও সাপোর্ট (HELP & SUPPORT)' : 'HELP & SUPPORT'}
                </h2>
              </div>
              <div className="divide-y divide-[#DCE4F2] dark:divide-[#263752]">
                <button
                  type="button"
                  onClick={() => setTab('support')}
                  className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                      <HelpCircle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                        {lang === 'bn' ? 'হেল্প সেন্টার' : 'Help Center'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {tickets.length} {lang === 'bn' ? 'টি সাপোর্ট টিকেট' : 'support tickets'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 group-hover:text-[#FF9800]" />
                </button>

                <div>
                  <button
                    type="button"
                    onClick={() => setFaqOpen((v) => !v)}
                    className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                          {lang === 'bn' ? 'সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)' : 'FAQ'}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                          {lang === 'bn' ? 'অর্ডার, পেমেন্ট ও রিফান্ড উত্তর' : 'Quick answers about orders & wallet'}
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 transition-transform ${
                        faqOpen ? 'rotate-180 text-[#FF9800]' : ''
                      }`}
                    />
                  </button>
                  {faqOpen && (
                    <div className="px-4 sm:px-5 pb-4 pt-2 bg-[#F3F6FC] dark:bg-[#0B1933]/60 border-t border-[#DCE4F2] dark:border-[#263752] space-y-2 text-xs">
                      {[
                        {
                          q: lang === 'bn' ? 'অর্ডার ডেলিভারি হতে কতক্ষণ সময় লাগে?' : 'How fast are digital orders delivered?',
                          a: lang === 'bn'
                            ? 'পেমেন্ট যাচাইয়ের পর গেমিং টপ-আপ সাধারণত ১-৫ মিনিটে এবং সাবস্ক্রিপশন ৫-২০ মিনিটে ডেলিভারি হয়।'
                            : 'Gaming top-ups are fulfilled within 1-5 minutes after payment approval, and subscriptions within 5-20 minutes.',
                        },
                        {
                          q: lang === 'bn' ? 'ওয়ালেট থেকে টাকা কীভাবে ব্যবহার করবো?' : 'How do I use my Wallet Balance?',
                          a: lang === 'bn'
                            ? 'চেকআউটে পেমেন্ট মেথড হিসেবে Wallet নির্বাচন করলে সাথে সাথে পেমেন্ট সম্পন্ন হয়ে যাবে।'
                            : 'Select Wallet Balance at checkout for instant one-tap payment without sending manual TxIDs.',
                        },
                        {
                          q: lang === 'bn' ? 'ডেলিভার্ড রিডিম কোড কোথায় দেখবো?' : 'Where can I find my delivered codes?',
                          a: lang === 'bn'
                            ? 'আপনার ডেলিভারি হওয়া সকল কোড "My Codes" অথবা অর্ডারের Details-এ সংরক্ষিত থাকে।'
                            : 'All delivered codes and credentials appear in My Codes as well as inside your Order Details modal.',
                        },
                      ].map((faq, idx) => (
                        <div
                          key={faq.q}
                          className="rounded-xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedFaqIdx(expandedFaqIdx === idx ? null : idx)}
                            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left font-bold text-[#06183D] dark:text-white cursor-pointer"
                          >
                            <span>{faq.q}</span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#FF9800] shrink-0 transition-transform ${
                                expandedFaqIdx === idx ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {expandedFaqIdx === idx && (
                            <p className="px-3 pb-2.5 text-[11px] text-[#64748B] dark:text-[#AAB4C5]">
                              {faq.a}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <a
                  href={settings.whatsappLink || 'https://wa.me/8801352838945'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <MessageCircle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                        {lang === 'bn' ? 'হোয়াটসঅ্যাপ সাপোর্ট' : 'WhatsApp Support'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {lang === 'bn' ? 'তাৎক্ষণিক চ্যাট সাপোর্ট' : 'Chat directly on WhatsApp'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 group-hover:text-[#FF9800]" />
                </a>

                <a
                  href={settings.telegramLink || 'https://t.me/+ei_nW2j9KPE4Yjk1'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Send className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                        {lang === 'bn' ? 'টেলিগ্রাম সাপোর্ট' : 'Telegram Support'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {lang === 'bn' ? 'অফিশিয়াল চ্যানেল ও আপডেট' : 'Official Telegram community & help'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 group-hover:text-[#FF9800]" />
                </a>

                <button
                  type="button"
                  onClick={() => setTab('support')}
                  className="w-full px-4 sm:px-5 py-3.5 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[#F3F6FC] dark:hover:bg-[#0B1933]/70 transition-colors text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#06183D] dark:text-white group-hover:text-[#FF9800] truncate">
                        {lang === 'bn' ? 'অ্যাডমিনের সাথে যোগাযোগ' : 'Contact Admin'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] truncate">
                        {lang === 'bn' ? 'সাপোর্ট টিকেট খুলুন' : 'Open a direct support ticket'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#AAB4C5] shrink-0 group-hover:text-[#FF9800]" />
                </button>
              </div>
            </div>
          </div>

          {/* ACCOUNT ACTIONS */}
          <div className="rounded-3xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] p-4 shadow-xs">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C5] mb-3 px-1">
              {lang === 'bn' ? 'অ্যাকাউন্ট অ্যাকশন (ACCOUNT ACTIONS)' : 'ACCOUNT ACTIONS'}
            </p>
            <button
              type="button"
              onClick={() => {
                onLogout().catch(() => {});
              }}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 text-[#DC2626] dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{lang === 'bn' ? 'লগআউট করুন' : 'Logout'}</span>
            </button>
          </div>

          {/* Quick Referral Invite & Wallet Actions Bar */}
          <div className="dh-card rounded-3xl p-4 sm:p-5 dark:bg-[#192943] dark:border-[#263752] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF9000] flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'রেফারেল কোড ও ইনভাইট লিংক' : 'Referral Code & Invite Link'}
              </p>
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? `বন্ধুদের ইনভাইট করে প্রতি যোগ্য রেফারেলে ৳${settings.referralBonusBdt} বোনাস পান (${referrals.length} জন রেফার্ড)।`
                  : `Earn ৳${settings.referralBonusBdt} per qualified referral (${referrals.length} referred so far).`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num font-extrabold text-[#06142F] dark:text-white inline-flex items-center gap-1.5 hover:border-[#FF9000]"
              >
                <span>{refCode}</span>
                <Copy className="w-3.5 h-3.5 text-[#FF9000]" />
              </button>
              <button
                type="button"
                onClick={handleCopyRef}
                className="px-3.5 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedRef ? (lang === 'bn' ? 'লিংক কপি হয়েছে!' : 'Link Copied!') : lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={handleShareRef}
                className="px-3.5 py-2 rounded-xl bg-[#06142F] dark:bg-[#0B1933] border border-transparent dark:border-[#263752] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5 text-[#FF9000]" />
                {lang === 'bn' ? 'শেয়ার' : 'Share'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('wallet')}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'উইথড্র করুন' : 'Withdraw'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Recent Activity Feed */}
            <div className="dh-card rounded-3xl p-5 dark:bg-[#192943] dark:border-[#263752]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#FF9000]" />
                  {lang === 'bn' ? 'সাম্প্রতিক কার্যক্রম' : 'Recent Activity'}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('wallet')}
                  className="text-xs font-bold text-[#FF9000] hover:underline inline-flex items-center gap-0.5"
                >
                  {lang === 'bn' ? 'ওয়ালেট লেজার' : 'Wallet Ledger'}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {recentActivity.length === 0 ? (
                <p className="text-sm text-[#52627A] dark:text-[#AAB4C5] py-6 text-center">
                  {lang === 'bn' ? 'এখনো কোনো কার্যক্রম রেকর্ড হয়নি।' : 'No account activity recorded yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#D5E0F2] dark:divide-[#263752]">
                  {recentActivity.map((act) => (
                    <div key={act.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#06142F] dark:text-white truncate">
                          {act.title}
                        </p>
                        <p className="text-[11px] font-mono-num text-[#52627A] dark:text-[#AAB4C5] truncate">
                          {act.subtitle} · {formatDateShort(act.ts, lang)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        {act.amountLabel && (
                          <p
                            className={`text-xs sm:text-sm font-mono-num font-extrabold ${
                              act.amountTone === 'credit'
                                ? 'text-[#16A34A]'
                                : act.amountTone === 'debit'
                                  ? 'text-[#DC2626]'
                                  : 'text-[#06142F] dark:text-white'
                            }`}
                          >
                            {act.amountLabel}
                          </p>
                        )}
                        <span className="text-[10px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                          {act.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div className="dh-card rounded-3xl p-5 dark:bg-[#192943] dark:border-[#263752]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#06142F] dark:text-white">
                  {lang === 'bn' ? 'সাম্প্রতিক অর্ডার' : 'Recent Orders'}
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-bold text-[#FF9000] hover:underline"
                >
                  {t(lang, 'viewAll')} →
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="text-sm text-[#52627A] dark:text-[#AAB4C5] py-6 text-center">
                  {lang === 'bn' ? 'এখনো কোনো অর্ডার নেই।' : 'No orders placed yet.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {orders.slice(0, 5).map((ord) => (
                    <div
                      key={ord.id}
                      className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#06142F] dark:text-white truncate">
                          {lang === 'bn' ? ord.productTitleBn || ord.productTitleEn : ord.productTitleEn || ord.productTitleBn}
                          {ord.selectedPackageName ? (
                            <span className="ml-1.5 text-xs font-semibold text-[#FF9000]">
                              ({ord.selectedPackageName})
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] font-mono-num">
                          #{ord.orderNumber} · {ord.paymentMethod.toUpperCase()} · {formatDateShort(ord.createdAt, lang)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="font-mono-num font-extrabold text-sm text-[#FF9000]">৳{ord.totalPriceBdt}</span>
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold text-[#06142F] dark:text-white">
                          {ord.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(ord)}
                          className="px-2.5 py-1 rounded-lg bg-[#06142F] dark:bg-[#FF9000] text-white text-[11px] font-bold flex items-center gap-1 hover:bg-[#FF9000] transition-colors"
                        >
                          <Eye className="w-3 h-3" />
                          {lang === 'bn' ? 'বিস্তারিত' : 'Details'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Account Information + Favorite Apps Quick Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="dh-card rounded-3xl p-5 dark:bg-[#192943] dark:border-[#263752] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-[#FF9000]" />
                  {lang === 'bn' ? 'অ্যাকাউন্ট তথ্য' : 'Account Information'}
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className="text-xs font-bold text-[#FF9000] hover:underline"
                >
                  {lang === 'bn' ? 'সম্পাদনা' : 'Manage'} →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-transparent dark:border-[#263752]">
                  <span className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] block">
                    {lang === 'bn' ? 'নাম' : 'Account Name'}
                  </span>
                  <strong className="text-[#06142F] dark:text-white truncate block">
                    {profile?.displayName || user.displayName || 'Customer'}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-transparent dark:border-[#263752]">
                  <span className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] block">
                    {lang === 'bn' ? 'লগইন মাধ্যম' : 'Sign-in Method'}
                  </span>
                  <strong className="text-[#06142F] dark:text-white uppercase">
                    {profile?.authMethod || user.authMethod || 'phone'}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-transparent dark:border-[#263752]">
                  <span className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] block">
                    {lang === 'bn' ? 'যোগদানের তারিখ' : 'Member Since'}
                  </span>
                  <strong className="text-[#06142F] dark:text-white font-mono-num">
                    {formatDateShort(profile?.createdAt, lang)}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-transparent dark:border-[#263752]">
                  <span className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] block">
                    {lang === 'bn' ? 'ফোন / ইমেইল' : 'Contact'}
                  </span>
                  <strong className="text-[#06142F] dark:text-white font-mono-num truncate block">
                    {profile?.phone || user.phone || profile?.email || user.email || '-'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="dh-card rounded-3xl p-5 dark:bg-[#192943] dark:border-[#263752] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#FF9000]" />
                  {lang === 'bn' ? 'পছন্দের অ্যাপস' : 'Favorite Apps'} ({favoriteApps.length})
                </h2>
                <button
                  type="button"
                  onClick={() => (favoriteApps.length > 0 ? setTab('favorites') : onNavigate('mobile-apps'))}
                  className="text-xs font-bold text-[#FF9000] hover:underline"
                >
                  {favoriteApps.length > 0
                    ? lang === 'bn'
                      ? 'সব দেখুন →'
                      : 'View All →'
                    : lang === 'bn'
                      ? 'অ্যাপ স্টোর →'
                      : 'Browse Apps →'}
                </button>
              </div>
              {favoriteApps.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] text-center space-y-2">
                  <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                    {lang === 'bn'
                      ? 'আপনি এখনো কোনো মোবাইল অ্যাপ ফেভারিট করেননি।'
                      : 'You have not saved any favorite mobile apps yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('mobile-apps')}
                    className="px-3.5 py-1.5 rounded-xl dh-accent-gradient text-white text-xs font-bold"
                  >
                    {lang === 'bn' ? 'Mobile App Store দেখুন' : 'Explore Mobile App Store'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {favoriteApps.slice(0, 4).map((app) => (
                    <div
                      key={app.id}
                      className="p-2.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigate('mobile-apps')}
                        className="flex items-center gap-2.5 min-w-0 text-left"
                      >
                        <img
                          src={app.iconUrl}
                          alt={app.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#D5E0F2] dark:border-[#263752]"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#06142F] dark:text-white truncate">
                            {app.name}
                          </p>
                          <p className="text-[10px] text-[#52627A] dark:text-[#AAB4C5] truncate">
                            {app.version ? `v${app.version}` : app.developer}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={unfavoritingId === app.id}
                        onClick={() => handleUnfavoriteApp(app.id)}
                        title={lang === 'bn' ? 'সরিয়ে ফেলুন' : 'Remove favorite'}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                      >
                        <Heart className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Download History Card (Synced from DB analytics_events) */}
          <div className="dh-card rounded-3xl p-5 dark:bg-[#192943] dark:border-[#263752] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                <Download className="w-4 h-4 text-[#FF9000]" />
                {lang === 'bn' ? 'সাম্প্রতিক ডাউনলোড ও প্লে হিস্টোরি' : 'Recent Downloads & Plays'}
              </h2>
              <button
                type="button"
                onClick={() => setTab('downloads')}
                className="text-xs font-bold text-[#FF9000] hover:underline cursor-pointer"
              >
                {lang === 'bn' ? 'সব হিস্টোরি →' : 'Full History →'}
              </button>
            </div>
            {downloadHistory.length === 0 ? (
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-3 text-center">
                {lang === 'bn'
                  ? 'এখনো কোনো অ্যাপ বা গেম ডাউনলোড/প্লে রেকর্ড হয়নি।'
                  : 'No app downloads or game plays recorded yet.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {downloadHistory.slice(0, 3).map((dl) => {
                  const matchedApp = dl.contentType === 'app' ? appById.get(dl.contentId) : undefined;
                  const matchedGame = dl.contentType === 'game' ? gameById.get(dl.contentId) : undefined;
                  const itemTitle =
                    matchedApp?.name ||
                    (matchedGame ? (lang === 'bn' ? matchedGame.titleBn : matchedGame.titleEn) : '') ||
                    dl.contentId;
                  return (
                    <button
                      key={dl.id}
                      type="button"
                      onClick={() => onNavigate(dl.contentType === 'game' ? 'games-store' : 'mobile-apps')}
                      className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-left hover:border-[#FF9000] transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-extrabold text-[#06142F] dark:text-white truncate">
                        {itemTitle}
                      </p>
                      <p className="text-[10px] font-mono-num text-[#52627A] dark:text-[#AAB4C5] mt-0.5 truncate">
                        {dl.contentType.toUpperCase()} · {dl.eventType.replace(/_/g, ' ')} · {formatDateShort(dl.createdAt, lang)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-4 rounded-3xl bg-gradient-to-r from-[#06142F] via-[#0B1933] to-[#192943] border border-[#263752] text-white flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase text-[#FFAA24] flex items-center gap-1.5">
                <Film className="w-4 h-4" />
                {lang === 'bn' ? 'ওয়াচ অ্যান্ড আর্ন (S2S ভেরিফায়েড)' : 'Watch & Earn (S2S Verified)'}
              </p>
              <p className="text-xs text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'অনুমোদিত ইনসেন্টিভাইজড সেশনে অংশ নিয়ে কয়েন আয় করুন এবং ওয়ালেটে কনভার্ট করুন।'
                  : 'Complete verified incentivized sessions to earn coins and redeem them into your DIGITAL HUB wallet.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('watch-earn')}
              className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold shrink-0"
            >
              {lang === 'bn' ? 'Watch & Earn খুলুন →' : 'Open Watch & Earn →'}
            </button>
          </div>

          <NativeAdRow
            placement="dashboard_promo"
            advertisements={advertisements}
            adNetworks={adNetworks}
            adsEnabled={settings.adsEnabled}
            lang={lang}
            maxCards={2}
          />

          <DeveloperTeamSection lang={lang} />
        </div>
      )}

      {tab === 'orders' && (() => {
        const ACTIVE_STATUSES = new Set([
          'New',
          'Pending Payment',
          'Verification Pending',
          'Paid',
          'Payment Approved',
          'Processing',
        ]);
        const filteredOrders = orders.filter((ord) => {
          if (ordersFilter === 'active') return ACTIVE_STATUSES.has(ord.status);
          if (ordersFilter === 'history') return !ACTIVE_STATUSES.has(ord.status);
          return true;
        });
        return (
          <div className="dh-card rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white">{t(lang, 'navOrders')}</h2>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', bn: 'সব অর্ডার', en: 'All Orders' },
                    { id: 'active', bn: 'চলমান অর্ডার', en: 'Active Orders' },
                    { id: 'history', bn: 'অর্ডার হিস্টোরি', en: 'Order History' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setOrdersFilter(pill.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors ${
                      ordersFilter === pill.id
                        ? 'bg-[#FF9000] text-white'
                        : 'bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] hover:border-[#FF9000]'
                    }`}
                  >
                    {lang === 'bn' ? pill.bn : pill.en}
                  </button>
                ))}
              </div>
            </div>
            {filteredOrders.length === 0 ? (
              <p className="text-sm text-[#52627A] dark:text-[#AAB4C5] py-8 text-center">
                {lang === 'bn' ? 'এই তালিকায় কোনো অর্ডার পাওয়া যায়নি।' : 'No orders found in this view.'}
              </p>
            ) : (
              filteredOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono-num font-bold text-[#FF9000]">#{ord.orderNumber}</span>
                      <span className="px-2.5 py-0.5 rounded-md bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold text-[#06142F] dark:text-white">
                        {ord.status}
                      </span>
                      <span className="text-xs text-[#52627A] dark:text-[#AAB4C5]">{formatDateShort(ord.createdAt, lang)}</span>
                    </div>
                    <p className="text-sm font-bold text-[#06142F] dark:text-white">
                      {lang === 'bn' ? ord.productTitleBn || ord.productTitleEn : ord.productTitleEn}
                      {ord.selectedPackageName ? (
                        <span className="ml-1.5 text-xs font-semibold text-[#FF9000]">
                          [{ord.selectedPackageName}]
                        </span>
                      ) : null}
                    </p>
                    {ord.itemsSummary && <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">{ord.itemsSummary}</p>}
                    {ord.adminNote && (
                      <p className="text-xs font-semibold text-[#16A34A]">
                        {lang === 'bn' ? 'ডেলিভারি নোট:' : 'Delivery Note:'} {ord.adminNote}
                      </p>
                    )}
                    {ord.rejectionReason && (
                      <p className="text-xs font-semibold text-[#DC2626]">
                        {lang === 'bn' ? 'বাতিলের কারণ:' : 'Reason:'} {ord.rejectionReason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="text-base font-extrabold font-mono-num text-[#06142F] dark:text-white mr-2">
                      ৳{ord.totalPriceBdt}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(ord)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-white text-xs font-bold flex items-center gap-1 hover:border-[#FF9000]"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#FF9000]" />
                      {lang === 'bn' ? 'ট্র্যাক / বিস্তারিত' : 'Track / Details'}
                    </button>
                    {(ord.status === 'Pending Payment' || ord.status === 'Verification Pending') && (
                      <button
                        type="button"
                        onClick={() =>
                          cancelCustomerOrder(ord.id, {
                            customerId: ord.customerId,
                            orderNumber: ord.orderNumber,
                          }).then(() =>
                            setFeedback(
                              lang === 'bn'
                                ? `অর্ডার #${ord.orderNumber} বাতিল করা হয়েছে।`
                                : `Order #${ord.orderNumber} cancelled.`
                            )
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-[#DC2626] text-xs font-bold flex items-center gap-1 hover:bg-red-100 dark:hover:bg-red-950/60"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
                      </button>
                    )}
                    {ord.status === 'Completed' && (
                      <button
                        type="button"
                        onClick={() => setReviewOrder(ord)}
                        className="px-3 py-1.5 rounded-xl dh-accent-gradient text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Star className="w-3.5 h-3.5" />
                        {lang === 'bn' ? 'রিভিউ লিখুন' : 'Write Review'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        );
      })()}

      {tab === 'payments' && (
        <div className="dh-card rounded-3xl p-5 space-y-3">
          <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
            {lang === 'bn' ? 'পেমেন্ট যাচাইকরণ ইতিহাস' : 'Payment Verification History'}
          </h2>
          {payments.length === 0 ? (
            <p className="text-sm text-[#52627A] dark:text-[#AAB4C5] py-8 text-center">
              {lang === 'bn' ? 'কোনো পেমেন্ট রেকর্ড নেই।' : 'No payment records yet.'}
            </p>
          ) : (
            payments.map((pay) => (
              <div
                key={pay.id}
                className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3">
                  <PaymentProviderLogo method={pay.method} compact settings={settings} />
                  <div>
                    <p className="text-sm font-bold text-[#06142F] dark:text-white">
                      <span className="font-mono-num">{pay.transactionId}</span>
                    </p>
                    <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                      {pay.purpose === 'add_money' ? 'Add Money' : `Order #${pay.orderNumber || pay.orderId}`} ·{' '}
                      {pay.senderNumber} → {pay.receiverNumber}
                    </p>
                    {pay.rejectionReason && (
                      <p className="text-xs text-[#DC2626] font-semibold mt-0.5">{pay.rejectionReason}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-extrabold font-mono-num text-[#FF9000]">৳{pay.amountBdt}</span>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      pay.status === 'Approved'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-[#16A34A]'
                        : pay.status === 'Rejected'
                          ? 'bg-red-100 dark:bg-red-950/60 text-[#DC2626]'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {pay.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'rewards' && (
        <div className="space-y-5">
          {/* Cashback Program & History */}
          <div className="dh-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
                  {lang === 'bn' ? 'অর্ডার ক্যাশব্যাক প্রোগ্রাম' : 'Order Cashback Program'}
                </h2>
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                  {settings.cashbackEnabled !== false
                    ? lang === 'bn'
                      ? `প্রতিটি সম্পন্ন অর্ডারে (ন্যূনতম ৳${settings.cashbackMinOrderBdt ?? 100}) ${settings.cashbackPercent ?? 2}% ক্যাশব্যাক (সর্বোচ্চ ৳${settings.cashbackMaxPerOrderBdt ?? 100}) সরাসরি ওয়ালেটে যোগ হয়।`
                      : `Earn ${settings.cashbackPercent ?? 2}% cashback (up to ৳${settings.cashbackMaxPerOrderBdt ?? 100} per order) on completed orders ≥ ৳${settings.cashbackMinOrderBdt ?? 100}.`
                    : lang === 'bn'
                      ? 'ক্যাশব্যাক প্রোগ্রাম বর্তমানে বন্ধ আছে।'
                      : 'Cashback program is currently paused by admin.'}
                </p>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-[#16A34A] dark:text-emerald-400 font-mono-num font-extrabold text-sm">
                {lang === 'bn' ? 'মোট ক্যাশব্যাক:' : 'Total Earned:'} ৳{earningStats.cashbackEarned}
              </div>
            </div>

            {walletTxs.filter((tx) => tx.type === 'cashback').length === 0 ? (
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">
                {lang === 'bn' ? 'এখনো কোনো ক্যাশব্যাক যোগ হয়নি।' : 'No cashback transactions credited yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {walletTxs
                  .filter((tx) => tx.type === 'cashback')
                  .map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#06142F] dark:text-white">{tx.note || 'Order Cashback'}</p>
                        <p className="text-[#52627A] dark:text-[#AAB4C5]">{formatDateShort(tx.createdAt, lang)}</p>
                      </div>
                      <span className="font-mono-num font-extrabold text-[#16A34A] dark:text-emerald-400">+৳{tx.amountBdt}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Policy-Compliant Rewarded Ads */}
          <div className="dh-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
                  {lang === 'bn' ? 'রিওয়ার্ডেড অ্যাড (পলিসি-সম্মত)' : 'Rewarded Ads (Policy-Compliant)'}
                </h2>
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                  {lang === 'bn'
                    ? `প্রতি ভেরিফায়েড রিওয়ার্ড ক্লেইমে ৳${settings.rewardedAdAmountBdt ?? 2} · দৈনিক সীমা: ${settings.rewardedAdDailyLimit ?? 10}টি · কুলডাউন: ${settings.rewardedAdCooldownMinutes ?? 5} মিনিট। (Google AdSense কখনোই রিওয়ার্ডেড হিসেবে ব্যবহার করা হয় না)`
                    : `Earn ৳${settings.rewardedAdAmountBdt ?? 2} per verified incentivized ad claim · Daily cap: ${settings.rewardedAdDailyLimit ?? 10} · Cooldown: ${settings.rewardedAdCooldownMinutes ?? 5}m. (Google AdSense is strictly excluded from incentivized clicks)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('wallet')}
                className="px-4 py-2 rounded-xl bg-[#06142F] dark:bg-[#0B1933] border border-[#263752] text-white text-xs font-bold hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors"
              >
                {lang === 'bn' ? 'ওয়ালেট ও উইথড্র দেখুন' : 'Go to Wallet & Withdraw'}
              </button>
            </div>

            {settings.rewardedAdEnabled === false ? (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 font-semibold">
                {lang === 'bn'
                  ? 'রিওয়ার্ডেড অ্যাড বর্তমানে অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে।'
                  : 'Rewarded ads are currently paused by the administrator.'}
              </div>
            ) : incentivizedNetworks.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'এই মুহূর্তে কোনো অনুমোদিত ইনসেন্টিভাইজড অ্যাড নেটওয়ার্ক সক্রিয় নেই। অ্যাডমিন প্যানেল থেকে সাপোর্টেড নেটওয়ার্ক সক্রিয় করলে এখানে দেখতে পাবেন।'
                  : 'No incentivized-compatible ad networks are currently active. Admin must explicitly enable a non-AdSense incentivized network before claims open.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {incentivizedNetworks.map((net) => {
                  const todayStr = getDhakaDateString();
                  const todayCount = rewardClaims.filter((c) => c.claimDate === todayStr && c.status !== 'Rejected').length;
                  const limit = settings.rewardedAdDailyLimit ?? 10;
                  return (
                    <div
                      key={net.id}
                      className="p-4 rounded-2xl bg-[#FFF7EE] dark:bg-[#0B1933] border border-[#FF9000]/30 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#06142F] dark:text-white">{net.name}</p>
                        <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] uppercase">
                          {net.provider} · {todayCount}/{limit} {lang === 'bn' ? 'আজকের ক্লেইম' : 'today'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={
                          claimingNetId === net.id ||
                          profile?.status === 'suspended' ||
                          todayCount >= limit
                        }
                        onClick={() => handleClaimRewardedAd(net.id)}
                        className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold disabled:opacity-50 shrink-0"
                      >
                        {claimingNetId === net.id
                          ? '...'
                          : `${lang === 'bn' ? 'ক্লেইম' : 'Claim'} ৳${settings.rewardedAdAmountBdt ?? 2}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {rewardClaims.length > 0 && (
              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-bold text-[#06142F] dark:text-white uppercase">
                  {lang === 'bn' ? 'সাম্প্রতিক রিওয়ার্ড ক্লেইম' : 'Recent Reward Claims'}
                </h3>
                {rewardClaims.slice(0, 8).map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#06142F] dark:text-white">{c.networkName}</p>
                      <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                        {c.claimDate}
                        {c.rejectionReason ? ` · ${c.rejectionReason}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-[#06142F] dark:text-white">৳{c.amountBdt}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          c.status === 'Credited'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-[#16A34A] dark:text-emerald-400'
                            : c.status === 'Rejected'
                              ? 'bg-red-100 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Complete Coin & Reward History Ledger */}
          {(() => {
            const coinSourceTxs = liveCoinHistory ?? adRewardTransactions;
            const filteredCoinTxs = coinSourceTxs.filter((ct) => {
              if (coinFilter === 'all') return true;
              if (coinFilter === 'daily_login') {
                return ct.type === 'daily_login_reward' || ct.type === 'daily_login_streak_bonus';
              }
              if (coinFilter === 'watch_earn') {
                return ct.type === 'watch_earn_credit' || ct.type === 'coin_credit';
              }
              if (coinFilter === 'bonus') {
                return ct.type === 'admin_coin_credit' || ct.type === 'admin_coin_deduct';
              }
              if (coinFilter === 'redemption') {
                return ct.type === 'coin_redemption';
              }
              return true;
            });

            const getCoinSourceMeta = (ct: AdRewardTransaction) => {
              switch (ct.type) {
                case 'daily_login_reward':
                  return {
                    label: lang === 'bn' ? 'ডেইলি লগইন' : 'Daily Login',
                    badge: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
                  };
                case 'daily_login_streak_bonus':
                  return {
                    label: lang === 'bn' ? 'স্ট্রিক বোনাস' : 'Streak Bonus',
                    badge: 'bg-emerald-100 dark:bg-emerald-950/60 text-[#16A34A] dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60',
                  };
                case 'watch_earn_credit':
                case 'coin_credit':
                  return {
                    label: lang === 'bn' ? 'ওয়াচ ও আর্ন' : 'Watch & Earn',
                    badge: 'bg-[#FFF7EE] dark:bg-[#FF9000]/15 text-[#FF9000] border-[#FF9000]/30',
                  };
                case 'admin_coin_credit':
                case 'admin_coin_deduct':
                  return {
                    label: lang === 'bn' ? 'অ্যাডমিন সমন্বয়' : 'Admin Bonus',
                    badge: 'bg-[#FFF7EE] dark:bg-[#0B1933] text-[#FFAA24] border-[#FF9000]/40',
                  };
                case 'coin_redemption':
                  return {
                    label: lang === 'bn' ? 'কয়েন রিডিম' : 'Redemption',
                    badge: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
                  };
                default:
                  return {
                    label: ct.provider || 'REWARD',
                    badge: 'bg-[#F5F8FD] dark:bg-[#0B1933] text-[#52627A] dark:text-[#AAB4C5] border-[#D5E0F2] dark:border-[#263752]',
                  };
              }
            };

            const formatDhakaDateTime = (ts: unknown) => {
              const ms = getTimeMs(ts);
              if (!ms) return lang === 'bn' ? 'এইমাত্র' : 'Just now';
              try {
                return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
                  timeZone: 'Asia/Dhaka',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
              } catch {
                return formatDateShort(ts, lang);
              }
            };

            return (
              <div className="dh-card rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                      <Coins className="w-5 h-5 text-[#FF9000]" />
                      {lang === 'bn' ? 'সম্পূর্ণ কয়েন ও রিওয়ার্ড হিস্টোরি' : 'Coin Reward History & Ledger'}
                    </h2>
                    <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                      {lang === 'bn'
                        ? 'ডেইলি লগইন, স্ট্রিক বোনাস, ওয়াচ অ্যান্ড আর্ন, অ্যাডমিন বোনাস এবং কয়েন রিডেম্পশন ইতিহাস'
                        : 'Daily login rewards, streak bonuses, watch & earn, admin adjustments, and redemptions'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1.5 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/30 text-xs font-extrabold font-mono-num text-[#FF9000]">
                      {liveCoinBalance ?? wallet?.coinsAvailable ?? 0} Coins
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('watch-earn')}
                      className="px-3.5 py-1.5 rounded-xl dh-accent-gradient text-white text-xs font-bold"
                    >
                      {lang === 'bn' ? 'আরও কয়েন আয়' : 'Earn More'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      { id: 'all', bn: 'সব লেনদেন', en: 'All' },
                      { id: 'daily_login', bn: 'ডেইলি লগইন ও স্ট্রিক', en: 'Daily & Streak' },
                      { id: 'watch_earn', bn: 'ওয়াচ ও আর্ন', en: 'Watch & Earn' },
                      { id: 'bonus', bn: 'অ্যাডমিন বোনাস', en: 'Admin Bonus' },
                      { id: 'redemption', bn: 'কয়েন রিডিম', en: 'Redemptions' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCoinFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        coinFilter === f.id
                          ? 'bg-[#FF9000] text-white'
                          : 'bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] hover:border-[#FF9000]'
                      }`}
                    >
                      {lang === 'bn' ? f.bn : f.en}
                    </button>
                  ))}
                </div>

                {filteredCoinTxs.length === 0 ? (
                  <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">
                    {lang === 'bn' ? 'এই ফিল্টারে কোনো কয়েন লেনদেন রেকর্ড নেই।' : 'No coin transactions recorded for this filter.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {filteredCoinTxs.slice(0, 40).map((ct) => {
                      const isDebit =
                        ct.type === 'coin_redemption' ||
                        ct.type === 'admin_coin_deduct' ||
                        ct.coins < 0;
                      const srcMeta = getCoinSourceMeta(ct);
                      return (
                        <div
                          key={ct.id}
                          className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${srcMeta.badge}`}>
                                {srcMeta.label}
                              </span>
                              <p className="font-bold text-[#06142F] dark:text-white truncate">
                                {ct.note || ct.adTitle || ct.type.replace(/_/g, ' ')}
                              </p>
                            </div>
                            <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] font-mono-num">
                              {formatDhakaDateTime(ct.createdAt)} · Ref: {ct.refId || ct.id}
                            </p>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                            <span
                              className={`font-mono-num text-sm font-extrabold ${
                                isDebit ? 'text-[#DC2626] dark:text-red-400' : 'text-[#16A34A] dark:text-emerald-400'
                              }`}
                            >
                              {isDebit ? '-' : '+'}
                              {Math.abs(ct.coins)} Coins
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                ct.status === 'Credited'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60 text-[#16A34A] dark:text-emerald-400'
                                  : ct.status === 'Rejected'
                                    ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/60 text-[#DC2626] dark:text-red-400'
                                    : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {ct.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {tab === 'favorites' && (
        <div className="dh-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                <Heart className="w-5 h-5 text-[#FF9000] fill-current" />
                {lang === 'bn' ? 'আপনার পছন্দের মোবাইল অ্যাপস' : 'Favorite Mobile Apps'}
              </h2>
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'Mobile App Store থেকে সেভ করা আপনার প্রিয় অ্যাপগুলো এখানে দ্রুত পাবেন।'
                  : 'Quick access to Android apps you bookmarked in Mobile App Store.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('mobile-apps')}
              className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold"
            >
              {lang === 'bn' ? 'Mobile App Store খুলুন →' : 'Open App Store →'}
            </button>
          </div>

          {favoriteApps.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Heart className="w-10 h-10 text-[#D5E0F2] dark:text-[#263752] mx-auto" />
              <p className="text-sm text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'কোনো অ্যাপ এখনো ফেভারিট তালিকায় যোগ করা হয়নি।'
                  : 'No favorite apps saved yet. Tap the heart icon on any app in the Mobile App Store.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {favoriteApps.map((app) => (
                <div
                  key={app.id}
                  className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={app.iconUrl}
                      alt={app.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-[#D5E0F2] dark:border-[#263752] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-[#06142F] dark:text-white truncate">{app.name}</p>
                      <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] truncate">
                        {app.developer}
                        {app.version ? ` · v${app.version}` : ''}
                      </p>
                      <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] line-clamp-2 mt-1">
                        {lang === 'bn' ? app.shortDescBn : app.shortDescEn}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#D5E0F2] dark:border-[#263752]">
                    <button
                      type="button"
                      onClick={() => onNavigate('mobile-apps')}
                      className="px-3 py-1.5 rounded-xl bg-[#06142F] dark:bg-[#192943] border border-[#263752] text-white text-xs font-bold hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors"
                    >
                      {lang === 'bn' ? 'অ্যাপ দেখুন' : 'View in Store'}
                    </button>
                    <button
                      type="button"
                      disabled={unfavoritingId === app.id}
                      onClick={() => handleUnfavoriteApp(app.id)}
                      className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400 text-xs font-bold inline-flex items-center gap-1 hover:bg-red-100 dark:hover:bg-red-900/60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'সরান' : 'Remove'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'downloads' && (
        <div className="dh-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                <Download className="w-5 h-5 text-[#FF9000]" />
                {lang === 'bn' ? 'অ্যাপ ও গেম ডাউনলোড হিস্টোরি' : 'Download & Play History'}
              </h2>
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'আপনার অ্যাকাউন্ট থেকে করা সাম্প্রতিক অ্যাপ ডাউনলোড ও গেম প্লে ক্লিকের ইতিহাস।'
                  : 'Verified record of mobile app downloads and game play/install clicks from your account.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('mobile-apps')}
                className="px-3.5 py-2 rounded-xl bg-[#06142F] dark:bg-[#0B1933] border border-[#263752] text-white text-xs font-bold hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'অ্যাপ স্টোর' : 'App Store'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('games-store')}
                className="px-3.5 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold cursor-pointer"
              >
                {lang === 'bn' ? 'গেমস স্টোর' : 'Games Store'}
              </button>
            </div>
          </div>

          {downloadHistory.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Download className="w-10 h-10 text-[#D5E0F2] dark:text-[#263752] mx-auto" />
              <p className="text-sm text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'এখনো কোনো ডাউনলোড হিস্টোরি নেই।'
                  : 'No downloads or game plays recorded yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {downloadHistory.map((dl) => {
                const matchedApp = dl.contentType === 'app' ? appById.get(dl.contentId) : undefined;
                const matchedGame = dl.contentType === 'game' ? gameById.get(dl.contentId) : undefined;
                const title =
                  matchedApp?.name ||
                  (matchedGame ? (lang === 'bn' ? matchedGame.titleBn : matchedGame.titleEn) : '') ||
                  dl.contentId;
                const thumb = matchedApp?.iconUrl || matchedGame?.imageUrl;
                const catLabel = matchedApp?.category || matchedGame?.category || '';
                return (
                  <div
                    key={dl.id}
                    className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover border border-[#D5E0F2] dark:border-[#263752] shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-center shrink-0">
                          <Download className="w-4 h-4 text-[#FF9000]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-extrabold text-[#06142F] dark:text-white truncate">{title}</p>
                        <p className="text-[11px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                          {dl.contentType.toUpperCase()}
                          {catLabel ? ` · ${catLabel}` : ''} · {dl.deviceType} · {formatDateShort(dl.createdAt, lang)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[10px] font-bold uppercase text-[#FF9000]">
                        {dl.eventType === 'play_click'
                          ? lang === 'bn'
                            ? 'প্লে ক্লিক'
                            : 'Play Click'
                          : lang === 'bn'
                            ? 'ডাউনলোড ক্লিক'
                            : 'Download Click'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate(dl.contentType === 'game' ? 'games-store' : 'mobile-apps')}
                        className="px-3 py-1.5 rounded-xl bg-[#06142F] dark:bg-[#192943] border border-[#263752] text-white text-xs font-bold hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors cursor-pointer"
                      >
                        {lang === 'bn' ? 'স্টোর খুলুন' : 'Open Store'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'referrals' && (
        <div className="dh-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'রেফারেল প্রোগ্রাম' : 'Referral Dashboard'}
              </h2>
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                {settings.referralEnabled === false
                  ? lang === 'bn'
                    ? 'রেফারেল প্রোগ্রাম বর্তমানে সাময়িকভাবে বন্ধ আছে।'
                    : 'Referral rewards are currently paused by admin.'
                  : lang === 'bn'
                    ? `প্রতি সফল রেফারেলে আপনি পাবেন ৳${settings.referralBonusBdt} এবং আমন্ত্রিত বন্ধু পাবেন ৳${settings.invitedUserRewardBdt ?? 20} (শর্ত: ${(settings.referralEligibility || 'first_paid_order').replace(/_/g, ' ')})।`
                    : `Earn ৳${settings.referralBonusBdt} per qualified friend (welcome bonus ৳${settings.invitedUserRewardBdt ?? 20}) · Rule: ${(settings.referralEligibility || 'first_paid_order').replace(/_/g, ' ')}.`}
              </p>
            </div>
            <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-[#16A34A] dark:text-emerald-400 text-xs font-extrabold font-mono-num">
              {lang === 'bn' ? 'মোট রেফারেল আয়:' : 'Total Referral Rewards:'} ৳{earningStats.referralEarned}
            </span>
          </div>

          {/* 4 Referral KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752]">
              <p className="text-[#52627A] dark:text-[#AAB4C5] font-semibold">{lang === 'bn' ? 'মোট আমন্ত্রিত' : 'Total Invited Users'}</p>
              <p className="text-xl font-extrabold font-mono-num text-[#06142F] dark:text-white mt-1">{referrals.length}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752]">
              <p className="text-[#52627A] dark:text-[#AAB4C5] font-semibold">{lang === 'bn' ? 'সফল রেজিস্ট্রেশন' : 'Successful Registrations'}</p>
              <p className="text-xl font-extrabold font-mono-num text-[#16A34A] dark:text-emerald-400 mt-1">
                {referrals.filter((r) => r.status !== 'revoked' && r.status !== 'flagged').length}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752]">
              <p className="text-[#52627A] dark:text-[#AAB4C5] font-semibold">{lang === 'bn' ? 'পেন্ডিং রেফারেল' : 'Pending Referrals'}</p>
              <p className="text-xl font-extrabold font-mono-num text-[#FF9000] mt-1">
                {referrals.filter((r) => r.status === 'pending' || r.status === 'qualified').length}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/30">
              <p className="text-[#52627A] dark:text-[#AAB4C5] font-semibold">{lang === 'bn' ? 'মোট পুরস্কার' : 'Total Rewards'}</p>
              <p className="text-xl font-extrabold font-mono-num text-[#FF9000] mt-1">৳{earningStats.referralEarned}</p>
            </div>
          </div>

          {/* My Referral Code & Link Box */}
          <div className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <span className="text-[#52627A] dark:text-[#AAB4C5] font-semibold block">{lang === 'bn' ? 'আমার রেফারেল কোড' : 'My Referral Code'}</span>
                <span className="text-base font-mono-num font-extrabold text-[#06142F] dark:text-white">{refCode}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-white hover:border-[#FF9000]"
              >
                {lang === 'bn' ? 'কোড কপি' : 'Copy Code'}
              </button>
            </div>

            <div className="pt-2 border-t border-[#D5E0F2] dark:border-[#263752] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5] block">
                  {lang === 'bn' ? 'আমার রেফারেল লিংক' : 'My Referral Link'}
                </span>
                <span className="text-xs font-mono-num text-[#06142F] dark:text-white break-all">{referralUrl}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="px-3.5 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedRef ? t(lang, 'copied') : lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}
                </button>
                <button
                  type="button"
                  onClick={handleShareRef}
                  className="px-3.5 py-2 rounded-xl bg-[#06142F] dark:bg-[#192943] border border-[#263752] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'শেয়ার' : 'Share Link'}
                </button>
              </div>
            </div>
          </div>

          {/* Referral History */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'রেফারেল ইতিহাস' : 'Referral History'}
            </h3>
            {referrals.length === 0 ? (
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">
                {lang === 'bn' ? 'এখনো কোনো রেফারেল রেকর্ড নেই।' : 'No referral records yet.'}
              </p>
            ) : (
              referrals.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-wrap justify-between items-center gap-2 text-xs">
                  <div>
                    <p className="font-bold text-[#06142F] dark:text-white font-mono-num">
                      {r.referredEmail || `${r.referredUserId.slice(0, 12)}...`}
                    </p>
                    <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                      Code: {r.referralCode} · {formatDateShort(r.createdAt, lang)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-bold text-[#06142F] dark:text-white">৳{r.rewardAmountBdt}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                        r.status === 'credited'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-[#16A34A] dark:text-emerald-400'
                          : r.status === 'flagged' || r.status === 'revoked'
                            ? 'bg-red-100 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="space-y-5">
          {/* Delivered Voucher & Redemption Codes from Completed Orders */}
          <div className="dh-card rounded-3xl p-5 space-y-3 dark:bg-[#192943] dark:border-[#263752]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#06183D] dark:text-white flex items-center gap-2">
                <Ticket className="w-5 h-5 text-[#FF9800]" />
                <span>{lang === 'bn' ? 'আমার ডেলিভার্ড কোডসমূহ' : 'My Delivered Codes & Credentials'}</span>
              </h2>
            </div>
            {orders.filter((o) => Boolean(o.adminNote?.trim())).length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-[#AAB4C5] py-3">
                {lang === 'bn'
                  ? 'এখনো কোনো রিডিম কোড বা ডিজিটাল ডেলিভারি নোট পাওয়া যায়নি।'
                  : 'Delivered gift card codes and digital credentials will appear here once your orders are fulfilled.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {orders
                  .filter((o) => Boolean(o.adminNote?.trim()))
                  .map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-2xl bg-[#F3F6FC] dark:bg-[#0B1933] border border-[#DCE4F2] dark:border-[#263752] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-[#06183D] dark:text-white truncate">
                          {lang === 'bn' ? ord.productTitleBn || ord.productTitleEn : ord.productTitleEn}
                        </p>
                        <span className="text-[10px] font-mono-num text-[#64748B] dark:text-[#AAB4C5]">
                          #{ord.orderNumber}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#192943] border border-[#DCE4F2] dark:border-[#263752] flex items-center justify-between gap-2">
                        <code className="text-xs font-mono-num font-bold text-[#FF9800] break-all">
                          {ord.adminNote}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(ord.adminNote || '').catch(() => {});
                            setFeedback(lang === 'bn' ? 'কোড কপি হয়েছে।' : 'Delivered code copied.');
                          }}
                          className="p-1.5 rounded-lg bg-[#FFF7EE] dark:bg-[#FF9800]/15 text-[#FF9800] shrink-0 cursor-pointer"
                          title={lang === 'bn' ? 'কপি' : 'Copy code'}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="dh-card rounded-3xl p-5 space-y-3 dark:bg-[#192943] dark:border-[#263752]">
            <h2 className="text-base sm:text-lg font-extrabold text-[#06183D] dark:text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#FF9800]" />
              <span>{t(lang, 'specialOffers')}</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {coupons.map((c) => (
                <div key={c.id} className="p-4 rounded-2xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/30 flex justify-between items-center gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(c.code).catch(() => {});
                        setFeedback(lang === 'bn' ? `কুপন ${c.code} কপি হয়েছে।` : `Coupon ${c.code} copied.`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#06142F] dark:bg-[#0B1933] border border-[#263752] text-white font-mono-num text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{c.code}</span>
                      <Copy className="w-3 h-3 text-[#FF9800]" />
                    </button>
                    <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] mt-1.5">
                      {lang === 'bn' ? `ন্যূনতম অর্ডার ৳${c.minOrderBdt}` : `Min order ৳${c.minOrderBdt}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold font-mono-num text-[#FF9000]">
                      {c.discountType === 'percent' ? `${c.discountValue}% OFF` : `৳${c.discountValue} OFF`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-5">
          {/* Web Push Notification Opt-In & 6 Category Preferences */}
          <div className="dh-card rounded-3xl p-5 space-y-4 border border-[#D5E0F2] dark:bg-[#192943] dark:border-[#263752]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-base sm:text-lg font-extrabold text-[#06142F] dark:text-white flex items-center gap-2">
                  <BellRing className="w-5 h-5 text-[#FF9000]" />
                  <span>{lang === 'bn' ? 'পুশ নোটিফিকেশন ও অ্যালার্ট সেটিংস' : 'Push Notifications & Alert Preferences'}</span>
                </h2>
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                  {lang === 'bn'
                    ? 'অ্যাপ বন্ধ থাকলেও সরাসরি ব্রাউজার বা মোবাইলে তাৎক্ষণিক অর্ডার ও অফার আপডেট পান।'
                    : 'Receive instant browser & mobile alerts for orders, payments, and offers even when the app is closed.'}
                </p>
              </div>
              {pushSupported ? (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={async () => {
                    setPushBusy(true);
                    setPushError('');
                    try {
                      if (pushSubscribed) {
                        await unsubscribePush();
                        setPushSubscribed(false);
                        setFeedback(lang === 'bn' ? 'পুশ নোটিফিকেশন বন্ধ করা হয়েছে।' : 'Push notifications disabled.');
                      } else {
                        await requestAndSubscribePush();
                        setPushPermission(getNotificationPermission());
                        setPushSubscribed(true);
                        setFeedback(lang === 'bn' ? 'পুশ নোটিফিকেশন চালু হয়েছে!' : 'Push notifications enabled!');
                      }
                    } catch (err) {
                      const nextPerm = getNotificationPermission();
                      setPushPermission(nextPerm);
                      setPushError(
                        nextPerm === 'denied'
                          ? lang === 'bn'
                            ? 'ব্রাউজার থেকে নোটিফিকেশন অনুমতি ব্লক করা আছে। সেটিংস থেকে Allow করুন।'
                            : 'Notification permission is blocked in browser settings.'
                          : err instanceof Error
                            ? err.message
                            : lang === 'bn'
                              ? 'পুশ নোটিফিকেশন চালু করা যায়নি।'
                              : 'Could not enable push notifications.'
                      );
                    } finally {
                      setPushBusy(false);
                    }
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-60 ${
                    pushSubscribed
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] border border-emerald-200 dark:border-emerald-800 hover:bg-red-50 hover:text-[#DC2626] hover:border-red-200'
                      : 'dh-accent-gradient text-white'
                  }`}
                >
                  {pushBusy
                    ? '...'
                    : pushSubscribed
                      ? lang === 'bn'
                        ? 'পুশ চালু আছে (বন্ধ করুন)'
                        : 'Push Active (Disable)'
                      : lang === 'bn'
                        ? 'পুশ নোটিফিকেশন চালু করুন'
                        : 'Enable Push Alerts'}
                </button>
              ) : (
                <span className="px-3 py-1.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                  {lang === 'bn' ? 'এই ব্রাউজারে পুশ সমর্থিত নয়' : 'Push unsupported on this browser'}
                </span>
              )}
            </div>

            {pushPermission === 'denied' && (
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-semibold">
                {lang === 'bn'
                  ? 'আপনার ব্রাউজারে নোটিফিকেশন পারমিশন ব্লক করা আছে। অ্যাড্রেস বারের লক আইকন থেকে Notifications -> Allow নির্বাচন করুন।'
                  : 'Browser notification permission is denied. Click the lock icon in your address bar and set Notifications to Allow.'}
              </div>
            )}

            {pushError && (
              <p className="text-xs font-semibold text-[#DC2626]">{pushError}</p>
            )}

            {pushLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 animate-pulse">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="h-14 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933]" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      key: 'orderNotifications',
                      bn: 'অর্ডার নোটিফিকেশন',
                      en: 'Order Notifications',
                      descBn: 'অর্ডার কনফার্ম, প্রসেসিং ও ডেলিভারি',
                      descEn: 'Order confirmations & delivery',
                    },
                    {
                      key: 'paymentNotifications',
                      bn: 'পেমেন্ট নোটিফিকেশন',
                      en: 'Payment Notifications',
                      descBn: 'ডিপোজিট ও ট্রানজেকশন আপডেট',
                      descEn: 'Deposits, payouts & TrxID updates',
                    },
                    {
                      key: 'newOffers',
                      bn: 'নতুন অফার ও ডিসকাউন্ট',
                      en: 'New Offers',
                      descBn: 'স্পেশাল ডিল ও কুপন কোড',
                      descEn: 'Special deals & promo coupons',
                    },
                    {
                      key: 'importantAnnouncements',
                      bn: 'গুরুত্বপূর্ণ ঘোষণা',
                      en: 'Important Announcements',
                      descBn: 'প্ল্যাটফর্মের জরুরি নোটিশ',
                      descEn: 'Official platform notices',
                    },
                    {
                      key: 'serviceUpdates',
                      bn: 'সার্ভিস আপডেট',
                      en: 'Service Updates',
                      descBn: 'নতুন সার্ভিস, অ্যাপ ও প্যাকেজ',
                      descEn: 'New digital services & releases',
                    },
                    {
                      key: 'accountNotifications',
                      bn: 'অ্যাকাউন্ট নোটিফিকেশন',
                      en: 'Account Notifications',
                      descBn: 'সিকিউরিটি, লগইন ও প্রোফাইল আপডেট',
                      descEn: 'Security, recovery & verification',
                    },
                  ] as {
                    key: keyof PushNotificationPreferences;
                    bn: string;
                    en: string;
                    descBn: string;
                    descEn: string;
                  }[]
                ).map((item) => {
                  const enabled = pushPrefs[item.key] !== false;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        const next: PushNotificationPreferences = {
                          ...pushPrefs,
                          [item.key]: !enabled,
                        };
                        setPushPrefs(next);
                        savePushPreferences(next)
                          .then((saved) => setPushPrefs(saved))
                          .catch(() => {});
                      }}
                      className="text-left p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] hover:border-[#FF9000] transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#06142F] dark:text-white truncate">
                          {lang === 'bn' ? item.bn : item.en}
                        </p>
                        <p className="text-[10px] text-[#52627A] dark:text-[#AAB4C5] truncate">
                          {lang === 'bn' ? item.descBn : item.descEn}
                        </p>
                      </div>
                      <span
                        className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                          enabled ? 'bg-[#FF9000] justify-end' : 'bg-[#D5E0F2] dark:bg-[#263752] justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {announcements.length > 0 && (
            <div className="dh-card rounded-3xl p-5 space-y-3 border border-[#FF9000]/30">
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'অফিশিয়াল ঘোষণা (Announcements)' : 'Official Announcements'}
              </h2>
              <div className="space-y-2.5">
                {announcements.map((ann) => (
                  <div key={ann.id} className="p-3.5 rounded-2xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/30 flex items-start gap-3">
                    {ann.imageUrl && (
                      <img
                        src={ann.imageUrl}
                        alt={lang === 'bn' ? ann.titleBn : ann.titleEn}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-14 h-14 rounded-xl object-cover border border-[#FF9000]/30 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#06142F] dark:text-white">
                          <span className="px-2 py-0.5 rounded-md bg-[#06142F] dark:bg-[#0B1933] border border-[#263752] text-white text-[10px] uppercase mr-2">
                            {ann.type}
                          </span>
                          {lang === 'bn' ? ann.titleBn : ann.titleEn}
                        </p>
                        <span className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] shrink-0 font-mono-num">
                          {formatDateShort(ann.createdAt, lang)}
                          {ann.expiresAt ? ` · ${lang === 'bn' ? 'মেয়াদ' : 'Exp'}: ${ann.expiresAt}` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] mt-1.5 whitespace-pre-line">
                        {lang === 'bn' ? ann.messageBn : ann.messageEn}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="dh-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'নোটিফিকেশন ও পেমেন্ট স্ট্যাটাস' : 'Notifications & Alerts'}
              </h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={markingAllRead}
                  onClick={handleMarkAllRead}
                  className="px-3.5 py-1.5 rounded-xl bg-[#06142F] dark:bg-[#0B1933] border border-[#263752] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors disabled:opacity-60"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'সব পঠিত করুন' : 'Mark All Read'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: 'all', bn: 'সব', en: 'All' },
                  { id: 'new_app', bn: 'নতুন অ্যাপ', en: 'New App' },
                  { id: 'app_update', bn: 'আপডেট', en: 'Updates' },
                  { id: 'announcement', bn: 'ঘোষণা', en: 'Announcements' },
                  { id: 'download', bn: 'ডাউনলোড', en: 'Downloads' },
                  { id: 'payment', bn: 'পেমেন্ট ও অর্ডার', en: 'Payments' },
                  { id: 'support', bn: 'সাপোর্ট', en: 'Support' },
                  { id: 'reward', bn: 'রিওয়ার্ড', en: 'Rewards' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setNotifFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    notifFilter === cat.id
                      ? 'bg-[#FF9000] text-white'
                      : 'bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] hover:border-[#FF9000]'
                  }`}
                >
                  {lang === 'bn' ? cat.bn : cat.en}
                </button>
              ))}
            </div>

            {filteredNotifications.length === 0 ? (
              <p className="text-sm text-[#52627A] dark:text-[#AAB4C5] py-6 text-center">
                {lang === 'bn' ? 'এই ক্যাটাগরিতে কোনো বার্তা নেই।' : 'No notifications in this category.'}
              </p>
            ) : (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.read) void markNotificationRead(n.id);
                    if (n.link && onDeepLink) onDeepLink(n.link);
                  }}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                    n.read
                      ? 'bg-[#F5F8FD] dark:bg-[#0B1933] border-[#D5E0F2] dark:border-[#263752] hover:border-[#FF9000]/50'
                      : 'bg-[#FFF7EE] dark:bg-[#FF9000]/15 border-[#FF9000]/40 hover:border-[#FF9000]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[10px] font-bold uppercase text-[#FF9000] shrink-0">
                        {n.type.replace(/_/g, ' ')}
                      </span>
                      <p className="text-sm font-bold text-[#06142F] dark:text-white truncate">
                        {lang === 'bn' ? n.titleBn : n.titleEn}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] shrink-0">{formatDateShort(n.createdAt, lang)}</span>
                  </div>
                  <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] mt-1">{lang === 'bn' ? n.messageBn : n.messageEn}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="space-y-5">
          {/* Quick WhatsApp Support Banner */}
          <div className="p-4 rounded-3xl bg-[#16A34A]/10 dark:bg-emerald-950/30 border border-[#16A34A]/25 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-extrabold uppercase text-[#16A34A] dark:text-emerald-400 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4" />
                {lang === 'bn' ? 'তাৎক্ষণিক WhatsApp সাপোর্ট' : 'Instant WhatsApp Support'}
              </p>
              <p className="text-xs text-[#06142F] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'জরুরি অর্ডার বা পেমেন্ট যাচাইয়ের জন্য সরাসরি WhatsApp-এ মেসেজ দিন।'
                  : 'Need urgent help with an order or payment? Reach our support desk directly on WhatsApp.'}
              </p>
            </div>
            <a
              href={settings.whatsappLink || 'https://wa.me/8801352838945'}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{lang === 'bn' ? 'WhatsApp চ্যাট খুলুন' : 'Chat on WhatsApp'}</span>
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form onSubmit={handleTicketSubmit} className="dh-card rounded-3xl p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'নতুন সাপোর্ট টিকেট' : 'Submit Support Ticket'}
              </h2>
              <div>
                <label className="block text-[11px] font-bold text-[#06142F] dark:text-[#AAB4C5] mb-1">
                  {lang === 'bn' ? 'সমস্যার ধরন (Category)' : 'Issue Category'}
                </label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-semibold text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                >
                  <option value="general">{lang === 'bn' ? 'সাধারণ সহায়তা (General)' : 'General Support'}</option>
                  <option value="order">{lang === 'bn' ? 'অর্ডার ও ডেলিভারি (Order)' : 'Order & Delivery'}</option>
                  <option value="payment">{lang === 'bn' ? 'পেমেন্ট ও TrxID (Payment)' : 'Payment & TrxID'}</option>
                  <option value="withdrawal">{lang === 'bn' ? 'উইথড্র সমস্যা (Withdrawal)' : 'Withdrawal Issue'}</option>
                  <option value="app_bug">{lang === 'bn' ? 'মোবাইল অ্যাপ / লিংক (App Bug)' : 'App Store / Broken Link'}</option>
                  <option value="reward">{lang === 'bn' ? 'কয়েন ও রিওয়ার্ড (Rewards)' : 'Coins & Watch/Earn'}</option>
                  <option value="account">{lang === 'bn' ? 'অ্যাকাউন্ট নিরাপত্তা (Account)' : 'Account & Security'}</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={lang === 'bn' ? 'বিষয় লিখুন' : 'Subject'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
              />
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder={lang === 'bn' ? 'অর্ডার নম্বর (ঐচ্ছিক, যেমন DH-123456)' : 'Order # (Optional)'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
              />
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={lang === 'bn' ? 'সমস্যার বিস্তারিত লিখুন...' : 'Describe your issue...'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
              />
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/35 text-xs font-bold text-[#06142F] dark:text-white cursor-pointer hover:border-[#FF9000]">
                  <ImageIcon className="w-4 h-4 text-[#FF9000]" />
                  <span>{lang === 'bn' ? 'স্ক্রিনশট সংযুক্ত করুন (ঐচ্ছিক)' : 'Attach Screenshot (Optional)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleTicketScreenshotUpload}
                    className="hidden"
                  />
                </label>
                {ticketScreenshot && (
                  <div className="relative inline-block">
                    <img
                      src={ticketScreenshot}
                      alt="Ticket screenshot preview"
                      className="max-h-32 rounded-xl border border-[#D5E0F2] dark:border-[#263752] object-contain bg-white dark:bg-[#0B1933]"
                    />
                    <button
                      type="button"
                      onClick={() => setTicketScreenshot('')}
                      aria-label="Remove screenshot"
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#DC2626] text-white flex items-center justify-center shadow"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={ticketSubmitting}
                className="w-full py-2.5 rounded-xl dh-accent-gradient text-white font-bold text-xs"
              >
                {ticketSubmitting ? '...' : lang === 'bn' ? 'টিকেট পাঠান' : 'Send Ticket'}
              </button>
            </form>

            <div className="dh-card rounded-3xl p-5 space-y-3">
              <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'পূর্ববর্তী সাপোর্ট টিকেট' : 'Your Tickets'}
              </h2>
              {tickets.length === 0 ? (
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-6 text-center">
                  {lang === 'bn' ? 'কোনো টিকেট নেই।' : 'No support tickets yet.'}
                </p>
              ) : (
                tickets.map((tk) => (
                  <div key={tk.id} className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-1.5">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {tk.category && (
                          <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[10px] font-bold uppercase text-[#52627A] dark:text-[#AAB4C5] shrink-0">
                            {tk.category.replace(/_/g, ' ')}
                          </span>
                        )}
                        <span className="text-xs font-bold text-[#06142F] dark:text-white truncate">{tk.subject}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[10px] font-bold uppercase text-[#FF9000] shrink-0">
                        {tk.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">{tk.message}</p>
                    {tk.screenshotDataUrl && (
                      <img
                        src={tk.screenshotDataUrl}
                        alt="Ticket attachment"
                        loading="lazy"
                        className="max-h-28 rounded-xl border border-[#D5E0F2] dark:border-[#263752] bg-white dark:bg-[#192943] object-contain"
                      />
                    )}
                    {tk.adminReply && (
                      <p className="text-xs text-[#16A34A] dark:text-emerald-400 font-semibold pt-1.5 border-t border-[#D5E0F2] dark:border-[#263752]">
                        Admin: {tk.adminReply}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="space-y-6">
        <div className="space-y-6 max-w-2xl">
          <form onSubmit={handleProfileSave} className="dh-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'প্রোফাইল ও অ্যাকাউন্ট সেটিংস' : 'Profile & Settings'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#06142F] dark:text-[#AAB4C5] mb-1">
                  {lang === 'bn' ? 'নাম' : 'Display Name'}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-sm text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#06142F] dark:text-[#AAB4C5] mb-1">
                  {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-sm font-mono-num text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
                />
              </div>
              {(profile?.email || user.email) && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#06142F] dark:text-[#AAB4C5] mb-1">
                    {lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    readOnly
                    value={profile?.email || user.email || ''}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933]/60 border border-[#D5E0F2] dark:border-[#263752] text-sm text-[#52627A] dark:text-[#AAB4C5] cursor-not-allowed"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/40 text-xs font-bold text-[#06142F] dark:text-white cursor-pointer">
                <Upload className="w-4 h-4 text-[#FF9000]" />
                <span>{lang === 'bn' ? 'প্রোফাইল ছবি আপলোড' : 'Upload Avatar'}</span>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>

              <button
                type="button"
                onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
                className="px-4 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-white hover:border-[#FF9000]"
              >
                {lang === 'bn' ? 'ভাষা: বাংলা → English' : 'Language: English → বাংলা'}
              </button>
            </div>

            <button
              type="submit"
              disabled={profileSaving}
              className="px-6 py-2.5 rounded-xl dh-accent-gradient text-white font-bold text-sm"
            >
              {profileSaving ? '...' : lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Changes'}
            </button>
          </form>

          {/* Account Security & Deletion Requests */}
          <div id="customer-security-section" className="dh-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#06142F] dark:text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#FF9000]" />
                  {lang === 'bn' ? 'নিরাপত্তা ও সেশন নিয়ন্ত্রণ' : 'Account Security & Sessions'}
                </h3>
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] mt-0.5">
                  {lang === 'bn'
                    ? 'সংযুক্ত লগইন পদ্ধতি পরিচালনা করুন, অন্যান্য ডিভাইস থেকে লগআউট করুন অথবা অ্যাকাউন্ট মুছে ফেলার অনুরোধ পাঠান।'
                    : 'Manage linked sign-in methods, revoke sessions across devices, or submit an account deletion request.'}
                </p>
              </div>
            </div>

            {/* Account Authentication & Recovery Code Management */}
            {(() => {
              const effectiveAuthMethod = profile?.authMethod || user.authMethod || 'phone';
              const hasLocalPassword =
                localPwdSet ||
                profile?.hasPassword === true ||
                user.hasPassword === true ||
                effectiveAuthMethod !== 'google';
              return (
                <div className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs font-extrabold text-[#06142F] dark:text-white flex items-center gap-1.5">
                      {effectiveAuthMethod === 'google' ? (
                        <ShieldCheck className="w-3.5 h-3.5 text-[#FF9000]" />
                      ) : effectiveAuthMethod === 'email' ? (
                        <Mail className="w-3.5 h-3.5 text-[#FF9000]" />
                      ) : (
                        <Phone className="w-3.5 h-3.5 text-[#FF9000]" />
                      )}
                      <span>
                        {effectiveAuthMethod === 'google'
                          ? lang === 'bn'
                            ? 'Google অ্যাকাউন্ট ও পাসওয়ার্ড নিরাপত্তা'
                            : 'Google Account & Password Security'
                          : effectiveAuthMethod === 'email'
                            ? lang === 'bn'
                              ? 'ইমেইল ও পাসওয়ার্ড নিরাপত্তা'
                              : 'Email & Password Security'
                            : lang === 'bn'
                              ? 'ফোন ও পাসওয়ার্ড নিরাপত্তা'
                              : 'Mobile & Password Security'}
                      </span>
                    </p>
                    <span className="px-2.5 py-1 rounded-lg border bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-[#16A34A] dark:text-emerald-400 text-[11px] font-bold font-mono-num">
                      {effectiveAuthMethod === 'google' ? 'Google · ' : '✓ '}
                      {profile?.phone || user.phone || profile?.email || user.email}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPwdFormOpen((v) => !v);
                        setRegenOpen(false);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] hover:border-[#FF9000] text-[#06142F] dark:text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#FF9000]" />
                      <span>
                        {hasLocalPassword
                          ? lang === 'bn'
                            ? 'পাসওয়ার্ড পরিবর্তন করুন'
                            : 'Change Password'
                          : lang === 'bn'
                            ? 'অ্যাকাউন্ট পাসওয়ার্ড সেট করুন'
                            : 'Set Account Password'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRegenOpen((v) => !v);
                        setPwdFormOpen(false);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] hover:border-[#FF9000] text-[#06142F] dark:text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#FF9000]" />
                      <span>{lang === 'bn' ? 'নতুন রিকভারি কোড তৈরি করুন' : 'Generate New Recovery Code'}</span>
                    </button>
                  </div>

                  {freshRecoveryCode && (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#192943] border-2 border-dashed border-[#FF9000]/50 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                          {lang === 'bn' ? 'নতুন ব্যাকআপ রিকভারি কোড (একবারই দেখানো হবে):' : 'New Backup Recovery Code (shown once):'}
                        </p>
                        <p className="text-base font-mono-num font-extrabold text-[#06142F] dark:text-white tracking-wider">
                          {freshRecoveryCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(freshRecoveryCode).catch(() => {});
                          setFeedback(lang === 'bn' ? 'রিকভারি কোড কপি হয়েছে।' : 'Recovery code copied.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/40 text-xs font-bold text-[#06142F] dark:text-white inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#FF9000]" />
                        <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                  )}

                  {pwdFormOpen && (
                    <form
                      onSubmit={handleChangePassword}
                      className="pt-2 border-t border-[#D5E0F2] dark:border-[#263752] grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                    >
                      {hasLocalPassword && (
                        <input
                          type="password"
                          required
                          value={currentPwd}
                          onChange={(e) => setCurrentPwd(e.target.value)}
                          placeholder={lang === 'bn' ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}
                          className="sm:col-span-2 px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
                        />
                      )}
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        placeholder={lang === 'bn' ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'New password (min 6 chars)'}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmNewPwd}
                        onChange={(e) => setConfirmNewPwd(e.target.value)}
                        placeholder={lang === 'bn' ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm new password'}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
                      />
                      <div className="sm:col-span-2 flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={pwdBusy}
                          className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold disabled:opacity-60"
                        >
                          {pwdBusy
                            ? '...'
                            : hasLocalPassword
                              ? lang === 'bn'
                                ? 'পাসওয়ার্ড আপডেট করুন'
                                : 'Update Password'
                              : lang === 'bn'
                                ? 'পাসওয়ার্ড সেট করুন'
                                : 'Save Password'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPwdFormOpen(false);
                            setCurrentPwd('');
                            setNewPwd('');
                            setConfirmNewPwd('');
                          }}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#52627A] dark:text-[#AAB4C5]"
                        >
                          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                        </button>
                      </div>
                    </form>
                  )}

                  {regenOpen && (
                    <form
                      onSubmit={handleRegenerateRecoveryCode}
                      className="pt-2 border-t border-[#D5E0F2] dark:border-[#263752] flex flex-wrap items-center gap-2"
                    >
                      {hasLocalPassword ? (
                        <input
                          type="password"
                          required
                          value={regenCurrentPwd}
                          onChange={(e) => setRegenCurrentPwd(e.target.value)}
                          placeholder={lang === 'bn' ? 'যাচাইয়ের জন্য বর্তমান পাসওয়ার্ড দিন' : 'Enter current password to confirm'}
                          className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
                        />
                      ) : (
                        <p className="flex-1 min-w-[200px] text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                          {lang === 'bn'
                            ? 'সক্রিয় Google সেশনের মাধ্যমে নতুন ব্যাকআপ কোড তৈরি হবে।'
                            : 'Generate a backup recovery code verified by your active Google session.'}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={regenBusy}
                        className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold disabled:opacity-60"
                      >
                        {regenBusy ? '...' : lang === 'bn' ? 'তৈরি করুন' : 'Generate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRegenOpen(false);
                          setRegenCurrentPwd('');
                        }}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#52627A] dark:text-[#AAB4C5]"
                      >
                        {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                      </button>
                    </form>
                  )}
                </div>
              );
            })()}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={revokingSessions}
                onClick={async () => {
                  setRevokingSessions(true);
                  setFeedback('');
                  try {
                    await triggerLogoutAllDevicesServer();
                    await onLogout();
                  } catch (err) {
                    setFeedback(err instanceof Error ? err.message : 'Failed to revoke sessions');
                  } finally {
                    setRevokingSessions(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#06142F] dark:bg-[#0B1933] border border-[#263752] text-white text-xs font-bold hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>
                  {revokingSessions
                    ? '...'
                    : lang === 'bn'
                      ? 'সব ডিভাইস থেকে লগআউট করুন'
                      : 'Sign Out From All Devices'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDeletionOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-[#DC2626] dark:text-red-400 text-xs font-bold hover:bg-red-100 dark:hover:bg-red-900/50"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'অ্যাকাউন্ট ডিলিট অনুরোধ' : 'Request Account Deletion'}</span>
              </button>
            </div>

            {deletionSubmittedId && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-[#16A34A] dark:text-emerald-400 text-xs font-semibold">
                {lang === 'bn'
                  ? `অ্যাকাউন্ট ডিলিশন অনুরোধ (#${deletionSubmittedId}) অ্যাডমিন পর্যালোচনার জন্য জমা হয়েছে।`
                  : `Account deletion request (#${deletionSubmittedId}) queued for owner review.`}
              </div>
            )}

            {deletionOpen && !deletionSubmittedId && (
              <div className="p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 space-y-3 text-xs">
                <p className="font-semibold text-[#06142F] dark:text-white">
                  {lang === 'bn'
                    ? 'অর্থনৈতিক হিসাব ও অর্ডার অখণ্ডতা রক্ষার্থে অ্যাডমিন যাচাইয়ের পর অ্যাকাউন্ট বন্ধ করা হবে।'
                    : 'To protect payment & order integrity, deletion requests are reviewed by the owner before account closure.'}
                </p>
                <textarea
                  rows={2}
                  value={deletionReason}
                  onChange={(e) => setDeletionReason(e.target.value)}
                  placeholder={lang === 'bn' ? 'অ্যাকাউন্ট মুছে ফেলার কারণ (ঐচ্ছিক)...' : 'Reason for account deletion (optional)...'}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deletionSubmitting}
                    onClick={async () => {
                      setDeletionSubmitting(true);
                      setFeedback('');
                      try {
                        const res = await submitAccountDeletionRequestServer(deletionReason);
                        setDeletionSubmittedId(res.requestId || 'submitted');
                        setDeletionOpen(false);
                        setDeletionReason('');
                      } catch (err) {
                        setFeedback(err instanceof Error ? err.message : 'Request failed');
                      } finally {
                        setDeletionSubmitting(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#DC2626] text-white font-bold text-xs disabled:opacity-60"
                  >
                    {deletionSubmitting
                      ? '...'
                      : lang === 'bn'
                        ? 'অনুরোধ নিশ্চিত করুন'
                        : 'Submit Deletion Request'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletionOpen(false)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] font-bold text-xs"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <DeveloperTeamSection lang={lang} />
        </div>
      )}

      {/* Order Details & Tracking Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-[#06142F]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#192943] rounded-3xl shadow-2xl border border-[#D5E0F2] dark:border-[#263752]">
            <div className="sticky top-0 z-10 px-5 py-4 bg-[#F5F8FD] dark:bg-[#0B1933] border-b border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between">
              <div>
                <p className="text-xs font-mono-num font-bold text-[#FF9000]">#{selectedOrder.orderNumber}</p>
                <h3 className="text-base font-extrabold text-[#06142F] dark:text-white">
                  {lang === 'bn' ? 'অর্ডার বিস্তারিত ও ট্র্যাকিং' : 'Order Details & Tracking'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Fulfillment Timeline */}
              {(() => {
                const isRejectedOrCancelled =
                  selectedOrder.status === 'Rejected' || selectedOrder.status === 'Cancelled';
                const step2Done = ['Paid', 'Payment Approved', 'Processing', 'Completed'].includes(
                  selectedOrder.status
                );
                const step3Done = selectedOrder.status === 'Completed';
                return (
                  <div className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#06142F] dark:text-white flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#FF9000]" />
                        {lang === 'bn' ? 'অর্ডার অগ্রগতি' : 'Order Progress'}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                          step3Done
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-[#16A34A] dark:text-emerald-400'
                            : isRejectedOrCancelled
                              ? 'bg-red-100 dark:bg-red-950/60 text-[#DC2626] dark:text-red-400'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {selectedOrder.status}
                      </span>
                    </div>
                    {isRejectedOrCancelled ? (
                      <p className="text-[11px] font-semibold text-[#DC2626] dark:text-red-400">
                        {lang === 'bn'
                          ? `অর্ডারটি ${selectedOrder.status} অবস্থায় রয়েছে। প্রয়োজনে সাপোর্টে যোগাযোগ করুন।`
                          : `This order is ${selectedOrder.status}. Contact support if you need assistance.`}
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {[
                          {
                            label: lang === 'bn' ? '১. জমা / যাচাই' : '1. Submitted',
                            done: true,
                          },
                          {
                            label: lang === 'bn' ? '২. পেমেন্ট অনুমোদিত' : '2. Processing',
                            done: step2Done,
                          },
                          {
                            label: lang === 'bn' ? '৩. ডেলিভারি সম্পন্ন' : '3. Completed',
                            done: step3Done,
                          },
                        ].map((st) => (
                          <div
                            key={st.label}
                            className={`p-2 rounded-xl border text-center font-bold text-[11px] ${
                              st.done
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-[#16A34A] dark:text-emerald-400'
                                : 'bg-white dark:bg-[#192943] border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5]'
                            }`}
                          >
                            {st.label}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Product & Price Snapshot */}
              <div className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-2">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-[#06142F] dark:text-white">
                      {lang === 'bn'
                        ? selectedOrder.productTitleBn || selectedOrder.productTitleEn
                        : selectedOrder.productTitleEn}
                    </p>
                    {selectedOrder.selectedPackageName && (
                      <p className="text-xs font-semibold text-[#FF9000]">
                        {selectedOrder.selectedPackageName}
                      </p>
                    )}
                    {selectedOrder.itemsSummary && (
                      <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] mt-1">{selectedOrder.itemsSummary}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold font-mono-num text-[#FF9000]">
                      ৳{selectedOrder.totalPriceBdt}
                    </p>
                    <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                      Qty: {selectedOrder.quantity || 1} · {formatDateShort(selectedOrder.createdAt, lang)}
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#D5E0F2] dark:border-[#263752] grid grid-cols-2 gap-2 text-[11px] text-[#06142F] dark:text-white">
                  <div>
                    <span className="text-[#52627A] dark:text-[#AAB4C5]">{lang === 'bn' ? 'পেমেন্ট মাধ্যম:' : 'Payment:'}</span>{' '}
                    <strong className="uppercase">{selectedOrder.paymentMethod}</strong>
                  </div>
                  <div>
                    <span className="text-[#52627A] dark:text-[#AAB4C5]">TxID:</span>{' '}
                    <strong className="font-mono-num">{selectedOrder.transactionId}</strong>
                  </div>
                  <div>
                    <span className="text-[#52627A] dark:text-[#AAB4C5]">{lang === 'bn' ? 'প্রেরক:' : 'Sender:'}</span>{' '}
                    <strong className="font-mono-num">{selectedOrder.senderNumber}</strong>
                  </div>
                  {selectedOrder.couponCode && (
                    <div>
                      <span className="text-[#52627A] dark:text-[#AAB4C5]">{lang === 'bn' ? 'কুপন:' : 'Coupon:'}</span>{' '}
                      <strong className="text-[#16A34A] dark:text-emerald-400">
                        {selectedOrder.couponCode} (-৳{selectedOrder.discountBdt || 0})
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Submitted Customer Info */}
              {selectedOrder.deliveryNote && (
                <div className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-1">
                  <p className="font-bold text-[#06142F] dark:text-white flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#FF9000]" />
                    {lang === 'bn' ? 'প্রদত্ত অ্যাকাউন্ট / ডেলিভারি তথ্য' : 'Submitted Account & Order Info'}
                  </p>
                  <p className="text-[#06142F] dark:text-[#AAB4C5] whitespace-pre-wrap break-words font-mono-num text-[11px]">
                    {selectedOrder.deliveryNote}
                  </p>
                </div>
              )}

              {selectedOrder.referenceAttachmentUrl && (
                <div className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] space-y-2">
                  <p className="font-bold text-[#06142F] dark:text-white">
                    {lang === 'bn' ? 'সংযুক্ত রেফারেন্স ছবি' : 'Attached Reference File'}
                  </p>
                  <img
                    src={selectedOrder.referenceAttachmentUrl}
                    alt="Reference attachment"
                    className="max-h-44 rounded-xl border border-[#D5E0F2] dark:border-[#263752]"
                  />
                </div>
              )}

              {selectedOrder.adminNote && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 space-y-1">
                  <p className="font-bold">
                    {lang === 'bn' ? 'অ্যাডমিন ডেলিভারি নোট / প্রমাণ:' : 'Admin Delivery Note:'}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{selectedOrder.adminNote}</p>
                </div>
              )}

              {selectedOrder.rejectionReason && (
                <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-[#DC2626] dark:text-red-300 space-y-1">
                  <p className="font-bold">{lang === 'bn' ? 'বাতিলের কারণ:' : 'Rejection Reason:'}</p>
                  <p>{selectedOrder.rejectionReason}</p>
                </div>
              )}

              {/* Policy Reminder */}
              <div className="p-3 rounded-2xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/25 text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                <strong className="text-[#06142F] dark:text-white">{t(lang, 'refundPolicyTitle')}: </strong>
                {lang === 'bn'
                  ? 'ভেরিফিকেশন পেন্ডিং অবস্থায় অর্ডার বাতিল করা যাবে। ডেলিভারি সম্পন্ন হলে রিফান্ড প্রযোজ্য নয়; তবে সার্ভিস সমস্যার ক্ষেত্রে সাপোর্ট টিকেট ওপেন করুন।'
                  : 'Orders can be cancelled while Verification Pending. Delivered digital goods are non-refundable unless fulfillment failed; open a ticket for resolution.'}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {(selectedOrder.status === 'Pending Payment' ||
                  selectedOrder.status === 'Verification Pending') && (
                  <button
                    type="button"
                    onClick={async () => {
                      await cancelCustomerOrder(selectedOrder.id, {
                        customerId: selectedOrder.customerId,
                        orderNumber: selectedOrder.orderNumber,
                      });
                      setSelectedOrder(null);
                      setFeedback(
                        lang === 'bn'
                          ? `অর্ডার #${selectedOrder.orderNumber} বাতিল করা হয়েছে।`
                          : `Order #${selectedOrder.orderNumber} cancelled.`
                      );
                    }}
                    className="px-4 py-2 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-[#DC2626] dark:text-red-400 font-bold flex items-center gap-1.5 hover:bg-red-100 dark:hover:bg-red-900/50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'অর্ডার বাতিল করুন' : 'Cancel Order'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const ordNum = selectedOrder.orderNumber;
                    setSelectedOrder(null);
                    setOrderNumber(ordNum);
                    setSubject(`Issue with Order #${ordNum}`);
                    setTab('support');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#06142F] dark:bg-[#0B1933] border border-[#263752] text-white font-bold flex items-center gap-1.5 hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'সমস্যা জানান / সাপোর্ট' : 'Report Issue / Support'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Write Review Modal for Completed Orders */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 bg-[#06142F]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleReviewSubmit} className="w-full max-w-md bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] rounded-3xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'আপনার অভিজ্ঞতা শেয়ার করুন' : 'Write a Verified Review'}
            </h3>
            <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
              #{reviewOrder.orderNumber} · {lang === 'bn' ? reviewOrder.productTitleBn : reviewOrder.productTitleEn}
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className={`p-1.5 rounded-lg ${
                    star <= reviewRating ? 'text-[#FF9000]' : 'text-[#D5E0F2] dark:text-[#263752]'
                  }`}
                >
                  <Star className="w-6 h-6 fill-current" />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={lang === 'bn' ? 'সার্ভিস ও ডেলিভারি সম্পর্কে লিখুন...' : 'Share your service experience...'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-sm text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5]/70 focus:outline-none focus:border-[#FF9000]"
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="px-4 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-[#AAB4C5]"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="px-5 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold"
              >
                {reviewSubmitting ? '...' : lang === 'bn' ? 'রিভিউ পাঠান' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}
      <CountrySelectorModal
        open={countryModalOpen}
        onClose={() => setCountryModalOpen(false)}
        lang={lang}
      />
    </div>
  );
}
