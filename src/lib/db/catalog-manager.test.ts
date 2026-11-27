import { createStorage } from 'unstorage';
import memoryDriver from 'unstorage/drivers/memory';
import { describe, expect, test } from 'vitest';

import { createCatalogManager } from './catalog-manager';
import { LocalCatalogRepository } from './catalog-repository';

function createMemoryRepo(now?: () => number): LocalCatalogRepository {
  return new LocalCatalogRepository({
    storage: createStorage({ driver: memoryDriver() }),
    now,
  });
}

describe('createCatalogManager', () => {
  test('importGame deduplicates by source and merges metadata without wiping known fields', async () => {
    let clock = 1000;
    const manager = createCatalogManager({
      localRepository: createMemoryRepo(() => (clock += 100)),
    });

    const first = await manager.importGame({
      name: 'Hollow Knight',
      platform: ['PC'],
      releaseDate: '2017-02-24',
      coverPhoto: 'https://example.com/hk.jpg',
      source: { provider: 'rawg', externalId: '9767' },
    });

    const second = await manager.importGame({
      name: 'Hollow Knight',
      platform: ['Switch', 'PS4', 'pc'],
      releaseDate: null,
      coverPhoto: null,
      source: { provider: 'RAWG', externalId: '9767' },
    });

    expect(second.id).toBe(first.id);
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.updatedAt).toBeGreaterThan(first.updatedAt);
    expect(second.platform).toEqual(['PC', 'Switch', 'PS4']);
    expect(second.releaseDate).toBe('2017-02-24');
    expect(second.coverPhoto).toBe('https://example.com/hk.jpg');
    expect(await manager.list()).toHaveLength(1);
  });

  test('importMany deduplicates both within a batch and against stored games', async () => {
    const manager = createCatalogManager({
      localRepository: createMemoryRepo(),
    });

    await manager.importGame({
      name: 'Celeste',
      platform: ['Switch'],
      releaseDate: '2018-01-25',
      coverPhoto: null,
      source: { provider: 'rawg', externalId: '58175' },
    });

    const imported = await manager.importMany([
      {
        name: 'Celeste',
        platform: ['PC'],
        releaseDate: null,
        coverPhoto: 'https://example.com/celeste.jpg',
        source: { provider: 'rawg', externalId: '58175' },
      },
      {
        name: 'Blue Prince',
        platform: ['PC'],
        releaseDate: '2025-04-10',
        coverPhoto: null,
        source: { provider: 'cheapshark', externalId: '101' },
      },
      {
        name: 'Blue Prince',
        platform: ['PS5'],
        releaseDate: null,
        coverPhoto: 'https://example.com/bp.jpg',
        source: { provider: 'cheapshark', externalId: '101' },
      },
    ]);

    expect(imported).toHaveLength(2);
    const celeste = await manager.findBySource({ provider: 'rawg', externalId: '58175' });
    expect(celeste?.platform).toEqual(['Switch', 'PC']);
    expect(celeste?.releaseDate).toBe('2018-01-25');
    expect(celeste?.coverPhoto).toBe('https://example.com/celeste.jpg');

    const bluePrince = await manager.findBySource({ provider: 'cheapshark', externalId: '101' });
    expect(bluePrince?.platform).toEqual(['PC', 'PS5']);
    expect(bluePrince?.releaseDate).toBe('2025-04-10');
    expect(bluePrince?.coverPhoto).toBe('https://example.com/bp.jpg');
  });

  test('delegates search, update, and remove to the local repository', async () => {
    const manager = createCatalogManager({
      localRepository: createMemoryRepo(),
    });

    const game = await manager.importGame({
      name: 'Disco Elysium',
      platform: ['PC'],
      releaseDate: '2019-10-15',
      coverPhoto: null,
    });

    expect((await manager.searchByName('disco')).map((g) => g.id)).toEqual([game.id]);

    const updated = await manager.update(game.id, { platform: ['PC', 'Mac'] });
    expect(updated?.platform).toEqual(['PC', 'Mac']);
    expect((await manager.getById(game.id))?.platform).toEqual(['PC', 'Mac']);

    expect(await manager.remove(game.id)).toBe(true);
    expect(await manager.getById(game.id)).toBeNull();
  });
});
