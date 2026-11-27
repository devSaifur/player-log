export {
  canonicalizePlatform,
  canonicalizePlayingOn,
  formatPlatformShort,
  getAvailablePlayingOnOptions,
  getPlatformCategory,
  getPlatformColor,
  getPlayingOnCategory,
  getPlayingOnColor,
  inferDefaultPlatformForPlayingOn,
  isPlayingOnAllowedForPlatforms,
  migrateLegacyPlatform,
  normalizeGamePlatforms,
  PLATFORM_CATALOG,
  PLATFORM_CATEGORIES,
  PLATFORM_CATEGORY_COLORS,
  PLATFORMS_BY_CATEGORY,
  PLAYING_ON_CATALOG,
  PLAYING_ON_CATEGORIES,
  PLAYING_ON_CATEGORY_COLORS,
  PLAYING_ON_BY_CATEGORY,
  type PlatformCategory,
  type PlatformOption,
  type PlayingOnCategory,
  type PlayingOnOption,
} from './platforms';

export type GameStatus =
  | 'playing'
  | 'backlog'
  | 'completed'
  | 'wishlist'
  | 'dropped';

export type SortKey = 'updated' | 'title' | 'playtime';
export type Density = 'compact' | 'comfortable';

export interface GameApiSource {
  provider: string;
  externalId: string;
}

export interface Game {
  id: string;
  title: string;
  status: GameStatus;
  /** Platforms the game was released / is available on (multi-platform supported). */
  platforms: string[];
  /** Where the user is playing / owns this game (e.g., Steam, Epic Games Store, PS5, Xbox, Emulation). */
  playingOn: string;
  playtimeHours: number | null;
  completedAt: string;
  /** Original game release date in ISO YYYY-MM-DD format (if known). */
  releaseDate?: string;
  notes: string;
  shelves: string[];
  coverUrl: string;
  /** Upstream catalog API provenance (e.g. RAWG) when added from the API. */
  source?: GameApiSource;
  createdAt: number;
  updatedAt: number;
}

export interface LibraryState {
  games: Game[];
  shelves: string[];
  sampleMode: boolean;
}

export interface StatusMeta {
  value: GameStatus;
  label: string;
  shortLabel: string;
  color: string;
  tint: string;
  border: string;
  doubled?: boolean;
  lineHeightPx: number;
}

export const STATUS_ORDER: GameStatus[] = [
  'playing',
  'backlog',
  'completed',
  'wishlist',
  'dropped',
];

export const STATUS_META: Record<GameStatus, StatusMeta> = {
  playing: {
    value: 'playing',
    label: 'Playing',
    shortLabel: 'Play',
    color: 'var(--emit-playing)',
    tint: 'var(--emit-playing-tint)',
    border: 'var(--emit-playing-border)',
    doubled: true,
    lineHeightPx: 18,
  },
  backlog: {
    value: 'backlog',
    label: 'Backlog',
    shortLabel: 'Back',
    color: 'var(--emit-backlog)',
    tint: 'var(--emit-backlog-tint)',
    border: 'var(--emit-backlog-border)',
    lineHeightPx: 12,
  },
  completed: {
    value: 'completed',
    label: 'Completed',
    shortLabel: 'Done',
    color: 'var(--emit-completed)',
    tint: 'var(--emit-completed-tint)',
    border: 'var(--emit-completed-border)',
    lineHeightPx: 18,
  },
  wishlist: {
    value: 'wishlist',
    label: 'Wishlist',
    shortLabel: 'Wish',
    color: 'var(--emit-wishlist)',
    tint: 'var(--emit-wishlist-tint)',
    border: 'var(--emit-wishlist-border)',
    lineHeightPx: 10,
  },
  dropped: {
    value: 'dropped',
    label: 'Dropped',
    shortLabel: 'Drop',
    color: 'var(--emit-dropped)',
    tint: 'var(--emit-dropped-tint)',
    border: 'var(--emit-dropped-border)',
    lineHeightPx: 8,
  },
};

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Recently Updated' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'playtime', label: 'Most Played' },
];

