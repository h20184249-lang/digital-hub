import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  BarChart3,
  Bell,
  CheckCircle2,
  Code2,
  Coins,
  CreditCard,
  Crown,
  Database,
  FileText,
  FolderTree,
  Gamepad2,
  Gift,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  Radio,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Smartphone,
  Sun,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  AdNetworkConfig,
  AdRewardTransaction,
  AdminAnalyticsPayload,
  Advertisement,
  Announcement,
  AuditLog,
  AuthUser,
  Banner,
  Category,
  Coupon,
  GameItem,
  Language,
  ManagedAdUnitConfig,
  Order,
  Payment,
  PaymentMethodConfig,
  Product,
  Referral,
  Review,
  RewardedAdClaim,
  ServerAdAnalytics,
  SiteSettings,
  SupportTicket,
  UserProfile,
  WalletAccount,
  WalletTransaction,
  WithdrawalRequest,
} from '../types/marketplace';
import {
  adminFetchAnalytics,
  adminSaveSiteSettings,
  fetchAdminDashboardServer,
  fetchServerAdAnalytics,
  formatDateShort,
  notifyDashboardInvalidation,
  subscribeAllAdminCollections,
  subscribeAllAdRewardTransactions,
  subscribeAllAnnouncements,
  subscribeAllRewardedClaims,
  subscribeAllWithdrawals,
  subscribeGames,
  subscribeMobileApps,
  verifyOwnerAdminServer,
} from '../lib/firestoreService';
import type { MobileAppItem } from '../lib/mobileAppsCatalog';
import { DigitalHubLogo } from './DigitalHubLogo';
import { AdminCharts } from './admin/AdminCharts';
import { AdminUsersPanel } from './admin/AdminUsersPanel';
import { AdminAppsPanel } from './admin/AdminAppsPanel';
import {
  AdminContentStatsPanel,
  AdminDailyAnalyticsPanel,
  AdminLiveVisitorsPanel,
} from './admin/AdminAnalyticsPanels';
import {
  AdminGamesPanel,
  AdminHomepageEditorPanel,
  AdminSupportCenterPanel,
  AdminUnifiedCategoriesPanel,
} from './admin/AdminContentCmsPanels';
import {
  AdminCoinManagementPanel,
  AdminTransactionsPanel,
  AdminWalletsPanel,
  AdminWithdrawalsPanel,
} from './admin/AdminFinancePanels';
import {
  AdminAdsPanel,
  AdminPaymentMethodsPanel,
  AdminReferralsPanel,
} from './admin/AdminGrowthPanels';
import {
  AdminActivityLogsPanel,
  AdminNotificationsPanel,
  AdminSecurityPanel,
  AdminSettingsPanel,
  AdminStorefrontPanel,
} from './admin/AdminSystemPanels';
import { AdminPackagesPanel } from './admin/AdminPackagesPanel';
import { AdminBannerManagerPanel } from './admin/AdminBannerManagerPanel';
import { AdminPromoPopupPanel } from './admin/AdminPromoPopupPanel';
import { AdminDevelopersPanel } from './admin/AdminDevelopersPanel';
import { AdminGlobalSearch } from './admin/AdminGlobalSearch';
import { AdminBackupPanel } from './admin/AdminBackupPanel';
import { AdminGameZonePanel } from './admin/AdminGameZonePanel';
import { ConfirmDialog } from './admin/ConfirmDialog';

interface AdminDashboardProps {
  lang: Language;
  setLang?: (l: Language) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  user: AuthUser | null;
  isAdmin: boolean;
  onBackToStore?: () => void;
  onLogout: () => Promise<void>;
  categories: Category[];
  products: Product[];
  games?: GameItem[];
  advertisements: Advertisement[];
  adNetworks: AdNetworkConfig[];
  managedAdUnits: ManagedAdUnitConfig[];
  banners: Banner[];
  paymentMethods?: PaymentMethodConfig[];
  settings: SiteSettings;
  initialSection?: string;
  initialOrderId?: string;
  deepLinkNonce?: number;
}

type AdminSection =
  | 'overview'
  | 'analytics'
  | 'live_visitors'
  | 'content_stats'
  | 'apps'
  | 'games'
  | 'game_zone'
  | 'packages'
  | 'categories'
  | 'orders'
  | 'users'
  | 'developers'
  | 'banners'
  | 'promo_popup'
  | 'advertisements'
  | 'homepage_editor'
  | 'settings'
  | 'support'
  | 'wallets'
  | 'coins'
  | 'transactions'
  | 'withdrawals'
  | 'referrals'
  | 'payment_methods'
  | 'notifications'
  | 'security'
  | 'activity_logs'
  | 'backup'
  | 'storefront';

const EMPTY_PAYMENT_METHODS: PaymentMethodConfig[] = [];
const EMPTY_GAMES: GameItem[] = [];

