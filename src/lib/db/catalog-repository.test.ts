import { createStorage } from 'unstorage';
import memoryDriver from 'unstorage/drivers/memory';
import { describe, expect, test } from 'vitest';

import { LocalCatalogRepository } from './catalog-repository';

describe('LocalCatalogRepository', () => {
  test('supports full CRUD, source lookup, filtering, sorting, and search', async () => {
    let clock = 1000;
    const repo = new LocalCatalogRepository({
      storage: createStorage({ driver: memoryDriver() }),
      now: () => (clock += 100),
    });

    const bg3 = await repo.save({
      name: "Baldur's Gate 3",
      platform: ['PC', 'PS5'],
      releaseDate: '2023-08-03',
      coverPhoto: 'https://example.com/bg3.jpg',
      source: { provider: 'RAWG', externalId: '324997' },
    });

    const hades = await repo.save({
      name: 'Hades II',
      platform: ['PC', 'Steam Deck'],
      releaseDate: '2025-09-25',
      coverPhoto: null,
      source: { provider: 'cheapshark', externalId: '991' },
    });

    const silksong = await repo.save({
      name: 'Hollow Knight: Silksong',
      platform: ['Switch', 'PC'],
      releaseDate: null,
      coverPhoto: null,
      source: null,
    });

    expect(await repo.getById(bg3.id)).toEqual(bg3);
    expect(await repo.getById('missing')).toBeNull();
    expect(await repo.findBySource({ provider: 'rawg', externalId: '324997' })).toEqual(bg3);
    expect(await repo.findBySource({ provider: 'rawg', externalId: '0' })).toBeNull();

    const bg3Updated = await repo.save({
      name: "Baldur's Gate 3",
      platform: ['PC', 'PS5', 'Xbox Series X'],
      releaseDate: '2023-08-03',
      coverPhoto: 'https://example.com/bg3-v2.jpg',
      source: { provider: 'rawg', externalId: '324997' },
    });
    expect(bg3Updated.id).toBe(bg3.id);
    expect(bg3Updated.createdAt).toBe(bg3.createdAt);
    expect(bg3Updated.updatedAt).toBeGreaterThan(bg3.updatedAt);

    expect((await repo.list({ platform: 'Switch' })).map((g) => g.id)).toEqual([silksong.id]);
    expect((await repo.list({ provider: 'cheapshark' })).map((g) => g.id)).toEqual([hades.id]);

    expect((await repo.list({ orderBy: 'name', direction: 'asc' })).map((g) => g.name)).toEqual([
      "Baldur's Gate 3",
      'Hades II',
      'Hollow Knight: Silksong',
    ]);
    expect(
      (await repo.list({ orderBy: 'releaseDate', direction: 'desc' })).map((g) => g.id),
    ).toEqual([hades.id, bg3.id, silksong.id]);
    expect((await repo.list({ limit: 2 })).length).toBe(2);

    await repo.save({
      name: 'Return to Hades',
      platform: ['PC'],
      releaseDate: null,
      coverPhoto: null,
    });
    expect((await repo.searchByName('hades')).map((g) => g.name)).toEqual([
      'Hades II',
      'Return to Hades',
    ]);
    expect(await repo.searchByName('   ')).toEqual([]);

    const patched = await repo.update(silksong.id, { releaseDate: '2026-06-01' });
    expect(patched?.releaseDate).toBe('2026-06-01');
    expect(await repo.update('does-not-exist', { name: 'Nope' })).toBeNull();

    expect(await repo.remove(hades.id)).toBe(true);
    expect(await repo.remove(hades.id)).toBe(false);
    expect(await repo.getById(hades.id)).toBeNull();

    expect(await repo.clear()).toBeGreaterThan(0);
    expect(await repo.list()).toEqual([]);
  });

  test('saveMany deduplicates inputs and handles custom IDs with special chars', async () => {
    const repo = new LocalCatalogRepository({
      storage: createStorage({ driver: memoryDriver() }),
    });

    const saved = await repo.saveMany([
      {
        id: 'custom:id:1',
        name: 'Tunic',
        platform: ['PC'],
        releaseDate: '2022-03-16',
        coverPhoto: null,
        source: { provider: 'rawg', externalId: '555' },
      },
      {
        name: 'Tunic (Updated)',
        platform: ['PC', 'Switch'],
        releaseDate: '2022-03-16',
        coverPhoto: 'https://example.com/tunic.jpg',
        source: { provider: 'rawg', externalId: '555' },
      },
    ]);

    expect(saved).toHaveLength(1);
    expect(saved[0].id).toBe('custom:id:1');
    expect(saved[0].name).toBe('Tunic (Updated)');
    expect(await repo.findBySource({ provider: 'rawg', externalId: '555' })).toEqual(saved[0]);
  });
});
