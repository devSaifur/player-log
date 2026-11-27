import type { Game, LibraryState } from '../../components/games/types';

export type ConnectivityState = 'online' | 'offline' | 'checking';

export type SyncPhase =
  | 'idle'
  | 'checking-connection'
  | 'connecting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'conflict'
  | 'error';

export type SyncBackendMode = 'simulated' | 'd1';

/** Map of deleted game IDs to their deletion timestamp (Unix epoch ms). */
export type TombstoneMap = Record<string, number>;

/** Core library fields synchronized between IndexedDB and Cloudflare D1. */
export type SyncableLibraryState = Pick<LibraryState, 'games' | 'shelves'>;

/** Canonical library document exchanged between IndexedDB and Cloudflare D1. */
export interface SyncableLibraryDoc extends SyncableLibraryState {
  deletedGames: TombstoneMap;
  updatedAt: number;
  revision: number;
}

export type ConflictKind = 'field-conflict' | 'edit-delete' | 'delete-edit';

export type SyncableGameField =
  | 'title'
  | 'status'
  | 'platforms'
  | 'playingOn'
  | 'playtimeHours'
  | 'completedAt'
  | 'notes'
  | 'shelves'
  | 'coverUrl';

export interface ConflictFieldDiff {
  field: SyncableGameField;
  label: string;
  baseValue: unknown;
  localValue: unknown;
  remoteValue: unknown;
}

export interface GameConflict {
  gameId: string;
  title: string;
  kind: ConflictKind;
  baseGame: Game | null;
  localGame: Game | null;
  remoteGame: Game | null;
  diffs: ConflictFieldDiff[];
  detectedAt: number;
}

export type ConflictResolutionChoice = 'keep-local' | 'keep-remote' | 'merge';

export type ConflictFieldSelection = Partial<
  Record<SyncableGameField, 'local' | 'remote'>
>;

export interface MergeStats {
  localAdded: number;
  localUpdated: number;
  localDeleted: number;
  remoteAdded: number;
  remoteUpdated: number;
  remoteDeleted: number;
  autoMerged: number;
  conflictsDetected: number;
}

export interface MergeResult {
  merged: SyncableLibraryDoc;
  conflicts: GameConflict[];
  stats: MergeStats;
  localChanged: boolean;
  remoteChanged: boolean;
}

export interface RemoteSyncBackend {
  readonly mode: SyncBackendMode;
  connect(): Promise<void>;
  pull(): Promise<SyncableLibraryDoc | null>;
  push(doc: SyncableLibraryDoc): Promise<SyncableLibraryDoc>;
  /** Optional direct remote snapshot write for local simulation / conflict testing. */
  setRemoteSnapshot?(doc: SyncableLibraryDoc | null): Promise<void>;
  /** Optional out-of-band remote mutation helper for local simulation / conflict testing. */
  mutateRemote?(
    mutator: (current: SyncableLibraryDoc | null) => SyncableLibraryDoc,
  ): Promise<SyncableLibraryDoc>;
}

export interface LibrarySyncMetadata {
  lastSyncedBase: SyncableLibraryDoc | null;
  deletedGames: TombstoneMap;
  lastSyncedAt: number | null;
}

export interface SyncStatusState {
  phase: SyncPhase;
  connectivity: ConnectivityState;
  backendMode: SyncBackendMode;
  lastSyncedAt: number | null;
  pendingChanges: number;
  conflicts: GameConflict[];
  error: string | null;
  simulatedOffline: boolean;
  simulatedFailure: boolean;
  lastStats: MergeStats | null;
}
