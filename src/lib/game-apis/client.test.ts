import { createStorage } from 'unstorage';
import memoryDriver from 'unstorage/drivers/memory';
import { describe, expect, test, vi } from 'vitest';

import { createCatalogManager } from '../db/catalog-manager';
import { createGameApiClient } from './client';
import {
  GameApiError,
  type CatalogGame,
  type CatalogGameInput,
  type CatalogImporter,
  type FetchLike,
  type GameApiProvider,
} from './types';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeCatalogGame(input: CatalogGameInput, id = 'game-1'): CatalogGame {
  return {
    id,
    name: input.name,
    platform: [...input.platform],
    releaseDate: input.releaseDate,
    coverPhoto: input.coverPhoto,
    source: input.source ?? null,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    schemaVersion: 1,
  };
}

describe('createGameApiClient', () => {
  test('lists default providers and auto-selects CheapShark when RAWG key is unset', async () => {
    const fetchMock = vi.fn<FetchLike>(async () =>
      jsonResponse([
        {
          gameID: '42',
          external: 'Portal 2',
          thumb: 'https://cdn.example.com/portal2.jpg',
        },
      ]),
    );

    const client = createGameApiClient({ rawgApiKey: '', fetchImpl: fetchMock });

    expect(client.listProviders()).toEqual([
      { id: 'rawg', label: 'RAWG', requiresApiKey: true, configured: false },
      { id: 'cheapshark', label: 'CheapShark', requiresApiKey: false, configured: true },
    ]);
    expect(client.getDefaultProvider().id).toBe('cheapshark');

    const result = await client.search('portal');
    expect(result.provider).toBe('cheapshark');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].name).toBe('Portal 2');
  });

  test('auto-selects RAWG when API key is configured and supports explicit provider override', async () => {
    const fetchMock = vi.fn<FetchLike>(async (url) => {
      if (String(url).includes('api.rawg.io')) {
        return jsonResponse({
          count: 1,
          next: null,
          results: [
            {
              id: 101,
              name: 'Elden Ring',
              released: '2022-02-25',
              background_image: 'https://media.rawg.io/elden-ring.jpg',
              platforms: [{ platform: { name: 'PC' } }, { platform: { name: 'PlayStation 5' } }],
            },
          ],
        });
      }
      return jsonResponse([
        {
          gameID: '202',
          external: 'Elden Ring',
          thumb: 'https://cdn.example.com/er.jpg',
        },
      ]);
    });

    const client = createGameApiClient({ rawgApiKey: 'valid-key', fetchImpl: fetchMock });
    expect(client.getDefaultProvider().id).toBe('rawg');
    expect(client.getProvider('rawg')?.isConfigured()).toBe(true);
    expect(client.getProvider('unknown')).toBeUndefined();

    const defaultRes = await client.search('elden ring');
    expect(defaultRes.provider).toBe('rawg');
    expect(defaultRes.items[0].platform).toEqual(['PC', 'PlayStation 5']);

    const explicitRes = await client.search('elden ring', { provider: 'cheapshark' });
    expect(explicitRes.provider).toBe('cheapshark');
    expect(explicitRes.items[0].source).toEqual({ provider: 'cheapshark', externalId: '202' });
  });

  test('throws typed errors for unknown providers, unconfigured defaults, and missing getGameById', async () => {
    const searchOnlyProvider: GameApiProvider = {
      id: 'custom-search-only',
      label: 'Custom',
      requiresApiKey: false,
      isConfigured: () => true,
      searchGames: async () => ({ items: [], provider: 'custom-search-only' }),
    };

    const unconfiguredProvider: GameApiProvider = {
      id: 'unconfigured',
      label: 'Unconfigured',
      requiresApiKey: true,
      isConfigured: () => false,
      searchGames: async () => ({ items: [], provider: 'unconfigured' }),
    };

    const client = createGameApiClient({
      providers: [searchOnlyProvider, unconfiguredProvider],
    });

    await expect(client.search('mario', { provider: 'does-not-exist' })).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof GameApiError &&
        err.provider === 'does-not-exist' &&
        err.code === 'NOT_CONFIGURED',
    );

    await expect(client.getById('custom-search-only', '1')).rejects.toMatchObject({
      provider: 'custom-search-only',
      code: 'NOT_CONFIGURED',
    });

    const noneConfiguredClient = createGameApiClient({ providers: [unconfiguredProvider] });
    expect(() => noneConfiguredClient.getDefaultProvider()).toThrow(GameApiError);

    const badDefaultClient = createGameApiClient({
      providers: [searchOnlyProvider, unconfiguredProvider],
      defaultProvider: 'unconfigured',
    });
    expect(() => badDefaultClient.getDefaultProvider()).toThrow(GameApiError);
  });

  test('fetchAndImport, importSearchResult, and importSearchResults bridge cleanly into CatalogImporter', async () => {
    const fetchMock = vi.fn<FetchLike>(async (url) => {
      const id = new URL(String(url)).searchParams.get('id');
      if (id === '77') {
        return jsonResponse({
          info: {
            title: 'Disco Elysium',
            thumb: 'https://cdn.example.com/disco.jpg',
            releaseDate: '2019-10-15',
          },
        });
      }
      return jsonResponse([]);
    });

    const client = createGameApiClient({ rawgApiKey: '', fetchImpl: fetchMock });

    const saved: CatalogGame[] = [];
    const importerWithMany: CatalogImporter = {
      importGame: vi.fn(async (input: CatalogGameInput) => {
        const record = makeCatalogGame(input, `cat-${saved.length + 1}`);
        saved.push(record);
        return record;
      }),
      importMany: vi.fn(async (inputs: CatalogGameInput[]) =>
        inputs.map((input, idx) => makeCatalogGame(input, `batch-${idx + 1}`)),
      ),
    };

    const imported = await client.fetchAndImport('cheapshark', '77', importerWithMany);
    expect(imported?.name).toBe('Disco Elysium');
    expect(imported?.releaseDate).toBe('2019-10-15');
    expect(importerWithMany.importGame).toHaveBeenCalledTimes(1);

    const missing = await client.fetchAndImport('cheapshark', '999999', importerWithMany);
    expect(missing).toBeNull();
    expect(importerWithMany.importGame).toHaveBeenCalledTimes(1);

    const sampleInput: CatalogGameInput = {
      name: 'Slay the Spire',
      platform: ['PC'],
      releaseDate: '2019-01-23',
      coverPhoto: null,
      source: { provider: 'cheapshark', externalId: '88' },
    };

    const single = await client.importSearchResult(sampleInput, importerWithMany);
    expect(single.name).toBe('Slay the Spire');

    const batch = await client.importSearchResults([sampleInput], importerWithMany);
    expect(batch).toHaveLength(1);
    expect(importerWithMany.importMany).toHaveBeenCalledTimes(1);

    // Fallback path when importer only implements importGame
    const importerSingleOnly: CatalogImporter = {
      importGame: vi.fn(async (input) => makeCatalogGame(input, 'single-only')),
    };
    const fallbackBatch = await client.importSearchResults([sampleInput], importerSingleOnly);
    expect(fallbackBatch).toHaveLength(1);
    expect(importerSingleOnly.importGame).toHaveBeenCalledTimes(1);
  });

  test('end-to-end: searches and imports into a real local CatalogManager with deduplication', async () => {
    const fetchMock = vi.fn<FetchLike>(async (url) => {
      const parsed = new URL(String(url));
      if (parsed.pathname === '/api/games/3498') {
        return jsonResponse({
          id: 3498,
          name: 'Hades',
          released: '2020-09-17',
          background_image: 'https://media.rawg.io/hades.jpg',
          platforms: [{ platform: { name: 'PC' } }, { platform: { name: 'Nintendo Switch' } }],
        });
      }
      return jsonResponse([
        {
          gameID: '555',
          external: 'Hollow Knight',
          thumb: 'https://cdn.example.com/hk.jpg',
        },
      ]);
    });

    const client = createGameApiClient({ rawgApiKey: 'test-key', fetchImpl: fetchMock });
    const storage = createStorage({ driver: memoryDriver() });
    const manager = createCatalogManager({
      localOptions: { storage },
    });

    // Search via CheapShark and import search result
    const search = await client.search('hollow knight', { provider: 'cheapshark' });
    const importedFromSearch = await client.importSearchResult(search.items[0], manager);
    expect(importedFromSearch.id).toBe('cheapshark__555');
    expect(importedFromSearch.platform).toEqual(['PC']);
    expect(importedFromSearch.releaseDate).toBeNull();

    // Fetch by ID from RAWG and import, then re-import to confirm deduplication
    const importedFromRawg = await client.fetchAndImport('rawg', '3498', manager);
    expect(importedFromRawg?.id).toBe('rawg__3498');
    expect(importedFromRawg?.platform).toEqual(['PC', 'Nintendo Switch']);
    expect(importedFromRawg?.releaseDate).toBe('2020-09-17');

    const reimported = await client.fetchAndImport('rawg', '3498', manager);
    expect(reimported?.id).toBe('rawg__3498');

    const allStored = await manager.list();
    expect(allStored).toHaveLength(2);
    expect(await manager.findBySource({ provider: 'rawg', externalId: '3498' })).toMatchObject({
      id: 'rawg__3498',
      name: 'Hades',
    });
  });
});
