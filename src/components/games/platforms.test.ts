import { describe, expect, test } from 'vitest';
import { migrateLibraryState } from './games-store';
import {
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
  PLAYING_ON_CATALOG,
} from './platforms';

describe('platform & playing-on taxonomy', () => {
  test('canonicalizes PlayStation generations, Xbox, Nintendo, PC, iOS, and Android', () => {
    expect(canonicalizePlatform('PS2')).toBe('PlayStation 2');
    expect(canonicalizePlatform('ps3')).toBe('PlayStation 3');
    expect(canonicalizePlatform('PS5')).toBe('PlayStation 5');
    expect(canonicalizePlatform('switch')).toBe('Nintendo Switch');
    expect(canonicalizePlatform('Xbox Series X')).toBe('Xbox Series X|S');
    expect(canonicalizePlatform('windows')).toBe('PC');
    expect(canonicalizePlatform('iphone')).toBe('iOS');
    expect(canonicalizePlatform('Android')).toBe('Android');
    expect(canonicalizePlatform('Custom Console')).toBe('Custom Console');
  });

  test('normalizes multi-platform lists with canonical names and deduplication', () => {
    expect(
      normalizeGamePlatforms([
        'PS2',
        'PlayStation 3',
        'ps2',
        'PC',
        'windows',
        'iOS',
        'Android',
        ' ',
      ]),
    ).toEqual(['PlayStation 2', 'PlayStation 3', 'PC', 'iOS', 'Android']);
  });

  test('maps platforms to platform categories and compact labels', () => {
    expect(getPlatformCategory('PlayStation 2')).toBe('PlayStation');
    expect(getPlatformCategory('PlayStation 5')).toBe('PlayStation');
    expect(getPlatformCategory('PC')).toBe('PC');
    expect(getPlatformCategory('iOS')).toBe('Mobile');
    expect(getPlatformCategory('Android')).toBe('Mobile');
    expect(getPlatformCategory('Xbox 360')).toBe('Xbox');
    expect(getPlatformCategory('Nintendo Switch')).toBe('Nintendo');

    expect(formatPlatformShort('PlayStation 2')).toBe('PS2');
    expect(formatPlatformShort('PlayStation 5')).toBe('PS5');
    expect(formatPlatformShort('Nintendo Switch')).toBe('Switch');
    expect(formatPlatformShort('PC')).toBe('PC');
    expect(formatPlatformShort('iOS')).toBe('iOS');

    expect(getPlatformColor('iOS')).toBe(getPlatformColor('macOS'));
    expect(getPlatformColor('iOS')).not.toBe(getPlatformColor('Android'));
    expect(getPlayingOnColor('iOS')).toBe(getPlatformColor('macOS'));
    expect(getPlayingOnColor('Apple Arcade')).toBe(getPlatformColor('macOS'));
    expect(getPlayingOnColor('iOS')).not.toBe(getPlayingOnColor('Android'));
  });

  test('keeps only single Emulation option in catalog and collapses legacy emulator names', () => {
    const emulationEntries = PLAYING_ON_CATALOG.filter((o) =>
      o.value.toLowerCase().includes('emulat'),
    );
    expect(emulationEntries.map((o) => o.value)).toEqual(['Emulation']);

    expect(canonicalizePlayingOn('epic store')).toBe('Epic Games Store');
    expect(canonicalizePlayingOn('PC · Steam')).toBe('Steam');
    expect(canonicalizePlayingOn('emu')).toBe('Emulation');
    expect(canonicalizePlayingOn('Emulation · PCSX2')).toBe('Emulation');
    expect(canonicalizePlayingOn('Emulation · RPCS3')).toBe('Emulation');
    expect(canonicalizePlayingOn('Emulation · Dolphin')).toBe('Emulation');
    expect(canonicalizePlayingOn('Emulation · RetroArch')).toBe('Emulation');
    expect(canonicalizePlayingOn('Emulation · Ryujinx')).toBe('Emulation');

    expect(getPlayingOnCategory('Steam')).toBe('PC Storefronts');
    expect(getPlayingOnCategory('Epic Games Store')).toBe('PC Storefronts');
    expect(getPlayingOnCategory('PS5')).toBe('Consoles & Handhelds');
    expect(getPlayingOnCategory('Xbox Series X|S')).toBe('Consoles & Handhelds');
    expect(getPlayingOnCategory('iOS')).toBe('Mobile');
    expect(getPlayingOnCategory('Emulation')).toBe('Emulation & Cloud');
    expect(getPlayingOnCategory('Emulation · PCSX2')).toBe('Emulation & Cloud');

    expect(inferDefaultPlatformForPlayingOn('Steam')).toBe('PC');
    expect(inferDefaultPlatformForPlayingOn('PS5')).toBe('PlayStation 5');
    expect(inferDefaultPlatformForPlayingOn('iOS')).toBe('iOS');
    expect(inferDefaultPlatformForPlayingOn('Emulation')).toBeNull();
  });

  test('restricts Playing On options to a game’s available platforms while always allowing Emulation', () => {
    // Console-only release (e.g. GTA 6 on PS5 & Xbox Series X|S)
    const gta6Options = getAvailablePlayingOnOptions([
      'PlayStation 5',
      'Xbox Series X|S',
    ]).map((o) => o.value);

    expect(gta6Options).toEqual([
      'PS5',
      'Xbox Series X|S',
      'Emulation',
      'Xbox Cloud Gaming',
    ]);
    expect(gta6Options).not.toContain('Steam');
    expect(gta6Options).not.toContain('Epic Games Store');
    expect(gta6Options).not.toContain('PS4');
    expect(gta6Options).not.toContain('Nintendo Switch');

    expect(
      isPlayingOnAllowedForPlatforms('PS5', ['PlayStation 5', 'Xbox Series X|S']),
    ).toBe(true);
    expect(
      isPlayingOnAllowedForPlatforms('Emulation', [
        'PlayStation 5',
        'Xbox Series X|S',
      ]),
    ).toBe(true);
    expect(
      isPlayingOnAllowedForPlatforms('Steam', [
        'PlayStation 5',
        'Xbox Series X|S',
      ]),
    ).toBe(false);

    // Older console-only release (e.g. PS2 / Nintendo 3DS) includes native hardware + Emulation
    expect(
      getAvailablePlayingOnOptions(['PlayStation 2']).map((o) => o.value),
    ).toEqual(['PS2', 'Emulation']);
    expect(
      getAvailablePlayingOnOptions(['Nintendo 3DS']).map((o) => o.value),
    ).toEqual(['Nintendo 3DS', 'Emulation']);

    // Empty platforms list still always keeps Emulation available
    expect(getAvailablePlayingOnOptions([]).map((o) => o.value)).toEqual([
      'Emulation',
    ]);
    expect(isPlayingOnAllowedForPlatforms('Emulation', [])).toBe(true);
    expect(isPlayingOnAllowedForPlatforms('Steam', [])).toBe(false);

    // PC release unlocks PC storefronts, PC handhelds, GeForce NOW, and Emulation
    const pcOptions = getAvailablePlayingOnOptions(['PC']).map((o) => o.value);
    expect(pcOptions).toContain('Steam');
    expect(pcOptions).toContain('GOG');
    expect(pcOptions).toContain('Steam Deck');
    expect(pcOptions).toContain('GeForce NOW');
    expect(pcOptions).toContain('Emulation');
    expect(pcOptions).not.toContain('PS5');
  });

  test('migrates legacy single-string platform entries cleanly into platforms + playingOn', () => {
    expect(migrateLegacyPlatform('PC · Steam')).toEqual({
      platforms: ['PC'],
      playingOn: 'Steam',
    });
    expect(migrateLegacyPlatform('PC · GOG')).toEqual({
      platforms: ['PC'],
      playingOn: 'GOG',
    });
    expect(migrateLegacyPlatform('PC · Game Pass')).toEqual({
      platforms: ['PC'],
      playingOn: 'PC Game Pass',
    });
    expect(migrateLegacyPlatform('Steam Deck')).toEqual({
      platforms: ['PC'],
      playingOn: 'Steam Deck',
    });
    expect(migrateLegacyPlatform('PS5')).toEqual({
      platforms: ['PlayStation 5'],
      playingOn: 'PS5',
    });
    expect(migrateLegacyPlatform('Switch')).toEqual({
      platforms: ['Nintendo Switch'],
      playingOn: 'Nintendo Switch',
    });

    const migratedState = migrateLibraryState({
      sampleMode: false,
      shelves: ['Favorites'],
      games: [
        {
          id: 'legacy-1',
          title: 'Legacy Game',
          status: 'playing',
          platform: 'PC · Steam',
          playtimeHours: 12,
          completedAt: '',
          notes: '',
          shelves: ['Favorites'],
          coverUrl: '',
          createdAt: 100,
          updatedAt: 200,
        },
        {
          id: 'legacy-emu',
          title: 'PS2 Classic',
          status: 'completed',
          platforms: ['PlayStation 2'],
          playingOn: 'Emulation · PCSX2',
          playtimeHours: 15,
          completedAt: '',
          notes: '',
          shelves: [],
          coverUrl: '',
          createdAt: 100,
          updatedAt: 200,
        },
      ],
    });

    expect(migratedState.games[0]?.platforms).toEqual(['PC']);
    expect(migratedState.games[0]?.playingOn).toBe('Steam');
    expect(migratedState.games[1]?.playingOn).toBe('Emulation');
  });
});
