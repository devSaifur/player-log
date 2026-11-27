import {
  createContext,
  createSignal,
  onSettled,
  reconcile,
  snapshot,
  type Accessor,
  type ParentProps,
} from 'solid-js';
import type { Storage } from 'unstorage';
import {
  createPersistedStore,
  preloadPersisted,
} from '../../lib/persisted-store';
import { optimizeRawgCoverUrl } from '../../lib/covers';
import {
  createLibrarySyncEngine,
  type ConflictFieldSelection,
  type ConflictResolutionChoice,
  type ConnectivityMonitor,
  type RemoteSyncBackend,
  type SyncStatusState,
} from '../../lib/sync';
import {
  canonicalizePlatform,
  canonicalizePlayingOn,
  clampNotes,
  clampPlaytime,
  clampText,
  FIELD_LIMITS,
  isPlayingOnAllowedForPlatforms,
  migrateLegacyPlatform,
  normalizeGamePlatforms,
  SAMPLE_LIBRARY,
  todayIsoDate,
  type Game,
  type GameApiSource,
  type GameStatus,
  type LibraryState,
} from './types';

const STORAGE_KEY = 'games-library';

export const preloadGames = () => preloadPersisted(STORAGE_KEY);

export interface AddGameInput {
  title: string;
  status: GameStatus;
  /** Required catalog API provenance — manual non-API additions are rejected. */
  source: GameApiSource;
  platforms?: string[];
  playingOn?: string;
  shelves?: string[];
  notes?: string;
  coverUrl?: string;
  releaseDate?: string;
}

export interface GamesSyncOptions {
  /** Whether to start background sync automatically after mount. Default: true. */
  autoStart?: boolean;
  /** Simulated cloud latency in ms. Defaults to 0 in test mode, 220ms otherwise. */
  simulatedLatencyMs?: number;
  /** Debounce delay in ms before syncing local edits. Defaults to 40ms in test mode, 2000ms otherwise. */
  debounceMs?: number;
  /** Custom storage instance (for isolated tests). */
  storage?: Storage;
  /** Custom connectivity monitor (for tests). */
  connectivity?: ConnectivityMonitor;
  /** Custom remote sync backend (for tests or custom Cloudflare D1 configuration). */
  backend?: RemoteSyncBackend;
}

export interface GamesSyncHandle {
  status: Accessor<SyncStatusState>;
  syncNow: () => Promise<SyncStatusState>;
  resolveConflict: (
    gameId: string,
    choice: ConflictResolutionChoice,
    fieldSelections?: ConflictFieldSelection,
  ) => Promise<SyncStatusState>;
  resolveAllConflicts: (
    choice: ConflictResolutionChoice,
  ) => Promise<SyncStatusState>;
  setSimulatedOffline: (offline: boolean) => void;
  setSimulatedFailure: (fail: boolean) => void;
  simulateRemoteConflict: () => Promise<SyncStatusState>;
  simulateRemoteAddition: (title?: string) => Promise<SyncStatusState>;
}

