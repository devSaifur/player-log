import { createStorage } from 'unstorage';
import memoryDriver from 'unstorage/drivers/memory';
import { describe, expect, test, vi } from 'vitest';
import type { Game } from '../../components/games/types';
import { createConnectivityMonitor } from './connectivity';
import { createSimulatedCloudBackend } from './simulated-cloud';
import { createLibrarySyncEngine } from './sync-engine';
import type { SyncableLibraryState } from './types';

function makeGame(id: string, title: string, overrides: Partial<Game> = {}): Game {
  return {
    id,
    title,
    status: overrides.status ?? 'playing',
    platforms: overrides.platforms ?? ['PC'],
    playingOn: overrides.playingOn ?? 'Steam',
    playtimeHours: overrides.playtimeHours ?? 10,
    completedAt: overrides.completedAt ?? '',
    notes: overrides.notes ?? 'Initial notes',
    shelves: overrides.shelves ?? ['Favorites'],
    coverUrl: overrides.coverUrl ?? '',
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 2000,
  };
}

describe('createLibrarySyncEngine', () => {
  test('checks internet connectivity FIRST and skips cloud backend when offline', async () => {
    const store = createStorage({ driver: memoryDriver() });
    let local: SyncableLibraryState = {
      games: [makeGame('g1', 'Hades II')],
      shelves: ['Favorites'],
    };

    const connectivity = createConnectivityMonitor({
      initialSimulatedOffline: true,
    });
    const backend = createSimulatedCloudBackend({
      storage: store,
      latencyMs: 0,
    });
    const connectSpy = vi.spyOn(backend, 'connect');

    const engine = createLibrarySyncEngine({
      getLocalState: () => structuredClone(local),
      applyLocalState: (next) => {
        local = structuredClone(next);
      },
      storage: store,
      connectivity,
      backend,
    });

    const result = await engine.syncNow();
    expect(result.phase).toBe('offline');
    expect(result.connectivity).toBe('offline');
    expect(connectSpy).not.toHaveBeenCalled();
    expect(await backend.getRemoteSnapshot()).toBeNull();
  });

  test('connects to simulated cloud when online, syncs two-way, and resolves conflicts', async () => {
    const store = createStorage({ driver: memoryDriver() });
    let local: SyncableLibraryState = {
      games: [makeGame('g1', 'Baldur’s Gate 3', { playtimeHours: 50, notes: 'Act 2' })],
      shelves: ['Favorites'],
    };

    const connectivity = createConnectivityMonitor({
      getNavigatorOnline: () => true,
    });
    const backend = createSimulatedCloudBackend({
      storage: store,
      latencyMs: 0,
    });

    const engine = createLibrarySyncEngine({
      getLocalState: () => structuredClone(local),
      applyLocalState: (next) => {
        local = structuredClone(next);
      },
      storage: store,
      connectivity,
      backend,
    });

    const first = await engine.syncNow();
    expect(first.phase).toBe('synced');
    expect(first.backendMode).toBe('simulated');
    expect((await backend.getRemoteSnapshot())?.games).toHaveLength(1);

    local.games[0]!.notes = 'Local Act 3 notes';
    local.games[0]!.updatedAt = 5000;

    await backend.mutateRemote((cur) => {
      const next = structuredClone(cur!);
      next.games[0]!.notes = 'Remote Act 3 notes from laptop';
      next.games[0]!.updatedAt = 6000;
      next.revision += 1;
      return next;
    });

    const conflicted = await engine.syncNow();
    expect(conflicted.phase).toBe('conflict');
    expect(conflicted.conflicts).toHaveLength(1);
    expect(conflicted.conflicts[0]?.gameId).toBe('g1');

    expect(local.games[0]?.notes).toBe('Local Act 3 notes');

    const resolved = await engine.resolveConflict('g1', 'keep-remote');
    expect(resolved.phase).toBe('synced');
    expect(resolved.conflicts).toHaveLength(0);
    expect(local.games[0]?.notes).toBe('Remote Act 3 notes from laptop');
    expect((await backend.getRemoteSnapshot())?.games[0]?.notes).toBe(
      'Remote Act 3 notes from laptop',
    );
  });

  test('automatically syncs in background when connectivity returns online', async () => {
    const store = createStorage({ driver: memoryDriver() });
    let local: SyncableLibraryState = {
      games: [makeGame('g1', 'Tunic')],
      shelves: ['Favorites'],
    };

    const connectivity = createConnectivityMonitor({
      initialSimulatedOffline: true,
    });
    const backend = createSimulatedCloudBackend({
      storage: store,
      latencyMs: 0,
    });

    const engine = createLibrarySyncEngine({
      getLocalState: () => structuredClone(local),
      applyLocalState: (next) => {
        local = structuredClone(next);
      },
      storage: store,
      connectivity,
      backend,
    });

    engine.startBackgroundSync();
    await vi.waitFor(() => {
      expect(engine.getStatus().phase).toBe('offline');
    });

    engine.setSimulatedOffline(false);
    await vi.waitFor(() => {
      expect(engine.getStatus().phase).toBe('synced');
    });
    expect((await backend.getRemoteSnapshot())?.games.map((g) => g.id)).toEqual([
      'g1',
    ]);

    engine.stopBackgroundSync();
  });

  test('handles simulated cloud failure and recovers on retry', async () => {
    const store = createStorage({ driver: memoryDriver() });
    let local: SyncableLibraryState = {
      games: [makeGame('g1', 'Signalis')],
      shelves: [],
    };

    const backend = createSimulatedCloudBackend({
      storage: store,
      latencyMs: 0,
      initialSimulateFailure: true,
    });

    const engine = createLibrarySyncEngine({
      getLocalState: () => structuredClone(local),
      applyLocalState: (next) => {
        local = structuredClone(next);
      },
      storage: store,
      backend,
    });

    const failed = await engine.syncNow();
    expect(failed.phase).toBe('error');
    expect(failed.error).toMatch(/Simulated cloud/);

    engine.setSimulatedFailure(false);
    const recovered = await engine.syncNow();
    expect(recovered.phase).toBe('synced');
    expect(recovered.error).toBeNull();
  });

  test('restoring a deleted game after its deletion already synced re-adds it to cloud and clears its tombstone', async () => {
    const store = createStorage({ driver: memoryDriver() });
    const original = makeGame('g1', 'Outer Wilds', { updatedAt: 2000 });
    let local: SyncableLibraryState = {
      games: [structuredClone(original)],
      shelves: ['Favorites'],
    };

    const backend = createSimulatedCloudBackend({
      storage: store,
      latencyMs: 0,
    });

    const engine = createLibrarySyncEngine({
      getLocalState: () => structuredClone(local),
      applyLocalState: (next) => {
        local = structuredClone(next);
      },
      storage: store,
      backend,
    });

    // 1. Initial sync uploads g1
    expect((await engine.syncNow()).phase).toBe('synced');
    expect((await backend.getRemoteSnapshot())?.games.map((g) => g.id)).toEqual([
      'g1',
    ]);

    // 2. Delete g1 locally and sync deletion + tombstone to remote
    local = { ...local, games: [] };
    engine.recordLocalDelete('g1', 5000);
    expect((await engine.syncNow()).phase).toBe('synced');

    const afterDeleteRemote = await backend.getRemoteSnapshot();
    expect(afterDeleteRemote?.games).toHaveLength(0);
    expect(afterDeleteRemote?.deletedGames.g1).toBe(5000);

    // 3. Undo: clearLocalDelete returns the synced tombstone timestamp so caller bumps updatedAt past it
    const prevDeletedAt = engine.clearLocalDelete('g1');
    expect(prevDeletedAt).toBe(5000);
    const restored: Game = {
      ...structuredClone(original),
      updatedAt: Math.max(Date.now(), original.updatedAt + 1, (prevDeletedAt ?? 0) + 1),
    };
    local = { ...local, games: [restored] };

    // 4. Next sync preserves g1 locally, re-adds it to remote, and clears tombstone
    const afterUndo = await engine.syncNow();
    expect(afterUndo.phase).toBe('synced');
    expect(local.games.map((g) => g.id)).toEqual(['g1']);

    const afterUndoRemote = await backend.getRemoteSnapshot();
    expect(afterUndoRemote?.games.map((g) => g.id)).toEqual(['g1']);
    expect(afterUndoRemote?.deletedGames.g1).toBeUndefined();
  });

  test('undoing a delete while the delete push is in flight triggers a follow-up sync that restores the game', async () => {
    const store = createStorage({ driver: memoryDriver() });
    const original = makeGame('g1', 'Hollow Knight', { updatedAt: 2000 });
    let local: SyncableLibraryState = {
      games: [structuredClone(original)],
      shelves: ['Favorites'],
    };

    const baseBackend = createSimulatedCloudBackend({
      storage: store,
      latencyMs: 0,
    });

    let blockNextPush = false;
    let pushStartedResolve: (() => void) | null = null;
    let releasePush: (() => void) | null = null;
    const pushStarted = new Promise<void>((resolve) => {
      pushStartedResolve = resolve;
    });

    const wrappedBackend = {
      ...baseBackend,
      async push(payload: Parameters<typeof baseBackend.push>[0]) {
        if (blockNextPush) {
          blockNextPush = false;
          pushStartedResolve?.();
          await new Promise<void>((resolve) => {
            releasePush = resolve;
          });
        }
        return baseBackend.push(payload);
      },
    };

    const engine = createLibrarySyncEngine({
      getLocalState: () => structuredClone(local),
      applyLocalState: (next) => {
        local = structuredClone(next);
      },
      storage: store,
      backend: wrappedBackend,
      debounceMs: 20,
    });

    // 1. Initial sync
    expect((await engine.syncNow()).phase).toBe('synced');

    // 2. Delete locally and start a sync whose push() pauses mid-flight
    local = { ...local, games: [] };
    engine.recordLocalDelete('g1', 7000);
    blockNextPush = true;
    const deleteSyncPromise = engine.syncNow();
    await pushStarted;

    // 3. While the delete push is in flight, user clicks Undo
    const prevDeletedAt = engine.clearLocalDelete('g1');
    expect(prevDeletedAt).toBe(7000);
    const restored: Game = {
      ...structuredClone(original),
      updatedAt: Math.max(Date.now(), original.updatedAt + 1, (prevDeletedAt ?? 0) + 1),
    };
    local = { ...local, games: [restored] };
    engine.notifyLocalChange();

    // 4. Release the in-flight delete push; engine must follow up and restore g1 in remote
    releasePush!();
    await deleteSyncPromise;

    await vi.waitFor(async () => {
      const remote = await baseBackend.getRemoteSnapshot();
      expect(remote?.games.map((g) => g.id)).toEqual(['g1']);
      expect(remote?.deletedGames.g1).toBeUndefined();
      expect(engine.getStatus().phase).toBe('synced');
      expect(engine.getStatus().pendingChanges).toBe(0);
    });

    expect(local.games.map((g) => g.id)).toEqual(['g1']);
  });

  test('debounces rapid status changes into a single sync and skips round-trip no-ops', async () => {
    vi.useFakeTimers();
    try {
      const store = createStorage({ driver: memoryDriver() });
      let local: SyncableLibraryState = {
        games: [makeGame('g1', 'Hades II', { status: 'playing' })],
        shelves: ['Favorites'],
      };

      const backend = createSimulatedCloudBackend({
        storage: store,
        latencyMs: 0,
      });
      const pullSpy = vi.spyOn(backend, 'pull');
      const pushSpy = vi.spyOn(backend, 'push');

      const engine = createLibrarySyncEngine({
        getLocalState: () => structuredClone(local),
        applyLocalState: (next) => {
          local = structuredClone(next);
        },
        storage: store,
        backend,
        debounceMs: 2000,
      });

      engine.startBackgroundSync();
      await vi.waitFor(() => {
        expect(engine.getStatus().phase).toBe('synced');
      });
      pullSpy.mockClear();
      pushSpy.mockClear();

      // Rapid burst of 4 status changes across 1.2s must NOT trigger any server request yet
      const sequence: Game['status'][] = ['backlog', 'wishlist', 'dropped', 'completed'];
      for (const nextStatus of sequence) {
        local.games[0]!.status = nextStatus;
        local.games[0]!.updatedAt += 100;
        engine.notifyLocalChange();
        await vi.advanceTimersByTimeAsync(400);
      }

      expect(pullSpy).not.toHaveBeenCalled();
      expect(pushSpy).not.toHaveBeenCalled();

      // Still quiet before the full 2000ms after the last change
      await vi.advanceTimersByTimeAsync(1500);
      expect(pullSpy).not.toHaveBeenCalled();
      expect(pushSpy).not.toHaveBeenCalled();

      // After 2000ms of quiet, exactly ONE sync cycle runs with the final status
      await vi.advanceTimersByTimeAsync(200);
      await vi.waitFor(() => {
        expect(pushSpy).toHaveBeenCalledTimes(1);
      });
      expect(pullSpy).toHaveBeenCalledTimes(1);
      expect((await backend.getRemoteSnapshot())?.games[0]?.status).toBe('completed');

      // Round-trip toggle (completed -> backlog -> completed) within debounce window sends 0 requests
      pullSpy.mockClear();
      pushSpy.mockClear();
      local.games[0]!.status = 'backlog';
      local.games[0]!.updatedAt += 100;
      engine.notifyLocalChange();
      await vi.advanceTimersByTimeAsync(300);
      local.games[0]!.status = 'completed';
      local.games[0]!.updatedAt += 100;
      engine.notifyLocalChange();

      await vi.advanceTimersByTimeAsync(2500);
      expect(pullSpy).not.toHaveBeenCalled();
      expect(pushSpy).not.toHaveBeenCalled();
      expect(engine.getStatus().pendingChanges).toBe(0);

      engine.stopBackgroundSync();
    } finally {
      vi.useRealTimers();
    }
  });

  test('edits made while a sync is in flight stay debounced instead of firing immediately', async () => {
    vi.useFakeTimers();
    try {
      const store = createStorage({ driver: memoryDriver() });
      let local: SyncableLibraryState = {
        games: [makeGame('g1', 'Silksong', { status: 'playing' })],
        shelves: ['Favorites'],
      };

      const baseBackend = createSimulatedCloudBackend({
        storage: store,
        latencyMs: 0,
      });

      let blockNextPush = false;
      let pushStartedResolve: (() => void) | null = null;
      let releasePush: (() => void) | null = null;
      const pushStarted = new Promise<void>((resolve) => {
        pushStartedResolve = resolve;
      });

      const pushSpy = vi.fn(async (payload: Parameters<typeof baseBackend.push>[0]) => {
        if (blockNextPush) {
          blockNextPush = false;
          pushStartedResolve?.();
          await new Promise<void>((resolve) => {
            releasePush = resolve;
          });
        }
        return baseBackend.push(payload);
      });

      const wrappedBackend = {
        ...baseBackend,
        push: pushSpy,
      };

      const engine = createLibrarySyncEngine({
        getLocalState: () => structuredClone(local),
        applyLocalState: (next) => {
          local = structuredClone(next);
        },
        storage: store,
        backend: wrappedBackend,
        debounceMs: 2000,
      });

      engine.startBackgroundSync();
      await vi.waitFor(() => {
        expect(engine.getStatus().phase).toBe('synced');
      });
      pushSpy.mockClear();

      // Trigger first push and hold it in flight
      local.games[0]!.status = 'backlog';
      local.games[0]!.updatedAt += 100;
      blockNextPush = true;
      const firstSync = engine.syncNow();
      await pushStarted;

      // User rapidly clicks status while first push is still running
      local.games[0]!.status = 'wishlist';
      local.games[0]!.updatedAt += 100;
      engine.notifyLocalChange();

      releasePush!();
      await firstSync;
      expect(pushSpy).toHaveBeenCalledTimes(1);

      // Must NOT immediately fire a second push right when firstSync resolves
      await vi.advanceTimersByTimeAsync(500);
      expect(pushSpy).toHaveBeenCalledTimes(1);

      // Another rapid click resets the debounce window again
      local.games[0]!.status = 'completed';
      local.games[0]!.updatedAt += 100;
      engine.notifyLocalChange();

      await vi.advanceTimersByTimeAsync(1500);
      expect(pushSpy).toHaveBeenCalledTimes(1);

      // Full debounce elapses -> single follow-up push with final 'completed' status
      await vi.advanceTimersByTimeAsync(600);
      await vi.waitFor(() => {
        expect(pushSpy).toHaveBeenCalledTimes(2);
      });
      expect((await baseBackend.getRemoteSnapshot())?.games[0]?.status).toBe('completed');

      engine.stopBackgroundSync();
    } finally {
      vi.useRealTimers();
    }
  });
});
