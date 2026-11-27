import { SAMPLE_LIBRARY, type Game, type GameStatus, type LibraryState } from './types';

const DAY = 86_400_000;
const BASE_TS = new Date('2026-11-20T12:00:00Z').getTime();

// Inline extreme-aspect & dark-on-dark SVG data URLs for realistic media stress testing
const PANORAMA_4000x200_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200" viewBox="0 0 4000 200"><defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#1d3557"/><stop offset="50%" stop-color="#e63946"/><stop offset="100%" stop-color="#457b9d"/></linearGradient></defs><rect width="4000" height="200" fill="url(#p)"/><text x="2000" y="122" font-family="sans-serif" font-size="88" font-weight="700" fill="#ffffff" text-anchor="middle">4000×200 ULTRA-WIDE PANORAMA COVER ART</text></svg>',
  );

const TALL_200x4000_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="4000" viewBox="0 0 200 4000"><defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2a9d8f"/><stop offset="50%" stop-color="#e9c46a"/><stop offset="100%" stop-color="#264653"/></linearGradient></defs><rect width="200" height="4000" fill="url(#t)"/><circle cx="100" cy="2000" r="76" fill="#111827"/></svg>',
  );

const TRANSPARENT_DARK_LOGO_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><g fill="#12141a" stroke="#181b22" stroke-width="4"><polygon points="200,32 252,188 112,92 288,92 148,188"/><text x="200" y="222" font-family="sans-serif" font-size="22" font-weight="700" text-anchor="middle">DARK TRANSPARENT PNG LOGO</text></g></svg>',
  );

const LONG_NOTES_2000 = [
  'Act IV endgame prep — keep Estelle, Lloyd, and Rean geared with Speed +40 quartz before the final Reverie Corridor stratum.',
  'Testing multiline notes with literal code: <script>alert(1)</script> &amp; **bold** markdown syntax.',
  'URL reference without spaces: https://example.com/workspaces/acme/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved',
  Array.from(
    { length: 24 },
    (_, i) =>
      `Session ${i + 1}: cleared floor ${i + 1} boss encounter, logged drop tables, verified party quartz synergies and backup save slot #${i + 10}.`,
  ).join(' '),
].join('\n\n');

const TWELVE_SHELVES = [
  'backlogged-jrpgs-requiring-over-one-hundred-hours-to-complete',
  '2026 Priorities',
  'Deck Verified',
  'Cozy Weekends',
  'Couch Co-op',
  'Speedrun Practice',
  'Retro Preservation',
  'Soundtrack Favorites',
  'Handheld Commute',
  'Platinum Hunt',
  'Benachrichtigungseinstellungen',
  'Needs DLC Finish',
];

