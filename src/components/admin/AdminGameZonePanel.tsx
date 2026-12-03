import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Edit3,
  Gamepad2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { adminUploadMediaAsset, compressImageToDataUrl } from '../../lib/firestoreService';
import {
  adminCreateGameZoneGame,
  adminDeleteGameZoneGame,
  adminReviewGameZonePayment,
  adminSyncGameDistributionFeed,
  adminToggleGameZoneGame,
  adminUpdateGameZoneGame,
  adminUpdateGameZonePackage,
  adminUpdateGameZoneSettings,
  fetchGameZoneAdminOverview,
} from '../../lib/gameZoneApi';
import type {
  GameZoneAdminOverviewPayload,
  GameZoneCategoryKey,
  GameZoneGame,
  GameZonePackage,
  GameZoneProviderKey,
} from '../../types/gameZone';
import { GAME_ZONE_CATEGORY_LIST } from '../../types/gameZone';
import type { Language } from '../../types/marketplace';

interface AdminGameZonePanelProps {
  lang: Language;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminGameZonePanel({ lang, onSuccess, onError }: AdminGameZonePanelProps) {
  const [overview, setOverview] = useState<GameZoneAdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'payments' | 'games' | 'packages' | 'members'>('payments');

  // Game form modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<GameZoneGame | null>(null);
  const [titleEn, setTitleEn] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionBn, setDescriptionBn] = useState('');
  const [category, setCategory] = useState<GameZoneCategoryKey>('action');
  const [provider, setProvider] = useState<GameZoneProviderKey>('gamedistribution');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [attributionText, setAttributionText] = useState('Licensed HTML5 Game via GameDistribution');
  const [instructionsEn, setInstructionsEn] = useState('');
  const [accessTier, setAccessTier] = useState<'free' | 'premium'>('premium');
  const [featured, setFeatured] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [mobileSupported, setMobileSupported] = useState(true);
  const [requiresLandscape, setRequiresLandscape] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [savingGame, setSavingGame] = useState(false);
  const [syncingFeed, setSyncingFeed] = useState(false);

  // Settings state
  const [trialEnabled, setTrialEnabled] = useState(true);
  const [trialDurationHours, setTrialDurationHours] = useState(24);
  const [autoGrantOnReg, setAutoGrantOnReg] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Package editing state
  const [pkgEdits, setPkgEdits] = useState<Record<string, { priceBdt: number; durationDays: number; enabled: boolean }>>({});
  const [savingPkgId, setSavingPkgId] = useState('');

