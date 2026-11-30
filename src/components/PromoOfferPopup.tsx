import { useEffect, useState } from 'react';
import { ExternalLink, Flame, Send, X } from 'lucide-react';
import { Language, PromoPopupConfig, SiteSettings } from '../types/marketplace';
import { DEFAULT_SITE_SETTINGS } from '../lib/seedData';
import { STUDIO_IMAGES } from '../lib/studioAssets';
import { DigitalHubLogo } from './DigitalHubLogo';

interface PromoOfferPopupProps {
  settings: SiteSettings;
  lang: Language;
  suppressed?: boolean;
}

const SESSION_KEY = 'dh_promo_popup_seen_session_v1';
const DAY_KEY = 'dh_promo_popup_seen_date_v1';

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function PromoOfferPopup({ settings, lang, suppressed = false }: PromoOfferPopupProps) {
  const promo: PromoPopupConfig = {
    ...DEFAULT_SITE_SETTINGS.promoPopup!,
    ...(settings.promoPopup || {}),
  };

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (suppressed || !promo.enabled) {
      setOpen(false);
      return;
    }

    try {
      if (promo.displayMode === 'once_per_session' && sessionStorage.getItem(SESSION_KEY) === '1') {
        return;
      }
      if (promo.displayMode === 'once_per_day' && localStorage.getItem(DAY_KEY) === getTodayDateString()) {
        return;
      }
    } catch {
      // Ignore storage access errors in private contexts
    }

    const delayMs = Math.max(0, Math.min(30, Number(promo.delaySeconds) || 0)) * 1000;
    const timer = window.setTimeout(() => {
      setOpen(true);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [suppressed, promo.enabled, promo.displayMode, promo.delaySeconds]);

  const markDismissed = () => {
    setOpen(false);
    try {
      if (promo.displayMode === 'once_per_session') {
        sessionStorage.setItem(SESSION_KEY, '1');
      } else if (promo.displayMode === 'once_per_day') {
        localStorage.setItem(DAY_KEY, getTodayDateString());
      }
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markDismissed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, promo.displayMode]);

  if (!open || suppressed || !promo.enabled) {
    return null;
  }

  const bannerSrc =
    promo.bannerImageUrl?.trim() || STUDIO_IMAGES.ffPromoPopupBanner;
  const offerLabel =
    lang === 'bn'
      ? promo.offerBadgeBn || promo.offerBadgeEn || 'Free Fire Top Up Offers'
      : promo.offerBadgeEn || 'Free Fire Top Up Offers';
  const headline =
    lang === 'bn'
      ? promo.titleBn || promo.titleEn || 'আমাদের টেলিগ্রাম চ্যানেলে জয়েন করুন'
      : promo.titleEn || 'Join Our Telegram Channel';
  const description =
    lang === 'bn'
      ? promo.descriptionBn || promo.descriptionEn
      : promo.descriptionEn;
  const ctaText =
    lang === 'bn'
      ? promo.ctaTextBn || promo.ctaTextEn || 'JOIN TELEGRAM'
      : promo.ctaTextEn || 'JOIN TELEGRAM';
  const telegramUrl =
    promo.telegramUrl?.trim() || 'https://t.me/+ei_nW2j9KPE4Yjk1';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#06142F]/80 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-popup-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) markDismissed();
      }}
    >
      <div className="w-full max-w-[440px] rounded-3xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] shadow-[0_24px_64px_rgba(6,20,47,0.55)] overflow-hidden">
        {/* Top Brand Bar */}
        <div className="px-4 py-3 bg-[#F5F8FD] dark:bg-[#0B1933] border-b border-[#D5E0F2] dark:border-[#263752] flex items-center justify-between gap-2">
          <DigitalHubLogo compact siteName={settings.siteName} logoUrl={settings.logoUrl} />
          <button
            type="button"
            onClick={markDismissed}
            aria-label="Close promotional popup"
            className="p-1.5 rounded-xl bg-white dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] text-[#52627A] dark:text-[#AAB4C5] hover:text-[#06142F] dark:hover:text-white hover:border-[#FF9000] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Promotional Banner Image */}
        <div className="p-4 pb-0">
          <div className="relative rounded-2xl overflow-hidden border border-[#D5E0F2] dark:border-[#263752] bg-[#06142F] aspect-video">
            <img
              src={bannerSrc}
              alt={offerLabel}
              onError={(e) => {
                e.currentTarget.src = STUDIO_IMAGES.ffPromoPopupBanner;
              }}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Offer Content & CTAs */}
        <div className="p-4 sm:p-5 text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF7EE] dark:bg-[#FF9000]/15 border border-[#FF9000]/35 text-[#FF9000] text-[11px] font-extrabold uppercase tracking-wide">
            <Flame className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>{offerLabel}</span>
          </div>

          <h2
            id="promo-popup-title"
            className="text-lg sm:text-xl font-extrabold text-[#06142F] dark:text-white tracking-tight"
          >
            {headline}
          </h2>

          {description && (
            <p className="text-xs sm:text-[13px] text-[#52627A] dark:text-[#AAB4C5] leading-relaxed">
              {description}
            </p>
          )}

          <div className="pt-1 flex items-center gap-2.5">
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={markDismissed}
              className="flex-1 py-2.5 px-4 rounded-xl dh-accent-gradient text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>{ctaText}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
            </a>

            <button
              type="button"
              onClick={markDismissed}
              className="py-2.5 px-4 rounded-xl bg-[#F5F8FD] dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-[#AAB4C5] hover:border-[#FF9000] hover:text-[#FF9000] dark:hover:text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shrink-0"
            >
              {lang === 'bn' ? 'CLOSE' : 'CLOSE'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