function migrateGameRecord(raw: unknown): Game | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : '';
  const title = clampText(r.title, FIELD_LIMITS.title);
  if (!id || !title) return null;

  const hasModernFields =
    Array.isArray(r.platforms) || typeof r.playingOn === 'string';
  let platforms: string[];
  let playingOn: string;

  if (hasModernFields) {
    platforms = normalizeGamePlatforms(
      Array.isArray(r.platforms)
        ? (r.platforms as string[])
            .map((p) => clampText(p, FIELD_LIMITS.platform))
            .filter(Boolean)
        : [],
    );
    playingOn =
      typeof r.playingOn === 'string'
        ? clampText(canonicalizePlayingOn(r.playingOn), FIELD_LIMITS.playingOn)
        : '';
  } else if (typeof r.platform === 'string') {
    const migrated = migrateLegacyPlatform(r.platform);
    platforms = migrated.platforms;
    playingOn = migrated.playingOn;
  } else {
    platforms = [];
    playingOn = '';
  }

  const rawSource = r.source;
  const source: GameApiSource | undefined =
    rawSource &&
    typeof rawSource === 'object' &&
    typeof (rawSource as Record<string, unknown>).provider === 'string' &&
    typeof (rawSource as Record<string, unknown>).externalId === 'string' &&
    ((rawSource as Record<string, unknown>).provider as string).trim() &&
    ((rawSource as Record<string, unknown>).externalId as string).trim()
      ? {
          provider: (
            (rawSource as Record<string, unknown>).provider as string
          ).trim(),
          externalId: (
            (rawSource as Record<string, unknown>).externalId as string
          ).trim(),
        }
      : undefined;

  const sampleReleaseDate =
    SAMPLE_LIBRARY.games.find((g) => g.id === id)?.releaseDate ?? '';
  const releaseDate =
    typeof r.releaseDate === 'string' && r.releaseDate.trim()
      ? r.releaseDate.trim()
      : sampleReleaseDate;

  return {
    id,
    title,
    status: (typeof r.status === 'string' ? r.status : 'backlog') as GameStatus,
    platforms,
    playingOn,
    playtimeHours: clampPlaytime(r.playtimeHours),
    completedAt: typeof r.completedAt === 'string' ? r.completedAt : '',
    ...(releaseDate ? { releaseDate } : {}),
    notes: clampNotes(r.notes),
    shelves: Array.isArray(r.shelves)
      ? r.shelves
          .filter((s): s is string => typeof s === 'string')
          .map((s) => clampText(s, FIELD_LIMITS.shelf))
          .filter(Boolean)
      : [],
    coverUrl: typeof r.coverUrl === 'string' ? r.coverUrl : '',
    ...(source ? { source } : {}),
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  };
}

export function migrateLibraryState(raw: unknown): LibraryState {
  if (!raw || typeof raw !== 'object') return structuredClone(SAMPLE_LIBRARY);
  const record = raw as Record<string, unknown>;
  const rawGames = Array.isArray(record.games) ? record.games : [];
  const games: Game[] = [];
  for (const item of rawGames) {
    const migrated = migrateGameRecord(item);
    if (migrated) games.push(migrated);
  }
  const shelves = Array.isArray(record.shelves)
    ? record.shelves.filter((s): s is string => typeof s === 'string')
    : [];
  const sampleMode =
    typeof record.sampleMode === 'boolean' ? record.sampleMode : false;
  return { games, shelves, sampleMode };
}