  // Payment review state
  const [reviewingId, setReviewingId] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadOverview = useCallback(async () => {
    try {
      const data = await fetchGameZoneAdminOverview();
      setOverview(data);
      setTrialEnabled(data.settings.trialEnabled);
      setTrialDurationHours(data.settings.trialDurationHours);
      setAutoGrantOnReg(data.settings.autoGrantTrialOnRegister);
      const nextPkgMap: Record<string, { priceBdt: number; durationDays: number; enabled: boolean }> = {};
      data.packages.forEach((p) => {
        nextPkgMap[p.id] = { priceBdt: p.priceBdt, durationDays: p.durationDays, enabled: p.enabled };
      });
      setPkgEdits(nextPkgMap);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load Game Zone overview.');
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const openNewGameForm = () => {
    setEditingGame(null);
    setTitleEn('');
    setTitleBn('');
    setDescriptionEn('');
    setDescriptionBn('');
    setCategory('action');
    setProvider('gamedistribution');
    setThumbnailUrl('');
    setEmbedUrl('');
    setAttributionText('Licensed HTML5 Game via GameDistribution');
    setInstructionsEn('');
    setAccessTier('premium');
    setFeatured(false);
    setEnabled(true);
    setMobileSupported(true);
    setRequiresLandscape(false);
    setFormOpen(true);
  };

  const openEditGameForm = (g: GameZoneGame) => {
    setEditingGame(g);
    setTitleEn(g.titleEn);
    setTitleBn(g.titleBn);
    setDescriptionEn(g.descriptionEn);
    setDescriptionBn(g.descriptionBn);
    setCategory(g.category);
    setProvider(g.provider);
    setThumbnailUrl(g.thumbnailUrl);
    setEmbedUrl(g.embedUrl);
    setAttributionText(g.attributionText);
    setInstructionsEn(g.instructionsEn);
    setAccessTier(g.accessTier);
    setFeatured(g.featured);
    setEnabled(g.enabled);
    setMobileSupported(g.mobileSupported);
    setRequiresLandscape(g.requiresLandscape);
    setFormOpen(true);
  };

  const handleThumbUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThumb(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 720, 0.84);
      const uploaded = await adminUploadMediaAsset(dataUrl);
      setThumbnailUrl(uploaded.url);
      onSuccess('Thumbnail uploaded successfully.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to upload thumbnail.');
    } finally {
      setUploadingThumb(false);
      e.target.value = '';
    }
  };

  const handleSaveGame = async (e: FormEvent) => {
    e.preventDefault();
    setSavingGame(true);
    try {
      const payload = {
        titleEn: titleEn.trim(),
        titleBn: titleBn.trim() || titleEn.trim(),
        descriptionEn: descriptionEn.trim(),
        descriptionBn: descriptionBn.trim() || descriptionEn.trim(),
        category,
        provider,
        thumbnailUrl: thumbnailUrl.trim(),
        embedUrl: embedUrl.trim(),
        attributionText: attributionText.trim(),
        instructionsEn: instructionsEn.trim(),
        accessTier,
        featured,
        enabled,
        mobileSupported,
        requiresLandscape,
      };
      if (editingGame) {
        await adminUpdateGameZoneGame(editingGame.id, payload);
        onSuccess(`Updated "${payload.titleEn}".`);
      } else {
        await adminCreateGameZoneGame(payload);
        onSuccess(`Added "${payload.titleEn}" to Game Zone.`);
      }
      setFormOpen(false);
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save game.');
    } finally {
      setSavingGame(false);
    }
  };

  const handleReviewPayment = async (paymentId: string, decision: 'approved' | 'rejected') => {
    setReviewingId(paymentId);
    try {
      await adminReviewGameZonePayment(paymentId, decision, reviewNotes[paymentId] || '');
      onSuccess(
        decision === 'approved'
          ? 'Payment approved and Game Pass activated.'
          : 'Payment rejected and customer notified.'
      );
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to review payment.');
    } finally {
      setReviewingId('');
    }
  };

  const handleSavePackage = async (pkg: GameZonePackage) => {
    const edits = pkgEdits[pkg.id];
    if (!edits) return;
    setSavingPkgId(pkg.id);
    try {
      await adminUpdateGameZonePackage(pkg.id, {
        priceBdt: Number(edits.priceBdt),
        durationDays: Number(edits.durationDays),
        enabled: edits.enabled,
      });
      onSuccess(`Updated ${pkg.nameEn} pricing.`);
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update package.');
    } finally {
      setSavingPkgId('');
    }
  };

  const handleSaveTrialSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await adminUpdateGameZoneSettings({
        trialEnabled,
        trialDurationHours,
        autoGrantTrialOnRegister: autoGrantOnReg,
      });
      onSuccess('Saved Game Zone free trial settings.');
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSyncGd = async () => {
    setSyncingFeed(true);
    try {
      const res = await adminSyncGameDistributionFeed({ page: 1, amount: 12 });
      onSuccess(`GameDistribution sync finished: ${res.inserted} new games imported (${res.skipped} already existed/skipped).`);
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'GameDistribution sync failed.');
    } finally {
      setSyncingFeed(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] flex items-center justify-center gap-2 text-xs font-bold">
        <Loader2 className="w-4 h-4 animate-spin text-[#FF9000]" />
        <span>Loading Game Zone Admin...</span>
      </div>
    );
  }

