import type { LangCode } from './i18n';

export type WallpaperModeId =
  | 'christmas-glow'
  | 'kinetic-drift'
  | 'lens-pulse'
  | 'kinetic-icons'
  | 'lens-icons'
  | 'depth-zoom'
  | 'poster-grid'
  | 'code-flow'
  | 'code-flow-icons'
  | 'luminous-vine'
  | 'web-slinger'
  | 'constellation'
  | 'pixel-run'
  | 'metro-line'
  | 'text-thread'
  | 'soft-focus'
  | 'glow'
  | 'movie-subtitle'
  | 'closed-captions';

export type LyricStyleId = WallpaperModeId;
export type StyleCategoryId = 'kinetic' | 'scenes' | 'phone' | 'classic';
export type MusicSource = 'spotify' | 'apple_music';
export type OsPlatform = 'windows';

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
  accent: string;
  badge?: 'holiday' | 'new';
}

export const WALLPAPER_MODES: WallpaperModeConfig[] = [
  {
    id: 'christmas-glow',
    name: 'Christmas Glow',
    category: 'scenes',
    image: '/assets/styles/christmas-glow.jpg',
    accent: '#FF4567',
    badge: 'holiday',
  },
  {
    id: 'soft-focus',
    name: 'Soft Focus',
    category: 'classic',
    image: '/assets/styles/soft-focus.jpg',
    accent: '#F472B6',
    badge: 'new',
  },
  {
    id: 'luminous-vine',
    name: 'Luminous Vine',
    category: 'scenes',
    image: '/assets/styles/luminous-vine.jpg',
    accent: '#6EE7FF',
  },
  {
    id: 'metro-line',
    name: 'Metro Line',
    category: 'scenes',
    image: '/assets/styles/metro-line.jpg',
    accent: '#FF4EB8',
    badge: 'new',
  },
  {
    id: 'depth-zoom',
    name: 'Depth Zoom',
    category: 'kinetic',
    image: '/assets/styles/depth-zoom.jpg',
    accent: '#FF7CE0',
    badge: 'new',
  },
  {
    id: 'poster-grid',
    name: 'Poster Grid',
    category: 'kinetic',
    image: '/assets/styles/poster-grid.jpg',
    accent: '#EC4899',
    badge: 'new',
  },
  {
    id: 'kinetic-drift',
    name: 'Kinetic Drift',
    category: 'kinetic',
    image: '/assets/styles/kinetic-drift.jpg',
    accent: '#A855F7',
  },
  {
    id: 'lens-pulse',
    name: 'Lens Pulse',
    category: 'kinetic',
    image: '/assets/styles/lens-pulse.jpg',
    accent: '#2DD4BF',
  },
  {
    id: 'kinetic-icons',
    name: 'Kinetic Icons',
    category: 'kinetic',
    image: '/assets/styles/kinetic-icons.jpg',
    accent: '#FB923C',
  },
  {
    id: 'lens-icons',
    name: 'Lens Icons',
    category: 'kinetic',
    image: '/assets/styles/lens-icons.jpg',
    accent: '#C084FC',
  },
  {
    id: 'code-flow',
    name: 'Code Flow',
    category: 'scenes',
    image: '/assets/styles/code-flow.jpg',
    accent: '#60A5FA',
  },
  {
    id: 'code-flow-icons',
    name: 'Code Flow Icons',
    category: 'scenes',
    image: '/assets/styles/code-flow-icons.jpg',
    accent: '#34D399',
  },
  {
    id: 'web-slinger',
    name: 'Web Slinger',
    category: 'scenes',
    image: '/assets/styles/web-slinger.jpg',
    accent: '#F43F5E',
  },
  {
    id: 'constellation',
    name: 'Constellation',
    category: 'scenes',
    image: '/assets/styles/constellation.jpg',
    accent: '#A78BFA',
  },
  {
    id: 'pixel-run',
    name: 'Pixel Run',
    category: 'scenes',
    image: '/assets/styles/pixel-run.jpg',
    accent: '#FBBF24',
  },
  {
    id: 'text-thread',
    name: 'Text Thread',
    category: 'phone',
    image: '/assets/styles/text-thread.jpg',
    accent: '#34C759',
  },
  {
    id: 'glow',
    name: 'Glow',
    category: 'classic',
    image: '/assets/styles/glow.jpg',
    accent: '#8B5CF6',
  },
  {
    id: 'movie-subtitle',
    name: 'Movie Subtitle',
    category: 'classic',
    image: '/assets/styles/movie-subtitle.jpg',
    accent: '#E4E4E7',
  },
  {
    id: 'closed-captions',
    name: 'Closed Captions',
    category: 'classic',
    image: '/assets/styles/closed-captions.jpg',
    accent: '#94A3B8',
  },
];

export const LYRIC_STYLES = WALLPAPER_MODES;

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
        text: 'Midnight lights fall across the quiet glass',
        words: ['Midnight', 'lights', 'fall', 'across', 'the', 'quiet', 'glass'],
      },
      {
        id: 'sp2',
        startTimeMs: 6000,
        endTimeMs: 12000,
        text: 'Every word landing right on time tonight',
        words: ['Every', 'word', 'landing', 'right', 'on', 'time', 'tonight'],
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
        text: 'Pure rhythm glowing across your display',
        words: ['Pure', 'rhythm', 'glowing', 'across', 'your', 'display'],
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

export const LOCALIZED_HERO_APP_LYRICS: Record<
  LangCode,
  {
    christmasScript: string[];
    softFocusLines: { words: string[]; next: string }[];
  }
> = {
  en: {
    christmasScript: ['Merry Christmas', 'Silent Winter Glow', 'Right On The Beat'],
    softFocusLines: [
      {
        words: ['Lights', 'fall', 'softly', 'over', 'midnight', 'glass'],
        next: 'every word landing right on time tonight',
      },
      {
        words: ['Floating', 'cleanly', 'over', 'every', 'window'],
        next: 'pure rhythm glowing across your display',
      },
    ],
  },
  ku: {
    christmasScript: ['کریسمس پیرۆز', 'ڕووناکی شەوی زستان', 'لەگەڵ هەر ڕیتمێک'],
    softFocusLines: [
      {
        words: ['ڕووناکی', 'بە', 'نەرمی', 'لەسەر', 'شاشەکەت', 'دەدرەوشێتەوە'],
        next: 'هەر وشەیەک ڕێک لە کاتی خۆیدا',
      },
      {
        words: ['بێ', 'ڕێگری', 'لەسەر', 'هەموو', 'بەرنامەکان'],
        next: 'مۆسیقاکەت بە زیندوویی ببینە',
      },
    ],
  },
  ar: {
    christmasScript: ['ميلاد مجيد', 'توهّج ليلة الشتاء', 'على إيقاع اللحن'],
    softFocusLines: [
      {
        words: ['أضواء', 'تطفو', 'بنعومة', 'فوق', 'شاشتك', 'الليلة'],
        next: 'كل كلمة تصل تماماً على الإيقاع',
      },
      {
        words: ['كلمات', 'حية', 'فوق', 'كل', 'نوافذك'],
        next: 'مزامنة تلقائية مع Spotify و Apple Music',
      },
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

  if (input.osPlatform !== 'windows') {
    errors.osPlatform = 'SyncroByt currently supports Windows 10/11.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
