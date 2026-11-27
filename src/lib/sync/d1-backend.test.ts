import { describe, expect, test, vi } from 'vitest';
import { createD1LibraryBackend } from './d1-backend';
import type { SyncableLibraryDoc } from './types';

function sampleDoc(revision = 1): SyncableLibraryDoc {
  return {
    games: [],
    shelves: ['Favorites'],
    deletedGames: {},
    updatedAt: 1000 * revision,
    revision,
  };
}

describe('createD1LibraryBackend', () => {
  test('syncs library snapshots via D1 server functions and keeps covers browser-only', async () => {
    let remote: SyncableLibraryDoc | null = null;

    const checkConnection = vi.fn(async () => ({ ok: true as const }));
    const pull = vi.fn(async () => (remote ? structuredClone(remote) : null));
    const push = vi.fn(async (doc: SyncableLibraryDoc) => {
      remote = structuredClone(doc);
      return structuredClone(doc);
    });
    const remove = vi.fn(async () => {
      remote = null;
    });

    const backend = createD1LibraryBackend({
      ops: { checkConnection, pull, push, remove },
    });

    expect(backend.mode).toBe('d1');

    await backend.connect();
    expect(checkConnection).toHaveBeenCalledTimes(1);

    expect(await backend.pull()).toBeNull();
    expect(pull).toHaveBeenCalledTimes(1);

    const pushed = await backend.push(sampleDoc(1));
    expect(pushed.revision).toBe(1);
    expect(push).toHaveBeenCalledWith(sampleDoc(1));
    expect(await backend.pull()).toEqual(sampleDoc(1));

    await backend.mutateRemote?.((cur) => ({
      ...(cur ?? sampleDoc(1)),
      shelves: ['Favorites', 'Steam Deck'],
      revision: 2,
    }));
    expect((await backend.pull())?.shelves).toEqual(['Favorites', 'Steam Deck']);

    await backend.setRemoteSnapshot?.(null);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(await backend.pull()).toBeNull();
  });

  test('formats network failures with actionable D1 Worker message', async () => {
    const backend = createD1LibraryBackend({
      ops: {
        checkConnection: async () => {
          throw new Error('Failed to fetch');
        },
        pull: async () => null,
        push: async (doc) => doc,
      },
    });

    await expect(backend.connect()).rejects.toThrow(
      /Cloudflare Worker D1 server/i,
    );
  });

  test('caches connection verification across repeat syncs and re-verifies after errors', async () => {
    let failPull = false;
    const checkConnection = vi.fn(async () => ({ ok: true as const }));
    const pull = vi.fn(async () => {
      if (failPull) throw new Error('Failed to fetch');
      return sampleDoc(1);
    });
    const push = vi.fn(async (doc: SyncableLibraryDoc) => doc);

    const backend = createD1LibraryBackend({
      ops: { checkConnection, pull, push },
    });

    await backend.connect();
    await backend.connect();
    await backend.connect();
    expect(checkConnection).toHaveBeenCalledTimes(1);

    failPull = true;
    await expect(backend.pull()).rejects.toThrow(/Cloudflare Worker D1 server/i);

    failPull = false;
    await backend.connect();
    expect(checkConnection).toHaveBeenCalledTimes(2);
  });
});
