import { describe, expect, test } from 'vitest';
import {
  CATALOG_SCHEMA_VERSION,
  CATALOG_TABLE,
  CatalogValidationError,
  applyCatalogGamePatch,
  buildCatalogGameId,
  hydrateCatalogGame,
  normalizeCatalogGameInput,
  normalizeCoverPhoto,
  normalizeGameSource,
  normalizePlatforms,
  normalizeReleaseDate,
  toLibraryGameInput,
  type CatalogGame,
} from './schema';

describe('catalog schema helpers', () => {
  test('exports expected constants', () => {
    expect(CATALOG_TABLE).toBe('catalog_games');
    expect(CATALOG_SCHEMA_VERSION).toBe(1);
  });

  test('normalizePlatforms trims, handles single string, and deduplicates case-insensitively', () => {
    expect(normalizePlatforms([' PC ', 'PS5', 'pc', '', '  ', 'Switch', 'ps5'])).toEqual([
      'PC',
      'PS5',
      'Switch',
    ]);
    expect(normalizePlatforms('Steam Deck')).toEqual(['Steam Deck']);
    expect(normalizePlatforms(null)).toEqual([]);
    expect(normalizePlatforms(undefined)).toEqual([]);
  });

  test('normalizeReleaseDate accepts strict ISO dates & timestamps and rejects invalid values', () => {
    expect(normalizeReleaseDate('2023-08-03')).toBe('2023-08-03');
    expect(normalizeReleaseDate(' 2024-02-29T12:00:00Z ')).toBe('2024-02-29');
    expect(normalizeReleaseDate('2023-02-29')).toBeNull();
    expect(normalizeReleaseDate('2024-02-31')).toBeNull();
    expect(normalizeReleaseDate('2024-13-01')).toBeNull();
    expect(normalizeReleaseDate('TBA')).toBeNull();
    expect(normalizeReleaseDate('')).toBeNull();
    expect(normalizeReleaseDate(null)).toBeNull();
  });

  test('normalizeCoverPhoto allows only http/https URLs', () => {
    expect(normalizeCoverPhoto('https://cdn.example.com/cover.jpg?w=600')).toBe(
      'https://cdn.example.com/cover.jpg?w=600',
    );
    expect(normalizeCoverPhoto(' http://example.com/img.png ')).toBe('http://example.com/img.png');
    expect(normalizeCoverPhoto('javascript:alert(1)')).toBeNull();
    expect(normalizeCoverPhoto('/relative/path.png')).toBeNull();
    expect(normalizeCoverPhoto('   ')).toBeNull();
    expect(normalizeCoverPhoto(null)).toBeNull();
  });

  test('normalizeGameSource lowercases provider and rejects incomplete source', () => {
    expect(normalizeGameSource({ provider: ' RAWG ', externalId: ' 3498 ' })).toEqual({
      provider: 'rawg',
      externalId: '3498',
    });
    expect(normalizeGameSource(null)).toBeNull();
    expect(normalizeGameSource(undefined)).toBeNull();
    expect(() => normalizeGameSource({ provider: '  ', externalId: '123' })).toThrow(
      CatalogValidationError,
    );
    expect(() => normalizeGameSource({ provider: 'rawg', externalId: '' })).toThrow(
      CatalogValidationError,
    );
  });

  test('buildCatalogGameId builds deterministic IDs for explicit, source, and manual entries', () => {
    expect(
      buildCatalogGameId({
        id: 'custom-bg3',
        name: "Baldur's Gate 3",
        releaseDate: '2023-08-03',
        source: { provider: 'rawg', externalId: '324997' },
      }),
    ).toBe('custom-bg3');

    expect(
      buildCatalogGameId({
        name: "Baldur's Gate 3",
        releaseDate: '2023-08-03',
        source: { provider: 'RAWG', externalId: '324997' },
      }),
    ).toBe('rawg__324997');

    expect(
      buildCatalogGameId({
        name: "Baldur's Gate 3",
        releaseDate: '2023-08-03',
        source: null,
      }),
    ).toBe('manual__baldurs-gate-3__2023');

    expect(
      buildCatalogGameId({
        name: 'Hollow Knight: Silksong',
        releaseDate: null,
        source: null,
      }),
    ).toBe('manual__hollow-knight-silksong');

    const jpId1 = buildCatalogGameId({ name: 'ゼルダの伝説', releaseDate: null, source: null });
    const jpId2 = buildCatalogGameId({ name: 'ゼルダの伝説', releaseDate: null, source: null });
    expect(jpId1).toMatch(/^manual__g-[0-9a-f]{8}$/);
    expect(jpId1).toBe(jpId2);

    expect(() =>
      buildCatalogGameId({ id: 'bad/id', name: 'Test', releaseDate: null }),
    ).toThrow(CatalogValidationError);
    expect(() =>
      buildCatalogGameId({ id: '..', name: 'Test', releaseDate: null }),
    ).toThrow(CatalogValidationError);
  });

  test('normalizeCatalogGameInput validates name and preserves existing id/createdAt', () => {
    expect(() =>
      normalizeCatalogGameInput({
        name: '   ',
        platform: ['PC'],
        releaseDate: null,
        coverPhoto: null,
      }),
    ).toThrow(CatalogValidationError);

    const created = normalizeCatalogGameInput(
      {
        name: '  Hades II  ',
        platform: ['PC', 'Steam Deck', 'pc'],
        releaseDate: '2025-09-25T00:00:00Z',
        coverPhoto: 'https://example.com/hades2.jpg',
        source: { provider: 'RAWG', externalId: '890123' },
      },
      { now: 1_700_000_000_000 },
    );

    expect(created).toEqual({
      id: 'rawg__890123',
      name: 'Hades II',
      platform: ['PC', 'Steam Deck'],
      releaseDate: '2025-09-25',
      coverPhoto: 'https://example.com/hades2.jpg',
      source: { provider: 'rawg', externalId: '890123' },
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
      schemaVersion: CATALOG_SCHEMA_VERSION,
    });

    const updated = normalizeCatalogGameInput(
      {
        name: 'Hades II (1.0)',
        platform: ['PC', 'Switch 2'],
        releaseDate: '2025-09-25',
        coverPhoto: null,
        source: { provider: 'rawg', externalId: '890123' },
      },
      { now: 1_700_000_500_000, existing: created },
    );

    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(1_700_000_000_000);
    expect(updated.updatedAt).toBe(1_700_000_500_000);
    expect(updated.name).toBe('Hades II (1.0)');
  });

  test('applyCatalogGamePatch applies partial updates safely', () => {
    const base: CatalogGame = {
      id: 'manual__tunic__2022',
      name: 'Tunic',
      platform: ['PC', 'Switch'],
      releaseDate: '2022-03-16',
      coverPhoto: 'https://example.com/tunic.jpg',
      source: null,
      createdAt: 1000,
      updatedAt: 1000,
      schemaVersion: 1,
    };

    const patched = applyCatalogGamePatch(
      base,
      { platform: ['PC', 'PS5', 'pc'], coverPhoto: null },
      2500,
    );

    expect(patched).toEqual({
      ...base,
      platform: ['PC', 'PS5'],
      coverPhoto: null,
      updatedAt: 2500,
    });

    expect(() => applyCatalogGamePatch(base, { name: '   ' }, 3000)).toThrow(
      CatalogValidationError,
    );
  });

  test('toLibraryGameInput maps CatalogGame cleanly into user library shape', () => {
    const mapped = toLibraryGameInput(
      {
        name: 'Outer Wilds',
        platform: ['PC', 'PS5'],
        releaseDate: '2019-05-28',
        coverPhoto: 'https://example.com/outer-wilds.jpg',
      },
      {
        status: 'wishlist',
        preferredPlatform: 'PS5',
        notes: 'Play blind!',
        shelves: ['2026 Priorities'],
      },
    );

    expect(mapped).toEqual({
      title: 'Outer Wilds',
      status: 'wishlist',
      platforms: ['PC', 'PS5'],
      playingOn: 'PS5',
      playtimeHours: null,
      completedAt: '',
      notes: 'Play blind!',
      shelves: ['2026 Priorities'],
      coverUrl: 'https://example.com/outer-wilds.jpg',
    });

    const minimal = toLibraryGameInput({
      name: 'Silksong',
      platform: [],
      releaseDate: null,
      coverPhoto: null,
    });

    expect(minimal.status).toBe('backlog');
    expect(minimal.platforms).toEqual([]);
    expect(minimal.playingOn).toBe('');
    expect(minimal.coverUrl).toBe('');
  });
});

describe('catalog record hydration', () => {
  test('hydrates sparse or legacy records gracefully with safe defaults', () => {
    const hydrated = hydrateCatalogGame('legacy-1', {
      name: '  Celeste  ',
      platform: 'Switch',
      releaseDate: 'not-a-date',
      coverPhoto: 'ftp://invalid.example.com/img.png',
      createdAt: 5000,
      futureField: { nested: true },
    });

    expect(hydrated).toEqual({
      id: 'legacy-1',
      name: 'Celeste',
      platform: ['Switch'],
      releaseDate: null,
      coverPhoto: null,
      source: null,
      createdAt: 5000,
      updatedAt: 5000,
      schemaVersion: CATALOG_SCHEMA_VERSION,
    });

    expect(hydrateCatalogGame('empty-doc', {})).toEqual({
      id: 'empty-doc',
      name: '',
      platform: [],
      releaseDate: null,
      coverPhoto: null,
      source: null,
      createdAt: 0,
      updatedAt: 0,
      schemaVersion: CATALOG_SCHEMA_VERSION,
    });
  });
});
