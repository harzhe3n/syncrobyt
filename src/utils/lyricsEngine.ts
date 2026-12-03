import type { LangCode } from './i18n';

export type WallpaperModeId =
  | 'kinetic-drift'
  | 'lens-pulse'
  | 'kinetic-icons'
  | 'lens-icons'
  | 'code-flow'
  | 'code-flow-icons'
  | 'luminous-vine'
  | 'web-slinger'
  | 'constellation'
  | 'pixel-run'
  | 'text-thread'
  | 'glow'
  | 'movie-subtitle'
  | 'closed-captions';

export type StyleCategoryId = 'kinetic' | 'scenes' | 'phone' | 'classic';
export type MusicSource = 'spotify' | 'apple_music';
export type OsPlatform = 'macos' | 'windows';

export interface LyricLine {
  id: string;
  startTimeMs: number;
  endTimeMs: number;
  text: string;
  words: string[];
}

export interface TrackData {
  id: string;
  title: string;
  artist: string;
  source: MusicSource;
  durationMs: number;
  lyrics: LyricLine[];
}

export interface ActiveLyricState {
  activeIndex: number;
  previousLine: LyricLine | null;
  currentLine: LyricLine | null;
  nextLine: LyricLine | null;
  lineProgress: number;
  activeWordIndex: number;
  formattedTimecode: string;
}

export interface WallpaperModeConfig {
  id: WallpaperModeId;
  name: string;
  category: StyleCategoryId;
  image: string;
  shortDesc: string;
  accent: string;
}

export const WALLPAPER_MODES: WallpaperModeConfig[] = [
  {
    id: 'kinetic-drift',
    name: 'Kinetic Drift',
    category: 'kinetic',
    image: '/assets/styles/kinetic-drift.jpg',
    shortDesc: 'Bold words drift in 3D space on the beat with custom entrances and emphasis.',
    accent: '#A855F7',
  },
  {
    id: 'lens-pulse',
    name: 'Lens Pulse',
    category: 'kinetic',
    image: '/assets/styles/lens-pulse.jpg',
    shortDesc: 'A kinetic stack of words pulsing and bulging smoothly through an optical lens.',
    accent: '#2DD4BF',
  },
  {
    id: 'kinetic-icons',
    name: 'Kinetic Icons',
    category: 'kinetic',
    image: '/assets/styles/kinetic-icons.jpg',
    shortDesc: 'Kinetic 3D lyrics paired with live word icons and an ambient backdrop glyph.',
    accent: '#FB923C',
  },
  {
    id: 'lens-icons',
    name: 'Lens Icons',
    category: 'kinetic',
    image: '/assets/styles/lens-icons.jpg',
    shortDesc: 'Optical lens lyrics with reactive icons orbiting beside each word.',
    accent: '#C084FC',
  },
  {
    id: 'code-flow',
    name: 'Code Flow',
    category: 'scenes',
    image: '/assets/styles/code-flow.jpg',
    shortDesc: 'The song typed live as code in Editor, Terminal, Classic, or Matrix themes.',
    accent: '#60A5FA',
  },
  {
    id: 'code-flow-icons',
    name: 'Code Flow Icons',
    category: 'scenes',
    image: '/assets/styles/code-flow-icons.jpg',
    shortDesc: 'Live-typed code lyrics with animated icons popping beside each statement.',
    accent: '#34D399',
  },
  {
    id: 'luminous-vine',
    name: 'Luminous Vine',
    category: 'scenes',
    image: '/assets/styles/luminous-vine.jpg',
    shortDesc: 'Bioluminescent vines weave across your screen, blooming flowers and fireflies on every word.',
    accent: '#6EE7FF',
  },
  {
    id: 'web-slinger',
    name: 'Web Slinger',
    category: 'scenes',
    image: '/assets/styles/web-slinger.jpg',
    shortDesc: 'Every word flies at the screen as a web and splats into place.',
    accent: '#F43F5E',
  },
  {
    id: 'constellation',
    name: 'Constellation',
    category: 'scenes',
    image: '/assets/styles/constellation.jpg',
    shortDesc: 'Every word arrives with its own star, under a living sky.',
    accent: '#A78BFA',
  },
  {
    id: 'pixel-run',
    name: 'Pixel Run',
    category: 'scenes',
    image: '/assets/styles/pixel-run.jpg',
    shortDesc: 'A pixel hero runs, flips and leaps across the words, right on the beat.',
    accent: '#FBBF24',
  },
  {
    id: 'text-thread',
    name: 'Text Thread',
    category: 'phone',
    image: '/assets/styles/text-thread.jpg',
    shortDesc: 'The song as a message thread: each line typed into its own bubble.',
    accent: '#34C759',
  },
  {
    id: 'glow',
    name: 'Glow',
    category: 'classic',
    image: '/assets/styles/glow.jpg',
    shortDesc: 'The line written word by word, glowing and kicking as it is sung.',
    accent: '#8B5CF6',
  },
  {
    id: 'movie-subtitle',
    name: 'Movie Subtitle',
    category: 'classic',
    image: '/assets/styles/movie-subtitle.jpg',
    shortDesc: 'A plain, still film subtitle: the whole line at once, no motion.',
    accent: '#E4E4E7',
  },
  {
    id: 'closed-captions',
    name: 'Closed Captions',
    category: 'classic',
    image: '/assets/styles/closed-captions.jpg',
    shortDesc: 'TV captions: crisp text in customizable boxes that roll up smoothly.',
    accent: '#94A3B8',
  },
];

