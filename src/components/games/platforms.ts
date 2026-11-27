export type PlatformCategory =
  | 'PlayStation'
  | 'Xbox'
  | 'Nintendo'
  | 'PC'
  | 'Mobile'
  | 'Classic';

export interface PlatformOption {
  value: string;
  shortLabel: string;
  category: PlatformCategory;
  aliases?: string[];
}

export const PLATFORM_CATEGORIES: PlatformCategory[] = [
  'PlayStation',
  'Xbox',
  'Nintendo',
  'PC',
  'Mobile',
  'Classic',
];

export const PLATFORM_CATEGORY_COLORS: Record<PlatformCategory | 'Other', string> = {
  PlayStation: '#60a5fa',
  Xbox: '#4ade80',
  Nintendo: '#f87171',
  PC: '#cbd5e1',
  Mobile: '#c084fc',
  Classic: '#fb923c',
  Other: '#94a3b8',
};

export const PLATFORM_CATALOG: PlatformOption[] = [
  // PlayStation
  {
    value: 'PlayStation 5',
    shortLabel: 'PS5',
    category: 'PlayStation',
    aliases: ['ps5', 'ps 5', 'playstation5'],
  },
  {
    value: 'PlayStation 4',
    shortLabel: 'PS4',
    category: 'PlayStation',
    aliases: ['ps4', 'ps 4', 'playstation4'],
  },
  {
    value: 'PlayStation 3',
    shortLabel: 'PS3',
    category: 'PlayStation',
    aliases: ['ps3', 'ps 3', 'playstation3'],
  },
  {
    value: 'PlayStation 2',
    shortLabel: 'PS2',
    category: 'PlayStation',
    aliases: ['ps2', 'ps 2', 'playstation2'],
  },
  {
    value: 'PlayStation',
    shortLabel: 'PS1',
    category: 'PlayStation',
    aliases: ['ps1', 'psx', 'ps 1', 'playstation 1'],
  },
  {
    value: 'PS Vita',
    shortLabel: 'Vita',
    category: 'PlayStation',
    aliases: ['vita', 'playstation vita', 'psvita'],
  },
  {
    value: 'PSP',
    shortLabel: 'PSP',
    category: 'PlayStation',
    aliases: ['playstation portable'],
  },

  // Xbox
  {
    value: 'Xbox Series X|S',
    shortLabel: 'Xbox X|S',
    category: 'Xbox',
    aliases: [
      'xbox series x',
      'xbox series s',
      'xbox series x/s',
      'xbox series s/x',
      'xsx',
      'xss',
      'series x',
    ],
  },
  {
    value: 'Xbox One',
    shortLabel: 'Xbox One',
    category: 'Xbox',
    aliases: ['xbone', 'xone', 'xb1'],
  },
  {
    value: 'Xbox 360',
    shortLabel: 'X360',
    category: 'Xbox',
    aliases: ['x360', '360'],
  },
  {
    value: 'Xbox',
    shortLabel: 'Xbox',
    category: 'Xbox',
    aliases: ['original xbox', 'og xbox'],
  },

  // Nintendo
  {
    value: 'Nintendo Switch 2',
    shortLabel: 'Switch 2',
    category: 'Nintendo',
    aliases: ['switch 2', 'ns2'],
  },
  {
    value: 'Nintendo Switch',
    shortLabel: 'Switch',
    category: 'Nintendo',
    aliases: ['switch', 'ns'],
  },
  {
    value: 'Wii U',
    shortLabel: 'Wii U',
    category: 'Nintendo',
    aliases: ['nintendo wii u', 'wiiu'],
  },
  {
    value: 'Wii',
    shortLabel: 'Wii',
    category: 'Nintendo',
    aliases: ['nintendo wii'],
  },
  {
    value: 'GameCube',
    shortLabel: 'GCN',
    category: 'Nintendo',
    aliases: ['nintendo gamecube', 'gcn', 'ngc'],
  },
  {
    value: 'Nintendo 64',
    shortLabel: 'N64',
    category: 'Nintendo',
    aliases: ['n64'],
  },
  {
    value: 'SNES',
    shortLabel: 'SNES',
    category: 'Nintendo',
    aliases: ['super nintendo', 'super nes', 'super famicom'],
  },
  {
    value: 'NES',
    shortLabel: 'NES',
    category: 'Nintendo',
    aliases: ['nintendo entertainment system', 'famicom'],
  },
  {
    value: 'Nintendo 3DS',
    shortLabel: '3DS',
    category: 'Nintendo',
    aliases: ['3ds'],
  },
  {
    value: 'Nintendo DS',
    shortLabel: 'DS',
    category: 'Nintendo',
    aliases: ['ds', 'nds'],
  },
  {
    value: 'Game Boy Advance',
    shortLabel: 'GBA',
    category: 'Nintendo',
    aliases: ['gba'],
  },
  {
    value: 'Game Boy',
    shortLabel: 'GB',
    category: 'Nintendo',
    aliases: ['gb', 'gbc', 'game boy color'],
  },

  // PC
  {
    value: 'PC',
    shortLabel: 'PC',
    category: 'PC',
    aliases: ['windows', 'win', 'microsoft windows', 'pc (windows)'],
  },
  {
    value: 'macOS',
    shortLabel: 'macOS',
    category: 'PC',
    aliases: ['mac', 'os x', 'osx', 'apple mac'],
  },
  {
    value: 'Linux',
    shortLabel: 'Linux',
    category: 'PC',
    aliases: ['steamos'],
  },

  // Mobile
  {
    value: 'iOS',
    shortLabel: 'iOS',
    category: 'Mobile',
    aliases: ['iphone', 'ipad', 'ipados', 'apple ios'],
  },
  {
    value: 'Android',
    shortLabel: 'Android',
    category: 'Mobile',
    aliases: ['google android'],
  },

  // Classic & Other
  {
    value: 'Sega Dreamcast',
    shortLabel: 'Dreamcast',
    category: 'Classic',
    aliases: ['dreamcast', 'dc'],
  },
  {
    value: 'Sega Saturn',
    shortLabel: 'Saturn',
    category: 'Classic',
    aliases: ['saturn'],
  },
  {
    value: 'Sega Genesis',
    shortLabel: 'Genesis',
    category: 'Classic',
    aliases: ['genesis', 'mega drive', 'sega mega drive'],
  },
  {
    value: 'Arcade',
    shortLabel: 'Arcade',
    category: 'Classic',
    aliases: ['coin-op', 'mame'],
  },
];

