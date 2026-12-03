import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  Gamepad2,
  Heart,
  History,
  Info,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Timer,
  Unlock,
} from 'lucide-react';
import gameZoneHeroBanner from '../../assets/images/game_zone_hero_banner_1796284707836.jpg';
import {
  claimGameZoneTrial,
  fetchGameZoneCatalog,
  launchGameZoneGame,
  toggleGameZoneFavorite,
} from '../../lib/gameZoneApi';
import type {
  GameZoneCategoryKey,
  GameZoneCatalogPayload,
  GameZoneGame,
} from '../../types/gameZone';
import { GAME_ZONE_CATEGORY_LIST } from '../../types/gameZone';
import type { AuthUser, GameItem, Language, Product } from '../../types/marketplace';
import { GamesStoreSection } from '../GamesStoreSection';
import { GameZoneCheckoutModal } from './GameZoneCheckoutModal';
import { GameZonePlayerModal } from './GameZonePlayerModal';

interface PremiumGameZonePageProps {
  lang: Language;
  user: AuthUser | null;
  legacyGames: GameItem[];
  products: Product[];
  onSelectProduct: (p: Product) => void;
  onBackHome: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenMyGamePass: () => void;
}

export function PremiumGameZonePage({
  lang,
  user,
  legacyGames,
  products,
  onSelectProduct,
  onBackHome,
  onOpenAuth,
  onOpenMyGamePass,
}: PremiumGameZonePageProps) {
  const [subView, setSubView] = useState<'zone' | 'topup'>('zone');
  const [catalog, setCatalog] = useState<GameZoneCatalogPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GameZoneCategoryKey>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'free' | 'favorites' | 'recent'>('all');
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  const [claimingTrial, setClaimingTrial] = useState(false);
  const [launchingGameId, setLaunchingGameId] = useState('');
  const [activePlayerGame, setActivePlayerGame] = useState<GameZoneGame | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPkgId, setCheckoutPkgId] = useState<string | undefined>(undefined);
  const [paywallGame, setPaywallGame] = useState<GameZoneGame | null>(null);

  const loadCatalog = useCallback(async () => {
    setErrorMsg('');
    try {
      const data = await fetchGameZoneCatalog();
      setCatalog(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'গেম জোন লোড করতে সমস্যা হয়েছে।'
            : 'Failed to load Game Zone catalog.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog, user?.uid]);

  const handleActivateTrial = async () => {
    if (!user) {
      onOpenAuth('register');
      return;
    }
    setClaimingTrial(true);
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const res = await claimGameZoneTrial();
      setCatalog((prev) => (prev ? { ...prev, pass: res.pass } : prev));
      setNoticeMsg(
        lang === 'bn'
          ? `অভিনন্দন! আপনার ${res.pass.trialDurationHours} ঘণ্টার ফ্রি ট্রায়াল চালু হয়েছে।`
          : `Trial activated! All premium games are unlocked for ${res.pass.trialDurationHours} hours.`
      );
      setPaywallGame(null);
      await loadCatalog();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start free trial.');
    } finally {
      setClaimingTrial(false);
    }
  };

  const handleLaunchGame = async (game: GameZoneGame) => {
    setErrorMsg('');
    setNoticeMsg('');
    if (game.accessTier === 'premium' && !user) {
      setPaywallGame(game);
      return;
    }
    setLaunchingGameId(game.id);
    try {
      const res = await launchGameZoneGame(game.id);
      setActivePlayerGame(res.game);
      setCatalog((prev) =>
        prev
          ? {
              ...prev,
              pass: res.pass,
              recentGameIds: [game.id, ...prev.recentGameIds.filter((id) => id !== game.id)],
              games: prev.games.map((g) =>
                g.id === game.id ? { ...g, playCount: res.game.playCount } : g
              ),
            }
          : prev
      );
    } catch (err) {
      const e = err as Error & { code?: string; status?: number };
      if (e.status === 401) {
        setPaywallGame(game);
      } else if (e.status === 403 || e.code === 'game_zone/pass_required' || e.code === 'game_zone/pass_expired') {
        setPaywallGame(game);
        void loadCatalog();
      } else {
        setErrorMsg(e.message || 'Could not start game.');
      }
    } finally {
      setLaunchingGameId('');
    }
  };

  const handleToggleFavorite = async (gameId: string) => {
    if (!user) {
      onOpenAuth('login');
      return;
    }
    try {
      const res = await toggleGameZoneFavorite(gameId);
      setCatalog((prev) => {
        if (!prev) return prev;
        const nextFavs = res.favorited
          ? Array.from(new Set([gameId, ...prev.favoriteIds]))
          : prev.favoriteIds.filter((id) => id !== gameId);
        return {
          ...prev,
          favoriteIds: nextFavs,
          games: prev.games.map((g) =>
            g.id === gameId
              ? { ...g, favorited: res.favorited, favoriteCount: res.favoriteCount }
              : g
          ),
        };
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Favorite update failed.');
    }
  };

  const openUpgradeModal = (pkgId?: string) => {
    if (!user) {
      onOpenAuth('login');
      return;
    }
    setPaywallGame(null);
    setCheckoutPkgId(pkgId || catalog?.packages[1]?.id || catalog?.packages[0]?.id);
    setCheckoutOpen(true);
  };

  const games = catalog?.games || [];
  const packages = catalog?.packages || [];
  const pass = catalog?.pass;
  const favoriteSet = useMemo(() => new Set(catalog?.favoriteIds || []), [catalog?.favoriteIds]);
  const recentOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    (catalog?.recentGameIds || []).forEach((id, idx) => map.set(id, idx));
    return map;
  }, [catalog?.recentGameIds]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = games.filter((g) => {
      if (selectedCategory !== 'all' && g.category !== selectedCategory) return false;
      if (scopeFilter === 'free' && g.accessTier !== 'free') return false;
      if (scopeFilter === 'favorites' && !favoriteSet.has(g.id)) return false;
      if (scopeFilter === 'recent' && !recentOrderMap.has(g.id)) return false;
      if (q) {
        const hay = `${g.titleEn} ${g.titleBn} ${g.category} ${g.provider} ${g.descriptionEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (scopeFilter === 'recent') {
      return [...list].sort(
        (a, b) => (recentOrderMap.get(a.id) ?? 999) - (recentOrderMap.get(b.id) ?? 999)
      );
    }
    return list;
  }, [games, selectedCategory, scopeFilter, searchQuery, favoriteSet, recentOrderMap]);

  if (subView === 'topup') {
    return (
      <div className="space-y-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSubView('zone')}
            className="px-4 py-2 rounded-xl bg-[#06142F] dark:bg-[#FF9000] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4" />
            <span>{lang === 'bn' ? '← প্রিমিয়াম গেম জোনে ফিরুন' : '← Back to Premium Game Zone'}</span>
          </button>
        </div>
        <GamesStoreSection
          mode="page"
          lang={lang}
          games={legacyGames}
          products={products}
          onSelectProduct={onSelectProduct}
          onBackHome={onBackHome}
        />
      </div>
    );
  }

  const formatExpiryText = (ms: number) => {
    if (!ms) return '';
    try {
      return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return new Date(ms).toISOString().slice(0, 16);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBackHome}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-white inline-flex items-center gap-1.5 hover:border-[#FF9000] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'bn' ? 'হোমপেজ' : 'Home'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={onOpenMyGamePass}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-extrabold text-[#06142F] dark:text-white inline-flex items-center gap-1.5 hover:border-[#FF9000] cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 text-[#FF9000]" />
              <span>{lang === 'bn' ? 'মাই গেম পাস' : 'My Game Pass'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubView('topup')}
            className="px-3.5 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-[#DCE4F2] inline-flex items-center gap-1.5 hover:border-[#FF9000] cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#FF9000]" />
            <span>{lang === 'bn' ? 'গেম টপ-আপ ও কার্ড' : 'Game Top-Up Store'}</span>
          </button>
        </div>
      </div>

      {/* Hero + Live Membership Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-[#06142F] via-[#0B1933] to-[#192943] border border-[#263752] text-white p-4 sm:p-6 shadow-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-3.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#FFAA24]">
              <Gamepad2 className="w-4 h-4" />
              <span>DIGITAL HUB BD · PREMIUM GAME ZONE</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              {lang === 'bn'
                ? 'খেলুন সেরা HTML5 প্রিমিয়াম গেম — কোনো ডাউনলোড ছাড়াই!'
                : 'Play Licensed HTML5 Arcade, Action & Sports Games Instantly'}
            </h1>

            <p className="text-xs sm:text-sm text-[#AAB4C5] max-w-2xl">
              {lang === 'bn'
                ? 'মোবাইল ও ডেস্কটপ ব্রাউজারে তাৎক্ষণিক খেলুন। ফ্রি গেম সবার জন্য উন্মুক্ত, আর প্রিমিয়াম মেম্বারশিপ ও ২৪ ঘণ্টার ফ্রি ট্রায়ালে আনলক করুন সব গেম!'
                : 'Play directly in your mobile or desktop browser. Enjoy free starter titles or unlock every premium game with a 24-hour free trial and affordable BDT passes.'}
            </p>

            {/* Server-Verified Membership Status Box */}
            <div className="rounded-2xl bg-[#06142F]/80 border border-[#263752] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                {pass?.hasAccess ? (
                  <>
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-extrabold">
                      <Unlock className="w-4 h-4 shrink-0" />
                      <span>
                        {pass.isTrial
                          ? lang === 'bn'
                            ? `২৪ ঘণ্টার ফ্রি ট্রায়াল সক্রিয় (${pass.remainingHours} ঘণ্টা বাকি)`
                            : `Free Trial Active (${pass.remainingHours}h remaining)`
                          : lang === 'bn'
                            ? `${pass.activePackageName} সক্রিয় (${pass.remainingDays} দিন বাকি)`
                            : `${pass.activePackageName} Active (${pass.remainingDays}d left)`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#AAB4C5]">
                      {lang === 'bn' ? 'মেয়াদ শেষ:' : 'Expires:'} {formatExpiryText(pass.expiresAt)}
                    </p>
                  </>
                ) : pass?.status === 'trial_expired' || pass?.status === 'expired' ? (
                  <>
                    <div className="flex items-center gap-2 text-amber-400 text-xs font-extrabold">
                      <Timer className="w-4 h-4 shrink-0" />
                      <span>
                        {lang === 'bn'
                          ? 'আপনার ফ্রি ট্রায়াল / মেম্বারশিপের মেয়াদ শেষ হয়েছে'
                          : 'Your Game Zone pass has expired'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#AAB4C5]">
                      {lang === 'bn'
                        ? 'সপ্তাহ (৳৫০) বা মাসিক (৳১৫০) পাস নিয়ে প্রিমিয়াম গেম আনলক করুন।'
                        : 'Renew with Weekly (৳50) or Monthly (৳150) pass to keep playing premium titles.'}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-[#FFAA24] text-xs font-extrabold">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {lang === 'bn'
                          ? 'নতুন অ্যাকাউন্টে ২৪ ঘণ্টার ফ্রি ট্রায়াল একদম ফ্রি!'
                          : 'Start playing with a 24-Hour Free Trial on your account'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#AAB4C5]">
                      {lang === 'bn'
                        ? 'নিচের ফ্রি গেমগুলো লগইন ছাড়াই খেলতে পারেন অথবা ট্রায়াল/পাস নিন।'
                        : 'Play free games instantly or activate your pass for full library access.'}
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!user ? (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="px-4 py-2.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{lang === 'bn' ? '২৪ ঘণ্টা ফ্রি ট্রায়াল নিন' : 'Claim 24h Free Trial'}</span>
                  </button>
                ) : pass?.trialEligible ? (
                  <button
                    type="button"
                    disabled={claimingTrial}
                    onClick={() => void handleActivateTrial()}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {claimingTrial ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>
                      {lang === 'bn'
                        ? `${pass.trialDurationHours} ঘণ্টার ফ্রি ট্রায়াল চালু করুন`
                        : `Start ${pass.trialDurationHours}h Free Trial`}
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => openUpgradeModal()}
                  className="px-4 py-2.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  <span>
                    {pass?.hasAccess
                      ? lang === 'bn'
                        ? 'মেয়াদ বাড়ান'
                        : 'Extend Pass'
                      : lang === 'bn'
                        ? 'প্যাকেজ কিনুন'
                        : 'Get Game Pass'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-[#263752] aspect-[16/9] bg-[#0B1933]">
              <img
                src={gameZoneHeroBanner}
                alt="Digital Hub BD Premium Game Zone"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#06142F] via-[#06142F]/70 to-transparent flex items-center justify-between text-xs">
                <span className="font-extrabold text-white">
                  {games.length} {lang === 'bn' ? 'লাইসেন্সকৃত গেম' : 'Verified Games'}
                </span>
                <span className="font-mono-num text-[#FFAA24] font-bold">
                  10 {lang === 'bn' ? 'ক্যাটাগরি' : 'Categories'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feedback Alerts */}
      {noticeMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
          <button type="button" onClick={() => setNoticeMsg('')} className="underline text-[11px] cursor-pointer">
            OK
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Search & Category Controls */}
      <section className="rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#52627A] dark:text-[#AAB4C5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'গেমের নাম, ক্যাটাগরি বা প্রোভাইডার খুঁজুন...'
                  : 'Search games by title, genre, or provider...'
              }
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs sm:text-sm text-[#06142F] dark:text-white placeholder:text-[#52627A] dark:placeholder:text-[#AAB4C5] focus:outline-none focus:border-[#FF9000]"
            />
          </div>

          {/* Scope Switcher */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', labelEn: 'All Games', labelBn: 'সব গেম', icon: Gamepad2 },
                { id: 'free', labelEn: 'Free Games', labelBn: 'ফ্রি গেম', icon: Unlock },
                { id: 'favorites', labelEn: 'Favorites', labelBn: 'ফেভারিট', icon: Heart },
                { id: 'recent', labelEn: 'Recent', labelBn: 'সাম্প্রতিক', icon: History },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = scopeFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScopeFilter(item.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#06142F] dark:bg-[#FF9000] text-white'
                      : 'bg-[#F5F8FD] dark:bg-[#192943] text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 10 Category Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#FF9000] border-[#FF9000] text-white'
                : 'bg-[#F5F8FD] dark:bg-[#192943] border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-[#DCE4F2] hover:border-[#FF9000]'
            }`}
          >
            {lang === 'bn' ? `সব ক্যাটাগরি (${games.length})` : `All (${games.length})`}
          </button>
          {GAME_ZONE_CATEGORY_LIST.map((cat) => {
            const count = games.filter((g) => g.category === cat.id).length;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FF9000] border-[#FF9000] text-white'
                    : 'bg-[#F5F8FD] dark:bg-[#192943] border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-[#DCE4F2] hover:border-[#FF9000]'
                }`}
              >
                {lang === 'bn' ? cat.labelBn : cat.labelEn} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Responsive Game Cards Grid: 2 Columns Mobile, 4-5 Columns Desktop */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] h-60 animate-pulse"
            />
          ))}
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-10 text-center space-y-3">
          <Gamepad2 className="w-10 h-10 mx-auto text-[#FF9000]" />
          <p className="text-sm font-extrabold text-[#06142F] dark:text-white">
            {lang === 'bn'
              ? 'এই ফিল্টার অনুযায়ী কোনো গেম পাওয়া যায়নি।'
              : 'No games match your current filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setScopeFilter('all');
            }}
            className="px-4 py-2 rounded-xl bg-[#FF9000] text-white text-xs font-extrabold cursor-pointer"
          >
            {lang === 'bn' ? 'সব গেম দেখুন' : 'Show All Games'}
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {filteredGames.map((game) => {
            const isFree = game.accessTier === 'free';
            const unlocked = isFree || Boolean(pass?.hasAccess);
            const isFavorited = favoriteSet.has(game.id);
            const isBroken = Boolean(brokenThumbs[game.id]);
            const catMeta = GAME_ZONE_CATEGORY_LIST.find((c) => c.id === game.category);
            const isLaunching = launchingGameId === game.id;

            return (
              <article
                key={game.id}
                className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] hover:border-[#FF9000] shadow-xs overflow-hidden flex flex-col transition-all group"
              >
                {/* 4:3 Thumbnail with Guaranteed Visual Fallback */}
                <div className="relative aspect-[4/3] bg-[#06142F] overflow-hidden">
                  {!isBroken && game.thumbnailUrl ? (
                    <img
                      src={game.thumbnailUrl}
                      alt={lang === 'bn' ? game.titleBn : game.titleEn}
                      loading="lazy"
                      onError={() => setBrokenThumbs((prev) => ({ ...prev, [game.id]: true }))}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#06142F] via-[#192943] to-[#FF9000]/30 flex flex-col items-center justify-center p-3 text-center">
                      <Gamepad2 className="w-9 h-9 text-[#FF9000] mb-1" />
                      <span className="text-[11px] font-bold text-white line-clamp-2">{game.titleEn}</span>
                    </div>
                  )}

                  {/* Top-Right Single Heart Toggle */}
                  <button
                    type="button"
                    onClick={() => void handleToggleFavorite(game.id)}
                    aria-label={isFavorited ? 'Remove favorite' : 'Favorite game'}
                    className={`absolute top-2 right-2 w-9 h-9 rounded-xl backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                      isFavorited
                        ? 'bg-[#FF9000] text-white'
                        : 'bg-[#06142F]/75 text-white/90 hover:bg-[#06142F]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
                  </button>

                  {/* Top-Left Crisp Rectangular Tier Marker */}
                  <div
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide ${
                      isFree
                        ? 'bg-emerald-600 text-white'
                        : unlocked
                          ? 'bg-[#FF9000] text-white'
                          : 'bg-[#06142F]/90 text-[#FFAA24] border border-[#FF9000]/40'
                    }`}
                  >
                    {isFree ? (lang === 'bn' ? 'ফ্রি' : 'FREE') : unlocked ? 'PASS' : 'PREMIUM'}
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#06142F] dark:text-white line-clamp-1">
                      {lang === 'bn' ? game.titleBn : game.titleEn}
                    </h3>
                    <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] truncate">
                      {catMeta ? (lang === 'bn' ? catMeta.labelBn : catMeta.labelEn) : game.category} ·{' '}
                      {game.provider === 'gamedistribution'
                        ? 'GameDistribution'
                        : game.provider === 'playgama'
                          ? 'Playgama'
                          : 'itch.io'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isLaunching}
                    onClick={() => void handleLaunchGame(game)}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      unlocked
                        ? 'bg-[#FF9000] hover:bg-[#FFAA24] text-white'
                        : 'bg-[#06142F] hover:bg-[#192943] dark:bg-[#0B1933] dark:hover:bg-[#FF9000] text-white border border-[#263752]'
                    }`}
                  >
                    {isLaunching ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : unlocked ? (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#FFAA24]" />
                    )}
                    <span>
                      {unlocked
                        ? lang === 'bn'
                          ? 'এখনই খেলুন'
                          : 'Play Now'
                        : lang === 'bn'
                          ? 'আনলক করে খেলুন'
                          : 'Unlock & Play'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Subscription Packages Pricing Strip */}
      {packages.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#06142F] dark:text-white flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#FF9000]" />
                <span>
                  {lang === 'bn'
                    ? 'প্রিমিয়াম গেম জোন মেম্বারশিপ প্যাকেজ'
                    : 'Premium Game Zone Membership Passes'}
                </span>
              </h2>
              <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                {lang === 'bn'
                  ? 'bKash, Nagad বা Rocket দিয়ে সহজে পেমেন্ট করুন — অ্যাডমিন যাচাইয়ের পর তাৎক্ষণিক আনলক।'
                  : 'Affordable local BDT plans via bKash, Nagad or Rocket. Unlocks immediately upon verification.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {packages.map((pkg, idx) => {
              const highlight = idx === 1 || pkg.slug === 'monthly';
              const features = lang === 'bn' ? pkg.featuresBn : pkg.featuresEn;
              return (
                <div
                  key={pkg.id}
                  className={`rounded-2xl p-4 border flex flex-col justify-between gap-4 ${
                    highlight
                      ? 'bg-[#06142F] text-white border-[#FF9000] shadow-lg'
                      : 'bg-[#F5F8FD] dark:bg-[#192943] text-[#06142F] dark:text-white border-[#D5E0F2] dark:border-[#263752]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF9000]">
                        {lang === 'bn' ? pkg.badgeTextBn || pkg.nameBn : pkg.badgeTextEn || pkg.nameEn}
                      </span>
                      <span className="text-[11px] font-mono-num opacity-80">
                        {pkg.durationDays} {lang === 'bn' ? 'দিন' : 'Days'}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold">
                        {lang === 'bn' ? pkg.nameBn : pkg.nameEn}
                      </h3>
                      <p className="text-2xl font-extrabold font-mono-num text-[#FF9000] mt-1">
                        ৳{pkg.priceBdt}
                      </p>
                    </div>
                    <ul className="space-y-1.5 text-[11px]">
                      {features.map((feat, fIdx) => (
                        <li key={fIdx} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span className={highlight ? 'text-[#DCE4F2]' : 'text-[#52627A] dark:text-[#AAB4C5]'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => openUpgradeModal(pkg.id)}
                    className={`w-full py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      highlight
                        ? 'bg-[#FF9000] hover:bg-[#FFAA24] text-white'
                        : 'bg-[#06142F] hover:bg-[#FF9000] text-white'
                    }`}
                  >
                    {lang === 'bn' ? 'সাবস্ক্রাইব করুন' : 'Choose Pass'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Provider Attribution & Embedding Compliance Summary */}
      {catalog && (
        <section className="rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-4 text-xs space-y-2">
          <div className="flex items-center gap-2 font-extrabold text-[#06142F] dark:text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>
              {lang === 'bn'
                ? 'অনুমোদিত গেম প্রোভাইডার ও সেফটি স্ট্যাটাস'
                : 'Licensed Game Providers & Embedding Compliance'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
            <div className="space-y-1">
              {catalog.providerStatuses.map((p) => (
                <p key={p.provider}>
                  <strong className="text-[#06142F] dark:text-white">{p.label}:</strong> {p.notes}
                </p>
              ))}
            </div>
            <div className="space-y-1">
              {catalog.excludedProviders.map((ex) => (
                <p key={ex.provider} className="flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#FF9000] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#06142F] dark:text-white">{ex.provider}:</strong> {ex.reason}
                  </span>
                </p>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Locked Game / Paywall Prompt Modal */}
      {paywallGame && (
        <div
          className="fixed inset-0 z-50 bg-[#040C1D]/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-5 sm:p-6 space-y-4 shadow-2xl text-[#06142F] dark:text-white">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FF9000]/15 text-[#FF9000] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold truncate">
                  {lang === 'bn' ? paywallGame.titleBn : paywallGame.titleEn}
                </h3>
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
                  {lang === 'bn' ? 'প্রিমিয়াম গেম জোন অ্যাক্সেস প্রয়োজন' : 'Premium Game Zone Pass Required'}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] leading-relaxed">
              {!user
                ? lang === 'bn'
                  ? 'এই গেমটি খেলতে অনুগ্রহ করে সাইন আপ বা লগইন করুন। নতুন অ্যাকাউন্টে ২৪ ঘণ্টার ফ্রি ট্রায়াল অটো-অ্যাক্টিভ হয়!'
                  : 'Sign up or log in to unlock this premium game. New accounts automatically receive a 24-hour free trial!'
                : pass?.trialEligible
                  ? lang === 'bn'
                    ? `আপনি এখনও ফ্রি ট্রায়াল ব্যবহার করেননি! এক ক্লিকে ${pass.trialDurationHours} ঘণ্টার ফ্রি ট্রায়াল চালু করুন।`
                    : `You haven’t used your free trial yet! Activate ${pass.trialDurationHours} hours of unlimited play right now.`
                  : lang === 'bn'
                    ? 'আপনার ট্রায়াল/সাবস্ক্রিপশন সক্রিয় নেই। সপ্তাহ (৳৫০) বা মাসিক (৳১৫০) গেম পাস নিয়ে আনলক করুন।'
                    : 'Your trial/membership is not active. Subscribe to Weekly (৳50) or Monthly (৳150) pass to unlock instantly after verification.'}
            </p>

            <div className="flex flex-col gap-2">
              {!user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPaywallGame(null);
                      onOpenAuth('register');
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold cursor-pointer"
                  >
                    {lang === 'bn' ? 'অ্যাকাউন্ট খুলুন ও ২৪ ঘণ্টা ফ্রি খেলুন' : 'Register & Get 24h Free Trial'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaywallGame(null);
                      onOpenAuth('login');
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold cursor-pointer"
                  >
                    {lang === 'bn' ? 'ইতিমধ্যেই অ্যাকাউন্ট আছে? লগইন করুন' : 'Already registered? Sign In'}
                  </button>
                </>
              ) : (
                <>
                  {pass?.trialEligible && (
                    <button
                      type="button"
                      disabled={claimingTrial}
                      onClick={() => void handleActivateTrial()}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {claimingTrial ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                      <span>
                        {lang === 'bn'
                          ? `${pass.trialDurationHours} ঘণ্টার ফ্রি ট্রায়াল চালু করুন`
                          : `Activate ${pass.trialDurationHours}h Free Trial`}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openUpgradeModal()}
                    className="w-full py-2.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold cursor-pointer"
                  >
                    {lang === 'bn' ? 'সাবস্ক্রিপশন প্যাকেজ কিনুন' : 'Buy Game Pass (bKash / Nagad / Rocket)'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setPaywallGame(null)}
                className="w-full py-2 rounded-xl text-xs font-bold text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embedded Responsive HTML5 Game Player */}
      <GameZonePlayerModal
        game={activePlayerGame}
        lang={lang}
        favorited={activePlayerGame ? favoriteSet.has(activePlayerGame.id) : false}
        onToggleFavorite={(id) => void handleToggleFavorite(id)}
        onClose={() => setActivePlayerGame(null)}
      />

      {/* Subscription Checkout Modal */}
      <GameZoneCheckoutModal
        open={checkoutOpen}
        lang={lang}
        packages={packages}
        initialPackageId={checkoutPkgId}
        paymentMethods={catalog?.paymentMethods || []}
        onClose={() => setCheckoutOpen(false)}
        onSubmitted={() => {
          setNoticeMsg(
            lang === 'bn'
              ? 'আপনার গেম পাস পেমেন্ট জমা হয়েছে! অ্যাডমিন যাচাই করে অনুমোদন দিলেই মেম্বারশিপ চালু হবে।'
              : 'Game Pass payment submitted! Your pass will activate once an admin verifies your TrxID.'
          );
          void loadCatalog();
        }}
      />
    </div>
  );
}
