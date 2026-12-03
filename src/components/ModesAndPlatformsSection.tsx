import React, { useState } from 'react';
import { ArrowUpRight, Download, Monitor, MousePointerClick } from 'lucide-react';
import { motion } from 'motion/react';
import {
  LICENSE_PRICE_DISPLAY,
  OsPlatform,
  StyleCategoryId,
  WALLPAPER_MODES,
  WallpaperModeId,
} from '../utils/lyricsEngine';
import { SyncroBytAccount } from '../utils/accountStore';
import { useUi } from '../utils/i18n';
import { WINDOWS_INSTALLER_DOWNLOAD_URL } from '../utils/downloads';
import { ModeIconSvg } from './SvgIcons';

interface ModesAndPlatformsSectionProps {
  activeMode: WallpaperModeId;
  currentUser: SyncroBytAccount | null;
  onSelectModeAndPreview: (mode: WallpaperModeId) => void;
  onOpenCheckout: (os: OsPlatform) => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const CATEGORY_KEYS: StyleCategoryId[] = ['kinetic', 'scenes', 'phone', 'classic'];

export const ModesAndPlatformsSection: React.FC<ModesAndPlatformsSectionProps> = ({
  activeMode,
  currentUser,
  onSelectModeAndPreview,
  onOpenCheckout,
}) => {
  const { t, lang } = useUi();
  const [filter, setFilter] = useState<'all' | StyleCategoryId>('all');

  const visibleModes =
    filter === 'all'
      ? WALLPAPER_MODES
      : WALLPAPER_MODES.filter((m) => m.category === filter);

  return (
    <div className="bg-[#FAFAFC] dark:bg-black text-zinc-950 dark:text-white transition-colors duration-300">
      {/* SECTION 1: ALL 14 SYNCROBYT MODES */}
      <section
        id="modes"
        className="mx-auto max-w-[1140px] px-4 sm:px-8 py-20 sm:py-28 border-t border-black/10 dark:border-white/10"
      >
        <div className="flex flex-col gap-6 mb-10">
          <motion.div
            key={`modes-head-${lang}`}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
            className="max-w-2xl"
          >
            <p className="text-xs font-semibold text-[#7C3AED] dark:text-[#C084FC] mb-3">
              {t.modesSection.eyebrow}
            </p>
            <h2
              className="text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] leading-[1.1] text-zinc-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              {t.modesSection.heading}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-zinc-600 dark:text-white/55 leading-relaxed">
              {t.modesSection.subheading}
            </p>
          </motion.div>

          {/* Clean Single-Row Category Filter Pills */}
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl sm:rounded-full border border-black/10 dark:border-white/12 bg-white dark:bg-white/[0.04] p-1 self-start">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-[#8B5CF6] text-white shadow-[0_0_14px_rgba(139,92,246,0.45)]'
                  : 'text-zinc-600 dark:text-white/60 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {t.modesSection.allFilter}
            </button>
            {CATEGORY_KEYS.map((cat) => {
              const active = filter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#8B5CF6] text-white shadow-[0_0_14px_rgba(139,92,246,0.45)]'
                      : 'text-zinc-600 dark:text-white/60 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {t.modesSection.categories[cat]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Typographic Grid of All 14 Real SyncroByt Style Names (Zero Raster Pictures) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleModes.map((mode, cardIdx) => {
            const isSelected = mode.id === activeMode;
            return (
              <motion.button
                key={mode.id}
                type="button"
                onClick={() => onSelectModeAndPreview(mode.id)}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{
                  duration: 0.42,
                  delay: Math.min(cardIdx * 0.03, 0.22),
                  ease: EASE_OUT_EXPO,
                }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.985 }}
                className={`group relative text-start rounded-2xl border bg-white dark:bg-[#09090F] p-5 sm:p-6 overflow-hidden transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-[#8B5CF6] shadow-[0_12px_36px_rgba(139,92,246,0.22)]'
                    : 'border-black/10 dark:border-white/10 hover:border-[#8B5CF6]/55 dark:hover:border-white/25 shadow-sm dark:shadow-none'
                }`}
              >
                {/* Subtle Accent Ambient Glow in Top Corner */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -end-12 h-28 w-28 rounded-full opacity-15 group-hover:opacity-30 blur-2xl transition-opacity duration-300"
                  style={{ backgroundColor: mode.accent }}
                />

                {/* Top Row: Pure-SVG Style Emblem + Category Label */}
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-black/8 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] transition-transform duration-300 group-hover:scale-105"
                    style={{ color: mode.accent }}
                  >
                    <ModeIconSvg mode={mode.id} className="h-5 w-5" />
                  </div>

                  <span className="rounded-full border border-black/8 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-white/55">
                    {t.modesSection.categories[mode.category]}
                  </span>
                </div>

                {/* Middle: Prominent Style Name + Concise Description */}
                <div className="relative z-10 space-y-1.5">
                  <h3 className="text-lg sm:text-xl font-extrabold text-zinc-950 dark:text-white tracking-tight group-hover:text-[#7C3AED] dark:group-hover:text-[#E9D5FF] transition-colors">
                    {mode.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-white/55 leading-relaxed">
                    {t.modesSection.modeDesc[mode.id]}
                  </p>
                </div>

                {/* Bottom Row: Active / Live Preview Indicator */}
                <div className="relative z-10 flex items-center justify-between pt-1 border-t border-black/6 dark:border-white/8">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 dark:text-white/40">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: mode.accent }}
                    />
                    <span>SyncroByt</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'text-[#7C3AED] dark:text-[#C084FC]'
                        : 'text-zinc-500 dark:text-white/50 group-hover:text-[#7C3AED] dark:group-hover:text-[#C084FC]'
                    }`}
                  >
                    <span>{isSelected ? t.modesSection.active : t.modesSection.preview}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Asymmetric Editorial Bento: How SyncroByt Floats Over Your Screen */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
            className="md:col-span-7 rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#08080C] p-7 sm:p-8 flex flex-col justify-between overflow-hidden relative shadow-sm dark:shadow-none"
          >
            <div className="relative z-10">
              <p className="font-mono text-xs text-[#7C3AED] dark:text-[#C084FC] mb-2">01</p>
              <h3 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white tracking-tight">
                {t.modesSection.bento.c1Title}
              </h3>
              <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-white/55 leading-relaxed">
                {t.modesSection.bento.c1Body}
              </p>
            </div>

            {/* Click-Through Visual */}
            <div
              aria-hidden="true"
              className="relative mt-8 h-32 rounded-2xl border border-black/10 dark:border-white/10 bg-zinc-950 dark:bg-black/70 overflow-hidden flex items-center justify-center px-6"
            >
              <div className="w-full max-w-sm space-y-2.5 opacity-30">
                <div className="h-2 w-24 rounded-full bg-white/40" />
                <div className="h-2 w-full rounded-full bg-white/25" />
                <div className="h-2 w-4/5 rounded-full bg-white/20" />
              </div>

              <motion.div
                animate={{ y: [0, -3, 0] }}
                transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 text-center"
              >
                <span className="text-base sm:text-xl font-extrabold tracking-tight text-white drop-shadow-[0_0_24px_rgba(168,85,247,0.85)]">
                  {t.modesSection.bento.c1DemoA}{' '}
                  <span className="text-[#C084FC]">{t.modesSection.bento.c1DemoB}</span>
                </span>
              </motion.div>

              <motion.div
                animate={{ x: [-70, 50, -70], y: [18, -10, 18], scale: [1, 0.9, 1] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute text-[#E9D5FF]/85"
              >
                <MousePointerClick className="h-5 w-5" />
              </motion.div>
            </div>
          </motion.div>

          {/* Right Stacked Pair */}
          <div className="md:col-span-5 flex flex-col gap-6">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE_OUT_EXPO }}
              whileHover={{ y: -3 }}
              className="flex-1 rounded-3xl border border-black/10 dark:border-white/10 hover:border-[#8B5CF6]/40 dark:hover:border-white/20 bg-white dark:bg-[#08080C] p-7 transition-colors flex flex-col justify-between shadow-sm dark:shadow-none"
            >
              <div>
                <p className="font-mono text-xs text-[#7C3AED] dark:text-[#C084FC] mb-2">02</p>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white tracking-tight">
                  {t.modesSection.bento.c2Title}
                </h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-white/55 leading-relaxed">
                  {t.modesSection.bento.c2Body}
                </p>
              </div>
              <div className="mt-5 text-xs font-mono text-zinc-400 dark:text-white/40">
                {t.modesSection.bento.c2Meta}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.55, delay: 0.18, ease: EASE_OUT_EXPO }}
              whileHover={{ y: -3 }}
              className="flex-1 rounded-3xl border border-black/10 dark:border-white/10 hover:border-[#8B5CF6]/40 dark:hover:border-white/20 bg-white dark:bg-[#08080C] p-7 transition-colors flex flex-col justify-between shadow-sm dark:shadow-none"
            >
              <div>
                <p className="font-mono text-xs text-[#7C3AED] dark:text-[#C084FC] mb-2">03</p>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white tracking-tight">
                  {t.modesSection.bento.c3Title}
                </h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-white/55 leading-relaxed">
                  {t.modesSection.bento.c3Body}
                </p>
              </div>
              <div className="mt-5 text-xs font-mono tabular-nums text-zinc-400 dark:text-white/40">
                {t.modesSection.bento.c3Meta}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 2: CENTERED SYNCROBYT LICENSE CARD */}
      <section
        id="license"
        className="mx-auto max-w-[1140px] px-4 sm:px-8 py-20 sm:py-28 border-t border-black/10 dark:border-white/10"
      >
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
          className="relative mx-auto max-w-[760px] rounded-[32px] p-[1px] bg-gradient-to-b from-[#8B5CF6]/55 via-black/10 dark:via-white/15 to-black/5 dark:to-white/6 shadow-[0_24px_80px_rgba(139,92,246,0.16)]"
        >
          <div className="relative rounded-[31px] bg-white dark:bg-[#09080F] p-8 sm:p-14 text-center overflow-hidden">
            <motion.div
              aria-hidden="true"
              animate={{ scale: [1, 1.14, 1], opacity: [0.22, 0.4, 0.22] }}
              transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute left-1/2 -top-24 -translate-x-1/2 h-64 w-96 rounded-full blur-[110px]"
              style={{
                background:
                  'radial-gradient(circle, rgba(168,85,247,0.85) 0%, rgba(0,0,0,0) 75%)',
              }}
            />

            <div className="relative z-10 flex flex-col items-center">
              <motion.img
                src="/SyncroByt.png"
                alt="SyncroByt logo"
                referrerPolicy="no-referrer"
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                className="h-11 w-11 object-contain brightness-0 dark:invert mb-6 drop-shadow-[0_0_22px_rgba(192,132,252,0.45)]"
              />

              <p className="text-xs font-semibold text-[#7C3AED] dark:text-[#C084FC] mb-2">
                {t.licenseSection.eyebrow}
              </p>

              <h2
                className="text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] text-zinc-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                {t.licenseSection.heading}
              </h2>

              <div className="mt-6 flex items-baseline justify-center gap-2">
                <span className="font-mono text-4xl sm:text-5xl font-bold text-zinc-950 dark:text-white tabular-nums">
                  {LICENSE_PRICE_DISPLAY}
                </span>
                <span className="text-sm text-zinc-500 dark:text-white/50">
                  {t.licenseSection.oneTime}
                </span>
              </div>

              <p className="mt-3 max-w-md text-sm text-zinc-600 dark:text-white/60 leading-relaxed">
                {t.licenseSection.description}
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                {currentUser?.license ? (
                  <motion.a
                    href={WINDOWS_INSTALLER_DOWNLOAD_URL}
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#8B5CF6] text-white hover:bg-[#7C3AED] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_28px_rgba(139,92,246,0.38)]"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t.licenseSection.getWin}</span>
                  </motion.a>
                ) : (
                  <motion.button
                    type="button"
                    onClick={() => onOpenCheckout('windows')}
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#8B5CF6] text-white hover:bg-[#7C3AED] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_28px_rgba(139,92,246,0.38)]"
                  >
                    <Monitor className="h-4 w-4" />
                    <span>{t.licenseSection.payOnline} — {LICENSE_PRICE_DISPLAY}</span>
                  </motion.button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
};
