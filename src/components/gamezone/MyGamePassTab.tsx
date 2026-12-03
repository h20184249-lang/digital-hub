import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Gamepad2,
  Heart,
  History,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  claimGameZoneTrial,
  fetchMyGamePass,
  launchGameZoneGame,
  toggleGameZoneFavorite,
} from '../../lib/gameZoneApi';
import type { GameZoneGame, GameZoneUserPassPayload } from '../../types/gameZone';
import type { AppRoute, Language } from '../../types/marketplace';
import { GameZoneCheckoutModal } from './GameZoneCheckoutModal';
import { GameZonePlayerModal } from './GameZonePlayerModal';

interface MyGamePassTabProps {
  lang: Language;
  onNavigate: (route: AppRoute) => void;
}

export function MyGamePassTab({ lang, onNavigate }: MyGamePassTabProps) {
  const [data, setData] = useState<GameZoneUserPassPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [claimingTrial, setClaimingTrial] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activePlayerGame, setActivePlayerGame] = useState<GameZoneGame | null>(null);
  const [launchingId, setLaunchingId] = useState('');

  const loadPass = useCallback(async () => {
    setErrMsg('');
    try {
      const payload = await fetchMyGamePass();
      setData(payload);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to load Game Pass details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPass();
  }, [loadPass]);

  const handleClaimTrial = async () => {
    setClaimingTrial(true);
    setErrMsg('');
    try {
      await claimGameZoneTrial();
      setNoticeMsg(
        lang === 'bn'
          ? 'ফ্রি ট্রায়াল সফলভাবে চালু হয়েছে!'
          : 'Free trial activated! Enjoy unlimited games.'
      );
      await loadPass();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not activate trial.');
    } finally {
      setClaimingTrial(false);
    }
  };

  const handlePlayGame = async (game: GameZoneGame) => {
    setErrMsg('');
    setLaunchingId(game.id);
    try {
      const res = await launchGameZoneGame(game.id);
      setActivePlayerGame(res.game);
      await loadPass();
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 403) {
        setCheckoutOpen(true);
      } else {
        setErrMsg(e.message || 'Could not launch game.');
      }
    } finally {
      setLaunchingId('');
    }
  };

  const handleToggleFav = async (gameId: string) => {
    try {
      await toggleGameZoneFavorite(gameId);
      await loadPass();
    } catch {
      // Non-fatal
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-8 flex items-center justify-center gap-2 text-xs font-bold">
        <Loader2 className="w-4 h-4 animate-spin text-[#FF9000]" />
        <span>{lang === 'bn' ? 'গেম পাস লোড হচ্ছে...' : 'Loading My Game Pass...'}</span>
      </div>
    );
  }

  const pass = data?.pass;
  const formatDateTime = (ms: number) => {
    if (!ms) return '—';
    try {
      return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return new Date(ms).toISOString();
    }
  };

  const statusBadgeText =
    pass?.status === 'active'
      ? lang === 'bn'
        ? 'সক্রিয় মেম্বারশিপ'
        : 'Active Subscription'
      : pass?.status === 'trial_active'
        ? lang === 'bn'
          ? 'ফ্রি ট্রায়াল সক্রিয়'
          : 'Free Trial Active'
        : pass?.status === 'trial_expired' || pass?.status === 'expired'
          ? lang === 'bn'
            ? 'মেয়াদ উত্তীর্ণ'
            : 'Expired'
          : lang === 'bn'
            ? 'সক্রিয় পাস নেই'
            : 'No Active Pass';

  return (
    <div className="space-y-5">
      {noticeMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{noticeMsg}</span>
        </div>
      )}
      {errMsg && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold">
          {errMsg}
        </div>
      )}

      {/* Membership Summary Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#06142F] via-[#0B1933] to-[#192943] border border-[#263752] text-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#FF9000] text-xs font-extrabold uppercase tracking-wider">
              <Crown className="w-4 h-4" />
              <span>DIGITAL HUB BD · MY GAME PASS</span>
            </div>
            <h2 className="text-xl font-extrabold">
              {pass?.activePackageName || (lang === 'bn' ? 'প্রিমিয়াম গেম জোন পাস' : 'Premium Game Zone Pass')}
            </h2>
            <p className="text-xs text-[#AAB4C5]">
              {lang === 'bn' ? 'বর্তমান অবস্থা:' : 'Status:'}{' '}
              <strong className={pass?.hasAccess ? 'text-emerald-400' : 'text-[#FFAA24]'}>
                {statusBadgeText}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {pass?.trialEligible && (
              <button
                type="button"
                disabled={claimingTrial}
                onClick={() => void handleClaimTrial()}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {claimingTrial ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {lang === 'bn'
                    ? `${pass.trialDurationHours} ঘণ্টার ফ্রি ট্রায়াল চালু করুন`
                    : `Start ${pass.trialDurationHours}h Free Trial`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>
                {pass?.hasAccess
                  ? lang === 'bn'
                    ? 'মেয়াদ বাড়ান / আপগ্রেড'
                    : 'Renew / Upgrade Pass'
                  : lang === 'bn'
                    ? 'পাস কিনুন'
                    : 'Buy Game Pass'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('games-store')}
              className="px-4 py-2.5 rounded-xl bg-[#192943] border border-[#263752] hover:border-[#FF9000] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4 text-[#FF9000]" />
              <span>{lang === 'bn' ? 'গেম জোন খুলুন' : 'Open Game Zone'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#263752] text-xs">
          <div className="rounded-2xl bg-[#06142F]/70 p-3">
            <p className="text-[11px] text-[#AAB4C5]">{lang === 'bn' ? 'সদস্যপদ' : 'Tier'}</p>
            <p className="font-extrabold mt-0.5 truncate">
              {pass?.hasAccess ? (pass.isTrial ? '24h Trial' : pass.activePackageName) : 'Free Starter'}
            </p>
          </div>
          <div className="rounded-2xl bg-[#06142F]/70 p-3">
            <p className="text-[11px] text-[#AAB4C5]">{lang === 'bn' ? 'বাকি সময়' : 'Remaining Time'}</p>
            <p className="font-extrabold font-mono-num text-[#FFAA24] mt-0.5">
              {pass?.hasAccess
                ? pass.remainingDays > 1
                  ? `${pass.remainingDays} ${lang === 'bn' ? 'দিন' : 'Days'}`
                  : `${pass.remainingHours} ${lang === 'bn' ? 'ঘণ্টা' : 'Hours'}`
                : '0h'}
            </p>
          </div>
          <div className="rounded-2xl bg-[#06142F]/70 p-3">
            <p className="text-[11px] text-[#AAB4C5]">{lang === 'bn' ? 'মেয়াদ শেষ' : 'Expiry Date'}</p>
            <p className="font-bold font-mono-num mt-0.5 text-[11px]">
              {formatDateTime(pass?.expiresAt || 0)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#06142F]/70 p-3">
            <p className="text-[11px] text-[#AAB4C5]">{lang === 'bn' ? 'ফ্রি ট্রায়াল' : 'Trial Status'}</p>
            <p className="font-bold mt-0.5">
              {pass?.trialUsed
                ? lang === 'bn'
                  ? 'ব্যবহৃত'
                  : 'Used'
                : lang === 'bn'
                  ? 'উপলব্ধ'
                  : 'Available'}
            </p>
          </div>
        </div>
      </div>

      {/* Favorite & Recently Played Games */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#FF9000]" />
              <span>{lang === 'bn' ? 'ফেভারিট গেমস' : 'Favorite Games'}</span>
            </h3>
            <button
              type="button"
              onClick={() => void loadPass()}
              className="text-xs text-[#52627A] dark:text-[#AAB4C5] hover:text-[#FF9000] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          {(data?.favoriteGames || []).length === 0 ? (
            <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">
              {lang === 'bn'
                ? 'এখনো কোনো গেম ফেভারিট করা হয়নি।'
                : 'No favorite games saved yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {(data?.favoriteGames || []).map((g) => (
                <div
                  key={g.id}
                  className="p-2.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={g.thumbnailUrl}
                      alt={g.titleEn}
                      className="w-12 h-10 rounded-xl object-cover shrink-0 bg-[#06142F]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">
                        {lang === 'bn' ? g.titleBn : g.titleEn}
                      </p>
                      <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] capitalize">
                        {g.category} · {g.accessTier}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={launchingId === g.id}
                    onClick={() => void handlePlayGame(g)}
                    className="px-3 py-1.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{lang === 'bn' ? 'খেলুন' : 'Play'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <History className="w-4 h-4 text-[#FF9000]" />
              <span>{lang === 'bn' ? 'সাম্প্রতিক খেলা গেমস' : 'Recently Played Games'}</span>
            </h3>
          </div>
          {(data?.recentGames || []).length === 0 ? (
            <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">
              {lang === 'bn'
                ? 'আপনি এখনো গেম জোনে কোনো গেম খেলেননি।'
                : 'No recent Game Zone sessions recorded yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {(data?.recentGames || []).map((g) => (
                <div
                  key={g.id}
                  className="p-2.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={g.thumbnailUrl}
                      alt={g.titleEn}
                      className="w-12 h-10 rounded-xl object-cover shrink-0 bg-[#06142F]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">
                        {lang === 'bn' ? g.titleBn : g.titleEn}
                      </p>
                      <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                        {g.userPlayCount || 1}x · {formatDateTime(g.lastPlayedAt || 0)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={launchingId === g.id}
                    onClick={() => void handlePlayGame(g)}
                    className="px-3 py-1.5 rounded-xl bg-[#06142F] dark:bg-[#FF9000] text-white text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{lang === 'bn' ? 'খেলুন' : 'Play'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Subscription Payment History */}
      <div className="rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-extrabold flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-[#FF9000]" />
          <span>{lang === 'bn' ? 'গেম পাস পেমেন্ট হিস্টোরি' : 'Game Pass Payment History'}</span>
        </h3>
        {(data?.payments || []).length === 0 ? (
          <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">
            {lang === 'bn'
              ? 'এখনো কোনো গেম পাস পেমেন্ট জমা দেওয়া হয়নি।'
              : 'No Game Pass payments submitted yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D5E0F2] dark:border-[#263752] text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                  <th className="py-2 pr-3">{lang === 'bn' ? 'প্যাকেজ' : 'Package'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'মাধ্যম / TrxID' : 'Method / TrxID'}</th>
                  <th className="py-2 pr-3">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                  <th className="py-2">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5E0F2] dark:divide-[#263752]">
                {(data?.payments || []).map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-bold">
                      {p.packageName} ({p.durationDays}d)
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num font-extrabold text-[#FF9000]">
                      ৳{p.amountBdt}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num">
                      <span className="uppercase font-bold">{p.paymentMethod}</span> · {p.transactionId}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                          p.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : p.status === 'rejected'
                              ? 'bg-red-500/15 text-red-500'
                              : 'bg-amber-500/15 text-amber-500'
                        }`}
                      >
                        {p.status}
                      </span>
                      {p.adminNote && (
                        <p className="text-[10px] text-[#52627A] dark:text-[#AAB4C5] mt-0.5">
                          {p.adminNote}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 text-[11px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(p.createdAt)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <GameZonePlayerModal
        game={activePlayerGame}
        lang={lang}
        favorited={Boolean(data?.favoriteGames.some((f) => f.id === activePlayerGame?.id))}
        onToggleFavorite={(id) => void handleToggleFav(id)}
        onClose={() => setActivePlayerGame(null)}
      />

      <GameZoneCheckoutModal
        open={checkoutOpen}
        lang={lang}
        packages={data?.packages || []}
        paymentMethods={data?.paymentMethods || []}
        onClose={() => setCheckoutOpen(false)}
        onSubmitted={() => {
          setNoticeMsg(
            lang === 'bn'
              ? 'গেম পাস পেমেন্ট জমা হয়েছে! অনুমোদনের সাথে সাথে মেম্বারশিপ সক্রিয় হবে।'
              : 'Payment submitted! Your pass will activate upon admin verification.'
          );
          void loadPass();
        }}
      />
    </div>
  );
}