  const kpis = overview?.kpis;

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total / Enabled Games', val: `${kpis?.totalGames || 0} / ${kpis?.enabledGames || 0}`, tone: 'text-[#FF9000]' },
          { label: 'Pending Pass Payments', val: String(kpis?.pendingPaymentsCount || 0), tone: 'text-amber-500' },
          { label: 'Active Paid Members', val: String(kpis?.activePaidMembers || 0), tone: 'text-emerald-500' },
          { label: 'Active Trial Users', val: String(kpis?.activeTrialMembers || 0), tone: 'text-sky-500' },
          { label: 'Pass Revenue (BDT)', val: `৳${(kpis?.totalRevenueBdt || 0).toLocaleString()}`, tone: 'text-emerald-500' },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4"
          >
            <p className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5]">{k.label}</p>
            <p className={`text-xl font-extrabold font-mono-num mt-1 ${k.tone}`}>{k.val}</p>
          </div>
        ))}
      </div>

      {/* Sub-Navigation Tabs + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'payments', label: `Payments (${kpis?.pendingPaymentsCount || 0} pending)` },
              { id: 'games', label: `Games Library (${overview?.games.length || 0})` },
              { id: 'packages', label: 'Plans & Free Trial' },
              { id: 'members', label: `Members & Most Played (${overview?.members.length || 0})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                subTab === t.id
                  ? 'bg-[#FF9000] text-white'
                  : 'bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={syncingFeed}
            onClick={() => void handleSyncGd()}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold inline-flex items-center gap-1.5 hover:border-[#FF9000] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#FF9000] ${syncingFeed ? 'animate-spin' : ''}`} />
            <span>{lang === 'bn' ? 'GameDistribution সিঙ্ক' : 'Sync GameDistribution'}</span>
          </button>
          <button
            type="button"
            onClick={openNewGameForm}
            className="px-3.5 py-2 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'নতুন গেম যোগ করুন' : 'Add Game'}</span>
          </button>
        </div>
      </div>

      {/* 1. Pending Payments Queue & History */}
      {subTab === 'payments' && (
        <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-4">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Crown className="w-4 h-4 text-[#FF9000]" />
            <span>Game Zone Subscription Payment Approvals</span>
          </h3>
          {(overview?.payments || []).length === 0 ? (
            <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] py-6 text-center">
              No Game Zone subscription payments submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {(overview?.payments || []).map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#06142F] dark:text-white">{p.userName || p.userId}</span>
                      <span className="font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                        {p.userPhone || p.userEmail}
                      </span>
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
                    </div>
                    <p className="font-bold">
                      {p.packageName} ({p.durationDays} days) ·{' '}
                      <span className="text-[#FF9000] font-mono-num">৳{p.amountBdt}</span>
                    </p>
                    <p className="font-mono-num text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                      Method: <strong className="uppercase">{p.paymentMethod}</strong> · Sender: {p.senderNumber} ·{' '}
                      TrxID: <strong className="text-[#06142F] dark:text-white">{p.transactionId}</strong>
                    </p>
                    {p.note && <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">Note: {p.note}</p>}
                  </div>

                  {p.status === 'pending' ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <input
                        type="text"
                        value={reviewNotes[p.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        placeholder="Optional admin note..."
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs"
                      />
                      <button
                        type="button"
                        disabled={reviewingId === p.id}
                        onClick={() => void handleReviewPayment(p.id, 'approved')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId === p.id}
                        onClick={() => void handleReviewPayment(p.id, 'rejected')}
                        className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] text-right shrink-0">
                      <p>Reviewed by: {p.reviewedBy || 'Admin'}</p>
                      {p.adminNote && <p>Note: {p.adminNote}</p>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Games Library CRUD */}
      {subTab === 'games' && (
        <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-[#FF9000]" />
              <span>HTML5 Game Zone Catalog</span>
            </h3>
            <span className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
              Only approved providers (GameDistribution, Playgama, creator-authorized itch.io) are permitted.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {(overview?.games || []).map((g) => (
              <div
                key={g.id}
                className="p-3 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={g.thumbnailUrl}
                    alt={g.titleEn}
                    className="w-20 h-16 rounded-xl object-cover shrink-0 bg-[#06142F]"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold truncate">{g.titleEn}</p>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          g.accessTier === 'free'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-[#FF9000]/15 text-[#FF9000]'
                        }`}
                      >
                        {g.accessTier}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] truncate">
                      {g.category} · {g.provider} · {g.playCount} plays
                    </p>
                    <p className="text-[10px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                      Status: {g.enabled ? 'Enabled' : 'Disabled'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#D5E0F2] dark:border-[#263752]">
                  <button
                    type="button"
                    onClick={() => openEditGameForm(g)}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminToggleGameZoneGame(g.id, { enabled: !g.enabled });
                      onSuccess(`${g.titleEn} ${!g.enabled ? 'enabled' : 'disabled'}.`);
                      await loadOverview();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold cursor-pointer"
                  >
                    {g.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextTier = g.accessTier === 'free' ? 'premium' : 'free';
                      await adminToggleGameZoneGame(g.id, { accessTier: nextTier });
                      onSuccess(`${g.titleEn} set to ${nextTier}.`);
                      await loadOverview();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold cursor-pointer"
                  >
                    Set {g.accessTier === 'free' ? 'Premium' : 'Free'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminDeleteGameZoneGame(g.id);
                      onSuccess(`Deleted ${g.titleEn}.`);
                      await loadOverview();
                    }}
                    className="ml-auto px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-500 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Subscription Packages & Free Trial Controls */}
      {subTab === 'packages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-4">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#FF9000]" />
              <span>Subscription Package Pricing & Durations</span>
            </h3>
            <div className="space-y-3">
              {(overview?.packages || []).map((pkg) => {
                const edit = pkgEdits[pkg.id] || {
                  priceBdt: pkg.priceBdt,
                  durationDays: pkg.durationDays,
                  enabled: pkg.enabled,
                };
                return (
                  <div
                    key={pkg.id}
                    className="p-3.5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] flex flex-wrap items-end gap-3"
                  >
                    <div className="min-w-[140px] flex-1">
                      <p className="text-xs font-extrabold">{pkg.nameEn}</p>
                      <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">{pkg.nameBn}</p>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                        Price (BDT ৳)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={edit.priceBdt}
                        onChange={(e) =>
                          setPkgEdits((prev) => ({
                            ...prev,
                            [pkg.id]: { ...edit, priceBdt: Number(e.target.value) || 0 },
                          }))
                        }
                        className="w-24 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                        Days
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={edit.durationDays}
                        onChange={(e) =>
                          setPkgEdits((prev) => ({
                            ...prev,
                            [pkg.id]: { ...edit, durationDays: Number(e.target.value) || 1 },
                          }))
                        }
                        className="w-20 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num font-bold"
                      />
                    </div>
                    <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer pb-1.5">
                      <input
                        type="checkbox"
                        checked={edit.enabled}
                        onChange={(e) =>
                          setPkgEdits((prev) => ({
                            ...prev,
                            [pkg.id]: { ...edit, enabled: e.target.checked },
                          }))
                        }
                      />
                      Enabled
                    </label>
                    <button
                      type="button"
                      disabled={savingPkgId === pkg.id}
                      onClick={() => void handleSavePackage(pkg)}
                      className="px-3.5 py-2 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold cursor-pointer"
                    >
                      {savingPkgId === pkg.id ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleSaveTrialSettings}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-4"
          >
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FF9000]" />
              <span>Free Trial & Gateway Settings</span>
            </h3>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] cursor-pointer">
              <span className="text-xs font-bold">Enable 1-Time Free Trial</span>
              <input
                type="checkbox"
                checked={trialEnabled}
                onChange={(e) => setTrialEnabled(e.target.checked)}
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] cursor-pointer">
              <span className="text-xs font-bold">Auto-Start Trial on New Registration</span>
              <input
                type="checkbox"
                checked={autoGrantOnReg}
                onChange={(e) => setAutoGrantOnReg(e.target.checked)}
              />
            </label>

            <div className="space-y-1">
              <label className="block text-xs font-bold">Trial Duration (Hours)</label>
              <input
                type="number"
                min={1}
                max={168}
                value={trialDurationHours}
                onChange={(e) => setTrialDurationHours(Math.max(1, Number(e.target.value) || 24))}
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full py-2.5 rounded-xl bg-[#06142F] dark:bg-[#FF9000] text-white text-xs font-extrabold cursor-pointer"
            >
              {savingSettings ? 'Saving Settings...' : 'Save Trial Settings'}
            </button>

            <div className="pt-2 border-t border-[#D5E0F2] dark:border-[#263752] text-[11px] text-[#52627A] dark:text-[#AAB4C5] space-y-1">
              <p className="font-bold text-[#06142F] dark:text-white flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Provider Status:
              </p>
              {(overview?.providerStatuses || []).map((ps) => (
                <p key={ps.provider}>
                  <strong>{ps.label}:</strong> {ps.status}
                </p>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* 4. Members & Most Played Analytics */}
      {subTab === 'members' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#FF9000]" />
              <span>Subscribed & Trial Users</span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D5E0F2] dark:border-[#263752] text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                    <th className="py-2 pr-2">User</th>
                    <th className="py-2 pr-2">Pass</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2">Expiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5E0F2] dark:divide-[#263752]">
                  {(overview?.members || []).map((m) => (
                    <tr key={m.userId}>
                      <td className="py-2 pr-2">
                        <p className="font-bold">{m.displayName}</p>
                        <p className="text-[10px] font-mono-num text-[#52627A] dark:text-[#AAB4C5]">
                          {m.phone || m.email || m.userId}
                        </p>
                      </td>
                      <td className="py-2 pr-2 font-semibold">{m.activePackageName || '—'}</td>
                      <td className="py-2 pr-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                            m.status === 'active'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : m.status === 'trial_active'
                                ? 'bg-sky-500/15 text-sky-500'
                                : 'bg-red-500/15 text-red-500'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="py-2 font-mono-num text-[11px]">
                        {m.expiresAt ? new Date(m.expiresAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#FF9000]" />
              <span>Most Played Games</span>
            </h3>
            <div className="space-y-2">
              {(overview?.mostPlayedGames || []).map((g, idx) => (
                <div
                  key={g.id}
                  className="p-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-[#06142F] text-white font-mono-num font-bold flex items-center justify-center text-[11px] shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-bold truncate">{g.titleEn}</span>
                  </div>
                  <span className="font-mono-num font-extrabold text-[#FF9000] shrink-0">
                    {g.playCount} plays
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Game Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#040C1D]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveGame}
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-5 sm:p-6 space-y-4 my-auto text-[#06142F] dark:text-white"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                {editingGame ? `Edit Game: ${editingGame.titleEn}` : 'Add New Licensed Game'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">English Title *</label>
                <input
                  required
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Bengali Title</label>
                <input
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GameZoneCategoryKey)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752]"
                >
                  {GAME_ZONE_CATEGORY_LIST.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.labelEn} ({c.labelBn})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Approved Provider *</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as GameZoneProviderKey)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752]"
                >
                  <option value="gamedistribution">GameDistribution (html5.gamedistribution.com)</option>
                  <option value="playgama">Playgama (widgets.playgama.com)</option>
                  <option value="itchio">itch.io Creator Opt-In (itch.io/embed-upload)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="block font-bold">Approved HTTPS Embed URL *</label>
              <input
                required
                type="url"
                value={embedUrl}
                onChange={(e) => setEmbedUrl(e.target.value)}
                placeholder="https://html5.gamedistribution.com/<md5>/"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] font-mono-num"
              />
              <p className="text-[10px] text-[#52627A] dark:text-[#AAB4C5]">
                Poki & CrazyGames URLs are strictly rejected by server policy.
              </p>
            </div>

            <div className="space-y-1 text-xs">
              <label className="block font-bold">Thumbnail URL or Upload *</label>
              <div className="flex gap-2">
                <input
                  required
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://img.gamedistribution.com/<md5>-512x384.jpg"
                  className="flex-1 px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752]"
                />
                <label className="px-3 py-2 rounded-xl bg-[#06142F] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  {uploadingThumb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Upload</span>
                  <input type="file" accept="image/*" onChange={handleThumbUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">English Description</label>
                <textarea
                  rows={2}
                  value={descriptionEn}
                  onChange={(e) => setDescriptionEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Controls / Instructions</label>
                <textarea
                  rows={2}
                  value={instructionsEn}
                  onChange={(e) => setInstructionsEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={accessTier === 'free'}
                  onChange={(e) => setAccessTier(e.target.checked ? 'free' : 'premium')}
                />
                Free Starter
              </label>
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
                Enabled
              </label>
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={mobileSupported}
                  onChange={(e) => setMobileSupported(e.target.checked)}
                />
                Mobile Touch
              </label>
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresLandscape}
                  onChange={(e) => setRequiresLandscape(e.target.checked)}
                />
                Landscape Prompt
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#192943] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingGame}
                className="px-5 py-2 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingGame ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{editingGame ? 'Save Changes' : 'Create Game'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
