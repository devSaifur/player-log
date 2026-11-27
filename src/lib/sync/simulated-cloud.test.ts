import { createStorage } from 'unstorage';
import memoryDriver from 'unstorage/drivers/memory';
import { describe, expect, test } from 'vitest';
import { createSimulatedCloudBackend } from './simulated-cloud';
import type { SyncableLibraryDoc } from './types';

function sampleDoc(rev = 1): SyncableLibraryDoc {
  return {
    games: [],
    shelves: ['Favorites'],
    deletedGames: {},
    updatedAt: 1000 * rev,
    revision: rev,
  };
}

describe('createSimulatedCloudBackend', () => {
  test('persists remote state in isolated storage key and supports failure toggle', async () => {
    const store = createStorage({ driver: memoryDriver() });
    const backend = createSimulatedCloudBackend({
      storage: store,
      latencyMs: 0,
    });

    expect(backend.mode).toBe('simulated');
    expect(await backend.pull()).toBeNull();

    const pushed = await backend.push(sampleDoc(2));
    expect(pushed.revision).toBe(2);
    expect((await backend.pull())?.shelves).toEqual(['Favorites']);

    await backend.mutateRemote((cur) => ({
      ...(cur ?? sampleDoc(1)),
      shelves: ['Favorites', 'Cloud Shelf'],
      revision: 3,
    }));
    expect((await backend.pull())?.shelves).toEqual(['Favorites', 'Cloud Shelf']);

    backend.setSimulateFailure(true);
    await expect(backend.connect()).rejects.toThrow(/Simulated cloud connect failed/);

    backend.setSimulateFailure(false);
    await expect(backend.connect()).resolves.toBeUndefined();
  });
});