export const WORST_CASE_LIBRARY: LibraryState = {
  sampleMode: false,
  shelves: TWELVE_SHELVES,
  games: [
    {
      id: 'wc-1-long-broken',
      title:
        "The Legend of Heroes: Trails into Reverie — Special Deluxe Collector's Edition (Director's Cut) III",
      status: 'playing',
      platforms: [
        'PC',
        'PlayStation 5',
        'PlayStation 4',
        'Nintendo Switch',
        'Nintendo Switch 2',
        'Xbox Series X|S',
        'Xbox One',
        'macOS',
        'Linux',
        'Steam Deck',
        'iOS',
        'Android',
        'PlayStation Vita',
        'Nintendo 3DS',
      ],
      playingOn: 'Emulation · RetroArch-PlayStation-Portable-PPSSPP-Standalone',
      playtimeHours: 1284.3333333333333,
      completedAt: '',
      releaseDate: '2023-07-07',
      notes: LONG_NOTES_2000,
      shelves: TWELVE_SHELVES,
      coverUrl: 'https://example.test/covers/missing-404.jpg',
      createdAt: BASE_TS - 40 * DAY,
      updatedAt: BASE_TS,
    },
    {
      id: 'wc-2-vietnamese-panorama',
      title: 'Đặng Thị Ngọc Hân: Hành Trình Phương Đông',
      status: 'playing',
      platforms: ['PlayStation Portable', 'Nintendo Switch 2'],
      playingOn: '',
      playtimeHours: 0,
      completedAt: '',
      releaseDate: '',
      notes: 'Checking stacked Vietnamese diacritics, 0h playtime, missing release date, and 4000×200 panorama cover.',
      shelves: ['Cozy Weekends'],
      coverUrl: PANORAMA_4000x200_SVG,
      createdAt: BASE_TS - 30 * DAY,
      updatedAt: BASE_TS - 1 * DAY,
    },
    {
      id: 'wc-3-emoji-monogram',
      title: "🦊 Fox & 👩🏽‍💻 Priya's Chronicles",
      status: 'playing',
      platforms: ['PC', 'macOS'],
      playingOn: 'Steam',
      playtimeHours: 0.1 + 0.2,
      completedAt: '',
      releaseDate: '2024-09-14',
      notes: 'Emoji-first title with ZWJ sequence and no cover image — exposes naive w[0] surrogate-pair slicing.',
      shelves: ['Deck Verified'],
      coverUrl: '',
      createdAt: BASE_TS - 25 * DAY,
      updatedAt: BASE_TS - 2 * DAY,
    },
    {
      id: 'wc-4-rtl-tall',
      title: 'نور الهدى: أسطورة الصحراء',
      status: 'playing',
      platforms: ['PC'],
      playingOn: 'GOG',
      playtimeHours: 9999.5,
      completedAt: '',
      releaseDate: '1970-01-01',
      notes: 'ملاحظات عربية لاختبار اتجاه النص والرموز مع صورة غلاف طويلة جداً.',
      shelves: ['2026 Priorities'],
      coverUrl: TALL_200x4000_SVG,
      createdAt: BASE_TS - 20 * DAY,
      updatedAt: BASE_TS - 3 * DAY,
    },
    {
      id: 'wc-5-cjk-transparent',
      title: '王秀英の伝説：完全版',
      status: 'playing',
      platforms: [],
      playingOn: 'Steam',
      playtimeHours: 1,
      completedAt: '',
      releaseDate: '2028-11-15',
      notes: 'CJK title with zero platforms, future release date, and dark transparent logo on dark card.',
      shelves: [],
      coverUrl: TRANSPARENT_DARK_LOGO_SVG,
      createdAt: BASE_TS - 18 * DAY,
      updatedAt: BASE_TS - 4 * DAY,
    },
    {
      id: 'wc-6-single-char-german',
      title: '  J  ',
      status: 'playing',
      platforms: ['Benachrichtigungseinstellungen'],
      playingOn: 'Benachrichtigungseinstellungen',
      playtimeHours: -42.5,
      completedAt: '',
      releaseDate: '2025-12-31',
      notes: 'Leading/trailing spaces, 1-char title, negative hours, and unbreakable 30-char German compound.',
      shelves: ['backlogged-jrpgs-requiring-over-one-hundred-hours-to-complete'],
      coverUrl: '',
      createdAt: BASE_TS - 15 * DAY,
      updatedAt: BASE_TS - 5 * DAY,
    },
    {
      id: 'wc-7-xss-markdown',
      title: '<script>alert(1)</script> &amp; **bold** Edition',
      status: 'completed',
      platforms: ['PC', 'PlayStation 5'],
      playingOn: 'Epic Games Store',
      playtimeHours: 142.5,
      completedAt: '2025-12-31',
      releaseDate: '2021-04-20',
      notes: 'Line one\nLine two\n<img src=x onerror=alert(1)>',
      shelves: ['Platinum Hunt'],
      coverUrl: '',
      createdAt: BASE_TS - 50 * DAY,
      updatedAt: BASE_TS - 6 * DAY,
    },
    {
      id: 'wc-8-dup-1',
      title: 'Hollow Knight',
      status: 'backlog',
      platforms: ['PC', 'Nintendo Switch'],
      playingOn: 'Steam Deck',
      playtimeHours: 48,
      completedAt: '',
      releaseDate: '2017-02-24',
      notes: 'Duplicate title #1 (Steam Deck save).',
      shelves: ['Deck Verified'],
      coverUrl: '',
      createdAt: BASE_TS - 60 * DAY,
      updatedAt: BASE_TS - 7 * DAY,
    },
    {
      id: 'wc-9-dup-2',
      title: 'Hollow Knight',
      status: 'wishlist',
      platforms: ['PlayStation 5', 'Nintendo Switch'],
      playingOn: 'Nintendo Switch',
      playtimeHours: null,
      completedAt: '',
      releaseDate: '2017-02-24',
      notes: 'Duplicate title #2 (physical Switch copy).',
      shelves: ['Retro Preservation'],
      coverUrl: '',
      createdAt: BASE_TS - 61 * DAY,
      updatedAt: BASE_TS - 8 * DAY,
    },
    {
      id: 'wc-10-irish-german',
      title: "Seán O'Brien-Ó Súilleabháin: Benachrichtigungseinstellungen",
      status: 'dropped',
      platforms: ['PlayStation 2', 'PC'],
      playingOn: 'Emulation',
      playtimeHours: 6.5,
      completedAt: '',
      releaseDate: '2004-11-09',
      notes: 'First line of notes\nSecond line after newline\nThird line.',
      shelves: ['Benachrichtigungseinstellungen'],
      coverUrl: '',
      createdAt: BASE_TS - 70 * DAY,
      updatedAt: BASE_TS - 9 * DAY,
    },
    {
      id: 'wc-11-lowercase',
      title: 'dana',
      status: 'backlog',
      platforms: ['iOS', 'Android'],
      playingOn: 'iOS',
      playtimeHours: null,
      completedAt: '',
      releaseDate: '2026-02-14',
      notes: '',
      shelves: [],
      coverUrl: '',
      createdAt: BASE_TS - 75 * DAY,
      updatedAt: BASE_TS - 10 * DAY,
    },
    {
      id: 'wc-12-suffix',
      title: 'Christopher Alexander Montgomery III',
      status: 'completed',
      platforms: ['Xbox Series X|S', 'PC'],
      playingOn: 'PC Game Pass',
      playtimeHours: 1,
      completedAt: '1970-01-01',
      releaseDate: '2018-05-01',
      notes: 'Long name with Roman numeral suffix and 1970-01-01 completed date.',
      shelves: ['2026 Priorities'],
      coverUrl: '',
      createdAt: BASE_TS - 80 * DAY,
      updatedAt: BASE_TS - 11 * DAY,
    },
  ],
};

