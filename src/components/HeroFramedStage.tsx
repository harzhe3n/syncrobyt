import React, { useEffect, useState } from 'react';
import { ArrowDown, Download, User, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import {
  LICENSE_PRICE_DISPLAY,
  MusicSource,
  OsPlatform,
  TrackData,
} from '../utils/lyricsEngine';
import { SyncroBytAccount } from '../utils/accountStore';
import { WINDOWS_INSTALLER_DOWNLOAD_URL } from '../utils/downloads';
import { useUi } from '../utils/i18n';
import { HERO_SCENES, HeroLyricBackdrop, HeroSceneId } from './HeroLyricBackdrop';

interface HeroFramedStageProps {
  activeSource: MusicSource;
  onSelectSource: (source: MusicSource) => void;
  currentTrack: TrackData;
  currentUser: SyncroBytAccount | null;
  onOpenCheckout: (os?: OsPlatform) => void;
  onOpenAccount: (tab?: 'signup' | 'login') => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const HeroFramedStage: React.FC<HeroFramedStageProps> = ({
  activeSource,
  onSelectSource,
  currentUser,
  onOpenCheckout,
  onOpenAccount,
}) => {
  const { t, lang, theme } = useUi();
  const isDark = theme === 'dark';
  // ?scene=lens-pulse pins one mode (deep link / QA); otherwise the hero cycles by itself.
  const pinnedScene = (() => {
    if (typeof window === 'undefined') return -1;
    const id = new URLSearchParams(window.location.search).get('scene');
    return id ? HERO_SCENES.findIndex((s) => s.id === id) : -1;
  })();
  const [sceneIdx, setSceneIdx] = useState(pinnedScene >= 0 ? pinnedScene : 0);

  // Seamless auto-cycling through SyncroByt's real hero showcase scenes
  useEffect(() => {
    if (pinnedScene >= 0) return;
    const timer = window.setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % HERO_SCENES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [pinnedScene]);

  const activeScene: HeroSceneId = HERO_SCENES[sceneIdx].id;
  const firstName = currentUser?.fullName.trim().split(' ')[0];

  return (
    <section
      id="top"
      className="relative w-full min-h-[620px] sm:min-h-[690px] flex flex-col items-center justify-center bg-[#FAFAFC] dark:bg-black pt-14 pb-14 sm:pt-16 sm:pb-16 px-6 overflow-hidden transition-colors duration-300"
    >
      {/* Ambient Violet Depth Aura Behind Everything */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <div
          className="animate-orb-a absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 h-[480px] w-[780px] rounded-full blur-[165px]"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(139,92,246,0.24) 0%, rgba(10,132,255,0.09) 48%, rgba(0,0,0,0) 76%)'
              : 'radial-gradient(circle, rgba(139,92,246,0.18) 0%, rgba(56,189,248,0.08) 48%, rgba(255,255,255,0) 76%)',
          }}
        />
      </div>

      {/* Seamless Multi-Mode SyncroByt Hero Backdrop (Text Thread -> Constellation -> Luminous Vine -> Kinetic Drift -> Lens Pulse -> Code Flow) */}
      <HeroLyricBackdrop activeScene={activeScene} />

      {/* Measured Soft Central Scrim — Keeps Hero Copy Ultra-Crisp in Both Dark & Light Modes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2]"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 46% 36% at 50% 45%, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.34) 56%, rgba(0,0,0,0) 100%)'
            : 'radial-gradient(ellipse 46% 36% at 50% 45%, rgba(250,250,252,0.86) 0%, rgba(250,250,252,0.42) 56%, rgba(250,250,252,0) 100%)',
        }}
      />

      {/* Soft Top & Bottom Edge Vignettes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-20 bg-gradient-to-b from-[#FAFAFC] dark:from-black via-[#FAFAFC]/45 dark:via-black/45 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-20 bg-gradient-to-t from-[#FAFAFC] dark:from-black via-[#FAFAFC]/45 dark:via-black/45 to-transparent"
      />

      {/* Foreground Monumental Hero Copy & Primary Actions */}
      <div className="relative z-10 -mt-4 sm:-mt-8 mx-auto max-w-[840px] text-center">
        <h1
          key={lang}
          className="font-extrabold text-zinc-950 dark:text-white tracking-[-0.04em] leading-[1.08] dark:drop-shadow-[0_10px_42px_rgba(0,0,0,0.92)]"
          style={{
            fontSize: 'clamp(2.5rem, 5.6vw, 4.65rem)',
            textWrap: 'balance',
          }}
        >
          <span className="inline-flex flex-wrap justify-center gap-x-[0.26em]">
            {t.hero.headlineTop.map((word, idx) => (
              <motion.span
                key={`${lang}-top-${idx}`}
                initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{
                  duration: 0.65,
                  delay: idx * 0.06,
                  ease: EASE_OUT_EXPO,
                }}
                className="inline-block will-change-transform"
              >
                {word}
              </motion.span>
            ))}
          </span>
          <br />
          <span className="inline-flex flex-wrap justify-center gap-x-[0.26em] leading-[1.2]">
            {t.hero.headlineBottom.map((word, idx) => {
              const gradDark =
                idx === 0
                  ? 'dark:from-white dark:to-[#F1E4FF]'
                  : idx === 1
                    ? 'dark:from-[#F1E4FF] dark:to-[#D1A3FF]'
                    : 'dark:from-[#D1A3FF] dark:to-[#A855F7]';
              const gradLight =
                idx === 0
                  ? 'from-zinc-950 to-[#6D28D9]'
                  : idx === 1
                    ? 'from-[#6D28D9] to-[#7C3AED]'
                    : 'from-[#7C3AED] to-[#A855F7]';
              return (
                <motion.span
                  key={`${lang}-bot-${idx}`}
                  initial={{ opacity: 0, y: 22, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{
                    duration: 0.7,
                    delay: 0.18 + idx * 0.07,
                    ease: EASE_OUT_EXPO,
                  }}
                  className={`inline-block pb-[0.14em] px-[0.03em] bg-gradient-to-r ${gradLight} ${gradDark} bg-clip-text text-transparent dark:drop-shadow-[0_4px_34px_rgba(168,85,247,0.42)] will-change-transform`}
                >
                  {word}
                </motion.span>
              );
            })}
          </span>
        </h1>

        <motion.p
          key={`sub-${lang}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.58, delay: 0.32, ease: EASE_OUT_EXPO }}
          className="mt-3 mx-auto max-w-xl text-sm sm:text-base text-zinc-600 dark:text-white/80 leading-relaxed"
        >
          {t.hero.subtitle}
        </motion.p>

        {/* Primary Action Pair */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.56, delay: 0.42, ease: EASE_OUT_EXPO }}
          className="mt-7 flex flex-wrap items-center justify-center gap-3.5"
        >
          {currentUser?.license ? (
            <motion.a
              href={WINDOWS_INSTALLER_DOWNLOAD_URL}
              whileHover={{ scale: 1.035, y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="px-7 py-3 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-black hover:bg-[#7C3AED] dark:hover:bg-[#E9D5FF] text-sm font-bold tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_36px_rgba(139,92,246,0.32)]"
            >
              <span className="inline-flex items-center gap-2">
                <Download className="h-4 w-4" />
                {t.licenseSection.getWin}
              </span>
            </motion.a>
          ) : (
            <motion.button
              type="button"
              onClick={() => onOpenCheckout('windows')}
              whileHover={{ scale: 1.035, y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="px-7 py-3 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-black hover:bg-[#7C3AED] dark:hover:bg-[#E9D5FF] text-sm font-bold tracking-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_36px_rgba(139,92,246,0.32)]"
            >
              {t.licenseSection.payOnline} — {LICENSE_PRICE_DISPLAY}
            </motion.button>
          )}

          <motion.button
            type="button"
            onClick={() => onOpenAccount(currentUser ? 'login' : 'signup')}
            whileHover={{ scale: 1.03, y: -1.5 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-black/15 dark:border-white/20 bg-white/80 dark:bg-black/65 backdrop-blur-md hover:bg-white dark:hover:bg-black/80 hover:border-[#8B5CF6]/60 text-sm font-semibold text-zinc-900 dark:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.7)]"
          >
            {currentUser ? (
              <>
                <UserCheck className="h-4 w-4 text-[#8B5CF6] dark:text-[#C084FC]" />
                <span>{firstName ? t.hero.accountPossessive(firstName) : t.hero.myAccount}</span>
              </>
            ) : (
              <>
                <User className="h-4 w-4 text-[#8B5CF6] dark:text-[#C084FC]" />
                <span>{t.hero.createAccount}</span>
              </>
            )}
          </motion.button>
        </motion.div>

        {/* Source Switcher + Explore All 14 Modes Link */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.54, delay: 0.5, ease: EASE_OUT_EXPO }}
          className="mt-9 flex flex-wrap items-center justify-center gap-4"
        >
          <div
            role="group"
            aria-label="Hero Demo Music Source"
            className="inline-flex items-center p-1 rounded-full border border-black/10 dark:border-white/14 bg-white/80 dark:bg-black/75 backdrop-blur-md shadow-sm dark:shadow-[0_8px_28px_rgba(0,0,0,0.7)]"
          >
            {(
              [
                { id: 'spotify', label: 'Spotify' },
                { id: 'apple_music', label: 'Apple Music' },
              ] as const
            ).map((source) => {
              const isSelected = activeSource === source.id;
              return (
                <button
                  key={source.id}
                  type="button"
                  onClick={() => onSelectSource(source.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#8B5CF6] dark:bg-[#8B5CF6]/65 border border-[#C084FC]/50 text-white shadow-[0_0_16px_rgba(139,92,246,0.4)]'
                      : 'border border-transparent text-zinc-600 dark:text-white/55 hover:text-zinc-950 dark:hover:text-white/90'
                  }`}
                >
                  {source.label}
                </button>
              );
            })}
          </div>

          <a
            href="#modes"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 dark:border-white/10 bg-white/75 dark:bg-black/55 px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-white/75 hover:text-zinc-950 dark:hover:text-white backdrop-blur-md transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t.hero.tryAllModes}</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#8B5CF6] dark:text-[#C084FC]" />
          </a>
        </motion.div>
      </div>
    </section>
  );
};
