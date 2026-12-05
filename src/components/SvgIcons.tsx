import React from 'react';
import type { WallpaperModeId } from '../utils/lyricsEngine';

export const StarGlyphSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 .6c.9 5.9 4.9 9.9 10.8 10.8v1.2c-5.9.9-9.9 4.9-10.8 10.8h-1.2c-.9-5.9-4.9-9.9-10.8-10.8v-1.2C5.9 10.5 9.9 6.5 10.8.6h1.2z" />
  </svg>
);

/** Articulated 5-petal translucent glass lotus matching SyncroByt's real Luminous Vine flower */
export const LotusBloomSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="lotusAuraGrad" cx="50%" cy="62%" r="48%">
        <stop offset="0%" stopColor="#6EE7FF" stopOpacity="0.55" />
        <stop offset="55%" stopColor="#C084FC" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#C084FC" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="lotusPetalInner" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
        <stop offset="38%" stopColor="#6EE7FF" stopOpacity="0.82" />
        <stop offset="100%" stopColor="#C084FC" stopOpacity="0.45" />
      </linearGradient>
      <linearGradient id="lotusPetalOuter" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stopColor="#6EE7FF" stopOpacity="0.72" />
        <stop offset="65%" stopColor="#A855F7" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#C084FC" stopOpacity="0.24" />
      </linearGradient>
    </defs>
    <circle cx="32" cy="36" r="26" fill="url(#lotusAuraGrad)" />
    {/* Outer left & right petals */}
    <path
      d="M32 48 C18 44, 10 34, 8 22 C19 25, 27 34, 32 48 Z"
      fill="url(#lotusPetalOuter)"
      stroke="#BAE6FD"
      strokeOpacity="0.7"
      strokeWidth="0.9"
    />
    <path
      d="M32 48 C46 44, 54 34, 56 22 C45 25, 37 34, 32 48 Z"
      fill="url(#lotusPetalOuter)"
      stroke="#BAE6FD"
      strokeOpacity="0.7"
      strokeWidth="0.9"
    />
    {/* Mid left & right petals */}
    <path
      d="M32 48 C20 39, 16 26, 19 13 C27 21, 31 33, 32 48 Z"
      fill="url(#lotusPetalInner)"
      stroke="#E0F2FE"
      strokeOpacity="0.85"
      strokeWidth="0.95"
    />
    <path
      d="M32 48 C44 39, 48 26, 45 13 C37 21, 33 33, 32 48 Z"
      fill="url(#lotusPetalInner)"
      stroke="#E0F2FE"
      strokeOpacity="0.85"
      strokeWidth="0.95"
    />
    {/* Center tall petal */}
    <path
      d="M32 48 C25 36, 25 22, 32 9 C39 22, 39 36, 32 48 Z"
      fill="url(#lotusPetalInner)"
      stroke="#FFFFFF"
      strokeOpacity="0.95"
      strokeWidth="1.05"
    />
    {/* Glowing nectar core orb */}
    <circle cx="32" cy="46.5" r="4.8" fill="#FFFFFF" fillOpacity="0.95" />
    <circle cx="32" cy="46.5" r="8.5" fill="#6EE7FF" fillOpacity="0.38" />
  </svg>
);

/** Symmetric sharp-legged spider matching SyncroByt's real Web Slinger silhouette */
export const SpiderSvg: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 80" fill="none" className={className} aria-hidden="true">
    <line x1="32" y1="0" x2="32" y2="28" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
    {/* Abdomen & thorax */}
    <path d="M32 28 C36 28 38 35 36 44 C34.5 49 32 53 32 53 C32 53 29.5 49 28 44 C26 35 28 28 32 28 Z" fill="currentColor" />
    <circle cx="32" cy="29.5" r="4.2" fill="currentColor" />
    {/* 8 symmetric sharp legs */}
    <path
      d="M29 29 L18 19 L14 10 M28 31 L14 25 L9 17 M28 34 L13 38 L10 53 M29 37 L18 49 L19 68
         M35 29 L46 19 L50 10 M36 31 L50 25 L55 17 M36 34 L51 38 L54 53 M35 37 L46 49 L45 68"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const WebSplatSvg: React.FC<{ className?: string }> = ({ className = 'w-24 h-24' }) => (
  <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.15" strokeOpacity="0.65" strokeLinecap="round">
      <line x1="60" y1="6" x2="60" y2="114" />
      <line x1="6" y1="60" x2="114" y2="60" />
      <line x1="20" y1="20" x2="100" y2="100" />
      <line x1="100" y1="20" x2="20" y2="100" />
      <path d="M60 36 Q71 42 77 43 Q80 51 84 60 Q79 69 77 77 Q69 80 60 84 Q51 79 43 77 Q40 69 36 60 Q41 51 43 43 Q51 40 60 36 Z" />
      <path d="M60 18 Q77 28 89 31 Q94 46 102 60 Q93 74 89 89 Q74 94 60 102 Q46 93 31 89 Q26 74 18 60 Q27 46 31 31 Q46 26 60 18 Z" strokeOpacity="0.42" />
    </g>
  </svg>
);