export const EMPTY_LIBRARY: LibraryState = {
  sampleMode: false,
  shelves: [],
  games: [],
};

export const ONE_GAME_LIBRARY: LibraryState = {
  sampleMode: false,
  shelves: ['2026 Priorities'],
  games: [
    {
      ...SAMPLE_LIBRARY.games[0]!,
      id: 'one-bg3',
      platforms: ['PC'],
      shelves: ['2026 Priorities'],
    },
  ],
};

const HUGE_STATUSES: GameStatus[] = [
  'backlog',
  'completed',
  'wishlist',
  'dropped',
];
const HUGE_PLATFORMS = [
  ['PC', 'PlayStation 5'],
  ['Nintendo Switch', 'PC'],
  ['PlayStation 5', 'Xbox Series X|S', 'PC'],
  ['PlayStation 2'],
  ['iOS', 'Android', 'PC'],
];
const HUGE_PLAYING_ON = [
  'Steam',
  'Steam Deck',
  'PS5',
  'Nintendo Switch',
  'GOG',
  'PC Game Pass',
  'Emulation',
];
const HUGE_PREFIXES = [
  'Chronicles of',
  'Tales of',
  'Echoes of',
  'Return to',
  'Shadow of',
  'Starlight',
  'Iron',
  'Verdant',
  'Obsidian',
  'Sunken',
];
const HUGE_NOUNS = [
  'Valeria',
  'Aethelgard',
  'Solstice',
  'Kestrel',
  'Meridian',
  'Cinderfall',
  'Hollowdeep',
  'Valkyrie',
  'Drifter',
  'Bastion',
];

export function buildHugeLibrary(count = 1000): LibraryState {
  const games: Game[] = [];
  for (let i = 0; i < count; i++) {
    const isPlaying = i < 18;
    const status: GameStatus = isPlaying
      ? 'playing'
      : HUGE_STATUSES[i % HUGE_STATUSES.length]!;
    const year = 1995 + (i % 32);
    const month = String((i % 12) + 1).padStart(2, '0');
    const day = String((i % 28) + 1).padStart(2, '0');
    games.push({
      id: `huge-${i + 1}`,
      title: `${HUGE_PREFIXES[i % HUGE_PREFIXES.length]} ${HUGE_NOUNS[Math.floor(i / 10) % HUGE_NOUNS.length]} ${Math.floor(i / 100) + 1}`,
      status,
      platforms: HUGE_PLATFORMS[i % HUGE_PLATFORMS.length]!,
      playingOn: HUGE_PLAYING_ON[i % HUGE_PLAYING_ON.length]!,
      playtimeHours: i % 4 === 0 ? null : Number(((i % 120) + 0.5).toFixed(1)),
      completedAt: status === 'completed' ? `${year}-${month}-${day}` : '',
      releaseDate: `${year}-${month}-${day}`,
      notes:
        i % 5 === 0
          ? `Long backlog entry #${i + 1} with notes to check unpaginated scrolling.`
          : '',
      shelves: i % 3 === 0 ? ['2026 Priorities'] : i % 3 === 1 ? ['Deck Verified'] : [],
      coverUrl: '',
      createdAt: BASE_TS - (i + 1) * DAY,
      updatedAt: BASE_TS - i * 3_600_000,
    });
  }
  return {
    sampleMode: false,
    shelves: ['2026 Priorities', 'Deck Verified', 'Cozy Weekends'],
    games,
  };
}

export type BreakUiMode = 'demo' | 'worst' | 'empty' | 'one' | 'huge';

export function getBreakUiFixture(mode: BreakUiMode): LibraryState {
  switch (mode) {
    case 'demo':
      return structuredClone(SAMPLE_LIBRARY);
    case 'worst':
      return structuredClone(WORST_CASE_LIBRARY);
    case 'empty':
      return structuredClone(EMPTY_LIBRARY);
    case 'one':
      return structuredClone(ONE_GAME_LIBRARY);
    case 'huge':
      return buildHugeLibrary(1000);
  }
}
