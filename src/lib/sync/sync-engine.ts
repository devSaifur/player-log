import type { Storage } from 'unstorage';
import type { Game } from '../../components/games/types';
import { storage as defaultStorage } from '../storage';
import {
  gamesContentEqual,
  mergeLibraryStates,
  resolveGameConflict,
} from './conflict';
import {
  createConnectivityMonitor,
  type ConnectivityMonitor,
} from './connectivity';
import { createD1LibraryBackend } from './d1-backend';
import {
  createSimulatedCloudBackend,
  type SimulatedCloudBackend,
} from './simulated-cloud';
import type {
  ConflictFieldSelection,
  ConflictResolutionChoice,
  GameConflict,
  LibrarySyncMetadata,
  RemoteSyncBackend,
  SyncableLibraryDoc,
  SyncableLibraryState,
  SyncStatusState,
  TombstoneMap,
} from './types';

export const SYNC_META_STORAGE_KEY = 'sync-meta:games-library';

export interface LibrarySyncEngineOptions {
  /** Reads the current local syncable library state (games & shelves). */
  getLocalState: () => SyncableLibraryState;
  /** Applies pulled/merged/resolved games & shelves back into the local IndexedDB store. */
  applyLocalState: (next: SyncableLibraryState) => void;
  /** Storage for persisting sync metadata (lastSyncedBase, tombstones, lastSyncedAt). */
  storage?: Storage;
  /** Key used for sync metadata in unstorage. */
  metaStorageKey?: string;
  /** Custom connectivity monitor (defaults to `createConnectivityMonitor()`). */
  connectivity?: ConnectivityMonitor;
  /** Custom remote backend. Defaults to Cloudflare D1 in runtime, or SimulatedCloudBackend in tests. */
  backend?: RemoteSyncBackend;
  /** Simulated cloud latency in ms when using the simulated backend. */
  simulatedLatencyMs?: number;
  /** Debounce interval (ms) for background sync after local mutations. Default: 2000ms. */
  debounceMs?: number;
}

export type SyncStatusListener = (status: SyncStatusState) => void;

export interface LibrarySyncEngine {
  readonly backend: RemoteSyncBackend;
  readonly connectivity: ConnectivityMonitor;
  getStatus(): SyncStatusState;
  subscribe(listener: SyncStatusListener): () => void;
  /** Starts connectivity listeners and runs an initial non-blocking background sync. */
  startBackgroundSync(): void;
  /** Stops connectivity listeners and cancels pending debounced timers. */
  stopBackgroundSync(): void;
  /** Runs a full check-connection -> connect -> pull -> 3-way-merge -> push cycle. */
  syncNow(): Promise<SyncStatusState>;
  /** Records a local deletion tombstone so sync can propagate deletes or detect edit-delete conflicts. */
  recordLocalDelete(gameId: string, deletedAt?: number): void;
  /**
   * Clears a deletion tombstone when the user undoes a deletion.
   * Returns the latest known tombstone timestamp for this game (if any) so the
   * caller can bump `updatedAt` past any already-synced remote tombstone.
   */
  clearLocalDelete(gameId: string): number | null;
  /** Marks local changes as pending and schedules a debounced background sync. */
  notifyLocalChange(): void;
  /** Resolves a single conflict and automatically pushes once all conflicts are cleared. */
  resolveConflict(
    gameId: string,
    choice: ConflictResolutionChoice,
    fieldSelections?: ConflictFieldSelection,
  ): Promise<SyncStatusState>;
  /** Resolves every active conflict with the same strategy and syncs. */
  resolveAllConflicts(
    choice: ConflictResolutionChoice,
  ): Promise<SyncStatusState>;
  /** Toggles simulated offline mode to test offline-first & reconnect sync locally. */
  setSimulatedOffline(offline: boolean): void;
  /** Toggles simulated cloud failure mode (only when using the simulated backend). */
  setSimulatedFailure(fail: boolean): void;
  /**
   * Local simulation helper: simulates another device editing a game in the
   * cloud backend so the next sync triggers a real 3-way conflict for testing.
   */
  simulateRemoteConflict(): Promise<SyncStatusState>;
  /**
   * Local simulation helper: simulates another device adding a new game in the
   * cloud backend and runs a background sync to pull it into IndexedDB.
   */
  simulateRemoteAddition(title?: string): Promise<SyncStatusState>;
}