export const PLATFORMS_BY_CATEGORY: Record<PlatformCategory, PlatformOption[]> = {
  PlayStation: PLATFORM_CATALOG.filter((p) => p.category === 'PlayStation'),
  Xbox: PLATFORM_CATALOG.filter((p) => p.category === 'Xbox'),
  Nintendo: PLATFORM_CATALOG.filter((p) => p.category === 'Nintendo'),
  PC: PLATFORM_CATALOG.filter((p) => p.category === 'PC'),
  Mobile: PLATFORM_CATALOG.filter((p) => p.category === 'Mobile'),
  Classic: PLATFORM_CATALOG.filter((p) => p.category === 'Classic'),
};

const PLATFORM_LOOKUP = new Map<string, PlatformOption>();
for (const option of PLATFORM_CATALOG) {
  PLATFORM_LOOKUP.set(option.value.toLowerCase(), option);
  PLATFORM_LOOKUP.set(option.shortLabel.toLowerCase(), option);
  for (const alias of option.aliases ?? []) {
    PLATFORM_LOOKUP.set(alias.toLowerCase(), option);
  }
}

export type PlayingOnCategory =
  | 'PC Storefronts'
  | 'Consoles & Handhelds'
  | 'Mobile'
  | 'Emulation & Cloud';

export interface PlayingOnOption {
  value: string;
  category: PlayingOnCategory;
  defaultPlatform?: string;
  /** Canonical platforms from `PLATFORM_CATALOG` that unlock this Playing On option. */
  compatiblePlatforms?: readonly string[];
  /** Always available regardless of a game's released platforms (e.g., Emulation). */
  alwaysAvailable?: boolean;
  aliases?: string[];
}

export const PLAYING_ON_CATEGORIES: PlayingOnCategory[] = [
  'PC Storefronts',
  'Consoles & Handhelds',
  'Mobile',
  'Emulation & Cloud',
];

export const PLAYING_ON_CATEGORY_COLORS: Record<PlayingOnCategory | 'Other', string> = {
  'PC Storefronts': '#38bdf8',
  'Consoles & Handhelds': '#60a5fa',
  Mobile: '#c084fc',
  'Emulation & Cloud': '#fb923c',
  Other: '#94a3b8',
};

