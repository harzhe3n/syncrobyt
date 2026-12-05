import React, { useRef, useState } from 'react';
import { ArrowDown, Download, Pause, Play, RotateCcw, Snowflake, User, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { LICENSE_PRICE_DISPLAY, OsPlatform } from '../utils/lyricsEngine';
import { SyncroBytAccount } from '../utils/accountStore';
import { WINDOWS_INSTALLER_DOWNLOAD_URL } from '../utils/downloads';
import { useUi } from '../utils/i18n';
import { HeroAppLyricShowcase } from './HeroLyricBackdrop';
import { CardSnowCapSvg } from './ChristmasDecor';

interface HeroFramedStageProps {
  currentUser: SyncroBytAccount | null;
  onOpenCheckout: (os?: OsPlatform) => void;
  onOpenAccount: (tab?: 'signup' | 'login') => void;
}

export const HeroFramedStage: React.FC<HeroFramedStageProps> = ({
  currentUser,
  onOpenCheckout,
  onOpenAccount,
}) => {
  const { t, theme, christmas } = useUi();
  const isDark = theme === 'dark';
  const firstName = currentUser?.fullName.trim().split(' ')[0];

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const restartVideo = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play();
    setIsPlaying(true);
  };

  return (
    <section
      id="top"
      className="relative w-full bg-[#FAFAFC] dark:bg-[#090608] pt-12 pb-16 sm:pt-16 sm:pb-24 px-4 sm:px-6 overflow-hidden transition-colors duration-300"
    >
      {/* Single calm ambient depth glow (no noisy orbs or chaotic backdrop) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-[18%] -translate-x-1/2 h-[380px] w-[720px] rounded-full blur-[140px]"
          style={{
            background: christmas
              ? isDark
                ? 'radial-gradient(circle, rgba(225,29,72,0.22) 0%, rgba(255,216,138,0.06) 52%, transparent 76%)'
                : 'radial-gradient(circle, rgba(225,29,72,0.12) 0%, rgba(255,216,138,0.06) 52%, transparent 76%)'
              : isDark
                ? 'radial-gradient(circle, rgba(139,92,246,0.22) 0%, rgba(10,132,255,0.06) 52%, transparent 76%)'
                : 'radial-gradient(circle, rgba(139,92,246,0.12) 0%, rgba(56,189,248,0.06) 52%, transparent 76%)',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1040px] flex flex-col items-center text-center">
        {/* Optional subtle Christmas Edition pill */}
        {christmas && (
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/30 bg-[#E11D48]/10 px-3 py-1 text-[11px] font-semibold text-[#E11D48] dark:text-[#FF7A90]">
            <Snowflake className="h-3 w-3" />
            <span>{t.hero.badge}</span>
          </div>
        )}

        {/* Concise Hero Headline — calm, minimal, zero bouncy fireworks */}
        <h1
          className="font-extrabold text-zinc-950 dark:text-white tracking-[-0.04em] leading-[1.06]"
          style={{
            fontSize: 'clamp(2.35rem, 5.2vw, 4.35rem)',
            textWrap: 'balance',
          }}
        >
          <span>{t.hero.headlineTop}</span>
          <br />
          <span
            className={`inline-block pb-[0.08em] bg-clip-text text-transparent bg-gradient-to-r ${
              christmas
                ? 'from-[#BE123C] via-[#E11D48] to-[#F59E0B] dark:from-white dark:via-[#FF7A90] dark:to-[#FFD88A]'
                : 'from-zinc-950 via-[#7C3AED] to-[#A855F7] dark:from-white dark:via-[#E9D5FF] dark:to-[#A855F7]'
            }`}
          >
            {t.hero.headlineBottom}
          </span>
        </h1>

        <p className="mt-3 max-w-md text-sm sm:text-base text-zinc-600 dark:text-white/65">
          {t.hero.subtitle}
        </p>

        {/* Primary Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {currentUser?.license ? (
            <motion.a
              href={WINDOWS_INSTALLER_DOWNLOAD_URL}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                christmas
                  ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[0_8px_28px_rgba(225,29,72,0.34)]'
                  : 'bg-zinc-950 dark:bg-white text-white dark:text-black hover:bg-[#7C3AED] dark:hover:bg-[#E9D5FF] shadow-[0_8px_28px_rgba(139,92,246,0.28)]'
              }`}
            >
              <Download className="h-4 w-4" />
              <span>{t.licenseSection.getWin}</span>
            </motion.a>
          ) : (
            <motion.button
              type="button"
              onClick={() => onOpenCheckout('windows')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className={`px-6 py-2.5 rounded-full text-sm font-bold tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                christmas
                  ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[0_8px_28px_rgba(225,29,72,0.34)]'
                  : 'bg-zinc-950 dark:bg-white text-white dark:text-black hover:bg-[#7C3AED] dark:hover:bg-[#E9D5FF] shadow-[0_8px_28px_rgba(139,92,246,0.28)]'
              }`}
            >
              {t.licenseSection.payOnline} — {LICENSE_PRICE_DISPLAY}
            </motion.button>
          )}

          <motion.button
            type="button"
            onClick={() => onOpenAccount(currentUser ? 'login' : 'signup')}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-black/12 dark:border-white/15 bg-white/80 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.09] text-sm font-semibold text-zinc-900 dark:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {currentUser ? (
              <>
                <UserCheck className={`h-4 w-4 ${christmas ? 'text-[#FF7A90]' : 'text-[#A855F7]'}`} />
                <span>{firstName ? t.hero.accountPossessive(firstName) : t.hero.myAccount}</span>
              </>
            ) : (
              <>
                <User className={`h-4 w-4 ${christmas ? 'text-[#FF7A90]' : 'text-[#A855F7]'}`} />
                <span>{t.hero.createAccount}</span>
              </>
            )}
          </motion.button>

          <a
            href="#styles"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-black/8 dark:border-white/10 text-xs font-semibold text-zinc-600 dark:text-white/65 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t.hero.exploreStyles}</span>
            <ArrowDown className={`h-3.5 w-3.5 ${christmas ? 'text-[#FF7A90]' : 'text-[#A855F7]'}`} />
          </a>
        </div>

        {/* Authentic SyncroByt App Lyric Animation */}
        <div className="mt-8 w-full">
          <HeroAppLyricShowcase />
        </div>

        {/* Hero Tutorial Video Frame */}
        <div className="relative mt-8 w-full max-w-[960px]">
          {christmas && <CardSnowCapSvg className="pointer-events-none absolute -top-2 inset-x-8 z-20 h-4 w-[calc(100%-4rem)]" />}

          <div
            data-testid="hero-tutorial-video-card"
            className={`relative rounded-[24px] p-[1px] bg-gradient-to-b ${
              christmas
                ? 'from-[#FF7A90]/45 via-black/10 dark:via-white/12 to-black/5 dark:to-white/5 shadow-[0_24px_70px_rgba(200,30,62,0.20)]'
                : 'from-[#A855F7]/45 via-black/10 dark:via-white/12 to-black/5 dark:to-white/5 shadow-[0_24px_70px_rgba(124,58,237,0.18)]'
            }`}
          >
            <div className="relative overflow-hidden rounded-[23px] bg-[#0B090E]">
              {/* Subtle top bar over video */}
              <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 border-b border-white/10 bg-black/50 backdrop-blur-md text-xs">
                <div className="inline-flex items-center gap-2 text-white/80 font-semibold">
                  <span
                    className={`h-2 w-2 rounded-full ${christmas ? 'bg-[#FF4567]' : 'bg-[#A855F7]'}`}
                  />
                  <span>{t.hero.tutorialLabel}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause tutorial' : 'Play tutorial'}
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] px-2.5 py-1 text-[11px] font-medium text-white/85 transition-colors cursor-pointer"
                  >
                    {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={restartVideo}
                    aria-label="Restart tutorial"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] text-white/75 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="relative aspect-video w-full bg-[#09070C]">
                <video
                  ref={videoRef}
                  src="/assets/syncrobyt-tutorial.mp4"
                  poster="/assets/syncrobyt-tutorial-poster.jpg"
                  autoPlay
                  muted
                  loop
                  playsInline
                  controls
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
