import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LOCALIZED_HERO_LINES } from '../utils/lyricsEngine';
import { useUi } from '../utils/i18n';
import { LotusBloomSvg, SpiderSvg, StarGlyphSvg, WebSplatSvg, WordIconSvg } from './SvgIcons';

export type HeroSceneId =
  | 'luminous-vine'
  | 'constellation'
  | 'web-slinger'
  | 'text-thread'
  | 'kinetic-drift'
  | 'lens-pulse'
  | 'code-flow';

export const HERO_SCENES: { id: HeroSceneId; label: string; accent: string }[] = [
  { id: 'luminous-vine', label: 'Luminous Vine', accent: '#6EE7FF' },
  { id: 'constellation', label: 'Constellation', accent: '#C084FC' },
  { id: 'web-slinger', label: 'Web Slinger', accent: '#F43F5E' },
  { id: 'text-thread', label: 'Text Thread', accent: '#34C759' },
  { id: 'kinetic-drift', label: 'Kinetic Drift', accent: '#A855F7' },
  { id: 'lens-pulse', label: 'Lens Pulse', accent: '#2DD4BF' },
  { id: 'code-flow', label: 'Code Flow', accent: '#60A5FA' },
];

const EASE_SILK: [number, number, number, number] = [0.16, 1, 0.3, 1];
/** The app sets these styles in Fraunces — the site uses the same face so the shapes read identically. */
const SERIF: React.CSSProperties = { fontFamily: "'Fraunces', Georgia, 'Times New Roman', serif" };

interface HeroLyricBackdropProps {
  activeScene: HeroSceneId;
}

const STARFIELD = [
  { x: 8, y: 14, s: 2, d: 0.2 },
  { x: 16, y: 38, s: 1.5, d: 1.1 },
  { x: 24, y: 78, s: 2.2, d: 0.6 },
  { x: 35, y: 12, s: 1.5, d: 1.8 },
  { x: 64, y: 14, s: 2, d: 0.5 },
  { x: 76, y: 28, s: 1.5, d: 1.4 },
  { x: 88, y: 18, s: 2.2, d: 0.9 },
  { x: 92, y: 66, s: 1.8, d: 1.6 },
  { x: 80, y: 82, s: 2, d: 0.3 },
  { x: 12, y: 64, s: 1.8, d: 1.3 },
  { x: 46, y: 88, s: 1.5, d: 0.7 },
  { x: 58, y: 86, s: 2, d: 1.9 },
];

/** Soft out-of-focus orbs, like the app's Constellation sky. */
const BOKEH = [
  { x: 9, y: 22, s: 150, o: 0.1 },
  { x: 27, y: 73, s: 190, o: 0.09 },
  { x: 47, y: 17, s: 120, o: 0.07 },
  { x: 71, y: 66, s: 210, o: 0.1 },
  { x: 88, y: 30, s: 160, o: 0.08 },
  { x: 60, y: 88, s: 140, o: 0.07 },
];