export const PLAYING_ON_CATALOG: PlayingOnOption[] = [
  // PC Storefronts
  {
    value: 'Steam',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'macOS', 'Linux'],
    aliases: ['pc · steam', 'pc - steam', 'steam store'],
  },
  {
    value: 'Epic Games Store',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'macOS', 'Linux'],
    aliases: ['epic', 'epic store', 'epic games', 'egs', 'pc · epic'],
  },
  {
    value: 'GOG',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'macOS', 'Linux'],
    aliases: ['gog.com', 'gog galaxy', 'pc · gog'],
  },
  {
    value: 'PC Game Pass',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC'],
    aliases: ['game pass', 'xbox game pass pc', 'pc · game pass'],
  },
  {
    value: 'EA App',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'macOS'],
    aliases: ['origin', 'ea play'],
  },
  {
    value: 'Ubisoft Connect',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC'],
    aliases: ['uplay', 'ubisoft'],
  },
  {
    value: 'Battle.net',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'macOS'],
    aliases: ['battlenet', 'blizzard'],
  },
  {
    value: 'Itch.io',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'macOS', 'Linux'],
    aliases: ['itch'],
  },
  {
    value: 'Standalone / DRM-Free',
    category: 'PC Storefronts',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'macOS', 'Linux'],
    aliases: ['standalone', 'drm-free', 'direct'],
  },

  // Consoles & Handhelds
  {
    value: 'PS5',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PlayStation 5',
    compatiblePlatforms: ['PlayStation 5'],
    aliases: ['playstation 5'],
  },
  {
    value: 'PS4',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PlayStation 4',
    compatiblePlatforms: ['PlayStation 4'],
    aliases: ['playstation 4'],
  },
  {
    value: 'PS3',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PlayStation 3',
    compatiblePlatforms: ['PlayStation 3'],
    aliases: ['playstation 3'],
  },
  {
    value: 'PS2',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PlayStation 2',
    compatiblePlatforms: ['PlayStation 2'],
    aliases: ['playstation 2'],
  },
  {
    value: 'PS1',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PlayStation',
    compatiblePlatforms: ['PlayStation'],
    aliases: ['psx', 'playstation', 'playstation 1'],
  },
  {
    value: 'PS Vita',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PS Vita',
    compatiblePlatforms: ['PS Vita'],
    aliases: ['vita', 'playstation vita', 'psvita'],
  },
  {
    value: 'PSP',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PSP',
    compatiblePlatforms: ['PSP'],
    aliases: ['playstation portable'],
  },
  {
    value: 'Xbox Series X|S',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Xbox Series X|S',
    compatiblePlatforms: ['Xbox Series X|S'],
    aliases: ['xbox series x', 'xbox series s', 'xsx', 'xss'],
  },
  {
    value: 'Xbox One',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Xbox One',
    compatiblePlatforms: ['Xbox One'],
  },
  {
    value: 'Xbox 360',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Xbox 360',
    compatiblePlatforms: ['Xbox 360'],
  },
  {
    value: 'Xbox',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Xbox',
    compatiblePlatforms: ['Xbox'],
    aliases: ['original xbox', 'og xbox'],
  },
  {
    value: 'Nintendo Switch 2',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Nintendo Switch 2',
    compatiblePlatforms: ['Nintendo Switch 2'],
    aliases: ['switch 2'],
  },
  {
    value: 'Nintendo Switch',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Nintendo Switch',
    compatiblePlatforms: ['Nintendo Switch'],
    aliases: ['switch'],
  },
  {
    value: 'Wii U',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Wii U',
    compatiblePlatforms: ['Wii U'],
    aliases: ['nintendo wii u', 'wiiu'],
  },
  {
    value: 'Wii',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Wii',
    compatiblePlatforms: ['Wii'],
    aliases: ['nintendo wii'],
  },
  {
    value: 'GameCube',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'GameCube',
    compatiblePlatforms: ['GameCube'],
    aliases: ['nintendo gamecube', 'gcn'],
  },
  {
    value: 'Nintendo 64',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Nintendo 64',
    compatiblePlatforms: ['Nintendo 64'],
    aliases: ['n64'],
  },
  {
    value: 'SNES',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'SNES',
    compatiblePlatforms: ['SNES'],
    aliases: ['super nintendo', 'super nes'],
  },
  {
    value: 'NES',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'NES',
    compatiblePlatforms: ['NES'],
    aliases: ['nintendo entertainment system'],
  },
  {
    value: 'Nintendo 3DS',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Nintendo 3DS',
    compatiblePlatforms: ['Nintendo 3DS'],
    aliases: ['3ds'],
  },
  {
    value: 'Nintendo DS',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Nintendo DS',
    compatiblePlatforms: ['Nintendo DS'],
    aliases: ['ds', 'nds'],
  },
  {
    value: 'Game Boy Advance',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Game Boy Advance',
    compatiblePlatforms: ['Game Boy Advance'],
    aliases: ['gba'],
  },
  {
    value: 'Game Boy',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Game Boy',
    compatiblePlatforms: ['Game Boy'],
    aliases: ['gb', 'gbc', 'game boy color'],
  },
  {
    value: 'Sega Dreamcast',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Sega Dreamcast',
    compatiblePlatforms: ['Sega Dreamcast'],
    aliases: ['dreamcast'],
  },
  {
    value: 'Sega Saturn',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Sega Saturn',
    compatiblePlatforms: ['Sega Saturn'],
    aliases: ['saturn'],
  },
  {
    value: 'Sega Genesis',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Sega Genesis',
    compatiblePlatforms: ['Sega Genesis'],
    aliases: ['genesis', 'mega drive'],
  },
  {
    value: 'Arcade',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'Arcade',
    compatiblePlatforms: ['Arcade'],
  },
  {
    value: 'Steam Deck',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'Linux'],
    aliases: ['deck'],
  },
  {
    value: 'Handheld PC',
    category: 'Consoles & Handhelds',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC', 'Linux'],
    aliases: ['rog ally', 'legion go'],
  },

  // Mobile
  {
    value: 'iOS',
    category: 'Mobile',
    defaultPlatform: 'iOS',
    compatiblePlatforms: ['iOS'],
    aliases: ['ios app store', 'app store', 'iphone', 'ipad'],
  },
  {
    value: 'Android',
    category: 'Mobile',
    defaultPlatform: 'Android',
    compatiblePlatforms: ['Android'],
    aliases: ['google play', 'play store'],
  },
  {
    value: 'Apple Arcade',
    category: 'Mobile',
    defaultPlatform: 'iOS',
    compatiblePlatforms: ['iOS'],
  },

  // Emulation & Cloud
  {
    value: 'Emulation',
    category: 'Emulation & Cloud',
    alwaysAvailable: true,
    aliases: [
      'emulator',
      'emu',
      'pcsx2',
      'rpcs3',
      'dolphin',
      'retroarch',
      'emulation · pcsx2',
      'emulation · rpcs3',
      'emulation · dolphin',
      'emulation · retroarch',
    ],
  },
  {
    value: 'GeForce NOW',
    category: 'Emulation & Cloud',
    defaultPlatform: 'PC',
    compatiblePlatforms: ['PC'],
    aliases: ['geforce now', 'gfn'],
  },
  {
    value: 'Xbox Cloud Gaming',
    category: 'Emulation & Cloud',
    defaultPlatform: 'Xbox Series X|S',
    compatiblePlatforms: ['Xbox Series X|S', 'Xbox One'],
    aliases: ['xcloud'],
  },
];