const DAY = 86_400_000;
const BASE_TS = new Date('2026-11-20T12:00:00Z').getTime();

export const SAMPLE_LIBRARY: LibraryState = {
  sampleMode: true,
  shelves: ['Deck Verified', '2026 Priorities', 'Cozy Weekends'],
  games: [
    {
      id: 'sample-bg3',
      title: "Baldur's Gate 3",
      status: 'playing',
      platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S', 'macOS'],
      playingOn: 'Steam',
      playtimeHours: 84.5,
      completedAt: '',
      releaseDate: '2023-08-03',
      notes:
        "Act 3 lower city — finish Shadowheart's House of Grief encounter before meeting Gortash at Wyrm's Rock. Keep Karlach in the party for Steel Watch Foundry.",
      shelves: ['2026 Priorities'],
      coverUrl: '',
      createdAt: BASE_TS - 45 * DAY,
      updatedAt: BASE_TS,
    },
    {
      id: 'sample-hades2',
      title: 'Hades II',
      status: 'playing',
      platforms: ['PC', 'Nintendo Switch', 'Nintendo Switch 2', 'macOS'],
      playingOn: 'Steam Deck',
      playtimeHours: 36,
      completedAt: '',
      releaseDate: '2025-09-25',
      notes:
        'Reached Chronos phase 2 on Staff of Melinoë run. Unlock surface region upgrades before pushing Fear 16.',
      shelves: ['Deck Verified', '2026 Priorities'],
      coverUrl: '',
      createdAt: BASE_TS - 32 * DAY,
      updatedAt: BASE_TS - 1 * DAY,
    },
    {
      id: 'sample-tunic',
      title: 'Tunic',
      status: 'playing',
      platforms: [
        'PC',
        'PlayStation 5',
        'PlayStation 4',
        'Xbox Series X|S',
        'Xbox One',
        'Nintendo Switch',
      ],
      playingOn: 'Nintendo Switch',
      playtimeHours: 22,
      completedAt: '',
      releaseDate: '2022-03-16',
      notes:
        'Translating manual pages 34–38; stuck at the golden door puzzle in the mountain peak.',
      shelves: ['Cozy Weekends'],
      coverUrl: '',
      createdAt: BASE_TS - 24 * DAY,
      updatedAt: BASE_TS - 2 * DAY,
    },
    {
      id: 'sample-metaphor',
      title: 'Metaphor: ReFantazio',
      status: 'backlog',
      platforms: ['PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'PC'],
      playingOn: 'PS5',
      playtimeHours: null,
      completedAt: '',
      releaseDate: '2024-10-11',
      notes: "Next big RPG once Baldur's Gate 3 credits roll.",
      shelves: ['2026 Priorities'],
      coverUrl: '',
      createdAt: BASE_TS - 18 * DAY,
      updatedAt: BASE_TS - 3 * DAY,
    },
    {
      id: 'sample-signalis',
      title: 'Signalis',
      status: 'backlog',
      platforms: ['PC', 'PlayStation 4', 'Xbox One', 'Nintendo Switch'],
      playingOn: 'GOG',
      playtimeHours: null,
      completedAt: '',
      releaseDate: '2022-10-27',
      notes: 'Short weekend survival horror pick — play with headphones.',
      shelves: ['Deck Verified'],
      coverUrl: '',
      createdAt: BASE_TS - 20 * DAY,
      updatedAt: BASE_TS - 5 * DAY,
    },
    {
      id: 'sample-balatro',
      title: 'Balatro',
      status: 'backlog',
      platforms: [
        'PC',
        'PlayStation 5',
        'PlayStation 4',
        'Xbox Series X|S',
        'Nintendo Switch',
        'iOS',
        'Android',
      ],
      playingOn: 'iOS',
      playtimeHours: 18,
      completedAt: '',
      releaseDate: '2024-02-20',
      notes: 'Working through Gold Stake on Blue Deck during commutes.',
      shelves: ['Cozy Weekends'],
      coverUrl: '',
      createdAt: BASE_TS - 26 * DAY,
      updatedAt: BASE_TS - 12 * DAY,
    },
    {
      id: 'sample-outer-wilds',
      title: 'Outer Wilds',
      status: 'completed',
      platforms: [
        'PC',
        'PlayStation 5',
        'PlayStation 4',
        'Xbox One',
        'Nintendo Switch',
      ],
      playingOn: 'Epic Games Store',
      playtimeHours: 26.5,
      completedAt: '2026-10-29',
      releaseDate: '2019-05-28',
      notes:
        'Unforgettable time-loop mystery. Echoes of the Eye expansion still waiting when ready.',
      shelves: ['Deck Verified'],
      coverUrl: '',
      createdAt: BASE_TS - 90 * DAY,
      updatedAt: BASE_TS - 22 * DAY,
    },
    {
      id: 'sample-sotc',
      title: 'Shadow of the Colossus',
      status: 'completed',
      platforms: ['PlayStation 2', 'PlayStation 3', 'PlayStation 4'],
      playingOn: 'Emulation',
      playtimeHours: 11.5,
      completedAt: '2026-10-16',
      releaseDate: '2005-10-18',
      notes: 'Replayed the original PS2 release upscaled at 60fps with CRT shader.',
      shelves: ['2026 Priorities'],
      coverUrl: '',
      createdAt: BASE_TS - 105 * DAY,
      updatedAt: BASE_TS - 27 * DAY,
    },
    {
      id: 'sample-hollow-knight',
      title: 'Hollow Knight',
      status: 'backlog',
      platforms: [
        'PC',
        'PlayStation 4',
        'Xbox One',
        'Nintendo Switch',
        'macOS',
        'Linux',
      ],
      playingOn: 'Steam Deck',
      playtimeHours: 48,
      completedAt: '',
      releaseDate: '2017-02-24',
      notes: 'Pantheon 3 left on Godhome save file.',
      shelves: ['Deck Verified'],
      coverUrl: '',
      createdAt: BASE_TS - 120 * DAY,
      updatedAt: BASE_TS - 30 * DAY,
    },
    {
      id: 'sample-disco',
      title: 'Disco Elysium',
      status: 'completed',
      platforms: [
        'PC',
        'PlayStation 5',
        'PlayStation 4',
        'Xbox Series X|S',
        'Nintendo Switch',
        'macOS',
        'Android',
      ],
      playingOn: 'GOG',
      playtimeHours: 31,
      completedAt: '2026-10-04',
      releaseDate: '2019-10-15',
      notes: 'High Inland Empire & Shivers detective run finished cleanly.',
      shelves: ['Cozy Weekends'],
      coverUrl: '',
      createdAt: BASE_TS - 110 * DAY,
      updatedAt: BASE_TS - 47 * DAY,
    },
    {
      id: 'sample-blue-prince',
      title: 'Blue Prince',
      status: 'wishlist',
      platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S'],
      playingOn: 'Steam',
      playtimeHours: null,
      completedAt: '',
      releaseDate: '2025-04-10',
      notes: 'Architectural puzzle roguelike — pick up during winter sale.',
      shelves: ['2026 Priorities'],
      coverUrl: '',
      createdAt: BASE_TS - 54 * DAY,
      updatedAt: BASE_TS - 54 * DAY,
    },
    {
      id: 'sample-celeste',
      title: 'Celeste',
      status: 'completed',
      platforms: [
        'PC',
        'PlayStation 4',
        'Xbox One',
        'Nintendo Switch',
        'macOS',
        'Linux',
      ],
      playingOn: 'Nintendo Switch',
      playtimeHours: 19.5,
      completedAt: '2026-09-12',
      releaseDate: '2018-01-25',
      notes: 'Main summit + all B-sides cleared handheld.',
      shelves: ['Cozy Weekends'],
      coverUrl: '',
      createdAt: BASE_TS - 160 * DAY,
      updatedAt: BASE_TS - 69 * DAY,
    },
    {
      id: 'sample-silksong',
      title: 'Hollow Knight: Silksong',
      status: 'wishlist',
      platforms: [
        'PC',
        'PlayStation 5',
        'PlayStation 4',
        'Xbox Series X|S',
        'Nintendo Switch',
        'Nintendo Switch 2',
      ],
      playingOn: 'Steam Deck',
      playtimeHours: null,
      completedAt: '',
      releaseDate: '2025-09-04',
      notes: 'Day-one handheld pickup.',
      shelves: ['Deck Verified'],
      coverUrl: '',
      createdAt: BASE_TS - 75 * DAY,
      updatedAt: BASE_TS - 75 * DAY,
    },
    {
      id: 'sample-starfield',
      title: 'Starfield',
      status: 'dropped',
      platforms: ['PC', 'Xbox Series X|S'],
      playingOn: 'PC Game Pass',
      playtimeHours: 14,
      completedAt: '',
      releaseDate: '2023-09-06',
      notes: 'Pacing lost me after 14 hours; archived to focus on tighter RPGs.',
      shelves: [],
      coverUrl: '',
      createdAt: BASE_TS - 140 * DAY,
      updatedAt: BASE_TS - 82 * DAY,
    },
  ],
};

export const FIELD_LIMITS = {
  title: 200,
  playingOn: 64,
  platform: 64,
  shelf: 64,
  notes: 10_000,
  maxPlaytimeHours: 99_999,
} as const;

const COUNT_FORMATTER = new Intl.NumberFormat(undefined);
const HOURS_FORMATTER = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

export function clampText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

export function clampNotes(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.length > FIELD_LIMITS.notes
    ? value.slice(0, FIELD_LIMITS.notes)
    : value;
}

export function clampPlaytime(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const clamped = Math.min(FIELD_LIMITS.maxPlaytimeHours, Math.max(0, value));
  return Math.round(clamped * 10) / 10;
}

const MONOGRAM_SUFFIXES = new Set(['i', 'ii', 'iii', 'iv', 'v', 'jr', 'jr.', 'sr', 'sr.']);

function toGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

export function getTitleMonogram(title: string): string {
  const clean = title.trim();
  if (!clean) return '?';
  const rawWords = clean.split(/\s+/).filter(Boolean);
  const words =
    rawWords.length > 2 && MONOGRAM_SUFFIXES.has(rawWords[rawWords.length - 1]!.toLowerCase())
      ? rawWords.slice(0, -1)
      : rawWords;

  if (words.length === 1) {
    const graphemes = toGraphemes(words[0]!);
    return graphemes.slice(0, 2).join('').toUpperCase();
  }

  return words
    .slice(0, 2)
    .map((w) => toGraphemes(w)[0] ?? '')
    .join('')
    .toUpperCase();
}

export function formatCount(count: number): string {
  if (!Number.isFinite(count)) return '0';
  return COUNT_FORMATTER.format(count);
}

export function formatShortDate(timestamp: number): string {
  return SHORT_DATE_FORMATTER.format(timestamp);
}

export function formatReleaseDate(
  releaseDate?: string,
  style: 'year' | 'month-year' | 'full' = 'month-year',
): string {
  if (!releaseDate) return '';
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(releaseDate.trim());
  if (!match) return '';
  const year = match[1]!;
  if (style === 'year' || !match[2]) return year;
  const monthIdx = Number(match[2]) - 1;
  const monthName = SHORT_MONTHS[monthIdx];
  if (!monthName) return year;
  if (style === 'full' && match[3]) {
    const day = Number(match[3]);
    if (day >= 1 && day <= 31) return `${monthName} ${day}, ${year}`;
  }
  return `${monthName} ${year}`;
}

export function formatPlaytime(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) return '—';
  const safe = Math.max(0, Math.round(hours * 10) / 10);
  return `${HOURS_FORMATTER.format(safe)}h`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