export const DEMO_TRACKS: Record<MusicSource, TrackData> = {
  spotify: {
    id: 'midnight-violet',
    title: 'Afterhours in Kyoto',
    artist: 'Sora Vance',
    source: 'spotify',
    durationMs: 24000,
    lyrics: [
      {
        id: 'sp1',
        startTimeMs: 0,
        endTimeMs: 6000,
        text: 'Midnight violet pours across the silent glass',
        words: ['Midnight', 'violet', 'pours', 'across', 'the', 'silent', 'glass'],
      },
      {
        id: 'sp2',
        startTimeMs: 6000,
        endTimeMs: 12000,
        text: 'Every starlights landing right on time tonight',
        words: ['Every', 'starlight', 'landing', 'right', 'on', 'time', 'tonight'],
      },
      {
        id: 'sp3',
        startTimeMs: 12000,
        endTimeMs: 18000,
        text: 'Floating softly over every window on screen',
        words: ['Floating', 'softly', 'over', 'every', 'window', 'on', 'screen'],
      },
      {
        id: 'sp4',
        startTimeMs: 18000,
        endTimeMs: 24000,
        text: 'Just pure rhythm glowing across your display',
        words: ['Just', 'pure', 'rhythm', 'glowing', 'across', 'your', 'display'],
      },
    ],
  },
  apple_music: {
    id: 'velvet-echo',
    title: 'Velvet Singularity',
    artist: 'Astraea',
    source: 'apple_music',
    durationMs: 24000,
    lyrics: [
      {
        id: 'am1',
        startTimeMs: 0,
        endTimeMs: 6000,
        text: 'Shadows dissolve into crisp electric light',
        words: ['Shadows', 'dissolve', 'into', 'crisp', 'electric', 'light'],
      },
      {
        id: 'am2',
        startTimeMs: 6000,
        endTimeMs: 12000,
        text: 'One breath ahead of the fading bassline',
        words: ['One', 'breath', 'ahead', 'of', 'the', 'fading', 'bassline'],
      },
      {
        id: 'am3',
        startTimeMs: 12000,
        endTimeMs: 18000,
        text: 'Every verse blooms across your midnight screen',
        words: ['Every', 'verse', 'blooms', 'across', 'your', 'midnight', 'screen'],
      },
      {
        id: 'am4',
        startTimeMs: 18000,
        endTimeMs: 24000,
        text: 'Quiet resonance long after the track ends',
        words: ['Quiet', 'resonance', 'long', 'after', 'the', 'track', 'ends'],
      },
    ],
  },
};