export const PLAYING_ON_BY_CATEGORY: Record<PlayingOnCategory, PlayingOnOption[]> = {
  'PC Storefronts': PLAYING_ON_CATALOG.filter((p) => p.category === 'PC Storefronts'),
  'Consoles & Handhelds': PLAYING_ON_CATALOG.filter(
    (p) => p.category === 'Consoles & Handhelds',
  ),
  Mobile: PLAYING_ON_CATALOG.filter((p) => p.category === 'Mobile'),
  'Emulation & Cloud': PLAYING_ON_CATALOG.filter(
    (p) => p.category === 'Emulation & Cloud',
  ),
};

const PLAYING_ON_LOOKUP = new Map<string, PlayingOnOption>();
for (const option of PLAYING_ON_CATALOG) {
  PLAYING_ON_LOOKUP.set(option.value.toLowerCase(), option);
  for (const alias of option.aliases ?? []) {
    PLAYING_ON_LOOKUP.set(alias.toLowerCase(), option);
  }
}

export function canonicalizePlatform(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hit = PLATFORM_LOOKUP.get(trimmed.toLowerCase());
  return hit ? hit.value : trimmed;
}

export function normalizeGamePlatforms(
  platforms: readonly string[] | string | null | undefined,
): string[] {
  if (!platforms) return [];
  const rawList =
    typeof platforms === 'string'
      ? [platforms]
      : Array.isArray(platforms)
        ? platforms
        : [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const canonical = canonicalizePlatform(item);
    if (!canonical) continue;
    const key = canonical.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(canonical);
  }

  return result;
}

