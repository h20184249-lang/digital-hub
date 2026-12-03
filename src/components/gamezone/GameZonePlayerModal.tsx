import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Gamepad2,
  Heart,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { Language } from '../../types/marketplace';
import type { GameZoneGame } from '../../types/gameZone';

interface GameZonePlayerModalProps {
  game: GameZoneGame | null;
  lang: Language;
  favorited: boolean;
  onToggleFavorite: (gameId: string) => void;
  onClose: () => void;
}

export function GameZonePlayerModal({
  game,
  lang,
  favorited,
  onToggleFavorite,
  onClose,
}: GameZonePlayerModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);

  useEffect(() => {
    if (!game) return;
    setIframeReady(false);
    setLoadTimedOut(false);
    setRotateHintDismissed(false);

    const checkOrientation = () => {
      if (typeof window === 'undefined') return;
      setIsPortraitMobile(window.innerWidth < 768 && window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [game, onClose]);

  useEffect(() => {
    if (!game) return;
    setIframeReady(false);
    setLoadTimedOut(false);
    const timer = window.setTimeout(() => {
      setLoadTimedOut((prev) => (iframeReady ? prev : true));
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [game?.id, reloadNonce]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        setIsFullscreen((prev) => !prev);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  if (!game) return null;

  const title = lang === 'bn' ? game.titleBn : game.titleEn;
  const instructions = lang === 'bn' ? game.instructionsBn || game.instructionsEn : game.instructionsEn;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040C1D]/92 backdrop-blur-md flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={containerRef}
        className={`w-full bg-[#06142F] border border-[#263752] text-white shadow-2xl flex flex-col overflow-hidden ${
          isFullscreen
            ? 'h-screen max-w-none rounded-none'
            : 'h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:max-w-5xl sm:rounded-3xl'
        }`}
      >
        {/* Top Player Header */}
        <header className="px-3.5 sm:px-5 py-3 bg-[#0B1933] border-b border-[#263752] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FF9000]/15 border border-[#FF9000]/30 text-[#FF9000] flex items-center justify-center shrink-0">
              <Gamepad2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">{title}</h2>
              <p className="text-[11px] text-[#AAB4C5] truncate">
                {game.category.toUpperCase()} · {game.provider.toUpperCase()} · {game.playCount.toLocaleString()}{' '}
                {lang === 'bn' ? 'বার খেলা হয়েছে' : 'plays'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(game.id)}
              aria-label={favorited ? 'Remove favorite' : 'Add favorite'}
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                favorited
                  ? 'bg-[#FF9000]/20 border-[#FF9000] text-[#FFAA24]'
                  : 'bg-[#192943] border-[#263752] text-[#AAB4C5] hover:text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
              <span className="hidden md:inline">
                {favorited ? (lang === 'bn' ? 'সেভড' : 'Saved') : lang === 'bn' ? 'ফেভারিট' : 'Favorite'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLoadTimedOut(false);
                setIframeReady(false);
                setReloadNonce((n) => n + 1);
              }}
              title={lang === 'bn' ? 'গেম রিলোড করুন' : 'Reload Game'}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#192943] border border-[#263752] text-[#AAB4C5] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span className="hidden md:inline">{lang === 'bn' ? 'রিলোড' : 'Reload'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              <span className="hidden sm:inline">
                {isFullscreen
                  ? lang === 'bn'
                    ? 'ছোট করুন'
                    : 'Exit'
                  : lang === 'bn'
                    ? 'ফুলস্ক্রিন'
                    : 'Fullscreen'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close game player"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#192943] border border-[#263752] text-white hover:bg-red-600 hover:border-red-500 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Mobile Portrait Orientation Advisory when Landscape Game Launched */}
        {game.requiresLandscape && isPortraitMobile && !rotateHintDismissed && (
          <div className="px-4 py-2 bg-[#192943] border-b border-[#FF9000]/40 flex items-center justify-between gap-3 text-xs shrink-0">
            <div className="flex items-center gap-2 text-[#FFAA24]">
              <Smartphone className="w-4 h-4 shrink-0 rotate-90" />
              <span>
                {lang === 'bn'
                  ? 'সেরা অভিজ্ঞতার জন্য আপনার ফোনটি ল্যান্ডস্কেপ (আড়াআড়ি) মোডে ঘোরান বা ফুলস্ক্রিন চাপুন।'
                  : 'Rotate your phone to landscape or tap Fullscreen for the widest controls.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRotateHintDismissed(true)}
              className="text-[#AAB4C5] hover:text-white font-bold shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'ঠিক আছে' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* Responsive Iframe Stage */}
        <div className="relative flex-1 bg-black min-h-[300px] sm:min-h-[460px] flex items-center justify-center overflow-hidden">
          {!iframeReady && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#06142F]/95 p-6 text-center">
              {loadTimedOut ? (
                <>
                  <AlertTriangle className="w-10 h-10 text-[#FF9000]" />
                  <p className="text-sm font-extrabold text-white">
                    {lang === 'bn'
                      ? 'গেমটি লোড হতে স্বাভাবিকের চেয়ে বেশি সময় নিচ্ছে।'
                      : 'The game frame is taking longer than expected to respond.'}
                  </p>
                  <p className="text-xs text-[#AAB4C5] max-w-md">
                    {lang === 'bn'
                      ? 'আপনার ইন্টারনেট সংযোগ পরীক্ষা করুন অথবা নিচের রিট্রাই বাটনে ক্লিক করুন।'
                      : 'Check your connection or tap Retry to reload the licensed game canvas.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoadTimedOut(false);
                      setIframeReady(false);
                      setReloadNonce((n) => n + 1);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry Game Load'}</span>
                  </button>
                </>
              ) : (
                <>
                  <Loader2 className="w-9 h-9 text-[#FF9000] animate-spin" />
                  <p className="text-xs font-bold text-[#DCE4F2]">
                    {lang === 'bn' ? `${title} লোড হচ্ছে...` : `Loading ${title}...`}
                  </p>
                </>
              )}
            </div>
          )}

          <iframe
            key={`${game.id}:${reloadNonce}`}
            src={game.embedUrl}
            title={title}
            allow="fullscreen; autoplay; gamepad; keyboard-map"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => {
              setIframeReady(true);
              setLoadTimedOut(false);
            }}
            onError={() => {
              setLoadTimedOut(true);
            }}
            className="w-full h-full border-0 bg-black"
          />
        </div>

        {/* Footer Controls + Provider Attribution */}
        <footer className="px-4 py-2.5 bg-[#0B1933] border-t border-[#263752] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#AAB4C5] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-[#FF9000] shrink-0" />
            <span className="truncate">
              {instructions ||
                (lang === 'bn'
                  ? 'টাচ স্ক্রিন অথবা কীবোর্ড/মাউস ব্যবহার করে খেলুন।'
                  : 'Play with touch controls or keyboard & mouse.')}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {game.mobileSupported && (
              <span className="text-emerald-400 font-bold">
                {lang === 'bn' ? 'মোবাইল টাচ সাপোর্টেড' : 'Mobile Touch Ready'}
              </span>
            )}
            <span className="text-[#8FA0BC] font-medium">{game.attributionText}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