export const HeroLyricBackdrop: React.FC<HeroLyricBackdropProps> = ({ activeScene }) => {
  const { lang, theme } = useUi();
  const isDark = theme === 'dark';
  const copy = LOCALIZED_HERO_LINES[lang];
  const [beat, setBeat] = useState(0);

  // the app's word clock: roughly one word per beat
  useEffect(() => {
    setBeat(0);
    const id = window.setInterval(() => {
      setBeat((b) => (b + 1) % 12);
    }, 950);
    return () => window.clearInterval(id);
  }, [activeScene]);

  // the app types each line into its own bubble, so the current message is typed live
  const typedLine = copy.bubbles[1]?.text ?? '';
  const [chars, setChars] = useState(0);
  useEffect(() => {
    if (activeScene !== 'text-thread') return;
    setChars(0);
    const id = window.setInterval(() => {
      setChars((c) => (c >= typedLine.length ? 0 : c + 1));
    }, 55);
    return () => window.clearInterval(id);
  }, [activeScene, lang, typedLine.length]);

  return (
    <div
      data-testid="hero-overlay-showcase"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden select-none"
    >
      <div className="relative mx-auto h-full w-full max-w-[1380px]">
        <AnimatePresence mode="sync">
          {/* ═══ LUMINOUS VINE — glowing strands, 5-petal glass lotuses, words blooming on each beat ═══ */}
          {activeScene === 'luminous-vine' && (
            <motion.div
              key="scene-luminous-vine"
              initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
              transition={{ duration: 0.9, ease: EASE_SILK }}
              className="absolute inset-0"
              dir="ltr"
            >
              <svg
                viewBox="0 0 1400 760"
                className="absolute inset-0 h-full w-full"
                preserveAspectRatio="xMidYMid slice"
              >
                <defs>
                  <linearGradient id="sbVineSilk" x1="0%" y1="50%" x2="100%" y2="50%">
                    <stop offset="0%" stopColor={isDark ? '#38BDF8' : '#0284C7'} stopOpacity="0.2" />
                    <stop offset="30%" stopColor={isDark ? '#6EE7FF' : '#0EA5E9'} stopOpacity="0.8" />
                    <stop offset="70%" stopColor={isDark ? '#A78BFA' : '#7C3AED'} stopOpacity="0.82" />
                    <stop offset="100%" stopColor={isDark ? '#FFFFFF' : '#6D28D9'} stopOpacity="0.95" />
                  </linearGradient>
                </defs>

                {[-20, -13, -7, -2, 3, 9, 16, 23].map((off, idx) => (
                  <motion.path
                    key={off}
                    d={`M -20 ${648 + off * 0.12} C 280 ${598 + off * 1.05}, 560 ${708 + off * 0.8}, 880 ${644 - off * 0.75} C 1100 ${594 - off * 0.5}, 1260 ${636 + off * 0.2}, 1410 ${624 + off * 0.08}`}
                    fill="none"
                    stroke="url(#sbVineSilk)"
                    strokeOpacity={isDark ? 0.3 + (idx % 3) * 0.11 : 0.22 + (idx % 3) * 0.09}
                    strokeWidth={idx === 3 || idx === 4 ? 1.8 : 1.1}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.7, delay: idx * 0.04, ease: EASE_SILK }}
                  />
                ))}

                <motion.path
                  d="M -20 648 C 280 598, 560 708, 880 644 C 1100 594, 1260 636, 1410 624"
                  fill="none"
                  stroke={isDark ? '#6EE7FF' : '#7C3AED'}
                  strokeOpacity={isDark ? 0.22 : 0.14}
                  strokeWidth="10"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.4, ease: EASE_SILK }}
                />
                <motion.path
                  d="M -20 648 C 280 598, 560 708, 880 644 C 1100 594, 1260 636, 1410 624"
                  fill="none"
                  stroke="url(#sbVineSilk)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.4, ease: EASE_SILK }}
                />

                <motion.path
                  d="M 64 640 C 132 614, 150 438, 124 232 M 1196 626 C 1258 606, 1296 424, 1274 230 M 120 646 C 160 664, 180 700, 170 726 M 1148 632 C 1192 658, 1220 696, 1200 726"
                  fill="none"
                  stroke="url(#sbVineSilk)"
                  strokeOpacity={isDark ? 0.72 : 0.5}
                  strokeWidth="2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 0.3, duration: 1.3, ease: EASE_SILK }}
                />
              </svg>

              {/* Words ride the vine, exactly like the app: bold sans, white with a cool glow,
                  a moon/heart glyph beside two of them and glass lotus blooms at every tip */}
              {[
                { x: 13, y: 31, w: copy.vine[0], big: false, icon: -1, side: 'right' as const },
                { x: 87, y: 25, w: copy.vine[2], big: true, icon: 0, side: 'left' as const },
                { x: 14, y: 87, w: copy.vine[1], big: false, icon: -1, side: 'right' as const },
                { x: 84, y: 89, w: copy.vine[3], big: false, icon: 3, side: 'left' as const },
              ].map((node, idx) => {
                const active = beat % 4 === idx;
                return (
                  <motion.div
                    key={`${lang}-lv-${idx}`}
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + idx * 0.12, duration: 0.55, ease: EASE_SILK }}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <motion.div
                      animate={{ scale: active ? 1.07 : 1 }}
                      transition={{ duration: 0.5, ease: 'easeInOut' }}
                      className={`relative flex items-center gap-3 ${
                        node.side === 'left' ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      {/* dark halo so the vine strands never cut through the word or its icon */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-x-6 -inset-y-5 rounded-[60px]"
                        style={{
                          background:
                            'radial-gradient(ellipse at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.82) 45%, transparent 74%)',
                        }}
                      />
                      <motion.div
                        className="relative"
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ duration: 5 + idx * 0.6, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <LotusBloomSvg
                          className={`${node.big ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-10 w-10 sm:h-12 sm:w-12'} ${
                            isDark ? 'drop-shadow-[0_0_26px_rgba(110,231,255,0.9)]' : ''
                          }`}
                        />
                      </motion.div>
                      <span
                        className={`relative font-extrabold tracking-tight whitespace-nowrap ${
                          node.big ? 'text-3xl sm:text-4xl' : 'text-lg sm:text-2xl'
                        } ${
                          isDark
                            ? active
                              ? 'text-white drop-shadow-[0_0_28px_rgba(110,231,255,0.95)]'
                              : 'text-white/90 drop-shadow-[0_0_16px_rgba(110,231,255,0.5)]'
                            : 'text-zinc-900'
                        }`}
                      >
                        {node.w?.word}
                        {node.icon >= 0 && (
                          <WordIconSvg
                            index={node.icon}
                            className="ml-2 inline-block h-5 w-5 -translate-y-0.5 text-[#6EE7FF]"
                          />
                        )}
                      </span>
                    </motion.div>
                  </motion.div>
                );
              })}

              {/* smaller blooms dotting the vine, like the app's run of flowers */}
              {[
                { x: 4, y: 73, s: 'h-6 w-6' },
                { x: 26, y: 81, s: 'h-5 w-5' },
                { x: 50, y: 77, s: 'h-4 w-4' },
                { x: 72, y: 83, s: 'h-5 w-5' },
                { x: 96, y: 71, s: 'h-7 w-7' },
              ].map((b, i) => (
                <motion.div
                  key={`mini-bloom-${i}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${b.x}%`, top: `${b.y}%` }}
                  animate={{ opacity: [0.5, 0.95, 0.5], scale: [0.92, 1.08, 0.92] }}
                  transition={{ duration: 4 + i * 0.8, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <LotusBloomSvg className={`${b.s} drop-shadow-[0_0_18px_rgba(110,231,255,0.75)]`} />
                </motion.div>
              ))}

              {/* soft bokeh, the app's out-of-focus glow dust */}
              {[
                { x: 7, y: 24, s: 120, c: 'rgba(253,224,71,0.12)' },
                { x: 30, y: 70, s: 150, c: 'rgba(110,231,255,0.10)' },
                { x: 64, y: 22, s: 110, c: 'rgba(192,132,252,0.10)' },
                { x: 84, y: 66, s: 160, c: 'rgba(110,231,255,0.09)' },
              ].map((o, i) => (
                <span
                  key={`vine-bokeh-${i}`}
                  aria-hidden="true"
                  className="absolute rounded-full"
                  style={{
                    left: `${o.x}%`,
                    top: `${o.y}%`,
                    width: o.s,
                    height: o.s,
                    transform: 'translate(-50%, -50%)',
                    background: `radial-gradient(circle, ${o.c} 0%, transparent 70%)`,
                    filter: 'blur(10px)',
                  }}
                />
              ))}

              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1, rotate: 90 }}
                transition={{ delay: 0.85, duration: 0.9, ease: EASE_SILK }}
                className="hidden md:block absolute right-[1%] top-[82%] -translate-y-1/2"
              >
                <LotusBloomSvg className="h-14 w-14 drop-shadow-[0_0_28px_rgba(110,231,255,0.9)]" />
              </motion.div>

              {[10, 21, 31, 74, 83, 91].map((leftPct, i) => (
                <span
                  key={`${leftPct}-${i}`}
                  aria-hidden="true"
                  className="animate-firefly absolute h-1.5 w-1.5 rounded-full"
                  style={{
                    left: `${leftPct}%`,
                    top: `${20 + (i % 4) * 20}%`,
                    animationDelay: `${i * 0.55}s`,
                    backgroundColor: i % 2 === 0 ? '#FDE047' : '#6EE7FF',
                    boxShadow: '0 0 12px currentColor',
                  }}
                />
              ))}
            </motion.div>
          )}

          {/* ═══ CONSTELLATION — serif words, each with its own four-point star, under a living sky ═══ */}
          {activeScene === 'constellation' && (
            <motion.div
              key="scene-constellation"
              initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
              transition={{ duration: 0.9, ease: EASE_SILK }}
              className="absolute inset-0"
              dir="ltr"
            >
              {BOKEH.map((b, i) => (
                <span
                  key={`bokeh-${i}`}
                  aria-hidden="true"
                  className="absolute rounded-full"
                  style={{
                    left: `${b.x}%`,
                    top: `${b.y}%`,
                    width: b.s,
                    height: b.s,
                    opacity: b.o,
                    transform: 'translate(-50%, -50%)',
                    background: 'radial-gradient(circle, #C084FC 0%, rgba(124,58,237,0.4) 45%, transparent 72%)',
                    filter: 'blur(6px)',
                  }}
                />
              ))}

              {STARFIELD.map((st, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="animate-twinkle absolute rounded-full"
                  style={{
                    left: `${st.x}%`,
                    top: `${st.y}%`,
                    width: `${st.s * 2}px`,
                    height: `${st.s * 2}px`,
                    animationDelay: `${st.d}s`,
                    backgroundColor: isDark ? '#E9D5FF' : '#7C3AED',
                    opacity: isDark ? 0.6 : 0.35,
                  }}
                />
              ))}

              {/* the constellation lines the app draws between stars */}
              <svg viewBox="0 0 1200 700" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
                <motion.path
                  d="M 108 210 L 204 308 L 96 406 M 1068 210 L 972 308 L 1080 406"
                  fill="none"
                  stroke={isDark ? 'rgba(216,180,254,0.4)' : 'rgba(124,58,237,0.25)'}
                  strokeWidth="1.2"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.6, ease: EASE_SILK }}
                />
              </svg>

              {/* words + their stars, set in the app's Fraunces serif */}
              {[
                { x: 9, y: 30, w: copy.stars[0], big: false },
                { x: 17, y: 44, w: copy.stars[1], big: false },
                { x: 8, y: 58, w: copy.stars[2], big: false },
                { x: 89, y: 30, w: copy.stars[3], big: true },
                { x: 81, y: 44, w: copy.stars[4], big: false },
                { x: 90, y: 58, w: copy.stars[5], big: false },
              ].map((s, idx) => {
                const active = beat % 6 === idx;
                return (
                  <motion.div
                    key={`${lang}-star-${idx}`}
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2 + idx * 0.08, duration: 0.5, ease: EASE_SILK }}
                    style={{ left: `${s.x}%`, top: `${s.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <motion.div
                      animate={{ opacity: active ? 1 : 0.68, scale: active ? 1.07 : 1 }}
                      transition={{ duration: 0.45, ease: 'easeInOut' }}
                      className="flex flex-col items-center"
                    >
                      <span
                        className={`whitespace-nowrap ${s.big ? 'text-2xl sm:text-4xl' : 'text-base sm:text-2xl'} ${
                          isDark ? 'text-white' : 'text-zinc-900'
                        }`}
                        style={{ ...SERIF, fontWeight: 600 }}
                      >
                        {s.w?.word}
                      </span>
                      <span className="animate-twinkle mt-1" style={{ animationDelay: `${idx * 0.4}s` }}>
                        <StarGlyphSvg
                          className={`${s.big ? 'h-9 w-9' : 'h-6 w-6'} ${
                            isDark ? 'text-white drop-shadow-[0_0_18px_rgba(216,180,254,0.95)]' : 'text-[#7C3AED]'
                          }`}
                        />
                      </span>
                    </motion.div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}

          {/* ═══ WEB SLINGER — the word arrives on a web and splats into place ═══ */}
          {activeScene === 'web-slinger' && (
            <motion.div
              key="scene-web-slinger"
              initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
              transition={{ duration: 0.9, ease: EASE_SILK }}
              className="absolute inset-0"
              dir="ltr"
            >
              <motion.div
                initial={{ y: -90, opacity: 0 }}
                animate={{ y: [0, 7, 0], rotate: [-2.5, 2.5, -2.5], opacity: 1 }}
                transition={{
                  opacity: { duration: 0.6 },
                  y: { duration: 4.6, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="absolute right-[10%] sm:right-[13%] top-0 flex flex-col items-center origin-top"
              >
                <div className="h-20 sm:h-28 w-[1.5px] bg-gradient-to-b from-white/55 to-[#F43F5E]/80" />
                <SpiderSvg className="h-16 w-16 sm:h-20 sm:w-20 -mt-5 text-[#F43F5E] drop-shadow-[0_0_24px_rgba(244,63,94,0.65)]" />
              </motion.div>

              {[
                { x: 11, y: 30, rot: -6, w: copy.kinetic[0] },
                { x: 10, y: 58, rot: 5, w: copy.kinetic[1] },
                { x: 89, y: 58, rot: -5, w: copy.kinetic[2] },
              ].map((item, idx) => (
                <motion.div
                  key={`${lang}-ws-${idx}`}
                  initial={{ opacity: 0, scale: 1.3, rotate: item.rot - 4 }}
                  animate={{ opacity: isDark ? 0.88 : 0.82, scale: 1, rotate: item.rot }}
                  transition={{ delay: 0.18 + idx * 0.16, type: 'spring', stiffness: 260, damping: 22 }}
                  style={{ left: `${item.x}%`, top: `${item.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                >
                  <WebSplatSvg
                    className={`absolute h-32 w-32 sm:h-40 sm:w-40 ${isDark ? 'text-[#FDE6D0]/35' : 'text-[#F43F5E]/25'}`}
                  />
                  <span
                    className={`relative z-10 text-xl sm:text-3xl font-black tracking-tight ${
                      isDark ? 'text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.9)]' : 'text-zinc-900'
                    }`}
                  >
                    {item.w?.word}
                  </span>
                </motion.div>
              ))}
            </motion.div>
          )}

          {/* ═══ TEXT THREAD — the app's iMessage: "Today 00:11", white bubbles, black text ═══ */}
          {activeScene === 'text-thread' && (
            <motion.div
              key="scene-text-thread"
              initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
              transition={{ duration: 0.9, ease: EASE_SILK }}
              className="absolute inset-0"
              dir="ltr"
            >
              <div className="hidden md:flex absolute left-[4%] top-[24%] flex-col items-start gap-2.5 w-[340px] lg:w-[430px]">
                <div className={`mb-1 self-center text-[12px] font-medium ${isDark ? 'text-white/45' : 'text-zinc-500'}`}>
                  Today 00:11
                </div>

                {/* the line before */}
                <motion.div
                  initial={{ opacity: 0, y: 14, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 0.2, duration: 0.5, ease: EASE_SILK }}
                  className={`max-w-full rounded-[26px] rounded-bl-[8px] px-5 py-3 text-[18px] font-medium leading-snug shadow-[0_10px_30px_rgba(0,0,0,0.45)] ${
                    isDark ? 'bg-[#F2F2F7] text-[#0B0B0F]' : 'bg-white text-zinc-900 border border-black/10'
                  }`}
                >
                  {copy.bubbles[0]?.text}
                </motion.div>

                {/* the line being typed, exactly how the app types each line into its own bubble */}
                <motion.div
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 0.34, duration: 0.5, ease: EASE_SILK }}
                  className={`max-w-full rounded-[26px] rounded-bl-[8px] px-5 py-3 text-[18px] font-medium leading-snug shadow-[0_12px_34px_rgba(0,0,0,0.5)] ${
                    isDark ? 'bg-[#F2F2F7] text-[#0B0B0F]' : 'bg-white text-zinc-900 border border-black/10'
                  }`}
                >
                  {typedLine.slice(0, chars)}
                  <span className="animate-cursor-blink ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.18em] rounded-full bg-[#0B0B0F]" />
                </motion.div>
              </div>
            </motion.div>
          )}

          {/* ═══ KINETIC DRIFT — serif words stacked in depth; the sung word turns white ═══ */}
          {activeScene === 'kinetic-drift' && (
            <motion.div
              key="scene-kinetic-drift"
              initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
              transition={{ duration: 0.9, ease: EASE_SILK }}
              className="absolute inset-0 flex items-center justify-start px-6 sm:px-16"
              dir="ltr"
            >
              <motion.div
                animate={{ rotate: [-2.4, -0.8, -2.4], y: [0, -7, 0] }}
                transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
                className="flex flex-col items-start gap-1 sm:gap-2"
                style={{ transform: 'perspective(900px) rotateY(11deg)' }}
              >
                {copy.kinetic.map((k, idx) => {
                  const active = beat % Math.max(1, copy.kinetic.length) === idx;
                  return (
                    <motion.span
                      key={`${lang}-kd-${idx}`}
                      initial={{ opacity: 0, x: -22, filter: 'blur(7px)' }}
                      animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                      transition={{ delay: 0.12 + idx * 0.1, duration: 0.5, ease: EASE_SILK }}
                      style={{ marginLeft: idx % 2 === 0 ? 0 : `${idx * 10}px` }}
                      className="inline-block"
                    >
                      <motion.span
                        animate={{ opacity: active ? 1 : 0.5, y: active ? 0 : 2 }}
                        transition={{ duration: 0.4, ease: 'easeInOut' }}
                        className={`inline-block whitespace-nowrap text-3xl sm:text-5xl lg:text-[3.6rem] leading-[1.05] ${
                          active
                            ? 'text-white drop-shadow-[0_0_28px_rgba(255,255,255,0.45)]'
                            : isDark
                              ? 'text-[#A855F7]'
                              : 'text-[#7C3AED]/70'
                        }`}
                        style={{ ...SERIF, fontWeight: 600 }}
                      >
                        {k.word}
                      </motion.span>
                    </motion.span>
                  );
                })}
              </motion.div>
            </motion.div>
          )}

          {/* ═══ LENS PULSE — the app's optical stack: small word, huge word, boxed word ═══ */}
          {activeScene === 'lens-pulse' && (
            <motion.div
              key="scene-lens-pulse"
              initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
              transition={{ duration: 0.9, ease: EASE_SILK }}
              className="absolute inset-0 flex items-center justify-end px-6 sm:px-16"
              dir="ltr"
            >
              <div className="hidden sm:flex flex-col items-center gap-1.5">
                <span
                  className={`text-xl sm:text-3xl ${isDark ? 'text-[#C084FC]/85' : 'text-[#7C3AED]/80'}`}
                  style={{ ...SERIF, fontWeight: 600 }}
                >
                  {copy.lens[0]}
                </span>

                <motion.span
                  animate={{ scale: [1, 1.045, 1] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                  className={`text-5xl sm:text-7xl lg:text-[5.4rem] leading-none ${
                    isDark
                      ? 'text-[#E9D5FF] drop-shadow-[0_0_40px_rgba(192,132,252,0.55)]'
                      : 'text-[#6D28D9]'
                  }`}
                  style={{ ...SERIF, fontWeight: 700 }}
                >
                  {copy.lens[1]}
                </motion.span>

                <span
                  className={`mt-1 inline-block rounded-[6px] px-3 py-0.5 text-xl sm:text-3xl text-white ${
                    isDark ? 'bg-[#7C3AED]' : 'bg-[#7C3AED]'
                  } shadow-[0_0_28px_rgba(124,58,237,0.5)]`}
                  style={{ ...SERIF, fontWeight: 700 }}
                >
                  {copy.lens[2]}
                </span>
              </div>

              {/* the faint optical ring that gives the lens its refraction */}
              <div
                aria-hidden="true"
                className={`absolute right-[2%] top-1/2 hidden h-[300px] w-[300px] -translate-y-1/2 rounded-full border md:block ${
                  isDark ? 'border-white/10' : 'border-black/10'
                }`}
              />
            </motion.div>
          )}

          {/* ═══ CODE FLOW — the song typed as code, with line numbers and a live caret ═══ */}
          {activeScene === 'code-flow' && (
            <motion.div
              key="scene-code-flow"
              initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
              transition={{ duration: 0.9, ease: EASE_SILK }}
              className="absolute inset-0 flex items-end justify-end px-6 sm:px-14 pb-20"
              dir="ltr"
            >
              <div
                className="hidden sm:block font-mono text-[13px] sm:text-[15px] leading-[2] w-[340px] lg:w-[420px]"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                {copy.code.map((line, i) => {
                  const active = i === copy.code.length - 1;
                  return (
                    <div
                      key={`${lang}-code-${i}`}
                      className={`flex items-baseline gap-3 rounded-[4px] px-2 ${
                        active ? 'bg-[#F43F5E]/12 border-l-2 border-[#F43F5E]' : ''
                      }`}
                    >
                      <span className={`w-4 text-right ${isDark ? 'text-white/22' : 'text-zinc-400'}`}>
                        {line.no}
                      </span>
                      <span className="whitespace-nowrap">
                        {line.kw && <span className="font-semibold text-[#F43F5E]">{line.kw}</span>}
                        <span className={isDark ? 'text-[#C7D2FE]' : 'text-[#3730A3]'}>{line.text}</span>
                        {line.sym && <span className={isDark ? 'text-white/45' : 'text-zinc-500'}>{line.sym}</span>}
                        {active && (
                          <span className="animate-cursor-blink ml-1 inline-block h-[1.05em] w-[0.55em] translate-y-[0.18em] bg-[#F43F5E]" />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