export function formatPlatformShort(platform: string): string {
  const trimmed = platform.trim();
  if (!trimmed) return '';
  const hit = PLATFORM_LOOKUP.get(trimmed.toLowerCase());
  return hit ? hit.shortLabel : trimmed;
}

export function getPlatformCategory(platform: string): PlatformCategory | 'Other' {
  const trimmed = platform.trim();
  if (!trimmed) return 'Other';
  const hit = PLATFORM_LOOKUP.get(trimmed.toLowerCase());
  if (hit) return hit.category;
  const lower = trimmed.toLowerCase();
  if (lower.includes('playstation') || /\bps[1-5x]?\b/.test(lower)) return 'PlayStation';
  if (lower.includes('xbox')) return 'Xbox';
  if (
    lower.includes('nintendo') ||
    lower.includes('switch') ||
    lower.includes('game boy') ||
    lower.includes('wii')
  ) {
    return 'Nintendo';
  }
  if (lower.includes('ios') || lower.includes('android') || lower.includes('mobile')) {
    return 'Mobile';
  }
  if (lower.includes('pc') || lower.includes('windows') || lower.includes('mac') || lower.includes('linux')) {
    return 'PC';
  }
  return 'Other';
}

export function getPlatformColor(platform: string): string {
  const lower = canonicalizePlatform(platform).toLowerCase();
  if (
    lower === 'ios' ||
    lower === 'macos' ||
    lower.includes('apple') ||
    lower.includes('iphone') ||
    lower.includes('ipad')
  ) {
    return PLATFORM_CATEGORY_COLORS.PC;
  }
  return PLATFORM_CATEGORY_COLORS[getPlatformCategory(platform)];
}

export function getPlayingOnColor(playingOn: string): string {
  const lower = canonicalizePlayingOn(playingOn).toLowerCase();
  if (
    lower === 'ios' ||
    lower.includes('apple') ||
    lower.includes('iphone') ||
    lower.includes('ipad')
  ) {
    return PLATFORM_CATEGORY_COLORS.PC;
  }
  return PLAYING_ON_CATEGORY_COLORS[getPlayingOnCategory(playingOn)];
}

export function canonicalizePlayingOn(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  // Collapse legacy per-emulator entries (e.g. "Emulation · PCSX2", "Emulation - RPCS3")
  // into the single canonical "Emulation" destination.
  if (
    lower === 'emulation' ||
    lower.startsWith('emulation ·') ||
    lower.startsWith('emulation -') ||
    lower.startsWith('emulation:')
  ) {
    return 'Emulation';
  }
  const hit = PLAYING_ON_LOOKUP.get(lower);
  return hit ? hit.value : trimmed;
}

/**
 * Returns the Playing On options that can be selected for a game with the given
 * available platforms.
 *
 * - When `availablePlatforms` is omitted (`undefined`), returns the full catalog.
 * - When provided, returns only options compatible with those platforms plus
 *   always-available options (`Emulation`), and any custom platform names on the game.
 */
export function getAvailablePlayingOnOptions(
  availablePlatforms?: readonly string[],
): PlayingOnOption[] {
  if (availablePlatforms === undefined) {
    return PLAYING_ON_CATALOG;
  }

  const normalized = normalizeGamePlatforms(availablePlatforms);
  const platformSet = new Set(normalized.map((p) => p.toLowerCase()));
  const matchedPlatforms = new Set<string>();

  const options = PLAYING_ON_CATALOG.filter((opt) => {
    if (opt.alwaysAvailable) return true;
    const compatible = opt.compatiblePlatforms ?? (opt.defaultPlatform ? [opt.defaultPlatform] : []);
    let matched = false;
    for (const p of compatible) {
      const key = p.toLowerCase();
      if (platformSet.has(key)) {
        matchedPlatforms.add(key);
        matched = true;
      }
    }
    return matched;
  });

  // Ensure any non-catalog custom platform assigned to the game can still be picked.
  const extras: PlayingOnOption[] = [];
  for (const platform of normalized) {
    const key = platform.toLowerCase();
    if (matchedPlatforms.has(key)) continue;
    const cat = getPlatformCategory(platform);
    const playingCategory: PlayingOnCategory =
      cat === 'Mobile'
        ? 'Mobile'
        : cat === 'PC'
          ? 'PC Storefronts'
          : 'Consoles & Handhelds';
    extras.push({
      value: platform,
      category: playingCategory,
      defaultPlatform: platform,
      compatiblePlatforms: [platform],
    });
  }

  return extras.length > 0 ? [...options, ...extras] : options;
}