export const PixelRunnerSvg: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} style={{ imageRendering: 'pixelated' }} aria-hidden="true">
    <rect x="6" y="1" width="4" height="3" fill="#FDE68A" />
    <rect x="5" y="4" width="6" height="5" fill="#2EC4B6" />
    <rect x="2" y="5" width="3" height="2" fill="#FBBF24" />
    <rect x="11" y="5" width="3" height="2" fill="#2EC4B6" />
    <rect x="5" y="9" width="2" height="4" fill="#E2E8F0" />
    <rect x="9" y="9" width="2" height="3" fill="#E2E8F0" />
    <rect x="11" y="11" width="2" height="2" fill="#FBBF24" />
    <rect x="4" y="13" width="3" height="2" fill="#FBBF24" />
  </svg>
);

export const WordIconSvg: React.FC<{ index: number; className?: string }> = ({
  index,
  className = 'w-5 h-5',
}) => {
  const kind = index % 6;
  switch (kind) {
    case 0: // Moon
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
        </svg>
      );
    case 1: // Sparkle
      return <StarGlyphSvg className={className} />;
    case 2: // Music Note
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" fill="currentColor" />
          <circle cx="18" cy="16" r="3" fill="currentColor" />
        </svg>
      );
    case 3: // Heart
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    case 4: // Bolt
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
        </svg>
      );
    default: // Sun / Horizon
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" fill="currentColor" />
          <path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77" />
        </svg>
      );
  }
};

/** Pure-SVG geometric emblem for each of SyncroByt's 14 real modes (zero raster images, zero emojis) */
export const ModeIconSvg: React.FC<{ mode: WallpaperModeId; className?: string }> = ({
  mode,
  className = 'w-5 h-5',
}) => {
  switch (mode) {
    case 'christmas-glow':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={className} aria-hidden="true">
          <path d="M12 2.5v19M4 7.5l16 9M20 7.5l-16 9" />
          <path d="M9.5 4.8L12 7l2.5-2.2M9.5 19.2L12 17l2.5 2.2" />
        </svg>
      );
    case 'depth-zoom':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" strokeOpacity="0.45" />
          <rect x="7" y="8" width="10" height="8" rx="1.5" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'poster-grid':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <rect x="3" y="4" width="8" height="7" rx="1.2" fill="currentColor" fillOpacity="0.28" />
          <rect x="13" y="4" width="8" height="7" rx="1.2" />
          <rect x="3" y="13" width="18" height="7" rx="1.2" />
        </svg>
      );
    case 'metro-line':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" strokeOpacity="0.45" />
          <path d="M12 3.5a8.5 8.5 0 018.5 8.5" />
          <circle cx="12" cy="3.5" r="2" fill="currentColor" stroke="none" />
          <circle cx="20.5" cy="12" r="1.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'soft-focus':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden="true">
          <line x1="4" y1="9.5" x2="20" y2="9.5" />
          <line x1="7" y1="15" x2="17" y2="15" strokeOpacity="0.4" />
        </svg>
      );
    case 'kinetic-drift':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 17L10 7h10" />
          <path d="M8 17h12" />
          <path d="M16 13l4 4-4 4" />
        </svg>
      );
    case 'lens-pulse':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" strokeOpacity="0.65" />
          <circle cx="12" cy="12" r="1.8" fill="currentColor" />
        </svg>
      );
    case 'kinetic-icons':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 16l6-9h6" />
          <path d="M17.5 7l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z" fill="currentColor" stroke="none" />
          <path d="M7 18h8" />
        </svg>
      );
    case 'lens-icons':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
          <circle cx="10.5" cy="12" r="7.5" />
          <circle cx="10.5" cy="12" r="3" />
          <path d="M19 4l.8 2.2L22 7l-2.2.8L19 10l-.8-2.2L16 7l2.2-.8L19 4z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'code-flow':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <polyline points="8 7 3 12 8 17" />
          <polyline points="16 7 21 12 16 17" />
          <line x1="14" y1="5" x2="10" y2="19" />
        </svg>
      );
    case 'code-flow-icons':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="4" width="19" height="16" rx="3" />
          <polyline points="7.5 10 10 12 7.5 14" />
          <line x1="12.5" y1="14" x2="16.5" y2="14" />
        </svg>
      );
    case 'luminous-vine':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 16c4 0 6-6 10-6s5 5 8 2" />
          <path d="M12 10c0-3.5 1.5-6 3.5-7 0 3.5-1.5 5.5-3.5 7z" fill="currentColor" fillOpacity="0.35" />
          <circle cx="19" cy="9" r="1.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'web-slinger':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" strokeOpacity="0.45" />
          <circle cx="12" cy="12" r="4.5" strokeOpacity="0.7" />
          <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
        </svg>
      );
    case 'constellation':
      return <StarGlyphSvg className={className} />;
    case 'pixel-run':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <rect x="4" y="4" width="5" height="5" rx="0.6" />
          <rect x="11" y="4" width="5" height="5" rx="0.6" opacity="0.55" />
          <rect x="11" y="11" width="5" height="5" rx="0.6" />
          <rect x="17" y="11" width="3" height="3" rx="0.5" opacity="0.7" />
          <rect x="4" y="15" width="5" height="5" rx="0.6" opacity="0.4" />
        </svg>
      );
    case 'text-thread':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
        </svg>
      );
    case 'glow':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.3" />
          <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
        </svg>
      );
    case 'movie-subtitle':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
          <line x1="6.5" y1="14.5" x2="17.5" y2="14.5" />
          <line x1="9" y1="17" x2="15" y2="17" strokeOpacity="0.65" />
        </svg>
      );
    case 'closed-captions':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
          <path d="M10.5 10a2.5 2.5 0 100 4M16.5 10a2.5 2.5 0 100 4" />
        </svg>
      );
  }
};