export function createGamesStore(
  initialSeed: LibraryState = SAMPLE_LIBRARY,
  syncOptions: GamesSyncOptions = {},
) {
  const [state, setState] = createPersistedStore<LibraryState>(
    STORAGE_KEY,
    initialSeed,
    {
      migrate: migrateLibraryState,
      storage: syncOptions.storage,
    },
  );

  // Single coarse revision counter bumped on every local write or sync apply so
  // aggregate derivations can read snapshot(state) without tracking 2,000+ proxy keys.
  const [revision, setRevision] = createSignal(0);
  let applyingFromSync = false;

  const isTestEnv = import.meta.env.MODE === 'test';

  const engine = createLibrarySyncEngine({
    getLocalState: () => {
      const snap = snapshot(state);
      return {
        games: structuredClone(snap.games),
        shelves: [...snap.shelves],
      };
    },
    applyLocalState: (next) => {
      applyingFromSync = true;
      const cloned = structuredClone(next);
      try {
        setState(
          reconcile(
            {
              games: cloned.games,
              shelves: cloned.shelves,
              sampleMode: snapshot(state).sampleMode,
            },
            'id',
          ),
        );
        setRevision((r) => r + 1);
      } finally {
        applyingFromSync = false;
      }
    },
    storage: syncOptions.storage,
    connectivity: syncOptions.connectivity,
    backend: syncOptions.backend,
    simulatedLatencyMs:
      syncOptions.simulatedLatencyMs ?? (isTestEnv ? 0 : 220),
    debounceMs: syncOptions.debounceMs ?? (isTestEnv ? 40 : 2000),
  });

  const [syncStatus, setSyncStatus] = createSignal<SyncStatusState>(
    engine.getStatus(),
  );

  onSettled(() => {
    const unsub = engine.subscribe((next) => {
      setSyncStatus(next);
    });
    if (syncOptions.autoStart !== false) {
      engine.startBackgroundSync();
    }
    if (
      !isTestEnv &&
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator
    ) {
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    return () => {
      unsub();
      engine.stopBackgroundSync();
    };
  });

  const notifyMutation = () => {
    setRevision((r) => r + 1);
    if (!applyingFromSync) {
      engine.notifyLocalChange();
    }
  };

  const actions = {
    revision,

    addGame(input: AddGameInput): Game | null {
      const title = clampText(input.title, FIELD_LIMITS.title);
      const provider = input.source?.provider?.trim() ?? '';
      const externalId = input.source?.externalId?.trim() ?? '';
      // Only allow adding verified games fetched from the configured game API.
      if (!title || !provider || !externalId) return null;
      const now = Date.now();
      const platforms = normalizeGamePlatforms(
        (input.platforms ?? [])
          .map((p) => clampText(p, FIELD_LIMITS.platform))
          .filter(Boolean),
      );
      const playingOn = input.playingOn
        ? clampText(canonicalizePlayingOn(input.playingOn), FIELD_LIMITS.playingOn)
        : '';
      const shelves = (input.shelves ?? [])
        .map((s) => clampText(s, FIELD_LIMITS.shelf))
        .filter(Boolean);
      const coverUrl = input.coverUrl
        ? optimizeRawgCoverUrl(input.coverUrl)
        : '';
      const releaseDate = input.releaseDate?.trim() ?? '';
      const game: Game = {
        id: crypto.randomUUID(),
        title,
        status: input.status,
        platforms,
        playingOn,
        playtimeHours: null,
        completedAt: input.status === 'completed' ? todayIsoDate() : '',
        ...(releaseDate ? { releaseDate } : {}),
        notes: clampNotes(input.notes?.trim() ?? ''),
        shelves: [...shelves],
        coverUrl,
        source: { provider, externalId },
        createdAt: now,
        updatedAt: now,
      };
      setState((draft) => {
        draft.games.unshift(game);
        for (const s of shelves) {
          if (s && !draft.shelves.includes(s)) draft.shelves.push(s);
        }
      });
      notifyMutation();
      return game;
    },

    updateGame(
      id: string,
      patch: Partial<
        Pick<
          Game,
          | 'status'
          | 'platforms'
          | 'playingOn'
          | 'playtimeHours'
          | 'completedAt'
          | 'releaseDate'
          | 'notes'
          | 'coverUrl'
        >
      >,
    ) {
      let changed = false;
      setState((draft) => {
        const game = draft.games.find((g) => g.id === id);
        if (!game) return;
        if (patch.status !== undefined && patch.status !== game.status) {
          game.status = patch.status;
          changed = true;
          if (patch.status === 'completed' && !game.completedAt) {
            game.completedAt = todayIsoDate();
          }
        }
        if (patch.platforms !== undefined) {
          const nextPlatforms = normalizeGamePlatforms(
            patch.platforms
              .map((p) => clampText(p, FIELD_LIMITS.platform))
              .filter(Boolean),
          );
          const platformsChanged =
            nextPlatforms.length !== game.platforms.length ||
            nextPlatforms.some((p, i) => p !== game.platforms[i]);
          if (platformsChanged) {
            game.platforms = nextPlatforms;
            changed = true;
          }
          if (
            game.playingOn &&
            !isPlayingOnAllowedForPlatforms(game.playingOn, game.platforms)
          ) {
            game.playingOn = '';
            changed = true;
          }
        }
        if (patch.playingOn !== undefined) {
          const nextPlayingOn = clampText(
            canonicalizePlayingOn(patch.playingOn),
            FIELD_LIMITS.playingOn,
          );
          if (nextPlayingOn !== game.playingOn) {
            game.playingOn = nextPlayingOn;
            changed = true;
          }
        }
        if (patch.playtimeHours !== undefined) {
          const nextPlaytime = clampPlaytime(patch.playtimeHours);
          if (nextPlaytime !== game.playtimeHours) {
            game.playtimeHours = nextPlaytime;
            changed = true;
          }
        }
        if (
          patch.completedAt !== undefined &&
          patch.completedAt !== game.completedAt
        ) {
          game.completedAt = patch.completedAt;
          changed = true;
        }
        if (patch.releaseDate !== undefined) {
          const nextRelease = patch.releaseDate.trim();
          if (nextRelease !== (game.releaseDate ?? '')) {
            game.releaseDate = nextRelease;
            changed = true;
          }
        }
        if (patch.notes !== undefined) {
          const nextNotes = clampNotes(patch.notes);
          if (nextNotes !== game.notes) {
            game.notes = nextNotes;
            changed = true;
          }
        }
        if (patch.coverUrl !== undefined && patch.coverUrl !== game.coverUrl) {
          game.coverUrl = patch.coverUrl;
          changed = true;
        }
        if (changed) {
          game.updatedAt = Date.now();
        }
      });
      if (changed) {
        notifyMutation();
      }
    },

    toggleGamePlatform(gameId: string, platform: string) {
      const canonical = clampText(
        canonicalizePlatform(platform),
        FIELD_LIMITS.platform,
      );
      if (!canonical) return;
      let changed = false;
      setState((draft) => {
        const game = draft.games.find((g) => g.id === gameId);
        if (!game) return;
        const lower = canonical.toLowerCase();
        const idx = game.platforms.findIndex((p) => p.toLowerCase() === lower);
        if (idx !== -1) {
          game.platforms.splice(idx, 1);
          if (
            game.playingOn &&
            !isPlayingOnAllowedForPlatforms(game.playingOn, game.platforms)
          ) {
            game.playingOn = '';
          }
        } else {
          game.platforms.push(canonical);
        }
        game.updatedAt = Date.now();
        changed = true;
      });
      if (changed) {
        notifyMutation();
      }
    },

    setStatus(id: string, status: GameStatus) {
      actions.updateGame(id, { status });
    },

    removeGame(id: string): Game | null {
      const existing = state.games.find((g) => g.id === id);
      if (!existing) return null;
      const removed = structuredClone(snapshot(existing));
      setState((draft) => {
        const idx = draft.games.findIndex((g) => g.id === id);
        if (idx !== -1) draft.games.splice(idx, 1);
      });
      engine.recordLocalDelete(id);
      notifyMutation();
      return removed;
    },

    restoreGame(game: Game) {
      const prevDeletedAt = engine.clearLocalDelete(game.id);
      const restored = structuredClone(game);
      // Ensure restored game's updatedAt is strictly newer than any deletion
      // tombstone already pushed to D1 so the next sync re-adds it instead of
      // re-applying the remote deletion.
      restored.updatedAt = Math.max(
        Date.now(),
        (restored.updatedAt || 0) + 1,
        (prevDeletedAt ?? 0) + 1,
      );
      let restoredAny = false;
      setState((draft) => {
        if (draft.games.some((g) => g.id === restored.id)) return;
        draft.games.unshift(restored);
        for (const s of restored.shelves) {
          if (s && !draft.shelves.includes(s)) draft.shelves.push(s);
        }
        restoredAny = true;
      });
      if (restoredAny) {
        notifyMutation();
      }
    },

    addShelf(name: string): string | null {
      const clean = clampText(name, FIELD_LIMITS.shelf);
      if (!clean) return null;
      let changed = false;
      setState((draft) => {
        if (!draft.shelves.some((s) => s.toLowerCase() === clean.toLowerCase())) {
          draft.shelves.push(clean);
          changed = true;
        }
      });
      if (changed) {
        notifyMutation();
      }
      return clean;
    },

    removeShelf(name: string) {
      let changed = false;
      setState((draft) => {
        const prevLen = draft.shelves.length;
        draft.shelves = draft.shelves.filter((s) => s !== name);
        if (draft.shelves.length !== prevLen) changed = true;
        for (const g of draft.games) {
          const prevGameShelves = g.shelves.length;
          g.shelves = g.shelves.filter((s) => s !== name);
          if (g.shelves.length !== prevGameShelves) changed = true;
        }
      });
      if (changed) {
        notifyMutation();
      }
    },

    toggleGameShelf(gameId: string, shelf: string) {
      const cleanShelf = clampText(shelf, FIELD_LIMITS.shelf);
      if (!cleanShelf) return;
      let changed = false;
      setState((draft) => {
        const game = draft.games.find((g) => g.id === gameId);
        if (!game) return;
        const exists = game.shelves.includes(cleanShelf);
        if (exists) {
          game.shelves = game.shelves.filter((s) => s !== cleanShelf);
        } else {
          game.shelves.push(cleanShelf);
          if (!draft.shelves.includes(cleanShelf)) draft.shelves.push(cleanShelf);
        }
        game.updatedAt = Date.now();
        changed = true;
      });
      if (changed) {
        notifyMutation();
      }
    },

    clearSampleLibrary() {
      const existingIds = snapshot(state).games.map((g) => g.id);
      const now = Date.now();
      setState((draft) => {
        draft.games = [];
        draft.shelves = [];
        draft.sampleMode = false;
      });
      for (const id of existingIds) {
        engine.recordLocalDelete(id, now);
      }
      notifyMutation();
    },

    loadSampleLibrary() {
      const clone = structuredClone(SAMPLE_LIBRARY);
      const now = Date.now();
      for (const g of clone.games) {
        const prevDeletedAt = engine.clearLocalDelete(g.id);
        g.updatedAt = Math.max(
          now,
          (g.updatedAt || 0) + 1,
          (prevDeletedAt ?? 0) + 1,
        );
      }
      setState((draft) => {
        draft.games = clone.games;
        draft.shelves = clone.shelves;
        draft.sampleMode = true;
      });
      notifyMutation();
    },

    dismissSampleBanner() {
      let changed = false;
      setState((draft) => {
        if (!draft.sampleMode) return;
        draft.sampleMode = false;
        changed = true;
      });
      // Sample banner dismissal is a browser-local UI state (not synced to D1).
      if (changed) {
        setRevision((r) => r + 1);
      }
    },
  };

  const sync: GamesSyncHandle = {
    status: syncStatus,
    syncNow: () => engine.syncNow(),
    resolveConflict: (gameId, choice, fieldSelections) =>
      engine.resolveConflict(gameId, choice, fieldSelections),
    resolveAllConflicts: (choice) => engine.resolveAllConflicts(choice),
    setSimulatedOffline: (offline) => engine.setSimulatedOffline(offline),
    setSimulatedFailure: (fail) => engine.setSimulatedFailure(fail),
    simulateRemoteConflict: () => engine.simulateRemoteConflict(),
    simulateRemoteAddition: (title) => engine.simulateRemoteAddition(title),
  };

  return [state, actions, sync] as const;
}

export type GamesStore = ReturnType<typeof createGamesStore>;

export const GamesContext = createContext<GamesStore>();

export function GamesProvider(
  props: ParentProps<{
    initialSeed?: LibraryState;
    initialSyncOptions?: GamesSyncOptions;
  }>,
) {
  const store = createGamesStore(props.initialSeed, props.initialSyncOptions);
  return <GamesContext value={store}>{props.children}</GamesContext>;
}