export const LOCALIZED_HERO_LINES: Record<LangCode, {
  bubbles: { text: string; mine: boolean }[];
  stars: { word: string; x: number; y: number; big?: boolean }[];
  vine: { word: string; x: number; y: number; up: boolean; big?: boolean }[];
  kinetic: { word: string; pill?: boolean; size: 'lg' | 'xl' | 'md' }[];
  lens: string[];
  code: { no: string; kw?: string; text: string; sym?: string }[];
}> = {
  en: {
    bubbles: [
      { text: 'Every clock in the city slows down', mine: false },
      { text: 'I keep your name like a lucky coin', mine: true },
      { text: 'Dance with me till the morning sun', mine: false },
    ],
    stars: [
      { word: 'I', x: 25, y: 31 },
      { word: 'keep', x: 39, y: 22 },
      { word: 'your', x: 51, y: 33 },
      { word: 'name', x: 39, y: 47, big: true },
      { word: 'like', x: 27, y: 67 },
      { word: 'coin', x: 63, y: 58 },
    ],
    vine: [
      { word: 'keep', x: 12, y: 30, up: true },
      { word: 'name', x: 88, y: 26, up: false, big: true },
      { word: 'your', x: 16, y: 88, up: true },
      { word: 'like', x: 82, y: 90, up: false },
    ],
    kinetic: [
      { word: 'I', size: 'md' },
      { word: 'keep', size: 'lg' },
      { word: 'your', size: 'md' },
      { word: 'name', size: 'lg' },
      { word: 'like', size: 'xl' },
    ],
    lens: ['your', 'name', 'like'],
    code: [
      { no: '2', text: 'the.city.slows' },
      { no: '3', text: 'down;' },
      { no: '4', kw: 'i', text: '.keep.your' },
      { no: '5', text: 'name.like' },
    ],
  },
  ku: {
    bubbles: [
      { text: 'سەیری ئاسمانی ئەم شەوە بکە', mine: false },
      { text: 'هەر ئەستێرەیەک لەگەڵ ڕیتمەکەیە', mine: true },
      { text: 'بە نەرمی لەسەر شاشەکەم دەدرەوشێتەوە', mine: false },
      { text: 'ئەم شەوە هەرگیز ناوەستێت', mine: true },
    ],
    stars: [
      { word: 'شەو', x: 18, y: 26 },
      { word: 'مانگ', x: 32, y: 19 },
      { word: 'ئەستێرە', x: 74, y: 24, big: true },
      { word: 'خەون', x: 20, y: 74 },
      { word: 'ڕووناکی', x: 78, y: 72, big: true },
      { word: 'هەمیشە', x: 52, y: 82 },
    ],
    vine: [
      { word: 'گوڵ', x: 18, y: 27, up: true },
      { word: 'نەرم', x: 28, y: 74, up: false },
      { word: 'ئەمشەو', x: 76, y: 26, up: true, big: true },
      { word: 'هەمیشە', x: 80, y: 75, up: false },
    ],
    kinetic: [
      { word: 'لەگەڵ', size: 'md' },
      { word: 'ڕووناکی', pill: true, size: 'xl' },
      { word: 'ئەمشەو', size: 'lg' },
    ],
    lens: ['لەگەڵ', 'ڕووناکی', 'ئەمشەو'],
    code: [
      { no: '14', text: '// shawi.asman', sym: '' },
      { no: '15', kw: 'i', text: '.keep(your.name)', sym: ';' },
      { no: '16', text: 'every.star => glows', sym: ';' },
    ],
  },
  ar: {
    bubbles: [
      { text: 'انظر إلى سماء هذا المساء', mine: false },
      { text: 'كل نجمة تنبض مع الإيقاع', mine: true },
      { text: 'تطفو بنعومة فوق شاشتي', mine: false },
      { text: 'لا تبطئ اللحن هذه الليلة', mine: true },
    ],
    stars: [
      { word: 'سماء', x: 18, y: 26 },
      { word: 'قمر', x: 32, y: 19 },
      { word: 'نجوم', x: 74, y: 24, big: true },
      { word: 'حلم', x: 20, y: 74 },
      { word: 'نور', x: 78, y: 72, big: true },
      { word: 'أبداً', x: 52, y: 82 },
    ],
    vine: [
      { word: 'زهر', x: 18, y: 27, up: true },
      { word: 'هدوء', x: 28, y: 74, up: false },
      { word: 'الليلة', x: 76, y: 26, up: true, big: true },
      { word: 'للأبد', x: 80, y: 75, up: false },
    ],
    kinetic: [
      { word: 'نحو', size: 'md' },
      { word: 'الضوء', pill: true, size: 'xl' },
      { word: 'الليلة', size: 'lg' },
    ],
    lens: ['نحو', 'الضوء', 'الليلة'],
    code: [
      { no: '14', text: '// layl.session', sym: '' },
      { no: '15', kw: 'i', text: '.keep(your.name)', sym: ';' },
      { no: '16', text: 'every.star => glows', sym: ';' },
    ],
  },
};

export const LICENSE_PRICE_DISPLAY = '$3';

export function formatTimecode(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getActiveLyricState(lines: LyricLine[], currentTimeMs: number): ActiveLyricState {
  if (!lines || lines.length === 0) {
    return {
      activeIndex: -1,
      previousLine: null,
      currentLine: null,
      nextLine: null,
      lineProgress: 0,
      activeWordIndex: 0,
      formattedTimecode: formatTimecode(currentTimeMs),
    };
  }

  const safeTime = Math.max(0, currentTimeMs);
  let activeIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    if (safeTime >= lines[i].startTimeMs) {
      activeIndex = i;
    } else {
      break;
    }
  }

  const currentLine = lines[activeIndex];
  const previousLine = activeIndex > 0 ? lines[activeIndex - 1] : null;
  const nextLine = activeIndex + 1 < lines.length ? lines[activeIndex + 1] : null;

  const span = Math.max(1, currentLine.endTimeMs - currentLine.startTimeMs);
  const elapsed = Math.max(0, safeTime - currentLine.startTimeMs);
  const lineProgress = Math.min(1, Math.max(0, elapsed / span));

  const wordCount = Math.max(1, currentLine.words.length);
  const activeWordIndex = Math.min(wordCount - 1, Math.floor(lineProgress * wordCount));

  return {
    activeIndex,
    previousLine,
    currentLine,
    nextLine,
    lineProgress,
    activeWordIndex,
    formattedTimecode: formatTimecode(safeTime),
  };
}

export function getWordSweepProgress(
  lineProgress: number,
  wordIndex: number,
  wordCount: number
): number {
  const safeCount = Math.max(1, wordCount);
  const clampedLine = Math.min(1, Math.max(0, lineProgress));
  const scaled = clampedLine * safeCount;
  const raw = scaled - wordIndex;
  return Math.min(1, Math.max(0, raw));
}

export interface CheckoutFormInput {
  fullName: string;
  email: string;
  osPlatform: OsPlatform;
}

export function validateCheckoutForm(input: CheckoutFormInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  if (!input.fullName || input.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your name.';
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!['macos', 'windows'].includes(input.osPlatform)) {
    errors.osPlatform = 'Please select macOS or Windows.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
