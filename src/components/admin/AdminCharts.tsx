import { useEffect, useMemo, useState } from 'react';
import {
  AdminAnalyticsPayload,
  Language,
  Order,
  UserProfile,
  WalletAccount,
  WalletTransaction,
  WithdrawalRequest,
  WithdrawalStatus,
} from '../../types/marketplace';
import { adminFetchAnalytics, getTimeMs } from '../../lib/firestoreService';

interface AdminChartsProps {
  lang: Language;
  users: UserProfile[];
  wallets: WalletAccount[];
  walletTxs: WalletTransaction[];
  withdrawals: WithdrawalRequest[];
  orders: Order[];
}

export function AdminCharts({
  lang,
  users,
  wallets,
  walletTxs,
  withdrawals,
  orders,
}: AdminChartsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | 'month' | 'custom' | 'all'>('today');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [analytics, setAnalytics] = useState<AdminAnalyticsPayload | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const now = new Date();
    let fromMs = 0;
    let toMs = Date.now();
    if (period === 'today') {
      fromMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    } else if (period === '7d') {
      fromMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    } else if (period === '30d') {
      fromMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    } else if (period === 'month') {
      fromMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    } else if (period === 'custom') {
      fromMs = customFrom ? Date.parse(`${customFrom}T00:00:00`) : Date.now() - 7 * 24 * 60 * 60 * 1000;
      toMs = customTo ? Date.parse(`${customTo}T23:59:59.999`) : Date.now();
    } else {
      fromMs = 0;
    }

    setAnalyticsLoading(true);
    adminFetchAnalytics(fromMs, toMs)
      .then((res) => {
        if (active) setAnalytics(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAnalyticsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, customFrom, customTo]);

  const periodStats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const cutoff =
      period === 'today'
        ? startOfToday
        : period === '7d'
          ? Date.now() - 7 * 24 * 60 * 60 * 1000
          : period === '30d'
            ? Date.now() - 30 * 24 * 60 * 60 * 1000
            : period === 'month'
              ? startOfMonth
              : period === 'custom'
                ? customFrom
                  ? Date.parse(`${customFrom}T00:00:00`)
                  : 0
                : 0;
    const endMs =
      period === 'custom' && customTo ? Date.parse(`${customTo}T23:59:59.999`) : Number.MAX_SAFE_INTEGER;
    const inRange = (ts: unknown) => {
      const ms = getTimeMs(ts);
      if (cutoff > 0 && ms < cutoff) return false;
      if (endMs < Number.MAX_SAFE_INTEGER && ms > endMs) return false;
      return true;
    };

    const newUsers = users.filter((u) => inRange(u.createdAt)).length;
    const activeUsers = users.filter(
      (u) => u.status === 'active' && (cutoff === 0 || inRange(u.lastLoginAt || u.updatedAt || u.createdAt))
    ).length;

    const approvedDeposits = walletTxs.filter(
      (tx) => tx.type === 'deposit' && tx.status === 'Approved' && inRange(tx.createdAt)
    );
    const depositsBdt = approvedDeposits.reduce((s, tx) => s + Math.abs(tx.amountBdt || 0), 0);

    const paidWithdrawals = withdrawals.filter((w) => w.status === 'Paid' && inRange(w.paidAt || w.updatedAt || w.createdAt));
    const withdrawalsBdt = paidWithdrawals.reduce((s, w) => s + Math.abs(w.amountBdt || 0), 0);

    const revenueOrders = orders.filter(
      (o) =>
        (o.status === 'Completed' || o.status === 'Paid' || o.status === 'Payment Approved' || o.status === 'Processing') &&
        inRange(o.createdAt)
    );
    const revenueBdt = revenueOrders.reduce((s, o) => s + Math.abs(o.totalPriceBdt || 0), 0);

    const totalActivity =
      walletTxs.filter((tx) => inRange(tx.createdAt)).length +
      orders.filter((o) => inRange(o.createdAt)).length +
      withdrawals.filter((w) => inRange(w.createdAt)).length;

    return {
      newUsers,
      activeUsers,
      depositsCount: approvedDeposits.length,
      depositsBdt,
      withdrawalsCount: paidWithdrawals.length,
      withdrawalsBdt,
      revenueOrdersCount: revenueOrders.length,
      revenueBdt,
      totalActivity,
    };
  }, [period, customFrom, customTo, users, walletTxs, withdrawals, orders]);

  const dailySeries = useMemo(() => {
    const days: Array<{
      key: string;
      label: string;
      newUsers: number;
      txVolumeBdt: number;
      txCount: number;
    }> = [];
    const now = new Date();
    const map = new Map<string, (typeof days)[number]>();

    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
      });
      const bucket = { key, label, newUsers: 0, txVolumeBdt: 0, txCount: 0 };
      days.push(bucket);
      map.set(key, bucket);
    }

    const toDayKey = (ts: unknown) => {
      const ms = getTimeMs(ts);
      if (!ms) return '';
      const d = new Date(ms);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    };

    users.forEach((u) => {
      const b = map.get(toDayKey(u.createdAt));
      if (b) b.newUsers += 1;
    });

    walletTxs.forEach((tx) => {
      if (tx.status === 'Rejected') return;
      const b = map.get(toDayKey(tx.createdAt));
      if (b) {
        b.txVolumeBdt += Math.abs(tx.amountBdt || 0);
        b.txCount += 1;
      }
    });

    orders.forEach((o) => {
      if (o.status === 'Cancelled' || o.status === 'Rejected') return;
      const b = map.get(toDayKey(o.createdAt));
      if (b) {
        b.txVolumeBdt += Math.abs(o.totalPriceBdt || 0);
      }
    });

    return days;
  }, [users, walletTxs, orders, lang]);

  const maxVolume = Math.max(100, ...dailySeries.map((d) => d.txVolumeBdt));
  const maxUsers = Math.max(1, ...dailySeries.map((d) => d.newUsers));

  const withdrawalBreakdown = useMemo(() => {
    const statuses: Array<{ status: WithdrawalStatus; label: string; barColor: string; dotColor: string }> = [
      { status: 'Pending', label: 'Pending', barColor: 'bg-amber-500', dotColor: 'text-amber-600 dark:text-amber-400' },
      { status: 'Approved', label: 'Approved', barColor: 'bg-[#FFAA24]', dotColor: 'text-[#FF9000] dark:text-[#FFAA24]' },
      { status: 'Processing', label: 'Processing', barColor: 'bg-[#FF9000]', dotColor: 'text-[#FF9000] dark:text-[#FF9000]' },
      { status: 'Paid', label: 'Paid', barColor: 'bg-emerald-500', dotColor: 'text-emerald-600 dark:text-emerald-400' },
      { status: 'Rejected', label: 'Rejected', barColor: 'bg-rose-500', dotColor: 'text-rose-600 dark:text-rose-400' },
    ];
    const totalCount = withdrawals.length || 1;
    return statuses.map((item) => {
      const matched = withdrawals.filter((w) => w.status === item.status);
      const amount = matched.reduce((s, w) => s + (w.amountBdt || 0), 0);
      return {
        ...item,
        count: matched.length,
        amount,
        pct: Math.round((matched.length / totalCount) * 100),
      };
    });
  }, [withdrawals]);

  const totalWalletLiability = useMemo(
    () => wallets.reduce((s, w) => s + (w.availableBalanceBdt || 0), 0),
    [wallets]
  );

  const completedOrderRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'Completed' || o.status === 'Paid' || o.status === 'Payment Approved')
        .reduce((s, o) => s + (o.totalPriceBdt || 0), 0),
    [orders]
  );

  const activePoint = hoveredIdx !== null ? dailySeries[hoveredIdx] : dailySeries[dailySeries.length - 1];

  return (
    <div className="space-y-4">
      {/* Live Timeframe Analytics (Today / Weekly / Monthly / All-Time) */}
      <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'লাইভ অ্যানালিটিক্স (দৈনিক / সাপ্তাহিক / মাসিক)' : 'Live Performance Analytics'}
            </h3>
            <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
              {lang === 'bn'
                ? 'ডাটাবেস থেকে রিয়েল-টাইম ইউজার, ডিপোজিট, উইথড্রয়াল ও রেভিনিউ পরিসংখ্যান'
                : 'Real-time database metrics across users, deposits, withdrawals, revenue, and activity'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold">
              {(
                [
                  { id: 'today', label: lang === 'bn' ? 'আজ' : 'Today' },
                  { id: '7d', label: lang === 'bn' ? '৭ দিন' : '7D' },
                  { id: '30d', label: lang === 'bn' ? '৩০ দিন' : '30D' },
                  { id: 'month', label: lang === 'bn' ? 'এই মাস' : 'This Month' },
                  { id: 'custom', label: lang === 'bn' ? 'কাস্টম' : 'Custom' },
                  { id: 'all', label: lang === 'bn' ? 'সব' : 'All' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPeriod(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    period === tab.id
                      ? 'bg-[#FF9000] text-white'
                      : 'text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {period === 'custom' && (
              <div className="flex items-center gap-1.5 text-[11px]">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-white"
                />
                <span>→</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-white"
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              label: lang === 'bn' ? 'নতুন ইউজার' : 'New Users',
              val: periodStats.newUsers.toLocaleString(),
              sub: `${analytics?.kpis.todayNewUsers ?? 0} today`,
              tone: 'text-[#FFAA24]',
            },
            {
              label: lang === 'bn' ? 'সক্রিয় / অনলাইন' : 'Active / Online',
              val: `${periodStats.activeUsers} / ${analytics?.kpis.onlineUsers ?? 0}`,
              sub: `${analytics?.kpis.activeUsersToday ?? 0} today · ${analytics?.kpis.activeUsers7d ?? 0} (7d)`,
              tone: 'text-emerald-600 dark:text-emerald-400',
            },
            {
              label: lang === 'bn' ? 'মোট / ইউনিক ভিজিটর' : 'Visitors / Unique',
              val: analyticsLoading
                ? '...'
                : `${(analytics?.kpis.totalVisitors ?? 0).toLocaleString()} / ${(analytics?.kpis.uniqueVisitors ?? 0).toLocaleString()}`,
              sub: `${analytics?.kpis.totalVisitors ?? 0} page views`,
              tone: 'text-[#06142F] dark:text-white',
            },
            {
              label: lang === 'bn' ? 'অ্যাপ ডাউনলোড' : 'App Downloads',
              val: (analytics?.kpis.totalDownloads ?? 0).toLocaleString(),
              sub: `${analytics?.kpis.todayDownloads ?? 0} today`,
              tone: 'text-[#FF9000]',
            },
            {
              label: lang === 'bn' ? 'বিতরণকৃত কয়েন' : 'Coins Distributed',
              val: (analytics?.kpis.totalCoinsDistributed ?? 0).toLocaleString(),
              sub: `${analytics?.kpis.totalRewardClaims ?? 0} claims`,
              tone: 'text-[#FF9000]',
            },
            {
              label: lang === 'bn' ? 'অর্ডার রেভিনিউ' : 'Revenue & Activity',
              val: `৳${periodStats.revenueBdt.toLocaleString()}`,
              sub: `${periodStats.revenueOrdersCount} orders · ৳${periodStats.depositsBdt} dep`,
              tone: 'text-emerald-600 dark:text-emerald-400',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] px-3.5 py-2.5"
            >
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#52627A] dark:text-[#AAB4C5]">
                {item.label}
              </p>
              <p className={`text-lg font-extrabold font-mono-num mt-0.5 ${item.tone}`}>{item.val}</p>
              <p className="text-[10px] text-[#52627A] dark:text-[#AAB4C5] truncate mt-0.5">{item.sub}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      {/* 14-Day Activity & Volume SVG Chart */}
      <div className="xl:col-span-2 rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#06142F] dark:text-white">
              {lang === 'bn' ? '১৪ দিনের ইউজার ও লেনদেন প্রবাহ' : '14-Day Activity & Transaction Volume'}
            </h3>
            <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
              {lang === 'bn'
                ? 'ডাটাবেস থেকে রিয়েল রেজিস্ট্রেশন ও লেনদেন ভলিউম'
                : 'Real database registrations and wallet/order volume'}
            </p>
          </div>
          {activePoint && (
            <div className="flex items-center gap-4 text-xs bg-[#F5F8FD] dark:bg-[#0B1933] px-3 py-1.5 rounded-xl border border-[#D5E0F2] dark:border-[#263752]">
              <span className="font-bold text-[#06142F] dark:text-white">{activePoint.label}</span>
              <span className="font-mono-num font-bold text-[#FF9000]">
                ৳{activePoint.txVolumeBdt.toLocaleString()}
              </span>
              <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                +{activePoint.newUsers} {lang === 'bn' ? 'ইউজার' : 'users'}
              </span>
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 640 200"
            className="w-full min-w-[460px] h-48 select-none"
            role="img"
            aria-label="14-day registrations and volume chart"
          >
            {/* Horizontal grid lines */}
            {[0, 1, 2, 3].map((step) => {
              const y = 16 + step * 48;
              return (
                <line
                  key={step}
                  x1="12"
                  y1={y}
                  x2="628"
                  y2={y}
                  stroke="currentColor"
                  className="text-[#D5E0F2] dark:text-[#263752]"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}

            {/* Bars for Volume & Dots/Line for New Users */}
            {dailySeries.map((pt, idx) => {
              const colWidth = 616 / dailySeries.length;
              const cx = 12 + idx * colWidth + colWidth / 2;
              const barH = Math.max(4, Math.round((pt.txVolumeBdt / maxVolume) * 136));
              const barY = 160 - barH;
              const isHover = hoveredIdx === idx;
              return (
                <g
                  key={pt.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={cx - 12}
                    y={barY}
                    width="24"
                    height={barH}
                    rx="6"
                    className={
                      isHover
                        ? 'fill-[#FF9000]'
                        : 'fill-[#FF9000]/30 dark:fill-[#FF9000]/35 transition-colors'
                    }
                  />
                  {idx % 2 === 0 || idx === dailySeries.length - 1 ? (
                    <text
                      x={cx}
                      y="184"
                      textAnchor="middle"
                      className="fill-[#52627A] dark:fill-[#AAB4C5] text-[10px] font-semibold"
                    >
                      {pt.label}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* Registration trend polyline */}
            <polyline
              fill="none"
              stroke="#10B981"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={dailySeries
                .map((pt, idx) => {
                  const colWidth = 616 / dailySeries.length;
                  const cx = 12 + idx * colWidth + colWidth / 2;
                  const cy = 152 - Math.round((pt.newUsers / maxUsers) * 116);
                  return `${cx},${cy}`;
                })
                .join(' ')}
            />
            {dailySeries.map((pt, idx) => {
              const colWidth = 616 / dailySeries.length;
              const cx = 12 + idx * colWidth + colWidth / 2;
              const cy = 152 - Math.round((pt.newUsers / maxUsers) * 116);
              return (
                <circle
                  key={`dot_${pt.key}`}
                  cx={cx}
                  cy={cy}
                  r={hoveredIdx === idx ? 5 : 3.2}
                  fill="#10B981"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              );
            })}
          </svg>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5] pt-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#FF9000]/60" />
            {lang === 'bn' ? 'দৈনিক লেনদেন ভলিউম (৳)' : 'Daily Transaction Volume (BDT)'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-500" />
            {lang === 'bn' ? 'নতুন ইউজার রেজিস্ট্রেশন' : 'New User Registrations'}
          </span>
        </div>
      </div>

      {/* Withdrawal Pipeline & Liquidity Breakdown */}
      <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 flex flex-col justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-extrabold text-[#06142F] dark:text-white">
            {lang === 'bn' ? 'উইথড্রয়াল ও ব্যালেন্স অবস্থা' : 'Withdrawal Pipeline & Balances'}
          </h3>
          <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
            {lang === 'bn'
              ? `${withdrawals.length}টি মোট উইথড্র রিকোয়েস্টের স্ট্যাটাস ব্রেকডাউন`
              : `Status distribution across ${withdrawals.length} total requests`}
          </p>
        </div>

        {/* Stacked proportional bar */}
        <div className="h-3 w-full rounded-full bg-[#F5F8FD] dark:bg-[#0B1933] overflow-hidden flex">
          {withdrawalBreakdown.map((item) =>
            item.count > 0 ? (
              <div
                key={item.status}
                style={{ width: `${Math.max(4, item.pct)}%` }}
                className={`${item.barColor} h-full`}
                title={`${item.label}: ${item.count} (৳${item.amount})`}
              />
            ) : null
          )}
        </div>

        <div className="space-y-2.5">
          {withdrawalBreakdown.map((item) => (
            <div key={item.status} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${item.barColor}`} />
                <span className="font-semibold text-[#06142F] dark:text-white">{item.label}</span>
              </div>
              <div className="flex items-center gap-3 font-mono-num">
                <span className={`font-bold ${item.dotColor}`}>{item.count}</span>
                <span className="text-[#52627A] dark:text-[#AAB4C5] min-w-[74px] text-right">
                  ৳{item.amount.toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#D5E0F2] dark:border-[#263752] grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
              {lang === 'bn' ? 'ইউজার ওয়ালেট ব্যালেন্স' : 'Total User Wallets'}
            </p>
            <p className="text-base font-extrabold font-mono-num text-[#06142F] dark:text-white">
              ৳{totalWalletLiability.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
              {lang === 'bn' ? 'অর্ডার সেলস' : 'Order Sales'}
            </p>
            <p className="text-base font-extrabold font-mono-num text-emerald-600 dark:text-emerald-400">
              ৳{completedOrderRevenue.toLocaleString()}
            </p>
          </div>
        </div>
      </div>
      </div>

      {/* Real DB Traffic Breakdown: Top Pages, Top Downloaded Apps, Devices & Traffic Sources */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
          {/* Top Pages */}
          <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 space-y-2.5">
            <h4 className="font-extrabold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'সর্বাধিক ভিজিট করা পেজ' : 'Most Visited Pages'}
            </h4>
            {analytics.topPages.length === 0 ? (
              <p className="text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">No page views recorded in range.</p>
            ) : (
              <div className="space-y-1.5">
                {analytics.topPages.slice(0, 6).map((pg) => (
                  <div key={pg.path} className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[#06142F] dark:text-white truncate">
                      {pg.path || '/'}
                    </span>
                    <span className="font-mono-num font-bold text-[#FF9000] shrink-0">
                      {pg.views.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Most Downloaded Apps */}
          <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 space-y-2.5">
            <h4 className="font-extrabold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'সর্বাধিক ডাউনলোডকৃত অ্যাপস' : 'Most Downloaded Apps'}
            </h4>
            {analytics.topApps.length === 0 ? (
              <p className="text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">No downloads recorded in range.</p>
            ) : (
              <div className="space-y-1.5">
                {analytics.topApps.slice(0, 6).map((ap) => (
                  <div key={ap.appId} className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#06142F] dark:text-white truncate">
                      {ap.appId}
                    </span>
                    <span className="font-mono-num font-bold text-[#FFAA24] shrink-0">
                      {ap.downloads.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mobile vs Desktop Split */}
          <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 space-y-3">
            <h4 className="font-extrabold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'ডিভাইস ধরন (মোবাইল বনাম ডেস্কটপ)' : 'Mobile vs Desktop Split'}
            </h4>
            {(() => {
              const m = analytics.deviceSplit.mobile || 0;
              const d = analytics.deviceSplit.desktop || 0;
              const tot = m + d || 1;
              const mPct = Math.round((m / tot) * 100);
              const dPct = Math.round((d / tot) * 100);
              return (
                <div className="space-y-2">
                  <div className="h-3 w-full rounded-full bg-[#F5F8FD] dark:bg-[#0B1933] overflow-hidden flex">
                    <div style={{ width: `${mPct}%` }} className="bg-[#FF9000] h-full" />
                    <div style={{ width: `${dPct}%` }} className="bg-[#06142F] dark:bg-[#AAB4C5] h-full" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#FF9000]">Mobile: {m} ({mPct}%)</span>
                    <span className="font-bold text-[#06142F] dark:text-[#AAB4C5]">Desktop: {d} ({dPct}%)</span>
                  </div>
                </div>
              );
            })()}
            <div className="pt-2 border-t border-[#D5E0F2] dark:border-[#263752] text-[11px] text-[#52627A] dark:text-[#AAB4C5] flex justify-between">
              <span>{lang === 'bn' ? 'পেন্ডিং উইথড্রয়াল' : 'Pending Withdrawals'}</span>
              <strong className="font-mono-num text-[#06142F] dark:text-white">
                {analytics.kpis.pendingWithdrawals}
              </strong>
            </div>
            <div className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] flex justify-between">
              <span>{lang === 'bn' ? 'ওপেন সাপোর্ট টিকেট' : 'Open Support Tickets'}</span>
              <strong className="font-mono-num text-[#06142F] dark:text-white">
                {analytics.kpis.pendingTickets}
              </strong>
            </div>
          </div>

          {/* Traffic Sources */}
          <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 space-y-2.5">
            <h4 className="font-extrabold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'ট্রাফিক সোর্স' : 'Traffic Sources'}
            </h4>
            {analytics.trafficSources.length === 0 ? (
              <p className="text-[#52627A] dark:text-[#AAB4C5] py-4 text-center">No referrer sources logged yet.</p>
            ) : (
              <div className="space-y-1.5">
                {analytics.trafficSources.slice(0, 6).map((src) => (
                  <div key={src.source} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#06142F] dark:text-white truncate">
                      {src.source || 'direct'}
                    </span>
                    <span className="font-mono-num font-bold text-emerald-600 shrink-0">
                      {src.visits.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
