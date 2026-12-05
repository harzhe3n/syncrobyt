import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LOCALIZED_HERO_APP_LYRICS } from '../utils/lyricsEngine';
import { useUi } from '../utils/i18n';

/**
 * Calm, app-faithful lyric preview matching SyncroByt's real desktop GPU renderers:
 * - In Christmas theme: `Christmas Glow` calligraphic write-on with glowing pen-tip orb
 *   alternating cleanly with `Soft Focus` word-by-word sweep + blurred next line.
 * - In standard theme: `Soft Focus` word-by-word luminous sweep + Gaussian-blurred next line.
 */
export const HeroAppLyricShowcase: React.FC = () => {
  const { lang, theme, christmas } = useUi();
  const isDark = theme === 'dark';
  const pack = LOCALIZED_HERO_APP_LYRICS[lang];

  // Progress clock at ~30fps matching SyncroByt's Balanced GPU frame pacer
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setTick(0);
    const id = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 50);
    return () => window.clearInterval(id);
  }, [lang, christmas]);

  // 4.2s per cycle (84 ticks of 50ms)
  const CYCLE_TICKS = 84;
  const cycleIndex = Math.floor(tick / CYCLE_TICKS);
  const localT = (tick % CYCLE_TICKS) / CYCLE_TICKS; // 0..1

  const showChristmasScript = christmas && cycleIndex % 2 === 0;
  const scriptPhrase =
    pack.christmasScript[Math.floor(cycleIndex / 2) % pack.christmasScript.length];
  const softLine =
    pack.softFocusLines[cycleIndex % pack.softFocusLines.length];

  // Smooth calligraphic reveal percentage (0 -> 100 over first 70% of cycle)
  const revealPct = Math.min(100, Math.max(0, (localT / 0.7) * 100));
  const showPenOrb = revealPct > 3 && revealPct < 98;

  // Soft Focus word sweep progress across words
  const words = softLine.words;
  const wordPos = Math.min(words.length, (localT / 0.85) * words.length);

  return (
    <div
      data-testid="hero-app-animation"
      className={`relative mx-auto w-full max-w-[680px] rounded-2xl border px-5 sm:px-8 py-5 sm:py-6 overflow-hidden transition-colors duration-300 ${
        isDark
          ? christmas
            ? 'border-[#FF7A90]/20 bg-[#120A0E]/80 shadow-[0_12px_40px_rgba(200,30,62,0.16)]'
            : 'border-white/10 bg-[#0A090F]/80 shadow-[0_12px_40px_rgba(124,58,237,0.14)]'
          : christmas
            ? 'border-[#E11D48]/18 bg-white/85 shadow-[0_10px_30px_rgba(225,29,72,0.08)]'
            : 'border-black/10 bg-white/85 shadow-[0_10px_30px_rgba(124,58,237,0.08)]'
      } backdrop-blur-md`}
    >
      {/* Subtle single radial glow behind lyrics — calm like the app */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-65"
        style={{
          background: christmas
            ? 'radial-gradient(ellipse 55% 65% at 50% 48%, rgba(225,29,72,0.16) 0%, transparent 75%)'
            : 'radial-gradient(ellipse 55% 65% at 50% 48%, rgba(139,92,246,0.16) 0%, transparent 75%)',
        }}
      />

      {/* Minimal top status row */}
      <div className="relative z-10 mb-3 flex items-center justify-between text-[11px] font-medium">
        <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-white/50">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              showChristmasScript ? 'bg-[#FF4567]' : christmas ? 'bg-[#FFD88A]' : 'bg-[#A855F7]'
            }`}
          />
          <span>{showChristmasScript ? 'Christmas Glow' : 'Soft Focus'}</span>
        </span>
        <span className="font-mono text-[10px] text-zinc-400 dark:text-white/35">
          SyncroByt · Live
        </span>
      </div>

      {/* Focused app-authentic lyric render canvas */}
      <div className="relative z-10 min-h-[78px] sm:min-h-[88px] flex flex-col items-center justify-center text-center">
        <AnimatePresence mode="wait">
          {showChristmasScript ? (
            <motion.div
              key={`xmas-${lang}-${scriptPhrase}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="relative inline-block"
              dir="ltr"
            >
              {/* Faint guide placeholder keeps layout rock-steady */}
              <span
                aria-hidden="true"
                className="block select-none opacity-0 text-4xl sm:text-5xl leading-tight px-2"
                style={{
                  fontFamily:
                    lang === 'en'
                      ? "'Water Brush', cursive"
                      : "'Vazirmatn', 'Noto Sans Arabic', sans-serif",
                  fontWeight: lang === 'en' ? 400 : 700,
                }}
              >
                {scriptPhrase}
              </span>

              {/* Progressive feathered calligraphic reveal (matches christmas_glow.rs) */}
              <span
                className={`absolute inset-0 block text-4xl sm:text-5xl leading-tight px-2 ${
                  isDark ? 'text-white' : 'text-[#9F1239]'
                }`}
                style={{
                  fontFamily:
                    lang === 'en'
                      ? "'Water Brush', cursive"
                      : "'Vazirmatn', 'Noto Sans Arabic', sans-serif",
                  fontWeight: lang === 'en' ? 400 : 700,
                  textShadow: isDark
                    ? '0 0 18px rgba(255,216,223,0.65), 0 0 36px rgba(225,29,72,0.45)'
                    : '0 0 16px rgba(225,29,72,0.22)',
                  clipPath: `inset(-20% ${Math.max(0, 100 - revealPct)}% -20% 0%)`,
                }}
              >
                {scriptPhrase}
              </span>

              {/* Luminous pen-tip orb gliding smoothly along the stroke */}
              {showPenOrb && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full"
                  style={{
                    left: `${revealPct}%`,
                    background: isDark
                      ? 'radial-gradient(circle, #FFFFFF 0%, rgba(255,216,223,0.85) 35%, rgba(225,29,72,0) 75%)'
                      : 'radial-gradient(circle, #E11D48 0%, rgba(255,122,144,0.5) 45%, transparent 75%)',
                    boxShadow: isDark
                      ? '0 0 22px 6px rgba(255,220,228,0.75)'
                      : '0 0 14px 3px rgba(225,29,72,0.45)',
                  }}
                />
              )}
            </motion.div>
          ) : (
            <motion.div
              key={`soft-${lang}-${cycleIndex % pack.softFocusLines.length}`}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center gap-1.5"
            >
              {/* Current line: silky word-by-word luminous sweep (matches soft_focus.rs) */}
              <p className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xl sm:text-2xl font-bold tracking-tight">
                {words.map((word, idx) => {
                  const p = Math.min(1, Math.max(0, wordPos - idx));
                  const singing = p > 0 && p < 1;
                  const lit = p >= 0.85;
                  return (
                    <span
                      key={`${word}-${idx}`}
                      className="inline-block transition-all duration-150"
                      style={{
                        color: isDark
                          ? lit || singing
                            ? '#FFFFFF'
                            : 'rgba(255,255,255,0.34)'
                          : lit || singing
                            ? '#09090B'
                            : 'rgba(9,9,11,0.32)',
                        transform: singing ? 'translateY(-1.5px)' : 'translateY(0)',
                        textShadow: singing
                          ? christmas
                            ? '0 0 20px rgba(255,122,144,0.85)'
                            : '0 0 20px rgba(192,132,252,0.85)'
                          : 'none',
                      }}
                    >
                      {word}
                    </span>
                  );
                })}
              </p>

              {/* Signature Soft Focus Gaussian-blurred upcoming line */}
              <p
                aria-hidden="true"
                className="text-sm sm:text-base font-medium text-zinc-500/70 dark:text-white/45 blur-[2.2px] select-none"
              >
                {softLine.next}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