/**
 * Checks whether a `playingOn` value is valid for a game with `availablePlatforms`.
 * Empty string (Unassigned) and `Emulation` are always allowed.
 */
export function isPlayingOnAllowedForPlatforms(
  playingOn: string,
  availablePlatforms?: readonly string[],
): boolean {
  const canonical = canonicalizePlayingOn(playingOn);
  if (!canonical) return true;
  if (availablePlatforms === undefined) return true;
  const allowed = getAvailablePlayingOnOptions(availablePlatforms);
  const lower = canonical.toLowerCase();
  return allowed.some((opt) => opt.value.toLowerCase() === lower);
}

export function getPlayingOnCategory(playingOn: string): PlayingOnCategory | 'Other' {
  const trimmed = playingOn.trim();
  if (!trimmed) return 'Other';
  const canonical = canonicalizePlayingOn(trimmed);
  const hit = PLAYING_ON_LOOKUP.get(canonical.toLowerCase());
  if (hit) return hit.category;
  const lower = trimmed.toLowerCase();
  if (lower.includes('emulat') || lower.includes('cloud') || lower.includes('retroarch')) {
    return 'Emulation & Cloud';
  }
  if (lower.includes('steam') || lower.includes('epic') || lower.includes('gog') || lower.includes('itch')) {
    return 'PC Storefronts';
  }
  if (lower.includes('ios') || lower.includes('android') || lower.includes('apple arcade')) {
    return 'Mobile';
  }
  if (
    lower.includes('ps') ||
    lower.includes('playstation') ||
    lower.includes('xbox') ||
    lower.includes('switch') ||
    lower.includes('deck') ||
    lower.includes('nintendo') ||
    lower.includes('wii') ||
    lower.includes('gamecube') ||
    lower.includes('game boy') ||
    lower.includes('sega') ||
    lower.includes('arcade')
  ) {
    return 'Consoles & Handhelds';
  }
  return 'Other';
}

export function inferDefaultPlatformForPlayingOn(playingOn: string): string | null {
  const trimmed = playingOn.trim();
  if (!trimmed) return null;
  const canonical = canonicalizePlayingOn(trimmed);
  const hit = PLAYING_ON_LOOKUP.get(canonical.toLowerCase());
  return hit?.defaultPlatform ?? null;
}

/**
 * Migrates a legacy single-string `platform` field (e.g. `"PC · Steam"`, `"Switch"`,
 * `"PS5"`, `"Steam Deck"`) into structured `{ platforms, playingOn }`.
 */
export function migrateLegacyPlatform(legacy: string): {
  platforms: string[];
  playingOn: string;
} {
  const trimmed = legacy.trim();
  if (!trimmed) return { platforms: [], playingOn: '' };

  const canonicalPlaying = canonicalizePlayingOn(trimmed);
  const playingHit = PLAYING_ON_LOOKUP.get(canonicalPlaying.toLowerCase());
  if (playingHit) {
    return {
      platforms: playingHit.defaultPlatform ? [playingHit.defaultPlatform] : [],
      playingOn: playingHit.value,
    };
  }

  // Handle "PC · Store" style legacy values
  if (trimmed.includes('·')) {
    const parts = trimmed
      .split('·')
      .map((p) => p.trim())
      .filter(Boolean);
    const left = parts[0] ?? '';
    const right = parts[1] ?? '';
    const canonicalLeft = canonicalizePlatform(left);
    const canonicalRight = canonicalizePlayingOn(right);
    return {
      platforms: canonicalLeft ? [canonicalLeft] : [],
      playingOn: canonicalRight || trimmed,
    };
  }

  const platformHit = PLATFORM_LOOKUP.get(trimmed.toLowerCase());
  if (platformHit) {
    return {
      platforms: [platformHit.value],
      playingOn: platformHit.shortLabel === 'PC' ? 'Steam' : platformHit.shortLabel,
    };
  }

  return {
    platforms: [trimmed],
    playingOn: trimmed,
  };
}
