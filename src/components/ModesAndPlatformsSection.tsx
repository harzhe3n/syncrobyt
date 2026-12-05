import React, { useState } from 'react';
import { Cpu, Download, Layers, Monitor, Music2 } from 'lucide-react';
import { motion } from 'motion/react';
import {
  LICENSE_PRICE_DISPLAY,
  LYRIC_STYLES,
  OsPlatform,
  StyleCategoryId,
} from '../utils/lyricsEngine';
import { SyncroBytAccount } from '../utils/accountStore';
import { useUi } from '../utils/i18n';
import { WINDOWS_INSTALLER_DOWNLOAD_URL } from '../utils/downloads';
import { ModeIconSvg } from './SvgIcons';
import { CardSnowCapSvg, SantaHatSvg } from './ChristmasDecor';

interface ModesAndPlatformsSectionProps {
  currentUser: SyncroBytAccount | null;
  onOpenCheckout: (os: OsPlatform) => void;
}

const CATEGORY_KEYS: StyleCategoryId[] = ['kinetic', 'scenes', 'phone', 'classic'];

export const ModesAndPlatformsSection: React.FC<ModesAndPlatformsSectionProps> = ({
  currentUser,
  onOpenCheckout,
}) => {
  const { t, christmas } = useUi();
  const [filter, setFilter] = useState<'all' | StyleCategoryId>('all');

  const visibleStyles =
    filter === 'all'
      ? LYRIC_STYLES
      : LYRIC_STYLES.filter((s) => s.category === filter);

  const activePillCls = christmas
    ? 'bg-[#E11D48] text-white shadow-[0_0_14px_rgba(225,29,72,0.45)]'
    : 'bg-[#8B5CF6] text-white shadow-[0_0_14px_rgba(139,92,246,0.45)]';

  const eyebrowCls = christmas
    ? 'text-[#E11D48] dark:text-[#FF7A90]'
    : 'text-[#7C3AED] dark:text-[#C084FC]';

  const highlightIcons = [Layers, Music2, Cpu];

  return (
    <div className="bg-[#FAFAFC] dark:bg-[#090608] text-zinc-950 dark:text-white transition-colors duration-300">
      {/* SECTION 1: ALL 19 SYNCROBYT STYLES (Non-selectable cards, zero descriptions) */}
      <section
        id="styles"
        className="mx-auto max-w-[1140px] px-4 sm:px-8 py-16 sm:py-24 border-t border-black/10 dark:border-white/10"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-8">
          <div>
            <p className={`text-xs font-semibold mb-2 ${eyebrowCls}`}>
              {t.stylesSection.eyebrow}
            </p>
            <h2
              className="text-3xl sm:text-4xl font-extrabold tracking-[-0.035em] leading-[1.1] text-zinc-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              {t.stylesSection.heading}
            </h2>
          </div>

          {/* Category Filter Pills */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-black/10 dark:border-white/12 bg-white dark:bg-white/[0.04] p-1 self-start sm:self-auto">
            {(['all', ...CATEGORY_KEYS] as const).map((cat) => {
              const active = filter === cat;
              const label =
                cat === 'all' ? t.stylesSection.allFilter : t.stylesSection.categories[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-white'
                      : 'text-zinc-600 dark:text-white/60 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="styles-filter-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className={`absolute inset-0 -z-10 rounded-full ${activePillCls}`}
                    />
                  )}
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Visual Showcase Grid of All 19 Real Styles (No selection, no descriptions) */}
        <div
          data-testid="styles-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {visibleStyles.map((style) => (
            <div
              key={style.id}
              data-testid={`style-card-${style.id}`}
              className="group relative rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0F0B0E] overflow-hidden shadow-sm dark:shadow-none select-none"
            >
              {/* Real GPU Style Preview Image */}
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#09080D]">
                <img
                  src={style.image}
                  alt={style.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                {style.badge && (
                  <span
                    className={`absolute top-2.5 end-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md ${
                      style.badge === 'holiday'
                        ? 'bg-[#E11D48]/90 text-white shadow-[0_0_12px_rgba(225,29,72,0.5)]'
                        : 'bg-black/65 text-white border border-white/15'
                    }`}
                  >
                    {style.badge === 'holiday'
                      ? t.stylesSection.holidayTag
                      : t.stylesSection.newTag}
                  </span>
                )}
              </div>

              {/* Clean Minimal Card Footer: Emblem + Style Name Only (Zero Descriptions) */}
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/8 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04]"
                    style={{ color: style.accent }}
                  >
                    <ModeIconSvg mode={style.id} className="h-4 w-4" />
                  </span>
                  <h3 className="truncate text-sm sm:text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                    {style.name}
                  </h3>
                </div>

                <span className="shrink-0 rounded-full border border-black/8 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold text-zinc-500 dark:text-white/50">
                  {t.stylesSection.categories[style.category]}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Ultra-Concise 3-Column Feature Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {t.stylesSection.highlights.map((item, idx) => {
            const Icon = highlightIcons[idx];
            return (
              <div
                key={idx}
                className="flex items-center gap-3.5 rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0F0B0E] px-5 py-4"
              >
                <div
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                    christmas
                      ? 'border-[#E11D48]/25 bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FF7A90]'
                      : 'border-[#8B5CF6]/25 bg-[#8B5CF6]/10 text-[#7C3AED] dark:text-[#C084FC]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-zinc-950 dark:text-white">{item.title}</p>
                  <p className="text-xs text-zinc-500 dark:text-white/50 truncate">{item.meta}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: CENTERED LIFETIME LICENSE CARD */}
      <section
        id="license"
        className="mx-auto max-w-[1140px] px-4 sm:px-8 py-16 sm:py-24 border-t border-black/10 dark:border-white/10"
      >
        <div className="relative mx-auto max-w-[680px]">
          {christmas && <CardSnowCapSvg className="pointer-events-none absolute -top-2 inset-x-10 z-20 h-4 w-[calc(100%-5rem)]" />}

          <div
            className={`relative rounded-[28px] p-[1px] bg-gradient-to-b ${
              christmas
                ? 'from-[#E11D48]/55 via-black/10 dark:via-white/15 to-black/5 dark:to-white/6 shadow-[0_20px_64px_rgba(225,29,72,0.16)]'
                : 'from-[#8B5CF6]/55 via-black/10 dark:via-white/15 to-black/5 dark:to-white/6 shadow-[0_20px_64px_rgba(139,92,246,0.16)]'
            }`}
          >
            <div className="relative rounded-[27px] bg-white dark:bg-[#0D090C] p-8 sm:p-12 text-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 -top-24 -translate-x-1/2 h-56 w-80 rounded-full blur-[100px] opacity-35"
                style={{
                  background: christmas
                    ? 'radial-gradient(circle, rgba(225,29,72,0.75) 0%, transparent 75%)'
                    : 'radial-gradient(circle, rgba(168,85,247,0.75) 0%, transparent 75%)',
                }}
              />

              <div className="relative z-10 flex flex-col items-center">
                <div className="relative mb-5">
                  <img
                    src="/SyncroByt.png"
                    alt="SyncroByt logo"
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 object-contain brightness-0 dark:invert"
                  />
                  {christmas && (
                    <SantaHatSvg className="pointer-events-none absolute -top-3 -right-2.5 h-5 w-5 rotate-6" />
                  )}
                </div>

                <p className={`text-xs font-semibold mb-1.5 ${eyebrowCls}`}>
                  {t.licenseSection.eyebrow}
                </p>

                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.035em] text-zinc-950 dark:text-white">
                  {t.licenseSection.heading}
                </h2>

                <div className="mt-5 flex items-baseline justify-center gap-2">
                  <span className="font-mono text-4xl sm:text-5xl font-bold text-zinc-950 dark:text-white tabular-nums">
                    {LICENSE_PRICE_DISPLAY}
                  </span>
                  <span className="text-sm text-zinc-500 dark:text-white/50">
                    {t.licenseSection.oneTime}
                  </span>
                </div>

                <p className="mt-2.5 text-sm text-zinc-600 dark:text-white/55">
                  {t.licenseSection.description}
                </p>

                <div className="mt-7">
                  {currentUser?.license ? (
                    <motion.a
                      href={WINDOWS_INSTALLER_DOWNLOAD_URL}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className={`inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap ${
                        christmas
                          ? 'bg-[#E11D48] hover:bg-[#BE123C] shadow-[0_0_24px_rgba(225,29,72,0.38)]'
                          : 'bg-[#8B5CF6] hover:bg-[#7C3AED] shadow-[0_0_24px_rgba(139,92,246,0.38)]'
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
                      className={`inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap ${
                        christmas
                          ? 'bg-[#E11D48] hover:bg-[#BE123C] shadow-[0_0_24px_rgba(225,29,72,0.38)]'
                          : 'bg-[#8B5CF6] hover:bg-[#7C3AED] shadow-[0_0_24px_rgba(139,92,246,0.38)]'
                      }`}
                    >
                      <Monitor className="h-4 w-4" />
                      <span>
                        {t.licenseSection.payOnline} — {LICENSE_PRICE_DISPLAY}
                      </span>
                    </motion.button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
