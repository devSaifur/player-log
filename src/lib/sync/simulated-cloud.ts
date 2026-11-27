import type { Storage } from 'unstorage';
import { storage as defaultStorage } from '../storage';
import type { RemoteSyncBackend, SyncableLibraryDoc } from './types';

export const SIMULATED_CLOUD_STORAGE_KEY = 'sim-cloud:library';

export interface SimulatedCloudOptions {
  /** Storage backing the simulated cloud snapshot. Defaults to app unstorage. */
  storage?: Storage;
  /** Storage key isolating simulated cloud state from local IndexedDB data. */
  storageKey?: string;
  /** Simulated network/connection latency in milliseconds. */
  latencyMs?: number;
  /** Start with simulated connection failures enabled (default: false). */
  initialSimulateFailure?: boolean;
}

export interface SimulatedCloudBackend extends RemoteSyncBackend {
  readonly mode: 'simulated';
  isFailureSimulated(): boolean;
  setSimulateFailure(fail: boolean): void;
  getRemoteSnapshot(): Promise<SyncableLibraryDoc | null>;
  setRemoteSnapshot(doc: SyncableLibraryDoc | null): Promise<void>;
  /**
   * Applies an out-of-band remote mutation (as if another device wrote to
   * the cloud backend) directly to the simulated cloud snapshot.
   */
  mutateRemote(
    mutator: (current: SyncableLibraryDoc | null) => SyncableLibraryDoc,
  ): Promise<SyncableLibraryDoc>;
  resetRemote(): Promise<void>;
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function cloneDoc(doc: SyncableLibraryDoc): SyncableLibraryDoc {
  return structuredClone(doc);
}

/**
 * Local in-browser simulation of remote cloud persistence for offline/unit tests.
 *
 * Stores its own isolated document under `sim-cloud:library` in unstorage
 * (IndexedDB in browser, memory in tests) so simulated cloud state survives
 * reloads independently of the app's local `games-library` key.
 */
export function createSimulatedCloudBackend(
  options: SimulatedCloudOptions = {},
): SimulatedCloudBackend {
  const store = options.storage ?? defaultStorage;
  const key = options.storageKey ?? SIMULATED_CLOUD_STORAGE_KEY;
  const latencyMs = options.latencyMs ?? 0;

  let simulateFailure = options.initialSimulateFailure ?? false;
  let connected = false;

  const ensureHealthy = (operation: string) => {
    if (simulateFailure) {
      throw new Error(
        `Simulated cloud ${operation} failed (connection error simulation enabled).`,
      );
    }
  };

  return {
    mode: 'simulated',

    isFailureSimulated() {
      return simulateFailure;
    },

    setSimulateFailure(fail: boolean) {
      simulateFailure = fail;
      if (fail) connected = false;
    },

    async connect(): Promise<void> {
      await delay(latencyMs);
      ensureHealthy('connect');
      connected = true;
    },

    async pull(): Promise<SyncableLibraryDoc | null> {
      if (!connected) {
        await this.connect();
      } else {
        await delay(latencyMs);
      }
      ensureHealthy('pull');
      const saved = await store.getItem<SyncableLibraryDoc>(key);
      return saved ? cloneDoc(saved) : null;
    },

    async push(doc: SyncableLibraryDoc): Promise<SyncableLibraryDoc> {
      if (!connected) {
        await this.connect();
      } else {
        await delay(latencyMs);
      }
      ensureHealthy('push');
      const persisted = cloneDoc(doc);
      await store.setItem(key, persisted);
      return cloneDoc(persisted);
    },

    async getRemoteSnapshot(): Promise<SyncableLibraryDoc | null> {
      const saved = await store.getItem<SyncableLibraryDoc>(key);
      return saved ? cloneDoc(saved) : null;
    },

    async setRemoteSnapshot(doc: SyncableLibraryDoc | null): Promise<void> {
      if (doc === null) {
        await store.removeItem(key);
      } else {
        await store.setItem(key, cloneDoc(doc));
      }
    },

    async mutateRemote(
      mutator: (current: SyncableLibraryDoc | null) => SyncableLibraryDoc,
    ): Promise<SyncableLibraryDoc> {
      const current = await this.getRemoteSnapshot();
      const next = cloneDoc(mutator(current));
      await store.setItem(key, next);
      return cloneDoc(next);
    },

    async resetRemote(): Promise<void> {
      connected = false;
      await store.removeItem(key);
    },
  };
}