function isSimulatedBackend(
  backend: RemoteSyncBackend,
): backend is SimulatedCloudBackend {
  return backend.mode === 'simulated' && 'mutateRemote' in backend;
}

function defaultMetadata(): LibrarySyncMetadata {
  return {
    lastSyncedBase: null,
    deletedGames: {},
    lastSyncedAt: null,
  };
}

function countPendingChanges(
  base: SyncableLibraryDoc | null,
  local: SyncableLibraryState,
  deletedGames: TombstoneMap,
): number {
  if (!base) {
    return local.games.length + Object.keys(deletedGames).length;
  }
  const baseMap = new Map<string, Game>(base.games.map((g) => [g.id, g]));
  const localMap = new Map<string, Game>(local.games.map((g) => [g.id, g]));
  let count = 0;

  for (const game of local.games) {
    const prev = baseMap.get(game.id);
    if (!prev || !gamesContentEqual(game, prev)) {
      count += 1;
    }
  }
  for (const prev of base.games) {
    if (!localMap.has(prev.id)) {
      count += 1;
    }
  }
  if (JSON.stringify(local.shelves) !== JSON.stringify(base.shelves)) {
    count += 1;
  }
  return count;
}

export function createLibrarySyncEngine(
  options: LibrarySyncEngineOptions,
): LibrarySyncEngine {
  const metaStorage = options.storage ?? defaultStorage;
  const metaKey = options.metaStorageKey ?? SYNC_META_STORAGE_KEY;
  const debounceMs = options.debounceMs ?? 2000;

  const connectivity =
    options.connectivity ?? createConnectivityMonitor();

  const isTestEnv = import.meta.env.MODE === 'test';
  const useSimulatedSync =
    isTestEnv || import.meta.env.VITE_USE_SIMULATED_SYNC === 'true';
  const backend: RemoteSyncBackend =
    options.backend ??
    (useSimulatedSync
      ? createSimulatedCloudBackend({
          storage: metaStorage,
          latencyMs: options.simulatedLatencyMs ?? 220,
        })
      : createD1LibraryBackend());

  let metadata: LibrarySyncMetadata = defaultMetadata();
  let metadataLoaded = false;
  let lastPulledRemote: SyncableLibraryDoc | null = null;

  let status: SyncStatusState = {
    phase: connectivity.isOnline() ? 'idle' : 'offline',
    connectivity: connectivity.getState(),
    backendMode: backend.mode,
    lastSyncedAt: null,
    pendingChanges: 0,
    conflicts: [],
    error: null,
    simulatedOffline: connectivity.isSimulatedOffline(),
    simulatedFailure: isSimulatedBackend(backend)
      ? backend.isFailureSimulated()
      : false,
    lastStats: null,
  };

  const listeners = new Set<SyncStatusListener>();
  let activeSyncPromise: Promise<SyncStatusState> | null = null;
  let immediateFollowUp = false;
  let debouncedFollowUp = false;
  let localMutationSeq = 0;
  const clearedDeleteSeq = new Map<string, number>();
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let unsubConnectivity: (() => void) | null = null;
  let removePageListeners: (() => void) | null = null;
  let started = false;
  let disposed = false;

  const EMPTY_CONFLICTS: GameConflict[] = [];

  const snapshotStatus = (): SyncStatusState => ({
    ...status,
    conflicts:
      status.conflicts.length === 0
        ? EMPTY_CONFLICTS
        : status.conflicts.map((c) => ({
            ...c,
            diffs: c.diffs.map((d) => ({ ...d })),
          })),
    lastStats: status.lastStats ? { ...status.lastStats } : null,
  });

  const setStatus = (patch: Partial<SyncStatusState>) => {
    status = { ...status, ...patch };
    const snap = snapshotStatus();
    for (const listener of listeners) {
      listener(snap);
    }
  };

  const loadMetadata = async (): Promise<LibrarySyncMetadata> => {
    if (metadataLoaded) return metadata;
    const saved = await metaStorage.getItem<LibrarySyncMetadata>(metaKey);
    if (saved && typeof saved === 'object') {
      metadata = {
        lastSyncedBase: saved.lastSyncedBase ?? null,
        deletedGames: {
          ...saved.deletedGames,
          ...metadata.deletedGames,
        },
        lastSyncedAt:
          typeof saved.lastSyncedAt === 'number' ? saved.lastSyncedAt : null,
      };
    }
    metadataLoaded = true;
    return metadata;
  };

  const saveMetadata = async (): Promise<void> => {
    await metaStorage.setItem(metaKey, structuredClone(metadata));
  };

  const buildLocalDoc = (): SyncableLibraryDoc => {
    const local = options.getLocalState();
    const latestGameTs = local.games.reduce(
      (max, g) => Math.max(max, g.updatedAt),
      0,
    );
    const latestDeleteTs = Object.values(metadata.deletedGames).reduce(
      (max, ts) => Math.max(max, ts),
      0,
    );
    const baseRev = metadata.lastSyncedBase?.revision ?? 0;
    return {
      games: structuredClone(local.games),
      shelves: [...local.shelves],
      deletedGames: { ...metadata.deletedGames },
      updatedAt: Math.max(
        latestGameTs,
        latestDeleteTs,
        metadata.lastSyncedBase?.updatedAt ?? 0,
      ),
      revision: baseRev,
    };
  };

  const clearDebounce = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  };

  const runDebouncedSync = () => {
    if (disposed || status.conflicts.length > 0) return;
    if (activeSyncPromise) {
      debouncedFollowUp = true;
      return;
    }
    // If rapid UI edits canceled each other out (e.g. Playing -> Backlog -> Playing
    // within the debounce window), skip the server round-trip completely.
    if (metadataLoaded && metadata.lastSyncedBase !== null) {
      const pending = countPendingChanges(
        metadata.lastSyncedBase,
        options.getLocalState(),
        metadata.deletedGames,
      );
      if (pending === 0) {
        setStatus({ pendingChanges: 0 });
        return;
      }
    }
    void runSync();
  };

  const scheduleDebouncedSync = (force = false) => {
    if (disposed || (!started && !force)) return;
    if (status.conflicts.length > 0) return;
    clearDebounce();
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      runDebouncedSync();
    }, debounceMs);
  };

  const runSync = async (): Promise<SyncStatusState> => {
    clearDebounce();
    if (activeSyncPromise) {
      immediateFollowUp = true;
      return activeSyncPromise;
    }

    const execute = async (): Promise<SyncStatusState> => {
      await loadMetadata();

      const pendingBefore = countPendingChanges(
        metadata.lastSyncedBase,
        options.getLocalState(),
        metadata.deletedGames,
      );

      // Step 1: Check internet connectivity FIRST
      setStatus({
        phase: 'checking-connection',
        connectivity: 'checking',
        pendingChanges: pendingBefore,
        error: null,
        simulatedOffline: connectivity.isSimulatedOffline(),
        simulatedFailure: isSimulatedBackend(backend)
          ? backend.isFailureSimulated()
          : false,
      });

      const online = await connectivity.check();
      if (disposed) return snapshotStatus();

      if (!online) {
        setStatus({
          phase: 'offline',
          connectivity: 'offline',
          pendingChanges: countPendingChanges(
            metadata.lastSyncedBase,
            options.getLocalState(),
            metadata.deletedGames,
          ),
          simulatedOffline: connectivity.isSimulatedOffline(),
        });
        return snapshotStatus();
      }

      // Step 2: Connect to cloud backend (Cloudflare D1 or simulated local cloud)
      setStatus({
        phase: 'connecting',
        connectivity: 'online',
        simulatedOffline: connectivity.isSimulatedOffline(),
      });

      try {
        await backend.connect();
        if (disposed) return snapshotStatus();

        // Step 3: Pull remote state & run 3-way merge + conflict detection
        setStatus({ phase: 'syncing' });

        const remoteDoc = await backend.pull();
        if (disposed) return snapshotStatus();
        lastPulledRemote = remoteDoc ? structuredClone(remoteDoc) : null;

        const seqAtBuild = localMutationSeq;
        const localDoc = buildLocalDoc();
        const mergeResult = mergeLibraryStates(
          metadata.lastSyncedBase,
          localDoc,
          remoteDoc,
        );

        // Apply any non-conflicting remote changes back into local IndexedDB
        if (mergeResult.localChanged) {
          options.applyLocalState({
            games: structuredClone(mergeResult.merged.games),
            shelves: [...mergeResult.merged.shelves],
          });
        }

        metadata.deletedGames = { ...mergeResult.merged.deletedGames };

        // Step 4a: Conflicts detected -> pause remote push and ask user to resolve
        if (mergeResult.conflicts.length > 0) {
          await saveMetadata();
          setStatus({
            phase: 'conflict',
            connectivity: 'online',
            conflicts: mergeResult.conflicts,
            pendingChanges: countPendingChanges(
              metadata.lastSyncedBase,
              options.getLocalState(),
              metadata.deletedGames,
            ),
            lastStats: mergeResult.stats,
            error: null,
          });
          return snapshotStatus();
        }

        // Step 4b: Clean merge -> push library doc
        let committedDoc = mergeResult.merged;
        if (mergeResult.remoteChanged || !remoteDoc) {
          committedDoc = await backend.push(mergeResult.merged);
          if (disposed) return snapshotStatus();
        }

        const syncedAt = Date.now();
        const mutatedDuringPush = localMutationSeq !== seqAtBuild;
        const latestLocal = options.getLocalState();
        const liveLocalIds = new Set(latestLocal.games.map((g) => g.id));

        // Preserve any concurrent local tombstones/restores that happened while
        // `push()` was in flight instead of overwriting them with stale tombstones.
        const reconciledDeleted: TombstoneMap = {
          ...committedDoc.deletedGames,
          ...(mutatedDuringPush ? metadata.deletedGames : {}),
        };
        for (const id of liveLocalIds) {
          delete reconciledDeleted[id];
        }
        for (const [id, clearedAtSeq] of clearedDeleteSeq) {
          if (clearedAtSeq > seqAtBuild) {
            delete reconciledDeleted[id];
          } else if (!(id in reconciledDeleted)) {
            clearedDeleteSeq.delete(id);
          }
        }

        metadata.lastSyncedBase = structuredClone(committedDoc);
        metadata.deletedGames = reconciledDeleted;
        metadata.lastSyncedAt = syncedAt;
        lastPulledRemote = structuredClone(committedDoc);
        await saveMetadata();

        if (mutatedDuringPush) {
          debouncedFollowUp = true;
        }

        const remainingPending = mutatedDuringPush
          ? countPendingChanges(
              metadata.lastSyncedBase,
              latestLocal,
              metadata.deletedGames,
            )
          : 0;

        setStatus({
          phase: 'synced',
          connectivity: 'online',
          lastSyncedAt: syncedAt,
          pendingChanges: remainingPending,
          conflicts: [],
          error: null,
          lastStats: mergeResult.stats,
        });
        return snapshotStatus();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Cloud sync failed.';
        setStatus({
          phase: 'error',
          connectivity: connectivity.isOnline() ? 'online' : 'offline',
          error: message,
          pendingChanges: countPendingChanges(
            metadata.lastSyncedBase,
            options.getLocalState(),
            metadata.deletedGames,
          ),
          simulatedFailure: isSimulatedBackend(backend)
            ? backend.isFailureSimulated()
            : false,
        });
        return snapshotStatus();
      }
    };

    activeSyncPromise = execute().finally(() => {
      activeSyncPromise = null;
      if (disposed || status.conflicts.length > 0) {
        immediateFollowUp = false;
        debouncedFollowUp = false;
        return;
      }
      if (immediateFollowUp) {
        immediateFollowUp = false;
        debouncedFollowUp = false;
        clearDebounce();
        void runSync();
      } else if (debouncedFollowUp) {
        debouncedFollowUp = false;
        // Keep an already-running debounce timer from recent local edits so rapid
        // changes stay debounced; otherwise start one so edits made during push sync.
        if (debounceTimer === null) {
          scheduleDebouncedSync(true);
        }
      }
    });

    return activeSyncPromise;
  };

  const applyResolutionsAndCommit = async (
    resolutions: {
      conflict: GameConflict;
      choice: ConflictResolutionChoice;
      fieldSelections?: ConflictFieldSelection;
    }[],
  ): Promise<SyncStatusState> => {
    await loadMetadata();

    let workingDoc = buildLocalDoc();
    if (lastPulledRemote) {
      workingDoc.revision = Math.max(
        workingDoc.revision,
        lastPulledRemote.revision,
      );
    }

    const resolvedIds = new Set<string>();
    for (const item of resolutions) {
      workingDoc = resolveGameConflict(
        workingDoc,
        item.conflict,
        item.choice,
        item.fieldSelections,
      );
      resolvedIds.add(item.conflict.gameId);
    }

    // Update local IndexedDB store immediately (local-first!)
    options.applyLocalState({
      games: structuredClone(workingDoc.games),
      shelves: [...workingDoc.shelves],
    });
    metadata.deletedGames = { ...workingDoc.deletedGames };

    const remainingConflicts = status.conflicts.filter(
      (c) => !resolvedIds.has(c.gameId),
    );

    if (remainingConflicts.length > 0) {
      await saveMetadata();
      setStatus({
        phase: 'conflict',
        conflicts: remainingConflicts,
        pendingChanges: countPendingChanges(
          metadata.lastSyncedBase,
          options.getLocalState(),
          metadata.deletedGames,
        ),
      });
      return snapshotStatus();
    }

    // All conflicts resolved! Check connectivity and push reconciled snapshot
    const online = await connectivity.check();
    if (!online) {
      await saveMetadata();
      setStatus({
        phase: 'offline',
        connectivity: 'offline',
        conflicts: [],
        pendingChanges: countPendingChanges(
          metadata.lastSyncedBase,
          options.getLocalState(),
          metadata.deletedGames,
        ),
      });
      return snapshotStatus();
    }

    setStatus({
      phase: 'syncing',
      connectivity: 'online',
      conflicts: [],
      error: null,
    });

    try {
      await backend.connect();
      const committed = await backend.push(workingDoc);
      const syncedAt = Date.now();
      metadata.lastSyncedBase = structuredClone(committed);
      metadata.deletedGames = { ...committed.deletedGames };
      metadata.lastSyncedAt = syncedAt;
      lastPulledRemote = structuredClone(committed);
      await saveMetadata();

      setStatus({
        phase: 'synced',
        connectivity: 'online',
        lastSyncedAt: syncedAt,
        pendingChanges: 0,
        conflicts: [],
        error: null,
      });
      return snapshotStatus();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to push resolved state.';
      await saveMetadata();
      setStatus({
        phase: 'error',
        error: message,
        conflicts: [],
        pendingChanges: countPendingChanges(
          metadata.lastSyncedBase,
          options.getLocalState(),
          metadata.deletedGames,
        ),
      });
      return snapshotStatus();
    }
  };

  return {
    backend,
    connectivity,

    getStatus() {
      return snapshotStatus();
    },

    subscribe(listener: SyncStatusListener) {
      listeners.add(listener);
      listener(snapshotStatus());
      return () => {
        listeners.delete(listener);
      };
    },

    startBackgroundSync() {
      if (started) return;
      disposed = false;
      started = true;
      connectivity.start();

      unsubConnectivity = connectivity.subscribe((nextConn) => {
        setStatus({
          connectivity: nextConn,
          simulatedOffline: connectivity.isSimulatedOffline(),
          phase:
            nextConn === 'offline'
              ? 'offline'
              : status.phase === 'offline'
                ? 'idle'
                : status.phase,
        });
        if (nextConn === 'online' && status.conflicts.length === 0) {
          void runSync();
        }
      });

      if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const flushPendingOnHide = () => {
          if (disposed || debounceTimer === null) return;
          clearDebounce();
          runDebouncedSync();
        };
        const onVisibilityChange = () => {
          if (document.visibilityState === 'hidden') {
            flushPendingOnHide();
          }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('pagehide', flushPendingOnHide);
        removePageListeners = () => {
          document.removeEventListener('visibilitychange', onVisibilityChange);
          window.removeEventListener('pagehide', flushPendingOnHide);
        };
      }

      // Kick off background sync asynchronously without blocking initial IndexedDB render
      void loadMetadata().then((meta) => {
        if (disposed) return;
        setStatus({
          lastSyncedAt: meta.lastSyncedAt,
          pendingChanges: countPendingChanges(
            meta.lastSyncedBase,
            options.getLocalState(),
            meta.deletedGames,
          ),
        });
        void runSync();
      });
    },

    stopBackgroundSync() {
      disposed = true;
      started = false;
      clearDebounce();
      removePageListeners?.();
      removePageListeners = null;
      unsubConnectivity?.();
      unsubConnectivity = null;
      connectivity.stop();
    },

    syncNow() {
      clearDebounce();
      return runSync();
    },

    recordLocalDelete(gameId: string, deletedAt: number = Date.now()) {
      localMutationSeq += 1;
      clearedDeleteSeq.delete(gameId);
      metadata.deletedGames[gameId] = deletedAt;
      void saveMetadata();
    },

    clearLocalDelete(gameId: string): number | null {
      localMutationSeq += 1;
      clearedDeleteSeq.set(gameId, localMutationSeq);
      const knownTimestamps = [
        metadata.deletedGames[gameId],
        metadata.lastSyncedBase?.deletedGames[gameId],
        lastPulledRemote?.deletedGames[gameId],
      ].filter((ts): ts is number => typeof ts === 'number' && Number.isFinite(ts));

      const prevDeletedAt =
        knownTimestamps.length > 0 ? Math.max(...knownTimestamps) : null;

      if (gameId in metadata.deletedGames) {
        delete metadata.deletedGames[gameId];
        void saveMetadata();
      }
      if (activeSyncPromise) {
        debouncedFollowUp = true;
      }
      return prevDeletedAt;
    },

    notifyLocalChange() {
      localMutationSeq += 1;
      const pending = countPendingChanges(
        metadata.lastSyncedBase,
        options.getLocalState(),
        metadata.deletedGames,
      );
      setStatus({
        pendingChanges: Math.max(1, pending),
      });
      if (activeSyncPromise) {
        debouncedFollowUp = true;
      }
      scheduleDebouncedSync();
    },

    async resolveConflict(
      gameId: string,
      choice: ConflictResolutionChoice,
      fieldSelections?: ConflictFieldSelection,
    ) {
      const conflict = status.conflicts.find((c) => c.gameId === gameId);
      if (!conflict) return snapshotStatus();
      return applyResolutionsAndCommit([{ conflict, choice, fieldSelections }]);
    },

    async resolveAllConflicts(choice: ConflictResolutionChoice) {
      if (status.conflicts.length === 0) return snapshotStatus();
      return applyResolutionsAndCommit(
        status.conflicts.map((conflict) => ({ conflict, choice })),
      );
    },

    setSimulatedOffline(offline: boolean) {
      connectivity.setSimulatedOffline(offline);
      setStatus({
        simulatedOffline: offline,
        connectivity: connectivity.getState(),
        phase: offline ? 'offline' : status.phase,
      });
    },

    setSimulatedFailure(fail: boolean) {
      if (isSimulatedBackend(backend)) {
        backend.setSimulateFailure(fail);
        setStatus({ simulatedFailure: fail });
      }
    },

    async simulateRemoteConflict(): Promise<SyncStatusState> {
      if (!backend.setRemoteSnapshot) {
        return runSync();
      }

      await loadMetadata();
      const localDoc = buildLocalDoc();
      const now = Date.now();

      // Ensure there is at least one game to conflict on
      if (localDoc.games.length === 0) {
        const seedGame: Game = {
          id: 'sim-conflict-game',
          title: 'Hades II',
          status: 'playing',
          platforms: ['PC', 'Nintendo Switch'],
          playingOn: 'Steam Deck',
          playtimeHours: 24,
          completedAt: '',
          notes: 'Local progress saved on this device.',
          shelves: ['Deck Verified'],
          coverUrl: '',
          createdAt: now - 10_000,
          updatedAt: now - 2_000,
        };
        localDoc.games.push(seedGame);
        options.applyLocalState({
          games: structuredClone(localDoc.games),
          shelves: [...localDoc.shelves, 'Deck Verified'],
        });
      }

      const target = localDoc.games[0]!;

      // Create a shared ancestor where both local and remote diverged,
      // while leaving the user's current local game untouched.
      const baseDoc = structuredClone(localDoc);
      const baseTarget = baseDoc.games[0]!;
      baseTarget.playtimeHours = Math.max(0, (target.playtimeHours ?? 10) - 2);
      baseTarget.notes = target.notes
        ? `${target.notes} (previous synced note)`
        : 'Previous synced note';
      baseTarget.updatedAt = Math.max(0, target.updatedAt - 60_000);
      baseDoc.revision = Math.max(1, localDoc.revision);

      const remoteDoc = structuredClone(baseDoc);
      const remoteTarget = remoteDoc.games[0]!;
      remoteTarget.playtimeHours = (target.playtimeHours ?? 10) + 4.5;
      remoteTarget.notes =
        backend.mode === 'd1'
          ? 'Updated from another device in Cloudflare D1 — cleared boss rush.'
          : 'Updated from another device in simulated cloud — cleared boss rush.';
      remoteTarget.updatedAt = now + 500;
      remoteDoc.revision = baseDoc.revision + 1;
      remoteDoc.updatedAt = now + 500;

      metadata.lastSyncedBase = baseDoc;
      await saveMetadata();
      await backend.setRemoteSnapshot(remoteDoc);

      return runSync();
    },

    async simulateRemoteAddition(
      title: string = 'Return of the Obra Dinn',
    ): Promise<SyncStatusState> {
      if (!backend.mutateRemote) {
        return runSync();
      }
      await loadMetadata();
      const now = Date.now();
      const existingRemote = await backend.pull().catch(() => null);
      const base =
        metadata.lastSyncedBase ?? existingRemote ?? buildLocalDoc();

      if (!metadata.lastSyncedBase) {
        metadata.lastSyncedBase = structuredClone(base);
        await saveMetadata();
      }

      await backend.mutateRemote((current) => {
        const next = structuredClone(current ?? base);
        const newGame: Game = {
          id: `cloud-${now}`,
          title,
          status: 'backlog',
          platforms: ['PC', 'Nintendo Switch', 'PlayStation 4'],
          playingOn: 'Steam',
          playtimeHours: null,
          completedAt: '',
          notes:
            backend.mode === 'd1'
              ? 'Added from another device via Cloudflare D1 sync.'
              : 'Added from another device via simulated cloud sync.',
          shelves: ['Cloud Synced'],
          coverUrl: '',
          createdAt: now,
          updatedAt: now,
        };
        next.games.unshift(newGame);
        if (!next.shelves.includes('Cloud Synced')) {
          next.shelves.push('Cloud Synced');
        }
        next.revision += 1;
        next.updatedAt = now;
        return next;
      });

      return runSync();
    },
  };
}