export function AdminDashboard({
  lang,
  setLang,
  theme = 'light',
  onToggleTheme,
  user,
  isAdmin,
  onBackToStore,
  onLogout,
  categories,
  products,
  games = EMPTY_GAMES,
  advertisements,
  managedAdUnits,
  banners,
  paymentMethods = EMPTY_PAYMENT_METHODS,
  settings,
  initialSection,
  initialOrderId,
  deepLinkNonce = 0,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [highlightedOrderId, setHighlightedOrderId] = useState<string>(initialOrderId || '');
  const appliedDeepLinkNonceRef = useRef<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [serverVerifiedAdmin, setServerVerifiedAdmin] = useState<boolean | null>(null);
  const [superAdminEmail, setSuperAdminEmail] = useState('');

  // Core Admin Collections (100% live from D1 / SQLite API)
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [wallets, setWallets] = useState<WalletAccount[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [rewardClaims, setRewardClaims] = useState<RewardedAdClaim[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [adRewardTransactions, setAdRewardTransactions] = useState<AdRewardTransaction[]>([]);
  const [adAnalytics, setAdAnalytics] = useState<ServerAdAnalytics | null>(null);
  const [liveAnalytics, setLiveAnalytics] = useState<AdminAnalyticsPayload | null>(null);
  const [liveApps, setLiveApps] = useState<MobileAppItem[]>([]);
  const [liveGames, setLiveGames] = useState<GameItem[]>([]);

  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [maintenanceConfirmOpen, setMaintenanceConfirmOpen] = useState(false);
  const [maintenanceSaving, setMaintenanceSaving] = useState(false);
  const [packageSearchSeed, setPackageSearchSeed] = useState('');

  useEffect(() => {
    if (!deepLinkNonce || appliedDeepLinkNonceRef.current === deepLinkNonce) return;
    appliedDeepLinkNonceRef.current = deepLinkNonce;
    if (initialSection) {
      setSection(initialSection as AdminSection);
    }
    if (initialOrderId) {
      setHighlightedOrderId(initialOrderId);
    }
  }, [deepLinkNonce, initialSection, initialOrderId]);

  const showSuccess = (msg: string) => {
    setErrMsg('');
    setNotice(msg);
    setTimeout(() => setNotice(''), 4200);
  };

  const showError = (msg: string) => {
    setNotice('');
    setErrMsg(msg);
    setTimeout(() => setErrMsg(''), 5500);
  };

  useEffect(() => {
    let active = true;
    if (!user || !isAdmin) {
      setServerVerifiedAdmin(false);
      return;
    }
    verifyOwnerAdminServer()
      .then((verified) => {
        if (active) setServerVerifiedAdmin(verified);
      })
      .catch(() => {
        if (active) setServerVerifiedAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [user, isAdmin]);

  useEffect(() => {
    if (!serverVerifiedAdmin) return;
    const unsubs = subscribeAllAdminCollections({
      onUsers: setUsers,
      onOrders: setOrders,
      onPayments: setPayments,
      onWalletTx: setWalletTxs,
      onWallets: setWallets,
      onCoupons: setCoupons,
      onReviews: setReviews,
      onTickets: setTickets,
      onReferrals: setReferrals,
      onAuditLogs: setAuditLogs,
      onAdmins: () => {},
    });
    const uW = subscribeAllWithdrawals(setWithdrawals);
    const uR = subscribeAllRewardedClaims(setRewardClaims);
    const uA = subscribeAllAnnouncements(setAnnouncements);
    const uT = subscribeAllAdRewardTransactions(setAdRewardTransactions);
    const uApps = subscribeMobileApps(setLiveApps, true);
    const uGames = subscribeGames(setLiveGames, true);

    fetchAdminDashboardServer(false)
      .then((snap) => {
        if (snap?.superAdminEmail) setSuperAdminEmail(snap.superAdminEmail);
      })
      .catch(() => {});
    fetchServerAdAnalytics()
      .then(setAdAnalytics)
      .catch(() => {});
    adminFetchAnalytics()
      .then(setLiveAnalytics)
      .catch(() => {});

    return () => {
      unsubs.forEach((u) => u());
      uW();
      uR();
      uA();
      uT();
      uApps();
      uGames();
    };
  }, [serverVerifiedAdmin]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      notifyDashboardInvalidation();
      const [snap, stats, siteStats] = await Promise.all([
        fetchAdminDashboardServer(true),
        fetchServerAdAnalytics(),
        adminFetchAnalytics().catch(() => null),
      ]);
      if (snap?.superAdminEmail) setSuperAdminEmail(snap.superAdminEmail);
      setAdAnalytics(stats);
      if (siteStats) setLiveAnalytics(siteStats);
    } finally {
      setRefreshing(false);
    }
  };

  const kpis = useMemo(() => {
    const activeUsers = users.filter((u) => u.status === 'active').length;
    const suspendedUsers = users.filter((u) => u.status === 'suspended').length;
    const totalWalletBalance = wallets.reduce((s, w) => s + (w.availableBalanceBdt || 0), 0);
    const pendingWithdrawals = withdrawals.filter(
      (w) => w.status === 'Pending' || w.status === 'Approved' || w.status === 'Processing'
    );
    const pendingWithdrawalAmount = pendingWithdrawals.reduce((s, w) => s + (w.amountBdt || 0), 0);
    const paidWithdrawals = withdrawals.filter((w) => w.status === 'Paid');
    const paidWithdrawalAmount = paidWithdrawals.reduce((s, w) => s + (w.amountBdt || 0), 0);
    const pendingDeposits = walletTxs.filter(
      (tx) => tx.type === 'deposit' && tx.status === 'Verification Pending'
    ).length;
    const newOrders = orders.filter(
      (o) => o.status === 'New' || o.status === 'Verification Pending' || o.status === 'Pending Payment'
    ).length;
    const pendingOrders = orders.filter(
      (o) =>
        o.status === 'New' ||
        o.status === 'Pending Payment' ||
        o.status === 'Verification Pending' ||
        o.status === 'Processing'
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'Completed').length;
    const totalSalesBdt = orders
      .filter((o) =>
        ['Paid', 'Payment Approved', 'Processing', 'Completed'].includes(o.status)
      )
      .reduce((sum, o) => sum + (Number(o.totalPriceBdt) || 0), 0);
    const creditedReferralBdt = referrals
      .filter((r) => r.status === 'credited')
      .reduce((s, r) => s + (r.rewardAmountBdt || 0), 0);
    return {
      totalUsers: users.length,
      activeUsers,
      suspendedUsers,
      totalWalletBalance,
      pendingWithdrawalCount: pendingWithdrawals.length,
      pendingWithdrawalAmount,
      paidWithdrawalCount: paidWithdrawals.length,
      paidWithdrawalAmount,
      pendingDeposits,
      newOrders,
      pendingOrders,
      completedOrders,
      totalSalesBdt,
      totalReferrals: referrals.length,
      creditedReferralBdt,
      adImpressions: adAnalytics?.totalImpressions || 0,
      adClicks: adAnalytics?.totalClicks || 0,
    };
  }, [users, wallets, withdrawals, walletTxs, orders, referrals, adAnalytics]);

  if (serverVerifiedAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] px-6 py-5 text-xs font-bold text-[#52627A] dark:text-[#AAB4C5]">
          {lang === 'bn' ? 'সার্ভার অ্যাডমিন অনুমতি যাচাই করা হচ্ছে...' : 'Verifying server-side Super Admin session...'}
        </div>
      </div>
    );
  }

  if (!user || !isAdmin || !serverVerifiedAdmin) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 text-[#DC2626] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-[#06142F] dark:text-white">
            {lang === 'bn' ? 'অ্যাডমিন অনুমতি নেই' : 'Restricted Super Admin Area'}
          </h2>
          <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
            {lang === 'bn'
              ? 'এই ড্যাশবোর্ড শুধুমাত্র সার্ভার-ভেরিফায়েড সুপার অ্যাডমিনের জন্য সংরক্ষিত।'
              : 'This dashboard requires a server-verified Super Admin or Admin session.'}
          </p>
          {onBackToStore && (
            <button
              type="button"
              onClick={onBackToStore}
              className="px-4 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold"
            >
              {lang === 'bn' ? 'হোমপেজে ফিরে যান' : 'Return to Storefront'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const displayGames = liveGames.length > 0 ? liveGames : games;
  const openTicketCount = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;

  type NavItemMeta = {
    id: AdminSection;
    label: string;
    labelBn: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  };

  const primaryNavItems: NavItemMeta[] = [
    { id: 'overview', label: 'Overview', labelBn: 'ওভারভিউ', icon: LayoutDashboard },
    { id: 'analytics', label: 'Analytics', labelBn: 'অ্যানালিটিক্স', icon: BarChart3 },
    {
      id: 'live_visitors',
      label: 'Live Visitors',
      labelBn: 'লাইভ ভিজিটর',
      icon: Radio,
      badge: liveAnalytics?.kpis.onlineUsers || undefined,
    },
    { id: 'content_stats', label: 'Content Statistics', labelBn: 'কনটেন্ট পরিসংখ্যান', icon: TrendingUp },
    { id: 'apps', label: 'Apps', labelBn: 'অ্যাপস স্টোর', icon: Smartphone, badge: liveApps.length || undefined },
    { id: 'games', label: 'Games', labelBn: 'গেমস হাব', icon: Gamepad2, badge: displayGames.length || undefined },
    { id: 'game_zone', label: 'Game Zone', labelBn: 'প্রিমিয়াম গেম জোন', icon: Crown },
    {
      id: 'packages',
      label: 'Digital Services',
      labelBn: 'ডিজিটাল সার্ভিস',
      icon: Package,
      badge: products.length,
    },
    {
      id: 'categories',
      label: 'Categories',
      labelBn: 'ক্যাটাগরি',
      icon: FolderTree,
      badge: categories.length,
    },
    {
      id: 'orders',
      label: 'Orders',
      labelBn: 'অর্ডার সমূহ',
      icon: ShoppingBag,
      badge: kpis.pendingOrders || undefined,
    },
    { id: 'users', label: 'Users', labelBn: 'ইউজার ম্যানেজমেন্ট', icon: Users, badge: kpis.totalUsers },
    { id: 'developers', label: 'Developer Management', labelBn: 'ডেভেলপার ম্যানেজমেন্ট', icon: Code2 },
    { id: 'banners', label: 'Banner Management', labelBn: 'ব্যানার ম্যানেজমেন্ট', icon: ImageIcon },
    { id: 'promo_popup', label: 'Promotional Popup', labelBn: 'প্রমোশনাল পপআপ', icon: Gift },
    { id: 'advertisements', label: 'Advertisements', labelBn: 'বিজ্ঞাপন ও ব্যানার', icon: Megaphone },
    { id: 'homepage_editor', label: 'Homepage Editor', labelBn: 'হোমপেজ এডিটর', icon: LayoutGrid },
    { id: 'settings', label: 'Settings', labelBn: 'ওয়েবসাইট সেটিংস', icon: Settings },
    {
      id: 'support',
      label: 'Support',
      labelBn: 'সাপোর্ট সেন্টার',
      icon: LifeBuoy,
      badge: openTicketCount || undefined,
    },
  ];

  const financeOpsNavItems: NavItemMeta[] = [
    {
      id: 'wallets',
      label: 'Wallets & Balances',
      labelBn: 'ওয়ালেট ও ব্যালেন্স',
      icon: Wallet,
      badge: kpis.pendingDeposits || undefined,
    },
    { id: 'coins', label: 'Coin Management', labelBn: 'কয়েন ম্যানেজমেন্ট', icon: Coins },
    { id: 'transactions', label: 'Transactions', labelBn: 'লেনদেন লেজার', icon: FileText },
    {
      id: 'withdrawals',
      label: 'Withdrawals',
      labelBn: 'উইথড্রয়াল',
      icon: ArrowDownToLine,
      badge: kpis.pendingWithdrawalCount || undefined,
    },
    { id: 'referrals', label: 'Referrals', labelBn: 'রেফারেল প্রোগ্রাম', icon: Gift },
    { id: 'payment_methods', label: 'Payment Methods', labelBn: 'পেমেন্ট মেথড', icon: CreditCard },
    { id: 'notifications', label: 'Notifications', labelBn: 'নোটিফিকেশন', icon: Bell },
    { id: 'security', label: 'Security', labelBn: 'সিকিউরিটি', icon: Lock },
    { id: 'activity_logs', label: 'Activity Logs', labelBn: 'অ্যাক্টিভিটি লগ', icon: Activity },
    { id: 'backup', label: 'Backup & Export', labelBn: 'ব্যাকআপ ও এক্সপোর্ট', icon: Database },
  ];

  const allNavItems = [...primaryNavItems, ...financeOpsNavItems];

  const activeNavMeta =
    allNavItems.find((n) => n.id === section) ||
    (section === 'storefront'
      ? { label: 'Storefront Tools', labelBn: 'স্টোরফ্রন্ট টুলস' }
      : allNavItems[0]);

  const renderNavButton = (item: NavItemMeta) => {
    const Icon = item.icon;
    const active = section === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          setSection(item.id);
          setMobileMenuOpen(false);
        }}
        className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
          active
            ? 'bg-[#FF9000] text-white shadow-xs'
            : 'text-[#06142F] dark:text-[#AAB4C5] hover:bg-[#F5F8FD] dark:hover:bg-[#192943] dark:hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#52627A] dark:text-[#AAB4C5]'}`} />
          <span className="truncate">{lang === 'bn' ? item.labelBn : item.label}</span>
        </span>
        {item.badge !== undefined && item.badge > 0 && (
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-extrabold ${
              active
                ? 'bg-white/20 text-white'
                : 'bg-[#FFF7EE] dark:bg-[#FF9000]/15 text-[#FF9000]'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between gap-2">
        <DigitalHubLogo compact siteName={settings.siteName} logoUrl={settings.logoUrl} />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#52627A] dark:text-[#AAB4C5] hover:bg-[#F5F8FD] dark:hover:bg-[#192943]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Super Admin Identity Strip */}
      <div className="px-4 py-3 border-b border-[#D5E0F2] dark:border-[#263752] bg-[#F5F8FD] dark:bg-[#192943]/60">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-[#06142F] dark:bg-[#FF9000] text-white flex items-center justify-center font-extrabold text-xs shrink-0">
            <Shield className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#06142F] dark:text-white truncate">
              {user.role === 'super_admin' ? 'Super Admin' : 'Administrator'}
            </p>
            <p className="text-[10px] font-mono-num text-[#52627A] dark:text-[#AAB4C5] truncate">
              {user.email || user.phone}
            </p>
          </div>
        </div>
      </div>

      {/* Primary 14 Sections + Finance & System Operations + Logout */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#52627A] dark:text-[#AAB4C5]">
          {lang === 'bn' ? 'প্রধান কন্ট্রোল' : 'Management & Analytics'}
        </p>
        {primaryNavItems.map(renderNavButton)}

        <div className="pt-3 mt-2 border-t border-[#D5E0F2] dark:border-[#263752] space-y-0.5">
          <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#52627A] dark:text-[#AAB4C5]">
            {lang === 'bn' ? 'ফিন্যান্স ও সিস্টেম' : 'Finance & System'}
          </p>
          {financeOpsNavItems.map(renderNavButton)}

          <button
            type="button"
            onClick={() => {
              setSection('storefront');
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
              section === 'storefront'
                ? 'bg-[#FF9000] text-white'
                : 'text-[#06142F] dark:text-[#AAB4C5] hover:bg-[#F5F8FD] dark:hover:bg-[#192943] dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>{lang === 'bn' ? 'কুপন ও রিভিউ' : 'Coupons & Reviews'}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{lang === 'bn' ? 'লগআউট' : 'Logout'}</span>
          </button>
        </div>
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F8FD] dark:bg-[#06142F] text-[#06142F] dark:text-white">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 bg-white dark:bg-[#0B1933] border-r border-[#D5E0F2] dark:border-[#263752] sticky top-0 h-screen">
        {renderSidebarNav()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[270px] max-w-[82vw] bg-white dark:bg-[#0B1933] h-full shadow-2xl border-r border-[#D5E0F2] dark:border-[#263752]">
            {renderSidebarNav()}
          </div>
          <div
            className="flex-1 bg-[#06142F]/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Workspace Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Admin Toolbar */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B1933]/95 backdrop-blur-md border-b border-[#D5E0F2] dark:border-[#263752] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] text-[#06142F] dark:text-white"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#06142F] dark:text-white truncate">
                {lang === 'bn' ? activeNavMeta.labelBn : activeNavMeta.label}
              </h1>
              {settings.maintenanceMode && (
                <p className="text-[10px] font-extrabold text-[#DC2626] uppercase tracking-wider">
                  Maintenance Mode Active
                </p>
              )}
            </div>
          </div>

          <AdminGlobalSearch
            lang={lang}
            users={users}
            products={products}
            orders={orders}
            walletTxs={walletTxs}
            payments={payments}
            onJump={(target, queryStr) => {
              if (target === 'packages' && queryStr) {
                setPackageSearchSeed(queryStr);
              }
              setSection(target);
            }}
          />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMaintenanceConfirmOpen(true)}
              title={
                settings.maintenanceMode
                  ? 'Maintenance Mode is ON — click to disable'
                  : 'Maintenance Mode is OFF — click to enable'
              }
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                settings.maintenanceMode
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-[#F5F8FD] dark:bg-[#192943] border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-white hover:border-[#FF9000]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">
                {settings.maintenanceMode ? 'Maintenance ON' : 'Live'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="px-3 py-1.5 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold inline-flex items-center gap-1.5 hover:border-[#FF9000]"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#FF9000] ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>

            {setLang && (
              <button
                type="button"
                onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
                className="px-2.5 py-1.5 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold"
              >
                {lang === 'bn' ? 'EN' : 'বাংলা'}
              </button>
            )}

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Toggle theme"
                className="p-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-[#FFAA24]"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}

            {onBackToStore && (
              <button
                type="button"
                onClick={onBackToStore}
                className="px-3 py-1.5 rounded-xl bg-[#06142F] dark:bg-[#192943] border border-[#263752] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FF9000] hover:border-[#FF9000] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{lang === 'bn' ? 'স্টোরফ্রন্ট' : 'Storefront'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Feedback Banners */}
        <div className="px-4 sm:px-6 pt-4 space-y-2 max-w-[1440px] w-full mx-auto">
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}
          {errMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[#DC2626] text-xs font-bold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errMsg}</span>
            </div>
          )}
        </div>

        {/* Section Body */}
        <div className="p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6 flex-1">
          {section === 'overview' && (
            <div className="space-y-6">
              {/* 6 Quick Mobile-Friendly Management Shortcut Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {(
                  [
                    {
                      id: 'banners' as AdminSection,
                      icon: ImageIcon,
                      title: lang === 'bn' ? 'ব্যানার ম্যানেজমেন্ট' : 'Banner Management',
                      sub: lang === 'bn' ? 'হিরো ও ৩২০×৫০ অ্যাড' : 'Hero & 320×50 Ads',
                    },
                    {
                      id: 'promo_popup' as AdminSection,
                      icon: Gift,
                      title: lang === 'bn' ? 'প্রমোশনাল পপআপ' : 'Promo Popup',
                      sub: settings.promoPopup?.enabled === false ? 'Popup: OFF' : 'Popup: ON · Telegram',
                    },
                    {
                      id: 'notifications' as AdminSection,
                      icon: Bell,
                      title: lang === 'bn' ? 'নোটিফিকেশন ও পুশ' : 'Notifications & Push',
                      sub: lang === 'bn' ? 'ব্রডকাস্ট ও ডিভাইস' : 'Alerts & Devices',
                    },
                    {
                      id: 'orders' as AdminSection,
                      icon: ShoppingBag,
                      title: lang === 'bn' ? 'অর্ডার ম্যানেজমেন্ট' : 'Order Management',
                      sub: `${kpis.pendingOrders} pending`,
                    },
                    {
                      id: 'users' as AdminSection,
                      icon: Users,
                      title: lang === 'bn' ? 'ইউজার ম্যানেজমেন্ট' : 'User Management',
                      sub: `${kpis.totalUsers} registered`,
                    },
                    {
                      id: 'packages' as AdminSection,
                      icon: Package,
                      title: lang === 'bn' ? 'সার্ভিস ম্যানেজমেন্ট' : 'Service Management',
                      sub: `${products.length} services`,
                    },
                    {
                      id: 'payment_methods' as AdminSection,
                      icon: CreditCard,
                      title: lang === 'bn' ? 'পেমেন্ট ম্যানেজমেন্ট' : 'Payment Management',
                      sub: `${kpis.pendingDeposits} deposit req`,
                    },
                  ] as Array<{ id: AdminSection; icon: typeof ImageIcon; title: string; sub: string }>
                ).map((card) => {
                  const CardIcon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSection(card.id)}
                      className="text-left rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-3.5 hover:border-[#FF9000] hover:shadow-sm transition-all flex items-center gap-2.5 cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#FFF7EE] dark:bg-[#FF9000]/15 text-[#FF9000] flex items-center justify-center shrink-0">
                        <CardIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#06142F] dark:text-white truncate">
                          {card.title}
                        </p>
                        <p className="text-[10px] text-[#52627A] dark:text-[#AAB4C5] truncate font-mono-num">
                          {card.sub}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Primary Business & Platform KPI Cards (100% Real DB Metrics) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    label: lang === 'bn' ? 'মোট নিবন্ধিত ইউজার' : 'Total Registered Users',
                    val: kpis.totalUsers.toLocaleString(),
                    sub: `${kpis.activeUsers} active · ${kpis.suspendedUsers} suspended`,
                    tone: 'text-[#06142F] dark:text-white',
                    target: 'users' as AdminSection,
                  },
                  {
                    label: lang === 'bn' ? 'সক্রিয় ও আজকের নতুন ইউজার' : "Active / Today's New Users",
                    val: `${kpis.activeUsers.toLocaleString()} / +${liveAnalytics?.kpis.todayNewUsers ?? 0}`,
                    sub: lang === 'bn' ? 'সক্রিয় অ্যাকাউন্ট ও আজকের সাইনআপ' : 'Active accounts & today signups',
                    tone: 'text-emerald-600 dark:text-emerald-400',
                    target: 'users' as AdminSection,
                  },
                  {
                    label: lang === 'bn' ? 'মোট অর্ডার ও নতুন অর্ডার' : 'Total Orders / New Orders',
                    val: `${orders.length.toLocaleString()} (${kpis.newOrders} new)`,
                    sub: `${kpis.pendingOrders} pending · ${kpis.completedOrders} completed`,
                    tone: 'text-[#FF9000]',
                    target: 'orders' as AdminSection,
                  },
                  {
                    label: lang === 'bn' ? 'মোট বিক্রয় ও সম্পন্ন অর্ডার' : 'Total Sales / Completed',
                    val: `৳${kpis.totalSalesBdt.toLocaleString()}`,
                    sub: `${kpis.completedOrders} completed · ${kpis.pendingOrders} pending`,
                    tone: 'text-emerald-600 dark:text-emerald-400',
                    target: 'orders' as AdminSection,
                  },
                  {
                    label: lang === 'bn' ? 'মোট ইউজার ব্যালেন্স' : 'Total User Balances',
                    val: `৳${kpis.totalWalletBalance.toLocaleString()}`,
                    sub: `${kpis.pendingDeposits} pending deposit(s)`,
                    tone: 'text-[#FF9000]',
                    target: 'wallets' as AdminSection,
                  },
                  {
                    label: lang === 'bn' ? 'ডেইলি লগইন ক্লেইম (আজ / মোট)' : 'Daily Reward Claims (Today / Total)',
                    val: `${liveAnalytics?.kpis.todayDailyRewardClaims ?? 0} / ${liveAnalytics?.kpis.totalDailyRewardClaims ?? 0}`,
                    sub: `${(liveAnalytics?.kpis.totalDailyRewardCoins ?? 0).toLocaleString()} coins distributed`,
                    tone: 'text-[#FFAA24]',
                    target: 'coins' as AdminSection,
                  },
                  {
                    label: lang === 'bn' ? 'পেন্ডিং ও পেইড উইথড্রয়াল' : 'Pending / Paid Withdrawals',
                    val: `${kpis.pendingWithdrawalCount} / ৳${kpis.paidWithdrawalAmount.toLocaleString()}`,
                    sub: `৳${kpis.pendingWithdrawalAmount.toLocaleString()} awaiting payout`,
                    tone: 'text-[#FF9000]',
                    target: 'withdrawals' as AdminSection,
                  },
                  {
                    label: lang === 'bn' ? 'বিজ্ঞাপন ভিউ ও ক্লিক' : 'Ad Views / Clicks',
                    val: `${kpis.adImpressions.toLocaleString()} / ${kpis.adClicks.toLocaleString()}`,
                    sub: `CTR ${adAnalytics?.ctr ?? 0}% · ${kpis.totalReferrals} referrals`,
                    tone: 'text-[#06142F] dark:text-white',
                    target: 'advertisements' as AdminSection,
                  },
                ].map((kpi) => (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={() => setSection(kpi.target)}
                    className="text-left rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 hover:border-[#FF9000] transition-colors"
                  >
                    <p className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5]">{kpi.label}</p>
                    <p className={`text-xl sm:text-2xl font-extrabold font-mono-num mt-1 ${kpi.tone}`}>
                      {kpi.val}
                    </p>
                    <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] mt-1 truncate">{kpi.sub}</p>
                  </button>
                ))}
              </div>

              {/* Live Visitor & Content Activity Strip */}
              {liveAnalytics && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setSection('live_visitors')}
                      className="text-left rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] px-4 py-3 flex items-center justify-between gap-2 hover:border-[#FF9000]"
                    >
                      <div>
                        <p className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5]">
                          {lang === 'bn' ? 'অনলাইন ভিজিটর (৫ মি.)' : 'Live Visitors (5m)'}
                        </p>
                        <p className="text-lg font-extrabold font-mono-num text-emerald-600 dark:text-emerald-400">
                          {liveAnalytics.kpis.onlineUsers.toLocaleString()}
                        </p>
                      </div>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('analytics')}
                      className="text-left rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] px-4 py-3 hover:border-[#FF9000]"
                    >
                      <p className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5]">
                        {lang === 'bn' ? 'আজ বনাম গতকাল ভিজিটর' : 'Today vs Yesterday Visitors'}
                      </p>
                      <p className="text-lg font-extrabold font-mono-num text-[#06142F] dark:text-white">
                        {(liveAnalytics.overview?.visitorsToday ?? 0).toLocaleString()}
                        <span className="text-xs font-semibold text-[#52627A] dark:text-[#AAB4C5] ml-1.5">
                          / {(liveAnalytics.overview?.visitorsYesterday ?? 0).toLocaleString()} yest.
                        </span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('content_stats')}
                      className="text-left rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] px-4 py-3 hover:border-[#FF9000]"
                    >
                      <p className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5]">
                        {lang === 'bn' ? 'ডাউনলোড ক্লিক (মোট / আজ)' : 'Download Clicks (Total / Today)'}
                      </p>
                      <p className="text-lg font-extrabold font-mono-num text-[#FF9000]">
                        {liveAnalytics.kpis.totalDownloads.toLocaleString()}
                        <span className="text-xs font-semibold text-[#52627A] dark:text-[#AAB4C5] ml-1.5">
                          ({liveAnalytics.kpis.todayDownloads} today)
                        </span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('support')}
                      className="text-left rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] px-4 py-3 hover:border-[#FF9000]"
                    >
                      <p className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5]">
                        {lang === 'bn' ? 'ওপেন সাপোর্ট টিকেট' : 'Pending Support Tickets'}
                      </p>
                      <p className="text-lg font-extrabold font-mono-num text-[#06142F] dark:text-white">
                        {liveAnalytics.kpis.pendingTickets.toLocaleString()}
                      </p>
                    </button>
                  </div>

                  {/* Quick Jump Bar + Catalog Inventory Summary */}
                  <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-4 font-mono-num">
                      <span>
                        Apps: <strong className="text-[#FF9000]">{liveApps.length}</strong>
                      </span>
                      <span>
                        Games: <strong className="text-[#FFAA24]">{displayGames.length}</strong>
                      </span>
                      <span>
                        Services: <strong className="text-[#06142F] dark:text-white">{products.length}</strong>
                      </span>
                      {liveAnalytics.comparisonSummary && (
                        <span>
                          Period Visitor Delta:{' '}
                          <strong
                            className={
                              liveAnalytics.comparisonSummary.deltasPct.uniqueVisitors >= 0
                                ? 'text-emerald-600'
                                : 'text-[#DC2626]'
                            }
                          >
                            {liveAnalytics.comparisonSummary.deltasPct.uniqueVisitors >= 0 ? '+' : ''}
                            {liveAnalytics.comparisonSummary.deltasPct.uniqueVisitors}%
                          </strong>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ['analytics', 'Analytics'],
                          ['live_visitors', 'Live Visitors'],
                          ['content_stats', 'Content Stats'],
                          ['games', 'Games CMS'],
                          ['homepage_editor', 'Homepage Editor'],
                          ['orders', 'Orders'],
                        ] as const
                      ).map(([target, lbl]) => (
                        <button
                          key={target}
                          type="button"
                          onClick={() => setSection(target)}
                          className="px-2.5 py-1 rounded-lg bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] hover:bg-[#FF9000] hover:border-[#FF9000] hover:text-white font-bold transition-colors"
                        >
                          {lbl} →
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Real Database Charts */}
              <AdminCharts
                lang={lang}
                users={users}
                wallets={wallets}
                walletTxs={walletTxs}
                withdrawals={withdrawals}
                orders={orders}
              />

              {/* Bottom 3-Col: Recent Orders, Recent Withdrawals & Recent Activities */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#06142F] dark:text-white">
                      {lang === 'bn' ? 'সাম্প্রতিক অর্ডার' : 'Recent Orders'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection('orders')}
                      className="text-xs font-bold text-[#FF9000] hover:underline"
                    >
                      Manage Orders →
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">No customer orders yet.</p>
                  ) : (
                    <div className="divide-y divide-[#D5E0F2] dark:divide-[#263752] text-xs">
                      {orders.slice(0, 6).map((ord) => (
                        <button
                          key={ord.id}
                          type="button"
                          onClick={() => {
                            setHighlightedOrderId(ord.id);
                            setSection('orders');
                          }}
                          className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F5F8FD] dark:hover:bg-[#0B1933] rounded-lg px-1.5 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#06142F] dark:text-white truncate">
                              #{ord.orderNumber} · {ord.productTitleEn || ord.productTitleBn}
                            </p>
                            <p className="text-[11px] font-mono-num text-[#52627A] dark:text-[#AAB4C5] truncate">
                              {ord.customerName || ord.customerEmail || ord.customerId}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono-num font-extrabold text-[#FF9000]">৳{ord.totalPriceBdt}</p>
                            <span className="text-[10px] font-bold text-[#52627A] dark:text-[#AAB4C5]">{ord.status}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#06142F] dark:text-white">
                      {lang === 'bn' ? 'সাম্প্রতিক উইথড্রয়াল' : 'Recent Withdrawal Requests'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection('withdrawals')}
                      className="text-xs font-bold text-[#FF9000] hover:underline"
                    >
                      Manage All →
                    </button>
                  </div>
                  {withdrawals.length === 0 ? (
                    <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">No withdrawals submitted yet.</p>
                  ) : (
                    <div className="divide-y divide-[#D5E0F2] dark:divide-[#263752] text-xs">
                      {withdrawals.slice(0, 6).map((w) => (
                        <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-[#06142F] dark:text-white truncate">
                              {w.userName || w.userEmail}
                            </p>
                            <p className="text-[11px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                              {(w.methodName || w.method).toUpperCase()} · {w.accountNumber}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono-num font-extrabold text-[#FF9000]">৳{w.amountBdt}</p>
                            <span className="text-[10px] font-bold text-[#52627A] dark:text-[#AAB4C5]">{w.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#06142F] dark:text-white">
                      {lang === 'bn' ? 'সাম্প্রতিক কার্যক্রম (Activity)' : 'Recent Activities'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection('activity_logs')}
                      className="text-xs font-bold text-[#FF9000] hover:underline"
                    >
                      Full Audit Log →
                    </button>
                  </div>
                  {auditLogs.length === 0 ? (
                    <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">No audit events recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-[#D5E0F2] dark:divide-[#263752] text-xs">
                      {auditLogs.slice(0, 6).map((log) => (
                        <div key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-[#06142F] dark:text-white truncate">
                              {log.reason || log.summary}
                            </p>
                            <p className="text-[11px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                              {log.action} · {log.actorEmail || log.actorUid}
                            </p>
                          </div>
                          <span className="text-[10px] text-[#52627A] dark:text-[#AAB4C5] shrink-0">
                            {formatDateShort(log.createdAt, lang)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {section === 'analytics' && (
            <AdminDailyAnalyticsPanel
              lang={lang}
              apps={liveApps}
              games={displayGames}
              onError={showError}
            />
          )}

          {section === 'live_visitors' && (
            <AdminLiveVisitorsPanel lang={lang} onError={showError} />
          )}

          {section === 'content_stats' && (
            <AdminContentStatsPanel
              lang={lang}
              products={products}
              apps={liveApps}
              games={displayGames}
              onError={showError}
            />
          )}

          {section === 'packages' && (
            <AdminPackagesPanel
              lang={lang}
              products={products}
              categories={categories}
              initialSearchQuery={packageSearchSeed}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'apps' && (
            <AdminAppsPanel lang={lang} onSuccess={showSuccess} onError={showError} />
          )}

          {section === 'games' && (
            <AdminGamesPanel
              lang={lang}
              products={products}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'game_zone' && (
            <AdminGameZonePanel
              lang={lang}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'categories' && (
            <AdminUnifiedCategoriesPanel
              lang={lang}
              categories={categories}
              products={products}
              apps={liveApps}
              games={displayGames}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'homepage_editor' && (
            <AdminHomepageEditorPanel
              lang={lang}
              settings={settings}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'support' && (
            <AdminSupportCenterPanel
              lang={lang}
              tickets={tickets}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'users' && (
            <AdminUsersPanel
              lang={lang}
              users={users}
              wallets={wallets}
              orders={orders}
              superAdminEmail={superAdminEmail}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'wallets' && (
            <AdminWalletsPanel
              lang={lang}
              users={users}
              wallets={wallets}
              walletTxs={walletTxs}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'coins' && (
            <AdminCoinManagementPanel
              lang={lang}
              users={users}
              settings={settings}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'transactions' && (
            <AdminTransactionsPanel
              lang={lang}
              users={users}
              walletTxs={walletTxs}
              payments={payments}
            />
          )}

          {section === 'withdrawals' && (
            <AdminWithdrawalsPanel
              lang={lang}
              withdrawals={withdrawals}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'referrals' && (
            <AdminReferralsPanel
              lang={lang}
              referrals={referrals}
              settings={settings}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'developers' && (
            <AdminDevelopersPanel
              lang={lang}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'banners' && (
            <AdminBannerManagerPanel
              lang={lang}
              settings={settings}
              banners={banners}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'promo_popup' && (
            <AdminPromoPopupPanel
              lang={lang}
              settings={settings}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'advertisements' && (
            <AdminAdsPanel
              lang={lang}
              advertisements={advertisements}
              managedAdUnits={managedAdUnits}
              banners={banners}
              rewardClaims={rewardClaims}
              adRewardTransactions={adRewardTransactions}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'payment_methods' && (
            <AdminPaymentMethodsPanel
              lang={lang}
              paymentMethods={paymentMethods}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'notifications' && (
            <AdminNotificationsPanel
              lang={lang}
              users={users}
              announcements={announcements}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'settings' && (
            <AdminSettingsPanel
              lang={lang}
              settings={settings}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {section === 'security' && (
            <AdminSecurityPanel lang={lang} onSuccess={showSuccess} onError={showError} />
          )}

          {section === 'activity_logs' && (
            <AdminActivityLogsPanel lang={lang} auditLogs={auditLogs} />
          )}

          {section === 'backup' && (
            <AdminBackupPanel
              lang={lang}
              users={users}
              wallets={wallets}
              products={products}
              orders={orders}
              walletTxs={walletTxs}
              withdrawals={withdrawals}
              auditLogs={auditLogs}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}

          {(section === 'orders' || section === 'storefront') && (
            <AdminStorefrontPanel
              lang={lang}
              orders={orders}
              payments={payments}
              products={products}
              categories={categories}
              coupons={coupons}
              tickets={tickets}
              reviews={reviews}
              defaultSubTab="orders"
              highlightedOrderId={highlightedOrderId}
              onSuccess={showSuccess}
              onError={showError}
            />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={maintenanceConfirmOpen}
        lang={lang}
        title={
          settings.maintenanceMode
            ? lang === 'bn'
              ? 'মেইনটেন্যান্স মোড বন্ধ করবেন?'
              : 'Disable Maintenance Mode?'
            : lang === 'bn'
              ? 'মেইনটেন্যান্স মোড চালু করবেন?'
              : 'Enable Maintenance Mode?'
        }
        description={
          settings.maintenanceMode
            ? 'Public visitors and customers will immediately regain full access to Digital Hub BD.'
            : 'Public visitors and standard users will see the Maintenance Mode screen until you turn it off. Super Admin access remains active.'
        }
        tone={settings.maintenanceMode ? 'primary' : 'warning'}
        confirmLabel={settings.maintenanceMode ? 'Go Live Now' : 'Enable Maintenance Mode'}
        busy={maintenanceSaving}
        onCancel={() => setMaintenanceConfirmOpen(false)}
        onConfirm={async () => {
          setMaintenanceSaving(true);
          try {
            const nextMode = !settings.maintenanceMode;
            await adminSaveSiteSettings({ ...settings, maintenanceMode: nextMode });
            setMaintenanceConfirmOpen(false);
            showSuccess(
              nextMode
                ? 'Maintenance Mode enabled. Super Admin bypass remains active.'
                : 'Maintenance Mode disabled. Website is now live.'
            );
          } catch (err) {
            showError(err instanceof Error ? err.message : 'Failed to toggle Maintenance Mode.');
          } finally {
            setMaintenanceSaving(false);
          }
        }}
      />

      <ConfirmDialog
        open={logoutConfirmOpen}
        lang={lang}
        title={lang === 'bn' ? 'অ্যাডমিন প্যানেল থেকে লগআউট করবেন?' : 'Sign Out of Super Admin Dashboard?'}
        description={
          lang === 'bn'
            ? 'আপনার বর্তমান সেশন নিরাপদে বন্ধ হয়ে যাবে।'
            : 'Your active HTTP-only administrator session will be cleared securely.'
        }
        tone="warning"
        confirmLabel={lang === 'bn' ? 'লগআউট করুন' : 'Logout'}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={async () => {
          setLogoutConfirmOpen(false);
          await onLogout();
        }}
      />
    </div>
  );
}
