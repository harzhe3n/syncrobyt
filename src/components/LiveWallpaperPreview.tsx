import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
} from 'motion/react';
import {
  MusicSource,
  TrackData,
  WALLPAPER_MODES,
  WallpaperModeId,
  getActiveLyricState,
  getWordSweepProgress,
} from '../utils/lyricsEngine';
import { useUi } from '../utils/i18n';
import {
  LotusBloomSvg,
  PixelRunnerSvg,
  SpiderSvg,
  StarGlyphSvg,
  WebSplatSvg,
  WordIconSvg,
} from './SvgIcons';

interface LiveWallpaperPreviewProps {
  activeMode: WallpaperModeId;
  onSelectMode: (mode: WallpaperModeId) => void;
  activeSource: MusicSource;
  onSelectSource: (source: MusicSource) => void;
  currentTrack: TrackData;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const LiveWallpaperPreview: React.FC<LiveWallpaperPreviewProps> = ({
  activeMode,
  onSelectMode,
  activeSource,
  onSelectSource,
  currentTrack,
}) => {
  const { t } = useUi();
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(1800);

  useEffect(() => {
    let rafId = 0;
    const startTimestamp = performance.now() - 1800;

    const step = (now: number) => {
      const elapsed = (now - startTimestamp) % currentTrack.durationMs;
      setCurrentTimeMs(elapsed);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentTrack.id, currentTrack.durationMs]);

  const lyricState = getActiveLyricState(currentTrack.lyrics, currentTimeMs);
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const spotlightBackground = useMotionTemplate`radial-gradient(500px circle at ${pointerX}% ${pointerY}%, rgba(168,85,247,0.18), transparent 70%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointerX.set(((e.clientX - rect.left) / rect.width) * 100);
    pointerY.set(((e.clientY - rect.top) / rect.height) * 100);
  };

  const currentLineKey = `${activeSource}-${lyricState.currentLine?.id ?? 'none'}`;
  const words = lyricState.currentLine?.words ?? [];
  const activeWordIdx = lyricState.activeWordIndex;
  const activeModeObj = WALLPAPER_MODES.find((m) => m.id === activeMode) ?? WALLPAPER_MODES[0];

  const isKinetic = activeMode === 'kinetic-drift' || activeMode === 'kinetic-icons';
  const isLens = activeMode === 'lens-pulse' || activeMode === 'lens-icons';
  const isCode = activeMode === 'code-flow' || activeMode === 'code-flow-icons';
  const hasIcons =
    activeMode === 'kinetic-icons' ||
    activeMode === 'lens-icons' ||
    activeMode === 'code-flow-icons';

  const stageBg = (() => {
    switch (activeMode) {
      case 'luminous-vine':
        return 'radial-gradient(ellipse 75% 58% at 50% 52%, rgba(56,189,248,0.22) 0%, rgba(124,58,237,0.18) 44%, rgba(6,7,14,0.98) 100%)';
      case 'constellation':
        return 'radial-gradient(circle at 50% 45%, rgba(139,92,246,0.28) 0%, rgba(17,12,34,0.88) 54%, rgba(5,5,10,0.99) 100%)';
      case 'web-slinger':
        return 'radial-gradient(circle at 50% 42%, rgba(225,29,72,0.24) 0%, rgba(22,8,14,0.88) 52%, rgba(6,5,9,0.99) 100%)';
      case 'pixel-run':
        return 'radial-gradient(ellipse 68% 54% at 50% 54%, rgba(251,191,36,0.18) 0%, rgba(46,196,182,0.14) 44%, rgba(7,7,12,0.98) 100%)';
      case 'text-thread':
        return 'radial-gradient(ellipse 64% 52% at 50% 50%, rgba(52,199,89,0.16) 0%, rgba(10,12,16,0.92) 60%, rgba(5,6,9,0.99) 100%)';
      case 'lens-pulse':
      case 'lens-icons':
        return 'radial-gradient(circle at 50% 50%, rgba(45,212,191,0.24) 0%, rgba(139,92,246,0.16) 45%, rgba(6,7,12,0.98) 85%)';
      case 'code-flow':
      case 'code-flow-icons':
        return 'radial-gradient(ellipse 65% 55% at 50% 50%, rgba(59,130,246,0.18) 0%, rgba(7,9,16,0.96) 78%)';
      default:
        return 'radial-gradient(ellipse 68% 55% at 50% 48%, rgba(139,92,246,0.28) 0%, rgba(12,8,20,0.5) 55%, rgba(5,5,9,0.98) 100%)';
    }
  })();

  return (
    <section
      id="preview"
      className="bg-[#FAFAFC] dark:bg-black px-4 sm:px-8 pb-20 sm:pb-28 transition-colors duration-300"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.985 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.68, ease: EASE_OUT_EXPO }}
        className="mx-auto max-w-[1140px]"
      >
        {/* Interactive Desktop Overlay Stage (dark OLED monitor canvas in both Light & Dark themes) */}
        <div
          data-testid="wallpaper-preview-monitor"
          onMouseMove={handleMouseMove}
          dir="ltr"
          className="group relative min-h-[450px] sm:min-h-[540px] w-full rounded-[28px] border border-black/15 dark:border-white/12 bg-[#07060B] text-white overflow-hidden flex flex-col justify-between shadow-[0_24px_90px_rgba(124,58,237,0.16)] dark:shadow-[0_30px_110px_rgba(124,58,237,0.18)]"
        >
          {/* Ambient Mode Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-all duration-700"
            style={{ background: stageBg }}
          />

          {/* Cursor Spotlight */}
          <motion.div
            aria-hidden="true"
            style={{ background: spotlightBackground }}
            className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          />

          {/* Subtle Grid for Code Flow */}
          {isCode && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-subtle-grid opacity-70" />
          )}

          {/* Top Bar Inside Stage */}
          <div className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-8 pt-5 text-xs text-white/55">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/SyncroByt.png"
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="h-3.5 w-3.5 object-contain brightness-0 invert opacity-75 shrink-0"
              />
              <span className="truncate font-medium text-white/75">
                {currentTrack.title} · {currentTrack.artist}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white/85">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: activeModeObj.accent }}
                />
                <span>{activeModeObj.name}</span>
              </span>
            </div>
          </div>

          {/* Center Live Stage for Each of the 14 Real Modes */}
          <div className="relative z-10 flex flex-1 items-center justify-center px-6 sm:px-12 py-6 overflow-hidden">
            <AnimatePresence mode="wait">
              {/* 1 & 3. KINETIC DRIFT & KINETIC ICONS */}
              {isKinetic && (
                <motion.div
                  key={`stage-${activeMode}`}
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="relative flex w-full max-w-2xl flex-col items-center justify-center"
                >
                  {hasIcons && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute opacity-[0.08] text-[#FB923C]"
                    >
                      <WordIconSvg index={activeWordIdx} className="h-56 w-56" />
                    </div>
                  )}
                  <div
                    className="relative flex flex-col items-center gap-2 sm:gap-2.5"
                    style={{ transform: 'rotate(-2.2deg) skewX(-3deg)' }}
                  >
                    {words.slice(Math.max(0, activeWordIdx - 2), activeWordIdx + 1).map((w, localIdx, arr) => {
                      const isCurrent = localIdx === arr.length - 1;
                      const globalIdx = Math.max(0, activeWordIdx - 2) + localIdx;
                      return (
                        <motion.div
                          key={`${currentLineKey}-${globalIdx}`}
                          initial={{ opacity: 0, y: 18, scale: 1.18 }}
                          animate={{ opacity: isCurrent ? 1 : 0.6, y: 0, scale: 1 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                          style={{
                            transform: `translateX(${((globalIdx % 3) - 1) * 28}px)`,
                          }}
                          className="flex items-center gap-3"
                        >
                          <span
                            className={`font-black tracking-tight transition-all ${
                              isCurrent
                                ? 'rounded-xl bg-[#8B5CF6] px-4 py-1 text-3xl sm:text-5xl text-white shadow-[0_0_32px_rgba(139,92,246,0.55)]'
                                : 'text-2xl sm:text-4xl text-white/75'
                            }`}
                          >
                            {w}
                          </span>
                          {hasIcons && (
                            <span className="text-[#FB923C] drop-shadow-[0_0_12px_rgba(251,146,60,0.65)]">
                              <WordIconSvg index={globalIdx} className="h-6 w-6 sm:h-8 sm:w-8" />
                            </span>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* 2 & 4. LENS PULSE & LENS ICONS */}
              {isLens && (
                <motion.div
                  key={`stage-${activeMode}`}
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="relative flex flex-col items-center justify-center gap-2"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute h-64 w-64 sm:h-72 sm:w-72 rounded-full border border-[#2DD4BF]/30 bg-[#2DD4BF]/[0.05] shadow-[0_0_70px_rgba(45,212,191,0.18)]"
                  />
                  {(() => {
                    const start = Math.max(0, activeWordIdx - 2);
                    const slice = words.slice(start, activeWordIdx + 1);
                    return slice.map((w, i) => {
                      const isTop = slice.length === 3 && i === 0;
                      const isMid = (slice.length === 3 && i === 1) || (slice.length === 2 && i === 0) || slice.length === 1;
                      const isBottom = slice.length >= 2 && i === slice.length - 1;
                      return (
                        <motion.div
                          key={`${currentLineKey}-lens-${start + i}`}
                          layout
                          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                          className="relative z-10 flex items-center gap-3"
                        >
                          {hasIcons && (start + i) % 2 === 1 && (
                            <span className="text-[#C084FC]">
                              <WordIconSvg index={start + i} className="h-6 w-6" />
                            </span>
                          )}
                          <span
                            className={`font-black tracking-tight transition-all ${
                              isMid
                                ? 'text-4xl sm:text-6xl text-white drop-shadow-[0_0_28px_rgba(45,212,191,0.55)]'
                                : isBottom
                                  ? 'rounded-xl bg-[#8B5CF6] px-4 py-1 text-xl sm:text-2xl text-white scale-y-90'
                                  : isTop
                                    ? 'text-xl sm:text-2xl text-white/45 scale-y-75'
                                    : 'text-2xl text-white/75'
                            }`}
                          >
                            {w}
                          </span>
                          {hasIcons && (start + i) % 2 === 0 && (
                            <span className="text-[#5EEAD4]">
                              <WordIconSvg index={start + i} className="h-6 w-6" />
                            </span>
                          )}
                        </motion.div>
                      );
                    });
                  })()}
                </motion.div>
              )}

              {/* 5 & 6. CODE FLOW & CODE FLOW ICONS */}
              {isCode && (
                <motion.div
                  key={`stage-${activeMode}`}
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="w-full max-w-2xl font-mono"
                  style={{ transform: 'rotate(-1.8deg) skewX(-2.5deg)' }}
                >
                  <div className="space-y-2.5 text-sm sm:text-lg">
                    <div className="flex items-center gap-4 px-4 opacity-35 blur-[0.7px]">
                      <span className="w-6 text-right text-white/40">14</span>
                      <span className="italic text-[#7D88A8]">
                        // {(lyricState.previousLine?.text ?? 'syncrobyt.session').toLowerCase()}
                      </span>
                    </div>
                    <div className="relative flex items-center justify-between gap-4 rounded-xl border-l-4 border-[#F43F5E] bg-[#F43F5E]/10 px-4 py-3">
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="w-6 text-right text-white/60 shrink-0">15</span>
                        <span className="truncate text-lg sm:text-2xl font-semibold text-[#93C5FD] drop-shadow-[0_0_16px_rgba(147,197,253,0.45)]">
                          {(() => {
                            const statement = words
                              .slice(0, activeWordIdx + 1)
                              .map((w) => w.toLowerCase())
                              .join('.');
                            return statement || 'syncrobyt';
                          })()}
                          <span className="inline-block ml-1 h-5 sm:h-6 w-2.5 align-middle bg-[#F43F5E] animate-cursor-blink" />
                        </span>
                      </div>
                      {hasIcons && (
                        <span className="text-[#34D399] shrink-0 drop-shadow-[0_0_14px_rgba(52,211,153,0.7)]">
                          <WordIconSvg index={activeWordIdx} className="h-7 w-7" />
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 7. LUMINOUS VINE (Matches Real SyncroByt Multi-Strand Silk Vine & 5-Petal Glass Lotus Blooms) */}
              {activeMode === 'luminous-vine' && (
                <motion.div
                  key="stage-luminous-vine"
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
                  className="relative h-64 sm:h-72 w-full max-w-4xl"
                >
                  <svg viewBox="0 0 900 320" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="stageVineG" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
                        <stop offset="30%" stopColor="#6EE7FF" stopOpacity="0.88" />
                        <stop offset="72%" stopColor="#A78BFA" stopOpacity="0.88" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.98" />
                      </linearGradient>
                    </defs>
                    {[-18, -11, -5, 5, 12, 19].map((off, i) => (
                      <path
                        key={off}
                        d={`M 12 ${165 + off * 0.1} C 190 ${210 + off}, 340 ${120 + off * 0.8}, 520 ${168 - off * 0.8} C 680 ${210 - off * 0.6}, 780 ${136 + off * 0.2}, 872 158`}
                        fill="none"
                        stroke="url(#stageVineG)"
                        strokeOpacity={0.28 + (i % 3) * 0.1}
                        strokeWidth={i === 2 || i === 3 ? 1.5 : 1}
                      />
                    ))}
                    <path
                      d="M 12 165 C 190 210, 340 120, 520 168 C 680 210, 780 136, 872 158"
                      fill="none"
                      stroke="#6EE7FF"
                      strokeOpacity="0.22"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 12 165 C 190 210, 340 120, 520 168 C 680 210, 780 136, 872 158"
                      fill="none"
                      stroke="url(#stageVineG)"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </svg>

                  {words.slice(0, 5).map((w, idx) => {
                    const up = idx % 2 === 0;
                    const leftPct = 15 + idx * 17;
                    const lit = idx <= activeWordIdx;
                    const active = idx === activeWordIdx;
                    return (
                      <motion.div
                        key={`${currentLineKey}-vine-${idx}`}
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: lit ? 1 : 0.22, scale: active ? 1.15 : 0.96 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                        style={{ left: `${leftPct}%`, top: up ? '24%' : '77%' }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2"
                      >
                        <LotusBloomSvg
                          className={`${active ? 'h-10 w-10' : 'h-8 w-8'} ${
                            active
                              ? 'drop-shadow-[0_0_22px_rgba(110,231,255,0.9)]'
                              : 'opacity-80'
                          }`}
                        />
                        <span
                          className={`font-bold tracking-tight whitespace-nowrap ${
                            active
                              ? 'text-xl sm:text-2xl text-white drop-shadow-[0_0_18px_rgba(110,231,255,0.85)]'
                              : 'text-sm sm:text-base text-[#DDD6FE]/80'
                          }`}
                        >
                          {w}
                        </span>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}

              {/* 8. WEB SLINGER */}
              {activeMode === 'web-slinger' && (
                <motion.div
                  key="stage-web-slinger"
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="relative flex h-64 sm:h-72 w-full max-w-3xl items-center justify-center"
                >
                  <motion.div
                    animate={{ y: [0, 6, 0] }}
                    transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute top-2 text-[#F43F5E] drop-shadow-[0_0_20px_rgba(244,63,94,0.65)]"
                  >
                    <SpiderSvg className="h-14 w-14" />
                  </motion.div>

                  <div className="mt-14 flex flex-wrap items-center justify-center gap-5 sm:gap-7">
                    {words.slice(0, activeWordIdx + 1).map((w, idx) => (
                      <motion.div
                        key={`${currentLineKey}-web-${idx}`}
                        initial={{ opacity: 0, scale: 1.45, rotate: idx % 2 === 0 ? -8 : 8 }}
                        animate={{ opacity: 1, scale: 1, rotate: idx % 2 === 0 ? -4 : 4 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                        className="relative flex items-center justify-center"
                      >
                        <WebSplatSvg className="absolute h-24 w-24 text-[#F4E4D0]/45" />
                        <span className="relative z-10 text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                          {w}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* 9. CONSTELLATION */}
              {activeMode === 'constellation' && (
                <motion.div
                  key="stage-constellation"
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="relative h-64 sm:h-72 w-full max-w-3xl"
                >
                  <svg viewBox="0 0 800 300" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
                    <path
                      d="M 110 85 L 250 185 L 400 75 L 560 190 L 690 95"
                      fill="none"
                      stroke="rgba(192,132,252,0.34)"
                      strokeWidth="1.4"
                      strokeDasharray="4 6"
                    />
                  </svg>
                  {words.slice(0, 5).map((w, idx) => {
                    const coords = [
                      { x: 14, y: 28 },
                      { x: 31, y: 64 },
                      { x: 50, y: 26 },
                      { x: 70, y: 66 },
                      { x: 86, y: 32 },
                    ][idx];
                    const shown = idx <= activeWordIdx;
                    const active = idx === activeWordIdx;
                    return (
                      <motion.div
                        key={`${currentLineKey}-star-${idx}`}
                        initial={{ opacity: 0, scale: 0.4 }}
                        animate={{ opacity: shown ? 1 : 0.16, scale: active ? 1.15 : 0.95 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                        style={{ left: `${coords.x}%`, top: `${coords.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2"
                      >
                        <StarGlyphSvg
                          className={`h-5 w-5 text-[#C084FC] ${
                            active ? 'drop-shadow-[0_0_16px_rgba(192,132,252,0.95)]' : ''
                          }`}
                        />
                        <span
                          className={`font-bold tracking-tight whitespace-nowrap ${
                            active ? 'text-xl sm:text-2xl text-white' : 'text-sm sm:text-base text-white/65'
                          }`}
                        >
                          {w}
                        </span>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}

              {/* 10. PIXEL RUN */}
              {activeMode === 'pixel-run' && (
                <motion.div
                  key="stage-pixel-run"
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="relative flex flex-col items-center justify-center w-full max-w-3xl"
                >
                  <div className="flex flex-wrap items-end justify-center gap-4 sm:gap-6 font-mono">
                    {words.map((w, idx) => {
                      const active = idx === activeWordIdx;
                      return (
                        <div key={`${currentLineKey}-px-${idx}`} className="relative flex flex-col items-center">
                          {active && (
                            <motion.div
                              layoutId="pixel-hero-runner"
                              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                              className="mb-2"
                            >
                              <PixelRunnerSvg className="h-10 w-10 drop-shadow-[0_0_12px_rgba(251,191,36,0.75)]" />
                            </motion.div>
                          )}
                          <span
                            className={`text-xl sm:text-3xl font-extrabold uppercase tracking-wider transition-colors ${
                              active
                                ? 'text-[#FBBF24] drop-shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                                : idx < activeWordIdx
                                  ? 'text-white/85'
                                  : 'text-white/30'
                            }`}
                          >
                            {w}
                          </span>
                          <span
                            className={`mt-1 h-1 w-full rounded-sm ${
                              active ? 'bg-[#2EC4B6]' : 'bg-white/10'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* 11. TEXT THREAD (Phone Message Bubbles) */}
              {activeMode === 'text-thread' && (
                <motion.div
                  key="stage-text-thread"
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="w-full max-w-md space-y-3"
                >
                  {lyricState.previousLine && (
                    <div className="flex justify-start">
                      <div className="max-w-[82%] rounded-2xl rounded-bl-sm bg-[#E9E9EB] px-4 py-2.5 text-sm font-medium text-zinc-900 shadow-md">
                        {lyricState.previousLine.text}
                      </div>
                    </div>
                  )}
                  <motion.div
                    key={currentLineKey}
                    initial={{ opacity: 0, y: 16, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                    className="flex justify-end"
                  >
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#34C759] px-4 py-3 text-sm sm:text-base font-semibold text-white shadow-[0_10px_28px_rgba(52,199,89,0.34)]">
                      {words.slice(0, activeWordIdx + 1).join(' ')}
                    </div>
                  </motion.div>
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-white/75 animate-typing-1" />
                      <span className="h-1.5 w-1.5 rounded-full bg-white/75 animate-typing-2" />
                      <span className="h-1.5 w-1.5 rounded-full bg-white/75 animate-typing-3" />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 12. GLOW */}
              {activeMode === 'glow' && (
                <motion.div
                  key="stage-glow"
                  initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  className="flex flex-col items-center text-center max-w-3xl"
                >
                  <p className="text-sm text-white/30 mb-3">
                    {lyricState.previousLine?.text || '\u00A0'}
                  </p>
                  <p data-testid="active-lyric-line" className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                    {words.map((word, idx) => {
                      const p = getWordSweepProgress(lyricState.lineProgress, idx, words.length);
                      const singing = p > 0 && p < 1;
                      const lift = singing ? -Math.sin(p * Math.PI) * 5 : 0;
                      return (
                        <span
                          key={`${currentLineKey}-g-${idx}`}
                          className="inline-block mr-3 will-change-transform"
                          style={{
                            color: p > 0 ? '#ffffff' : 'rgba(255,255,255,0.28)',
                            transform: `translate3d(0, ${lift.toFixed(1)}px, 0)`,
                            textShadow: singing
                              ? '0 0 26px rgba(168,85,247,0.95)'
                              : p >= 1
                                ? '0 0 14px rgba(192,132,252,0.4)'
                                : 'none',
                          }}
                        >
                          {word}
                        </span>
                      );
                    })}
                  </p>
                  <p className="mt-4 text-sm text-white/25">
                    {lyricState.nextLine?.text || '\u00A0'}
                  </p>
                </motion.div>
              )}

              {/* 13. MOVIE SUBTITLE */}
              {activeMode === 'movie-subtitle' && (
                <motion.div
                  key="stage-movie-subtitle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="self-end mb-6 flex justify-center w-full"
                >
                  <div className="rounded-lg bg-black/75 px-6 py-2.5 text-center text-xl sm:text-2xl font-medium text-white shadow-lg">
                    {lyricState.currentLine?.text}
                  </div>
                </motion.div>
              )}

              {/* 14. CLOSED CAPTIONS */}
              {activeMode === 'closed-captions' && (
                <motion.div
                  key="stage-closed-captions"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="self-end mb-4 flex flex-col items-center gap-2 w-full"
                >
                  {lyricState.previousLine && (
                    <div className="rounded-md bg-black/55 px-4 py-1.5 text-sm sm:text-base font-medium text-white/60">
                      {lyricState.previousLine.text}
                    </div>
                  )}
                  <div className="rounded-md bg-black/72 px-5 py-2 text-base sm:text-xl font-medium">
                    {words.map((w, idx) => (
                      <span
                        key={`${currentLineKey}-cc-${idx}`}
                        className={`mr-1.5 transition-colors duration-150 ${
                          idx <= activeWordIdx ? 'text-white' : 'text-white/40'
                        }`}
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Control Strip: All 14 Modes Visible Without Clipping + Source Switcher */}
          <div className="relative z-10 flex flex-col gap-3 px-5 sm:px-8 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                role="tablist"
                aria-label="Lyric Modes"
                className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/12 bg-black/70 backdrop-blur-md p-1.5 flex-1"
              >
                {WALLPAPER_MODES.map((mode) => {
                  const isSelected = mode.id === activeMode;
                  return (
                    <button
                      key={mode.id}
                      role="tab"
                      aria-selected={isSelected}
                      type="button"
                      onClick={() => onSelectMode(mode.id)}
                      className={`px-3 py-1 rounded-full text-[11.5px] font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#8B5CF6] text-white shadow-[0_0_16px_rgba(139,92,246,0.55)]'
                          : 'text-white/60 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      {mode.name}
                    </button>
                  );
                })}
              </div>

              <div
                role="group"
                aria-label="Music Source"
                className="self-start sm:self-center flex items-center gap-1 rounded-full border border-white/12 bg-black/70 backdrop-blur-md p-1 shrink-0"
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
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-white text-black'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      {source.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-zinc-500 dark:text-white/40">
          {t.preview.sectionLabel} · {t.preview.allModesCount}
        </p>
      </motion.div>
    </section>
  );
};
