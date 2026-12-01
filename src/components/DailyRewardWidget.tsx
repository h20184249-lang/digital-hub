import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Coins, Flame, Gift, Lock, Sparkles } from 'lucide-react';
import {
  claimDailyRewardServer,
  fetchDailyRewardStatusServer,
  subscribeDashboardInvalidation,
} from '../lib/firestoreService';
import { AuthUser, DailyRewardStatus, Language } from '../types/marketplace';

interface DailyRewardWidgetProps {
  lang: Language;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onClaimed?: (message: string) => void;
}

function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hrs = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function DailyRewardWidget({ lang, user, onOpenAuth, onClaimed }: DailyRewardWidgetProps) {
  const [status, setStatus] = useState<DailyRewardStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadStatus = useCallback(async () => {
    const next = await fetchDailyRewardStatusServer();
    if (next) setStatus(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadStatus().catch(() => setLoading(false));
    const unsub = subscribeDashboardInvalidation(() => {
      loadStatus().catch(() => {});
    });
    return () => unsub();
  }, [loadStatus, user?.uid]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (loading && !status) {
    return (
      <section className="dh-card rounded-3xl p-4 sm:p-5 border border-[#D5E0F2] dark:border-[#263752] animate-pulse">
        <div className="h-16 bg-[#F5F8FD] dark:bg-[#0B1933] rounded-2xl" />
      </section>
    );
  }

  if (!status || !status.enabled) {
    return null;
  }

  const handleClaim = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (claiming || status.claimedToday) return;
    setErrorMsg('');
    setClaiming(true);
    try {
      const res = await claimDailyRewardServer();
      if (res.status) {
        setStatus(res.status);
      }
      if (res.ok) {
        onClaimed?.(
          res.message ||
            (lang === 'bn'
              ? `+${res.totalCoins || status.dailyCoins} কয়েন আপনার অ্যাকাউন্টে যুক্ত হয়েছে!`
              : `+${res.totalCoins || status.dailyCoins} Coins added to your balance!`)
        );
      } else if (res.alreadyClaimed) {
        await loadStatus();
        setErrorMsg(
          lang === 'bn' ? 'আজকের ডেইলি রিওয়ার্ড ইতিমধ্যেই ক্লেইম করা হয়েছে।' : "Today's reward already claimed."
        );
      } else {
        setErrorMsg(res.error || (lang === 'bn' ? 'রিওয়ার্ড ক্লেইম করা যায়নি।' : 'Failed to claim daily reward.'));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to claim daily reward.');
    } finally {
      setClaiming(false);
    }
  };

  const resetCountdown = formatCountdown(status.nextResetAt, nowMs);
  const claimedDaysCount = status.weekDays.filter((d) => d.claimed).length;
  const weeklyProgressPct = Math.round((claimedDaysCount / Math.max(1, status.weekDays.length)) * 100);

  return (
    <section className="dh-card rounded-3xl p-4 sm:p-5 border border-[#FF9800]/30 bg-gradient-to-br from-[#FFF9F2] via-white to-[#F3F6FC] dark:from-[#081A3B] dark:via-[#192943] dark:to-[#06142F] space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl dh-accent-gradient text-white flex items-center justify-center shadow-md shrink-0">
            <Gift className="w-6 h-6" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-extrabold">
              <span className="uppercase tracking-wider text-[#FF9800]">
                {lang === 'bn' ? 'ডেইলি লগইন রিওয়ার্ড' : 'Daily Login Reward'}
              </span>
              {status.currentStreak > 0 && (
                <span className="inline-flex items-center gap-1 text-[#06183D] dark:text-[#FFAA24] font-mono-num">
                  <Flame className="w-3.5 h-3.5 text-[#FF9800]" />
                  {status.currentStreak} {lang === 'bn' ? 'দিনের স্ট্রিক' : 'Day Streak'}
                </span>
              )}
              {status.streakEnabled && status.streakDay7BonusCoins > 0 && (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="w-3 h-3" />
                  {lang === 'bn'
                    ? `৭ম দিনে +${status.streakDay7BonusCoins} বোনাস`
                    : `Day 7 +${status.streakDay7BonusCoins} Bonus`}
                </span>
              )}
            </div>

            <h2 className="text-base sm:text-lg font-extrabold text-[#06183D] dark:text-white flex flex-wrap items-center gap-2">
              <span>
                {lang === 'bn'
                  ? `আজই +${status.dailyCoins} কয়েন সংগ্রহ করুন!`
                  : `Get +${status.dailyCoins} Coins Today!`}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-[#06183D] border border-[#263752] text-[#FFAA24] text-xs font-extrabold font-mono-num">
                <Coins className="w-3.5 h-3.5" />+{status.dailyCoins} {lang === 'bn' ? 'কয়েন' : 'Coins'}
              </span>
            </h2>

            <p className="text-xs text-[#64748B] dark:text-[#AAB4C5]">
              {user ? (
                status.claimedToday ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {lang === 'bn'
                      ? `আজকের +${status.todayClaim?.totalCoins || status.dailyCoins} কয়েন সংগ্রহ সম্পন্ন · মোট কয়েন: ${status.coinsAvailable}`
                      : `Today's +${status.todayClaim?.totalCoins || status.dailyCoins} Coins claimed · Coin Balance: ${status.coinsAvailable}`}
                  </span>
                ) : lang === 'bn' ? (
                  `আজ (${status.todayDate}) ক্লেইম করতে বাটনে ক্লিক করুন — কয়েন সাথে সাথে ব্যালেন্সে যোগ হবে।`
                ) : (
                  `Ready to claim for ${status.todayDate} — coins credit instantly to your account.`
                )
              ) : lang === 'bn' ? (
                `প্রতিদিন লগইন করে +${status.dailyCoins} ফ্রি কয়েন এবং ৭ দিনের স্ট্রিক বোনাস জিতুন।`
              ) : (
                `Sign in to claim +${status.dailyCoins} Coins every day and unlock weekly streak rewards.`
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2.5 rounded-2xl dh-accent-gradient text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-md hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{lang === 'bn' ? `লগইন করে +${status.dailyCoins} কয়েন নিন` : 'Claim Now'}</span>
            </button>
          ) : status.claimedToday ? (
            <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  {lang === 'bn' ? 'আজকের রিওয়ার্ড ক্লেইমড' : 'Claimed Today'}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#AAB4C5] font-mono-num inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {lang === 'bn' ? 'রিসেট:' : 'Resets:'} {resetCountdown}
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={claiming}
              onClick={handleClaim}
              className="px-5 py-2.5 rounded-2xl dh-accent-gradient text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-md hover:opacity-95 transition-opacity disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>
                {claiming
                  ? lang === 'bn'
                    ? 'ক্লেইম হচ্ছে...'
                    : 'Claiming...'
                  : lang === 'bn'
                    ? 'এখনই ক্লেইম করুন'
                    : 'Claim Now'}
              </span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <p className="text-xs font-bold text-[#DC2626] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2">
          {errorMsg}
        </p>
      )}

      {/* Weekly Reward Progress & 7-Day Streak Calendar */}
      <div className="pt-2.5 border-t border-[#DCE4F2] dark:border-[#263752] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-[#64748B] dark:text-[#AAB4C5] inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#FF9800]" />
            {lang === 'bn'
              ? `সাপ্তাহিক রিওয়ার্ড প্রোগ্রেস (${claimedDaysCount}/৭ দিন)`
              : `Weekly Reward Progress (${claimedDaysCount}/7 Days)`}
          </span>
          <span className="font-mono-num font-bold text-[#06183D] dark:text-[#AAB4C5]">
            {user
              ? `${lang === 'bn' ? 'সেরা স্ট্রিক:' : 'Best Streak:'} ${status.longestStreak} ${lang === 'bn' ? 'দিন' : 'days'}`
              : `${weeklyProgressPct}%`}
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[#DCE4F2] dark:bg-[#06142F] overflow-hidden">
          <div
            className="h-full rounded-full dh-accent-gradient transition-all duration-300"
            style={{ width: `${Math.max(4, weeklyProgressPct)}%` }}
          />
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {status.weekDays.map((day) => (
            <div
              key={day.dayNumber}
              className={`rounded-2xl p-2 text-center border transition-colors ${
                day.claimed
                  ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : day.isCurrent
                    ? 'bg-[#FFF7EE] dark:bg-[#FF9800]/15 border-[#FF9800] text-[#06183D] dark:text-white shadow-xs'
                    : day.isBonusMilestone
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300/70 dark:border-amber-800/50 text-[#06183D] dark:text-[#AAB4C5]'
                      : 'bg-white/80 dark:bg-[#081A3B] border-[#DCE4F2] dark:border-[#263752] text-[#64748B] dark:text-[#AAB4C5]'
              }`}
            >
              <p className="text-[10px] font-bold truncate">{lang === 'bn' ? day.labelBn : day.labelEn}</p>
              <div className="my-1 flex items-center justify-center">
                {day.claimed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Coins
                    className={`w-4 h-4 ${
                      day.isCurrent || day.isBonusMilestone ? 'text-[#FF9800]' : 'text-[#64748B] dark:text-[#AAB4C5]'
                    }`}
                  />
                )}
              </div>
              <p className="text-[11px] font-extrabold font-mono-num">+{day.coins}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
