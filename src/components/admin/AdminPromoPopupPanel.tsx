import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Power,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Language, PromoPopupConfig, SiteSettings } from '../../types/marketplace';
import { DEFAULT_SITE_SETTINGS } from '../../lib/seedData';
import { STUDIO_IMAGES } from '../../lib/studioAssets';
import {
  adminSaveSiteSettings,
  adminUploadMediaAsset,
  prepareBannerImageForUpload,
} from '../../lib/firestoreService';
import { DigitalHubLogo } from '../DigitalHubLogo';

interface AdminPromoPopupPanelProps {
  lang: Language;
  settings: SiteSettings;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminPromoPopupPanel({
  lang,
  settings,
  onSuccess,
  onError,
}: AdminPromoPopupPanelProps) {
  const initial: PromoPopupConfig = {
    ...DEFAULT_SITE_SETTINGS.promoPopup!,
    ...(settings.promoPopup || {}),
  };

  const [enabled, setEnabled] = useState(initial.enabled);
  const [offerBadgeEn, setOfferBadgeEn] = useState(initial.offerBadgeEn);
  const [offerBadgeBn, setOfferBadgeBn] = useState(initial.offerBadgeBn);
  const [titleEn, setTitleEn] = useState(initial.titleEn);
  const [titleBn, setTitleBn] = useState(initial.titleBn);
  const [descriptionEn, setDescriptionEn] = useState(initial.descriptionEn);
  const [descriptionBn, setDescriptionBn] = useState(initial.descriptionBn);
  const [bannerImageUrl, setBannerImageUrl] = useState(initial.bannerImageUrl);
  const [ctaTextEn, setCtaTextEn] = useState(initial.ctaTextEn);
  const [ctaTextBn, setCtaTextBn] = useState(initial.ctaTextBn);
  const [telegramUrl, setTelegramUrl] = useState(initial.telegramUrl);
  const [displayMode, setDisplayMode] = useState<PromoPopupConfig['displayMode']>(
    initial.displayMode || 'once_per_session'
  );
  const [delaySeconds, setDelaySeconds] = useState(String(initial.delaySeconds ?? 1));

  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const next: PromoPopupConfig = {
      ...DEFAULT_SITE_SETTINGS.promoPopup!,
      ...(settings.promoPopup || {}),
    };
    setEnabled(Boolean(next.enabled));
    setOfferBadgeEn(next.offerBadgeEn || 'Free Fire Top Up Offers');
    setOfferBadgeBn(next.offerBadgeBn || 'ফ্রি ফায়ার টপ আপ অফার');
    setTitleEn(next.titleEn || 'Join Our Telegram Channel');
    setTitleBn(next.titleBn || 'আমাদের টেলিগ্রাম চ্যানেলে জয়েন করুন');
    setDescriptionEn(next.descriptionEn || '');
    setDescriptionBn(next.descriptionBn || '');
    setBannerImageUrl(next.bannerImageUrl || STUDIO_IMAGES.ffPromoPopupBanner);
    setCtaTextEn(next.ctaTextEn || 'JOIN TELEGRAM');
    setCtaTextBn(next.ctaTextBn || 'JOIN TELEGRAM');
    setTelegramUrl(next.telegramUrl || 'https://t.me/+ei_nW2j9KPE4Yjk1');
    setDisplayMode(next.displayMode || 'once_per_session');
    setDelaySeconds(String(next.delaySeconds ?? 1));
  }, [settings.promoPopup]);

  const handleBannerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImage(true);
    try {
      const prepared = await prepareBannerImageForUpload(file, { preset: 'hero' });
      const uploaded = await adminUploadMediaAsset(prepared.dataUrl);
      setBannerImageUrl(uploaded.url);
      onSuccess(
        lang === 'bn'
          ? 'প্রমোশনাল পপআপ ব্যানার আপলোড হয়েছে। সেভ বাটনে ক্লিক করে প্রকাশ করুন।'
          : 'Popup banner image uploaded. Click Save Popup Settings to publish.'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to upload popup banner image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanUrl = telegramUrl.trim();
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      onError(
        lang === 'bn'
          ? 'টেলিগ্রাম লিংক অবশ্যই https:// দিয়ে শুরু হতে হবে।'
          : 'Telegram link must start with https://'
      );
      return;
    }

    setSaving(true);
    try {
      const payload: PromoPopupConfig = {
        enabled,
        offerBadgeEn: offerBadgeEn.trim() || 'Free Fire Top Up Offers',
        offerBadgeBn: offerBadgeBn.trim() || 'ফ্রি ফায়ার টপ আপ অফার',
        titleEn: titleEn.trim() || 'Join Our Telegram Channel',
        titleBn: titleBn.trim() || 'আমাদের টেলিগ্রাম চ্যানেলে জয়েন করুন',
        descriptionEn: descriptionEn.trim(),
        descriptionBn: descriptionBn.trim(),
        bannerImageUrl: bannerImageUrl.trim() || STUDIO_IMAGES.ffPromoPopupBanner,
        ctaTextEn: ctaTextEn.trim() || 'JOIN TELEGRAM',
        ctaTextBn: ctaTextBn.trim() || ctaTextEn.trim() || 'JOIN TELEGRAM',
        telegramUrl: cleanUrl || 'https://t.me/+ei_nW2j9KPE4Yjk1',
        displayMode,
        delaySeconds: Math.max(0, Math.min(30, Math.round(Number(delaySeconds) || 0))),
        updatedAt: Date.now(),
      };
      await adminSaveSiteSettings({
        ...settings,
        promoPopup: payload,
      });
      onSuccess(
        lang === 'bn'
          ? 'প্রমোশনাল পপআপ সেটিংস সফলভাবে সেভ ও লাইভ হয়েছে।'
          : 'Promotional Popup settings saved and synced live.'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save promotional popup settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetSeenFlag = () => {
    try {
      sessionStorage.removeItem('dh_promo_popup_seen_session_v1');
      localStorage.removeItem('dh_promo_popup_seen_date_v1');
    } catch {
      // Non-fatal
    }
    onSuccess(
      lang === 'bn'
        ? 'এই ব্রাউজারের পপআপ ভিউ মেমোরি রিসেট করা হয়েছে। স্টোরফ্রন্টে গেলে আবার দেখাবে।'
        : 'Browser popup seen state cleared. Return to the homepage to preview it immediately.'
    );
  };

  const previewBanner = bannerImageUrl.trim() || STUDIO_IMAGES.ffPromoPopupBanner;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF9000] uppercase">
            <Sparkles className="w-4 h-4" />
            <span>{lang === 'bn' ? 'প্রমোশনাল অফার পপআপ' : 'Promotional Offer Popup'}</span>
          </div>
          <h2 className="text-lg font-extrabold text-[#06142F] dark:text-white">
            {lang === 'bn'
              ? 'Mango TopUp স্টাইল প্রমো পপআপ ম্যানেজমেন্ট'
              : 'Promotional Popup Advertisement Settings'}
          </h2>
          <p className="text-xs text-[#52627A] dark:text-[#AAB4C5]">
            {lang === 'bn'
              ? 'ওয়েবসাইটে প্রবেশ করলে ভিজিটরদের সামনে দেখানো অফার পপআপ, ব্যানার, লেখা ও টেলিগ্রাম লিংক নিয়ন্ত্রণ করুন।'
              : 'Control the homepage promotional offer popup, banner artwork, copy, Telegram channel link, and display frequency.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEnabled((v) => !v)}
          className={`px-4 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            enabled
              ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
              : 'bg-[#F5F8FD] dark:bg-[#0B1933] border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5]'
          }`}
        >
          <Power className="w-4 h-4" />
          <span>
            {enabled
              ? lang === 'bn'
                ? 'পপআপ চালু আছে (ON)'
                : 'Popup Status: ON'
              : lang === 'bn'
                ? 'পপআপ বন্ধ আছে (OFF)'
                : 'Popup Status: OFF'}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Settings */}
        <form
          onSubmit={handleSave}
          className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-5 space-y-4"
        >
          {/* Banner Upload */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-[#06142F] dark:text-white">
              {lang === 'bn' ? 'প্রমোশনাল ব্যানার ছবি (১৬:৯ সুপারিশকৃত)' : 'Promotional Banner Image (16:9 recommended)'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={handleBannerUpload}
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl dh-accent-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingImage
                    ? lang === 'bn'
                      ? 'আপলোড হচ্ছে...'
                      : 'Uploading...'
                    : lang === 'bn'
                      ? 'ব্যানার আপলোড করুন'
                      : 'Upload Banner Image'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setBannerImageUrl(STUDIO_IMAGES.ffPromoPopupBanner)}
                className="px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-[#AAB4C5] hover:border-[#FF9000] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#FF9000]" />
                <span>{lang === 'bn' ? 'ডিফল্ট ব্যানার' : 'Default Artwork'}</span>
              </button>
            </div>
            <div className="relative">
              <ImageIcon className="w-4 h-4 text-[#52627A] dark:text-[#AAB4C5] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
                placeholder="/api/media/... or https://..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
          </div>

          {/* Offer Badge EN / BN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                Offer Tag (English)
              </label>
              <input
                type="text"
                value={offerBadgeEn}
                onChange={(e) => setOfferBadgeEn(e.target.value)}
                placeholder="Free Fire Top Up Offers"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                অফার ট্যাগ (বাংলা)
              </label>
              <input
                type="text"
                value={offerBadgeBn}
                onChange={(e) => setOfferBadgeBn(e.target.value)}
                placeholder="ফ্রি ফায়ার টপ আপ অফার"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
          </div>

          {/* Title EN / BN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                Popup Title (English)
              </label>
              <input
                type="text"
                required
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="Join Our Telegram Channel"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                পপআপ শিরোনাম (বাংলা)
              </label>
              <input
                type="text"
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder="আমাদের টেলিগ্রাম চ্যানেলে জয়েন করুন"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
          </div>

          {/* Description EN / BN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                Description (English)
              </label>
              <textarea
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                বিবরণ (বাংলা)
              </label>
              <textarea
                rows={3}
                value={descriptionBn}
                onChange={(e) => setDescriptionBn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
          </div>

          {/* Telegram URL & Button Text */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'টেলিগ্রাম চ্যানেল লিংক' : 'Telegram Channel URL'}
              </label>
              <input
                type="url"
                required
                value={telegramUrl}
                onChange={(e) => setTelegramUrl(e.target.value)}
                placeholder="https://t.me/+ei_nW2j9KPE4Yjk1"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                Button Text
              </label>
              <input
                type="text"
                value={ctaTextEn}
                onChange={(e) => {
                  setCtaTextEn(e.target.value);
                  setCtaTextBn(e.target.value);
                }}
                placeholder="JOIN TELEGRAM"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
          </div>

          {/* Display Frequency & Delay */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'ডিসপ্লে ফ্রিকোয়েন্সি' : 'Display Frequency'}
              </label>
              <select
                value={displayMode}
                onChange={(e) => setDisplayMode(e.target.value as PromoPopupConfig['displayMode'])}
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              >
                <option value="once_per_session">
                  {lang === 'bn' ? 'প্রতি ব্রাউজার সেশনে ১ বার (প্রস্তাবিত)' : 'Once per browser session (Recommended)'}
                </option>
                <option value="once_per_day">
                  {lang === 'bn' ? 'প্রতিদিন ১ বার (Daily)' : 'Once per day (Daily)'}
                </option>
                <option value="always">
                  {lang === 'bn' ? 'প্রতিবার পেজ লোডে (Always)' : 'Every homepage visit (Always)'}
                </option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#06142F] dark:text-white">
                {lang === 'bn' ? 'পপআপ ডিলে (সেকেন্ড)' : 'Popup Delay (Seconds)'}
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num text-[#06142F] dark:text-white focus:outline-none focus:border-[#FF9000]"
              />
            </div>
          </div>

          {/* Submit Row */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl dh-accent-gradient text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? lang === 'bn'
                    ? 'সেভ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                    ? 'পপআপ সেটিংস সেভ করুন'
                    : 'Save Popup Settings'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetSeenFlag}
              className="px-3.5 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-xs font-bold text-[#06142F] dark:text-[#AAB4C5] hover:border-[#FF9000] cursor-pointer"
            >
              {lang === 'bn' ? 'টেস্টের জন্য রিসেট করুন' : 'Reset Seen State'}
            </button>
          </div>
        </form>

        {/* Live Visual Preview */}
        <div className="xl:col-span-5 rounded-2xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#06142F] dark:text-white uppercase tracking-wide">
              {lang === 'bn' ? 'লাইভ প্রিভিউ' : 'Live Popup Preview'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                enabled
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-red-500/15 text-[#DC2626]'
              }`}
            >
              {enabled ? 'ACTIVE ON STOREFRONT' : 'DISABLED'}
            </span>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] shadow-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F5F8FD] dark:bg-[#0B1933] border-b border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between">
              <DigitalHubLogo compact siteName={settings.siteName} logoUrl={settings.logoUrl} />
              <span className="text-[10px] font-bold text-[#52627A] dark:text-[#AAB4C5]">✕ CLOSE</span>
            </div>

            <div className="p-3.5 pb-0">
              <div className="rounded-2xl overflow-hidden border border-[#D5E0F2] dark:border-[#263752] bg-[#06142F] aspect-video">
                <img
                  src={previewBanner}
                  alt="Promo Preview"
                  onError={(e) => {
                    e.currentTarget.src = STUDIO_IMAGES.ffPromoPopupBanner;
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="p-4 text-center space-y-2.5">
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/30 text-[#FF9000] text-[10px] font-extrabold uppercase">
                <Flame className="w-3 h-3 fill-current" />
                <span>{lang === 'bn' ? offerBadgeBn : offerBadgeEn}</span>
              </div>

              <h3 className="text-base font-extrabold text-[#06142F] dark:text-white">
                {lang === 'bn' ? titleBn || titleEn : titleEn}
              </h3>

              <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] leading-relaxed">
                {lang === 'bn' ? descriptionBn || descriptionEn : descriptionEn}
              </p>

              <div className="pt-1 flex items-center gap-2">
                <a
                  href={telegramUrl || 'https://t.me/+ei_nW2j9KPE4Yjk1'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2 px-3 rounded-xl dh-accent-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? ctaTextBn || ctaTextEn : ctaTextEn || 'JOIN TELEGRAM'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span className="py-2 px-3 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[11px] font-bold text-[#06142F] dark:text-[#AAB4C5]">
                  CLOSE
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[11px] text-[#52627A] dark:text-[#AAB4C5] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#FF9000] shrink-0 mt-0.5" />
            <span>
              {lang === 'bn'
                ? 'সব পরিবর্তন ডাটাবেজে সংরক্ষিত হয় এবং সাথে সাথে হোমপেজে আপডেট হয়।'
                : 'Changes are saved directly to D1 database settings and reflect immediately on the live storefront.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
