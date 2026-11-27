import { createEffect, createSignal, createStore, onSettled, refresh, snapshot } from 'solid-js';
import { normalizeKey, type Storage } from 'unstorage';
import { storage as defaultStorage } from './storage';

// Mirrors solid-js's own constraint: a store's seed can't be a function
// (that would select createStore's derived form).
type NoFn<T> = T extends Function ? never : T;

export interface PersistedStoreOptions<T = unknown> {
  /** unstorage instance to persist into. Defaults to the app's IndexedDB storage. */
  storage?: Storage;
  /** Key used to reconcile array items when data is (re)loaded. Default `"id"`. */
  key?: string;
  /** Optional migration/normalization applied when reading saved state from storage. */
  migrate?: (raw: unknown) => T;
}

// ---------------------------------------------------------------------------
// Preloading
//
// A route's `preload` starts the storage read as navigation begins. When the
// value has landed by the time the store is created, the store starts with it
// synchronously and no <Loading> fallback ever shows (a fallback for a read
// this short only flickers). Resolved values are cached, never promises
// created inside a compute.
// ---------------------------------------------------------------------------

interface Preload {
  promise: Promise<unknown>;
  settled: boolean;
  value: unknown;
}

const preloads = new WeakMap<Storage, Map<string, Preload>>();

/**
 * Starts reading `name` from storage ahead of `createPersistedStore(name)`.
 * Call it from a route's `preload`; await it in tests to render with data.
 * An in-flight read is reused; a settled one is replaced with a fresh read.
 */
export function preloadPersisted(
  name: string,
  storage: Storage = defaultStorage,
): Promise<void> {
  const key = normalizeKey(name);
  let byKey = preloads.get(storage);
  if (!byKey) preloads.set(storage, (byKey = new Map()));
  let entry = byKey.get(key);
  if (!entry || entry.settled) {
    const fresh: Preload = { settled: false, value: undefined, promise: undefined! };
    fresh.promise = storage.getItem(key).then(
      (value) => {
        fresh.value = value;
        fresh.settled = true;
      },
      (err) => {
        if (byKey?.get(key) === fresh) byKey.delete(key);
        throw err;
      },
    );
    // Avoid unhandled-rejection noise if a preload is discarded before consumption.
    fresh.promise.catch(() => {});
    byKey.set(key, fresh);
    entry = fresh;
  }
  return entry.promise.then(() => {});
}

/** Hands a preload to exactly one load; later loads read storage directly. */
function takePreload(storage: Storage, key: string): Preload | undefined {
  const byKey = preloads.get(storage);
  const entry = byKey?.get(key);
  byKey?.delete(key);
  return entry;
}

// ---------------------------------------------------------------------------

/**
 * A Solid store mirrored into unstorage — the local-first source of truth.
 *
 * - **Load:** the store is a derived store whose compute reads the saved
 *   value — synchronously when `preloadPersisted` already has it, otherwise
 *   async (reads are pending until it lands, so wrap consumers in `<Loading>`).
 * - **Save:** an effect deep-tracks the store and writes a plain snapshot
 *   back to storage whenever anything in it changes.
 * - **Other tabs:** `storage.watch` fires when another tab writes this key;
 *   `refresh()` re-runs the load, reconciling by `key` so unchanged rows keep
 *   their identity (and their DOM).
 *
 * Write through the returned setter exactly like `createStore`:
 * `setState(s => { s.push(item); })`.
 *
 * Must be called under an owner (a component or Provider body).
 */
export function createPersistedStore<T extends object>(
  name: string,
  seed: NoFn<T>,
  options: PersistedStoreOptions<T> = {},
) {
  const storage = options.storage ?? defaultStorage;
  const storageKey = normalizeKey(name);

  // JSON of the value storage currently holds, as far as this tab knows.
  // Skips the write-back right after a load (the value came *from* storage).
  let lastSynced: string | undefined;
  // Serializes writes so rapid mutations always land in IndexedDB in order.
  let writeQueue: Promise<unknown> = Promise.resolve();

  const accept = (saved: unknown): T => {
    const value =
      saved != null
        ? options.migrate
          ? options.migrate(saved)
          : (saved as T)
        : structuredClone(seed);
    lastSynced = JSON.stringify(value);
    return value;
  };

  const [state, rawSetState] = createStore<T>(
    () => {
      const preload = takePreload(storage, storageKey);
      if (preload?.settled) return accept(preload.value as T | null);
      return (preload?.promise.then(() => preload.value as T | null) ??
        storage.getItem<T>(storageKey)).then(accept);
    },
    structuredClone(seed),
    { key: options.key ?? 'id' },
  );

  // Track writes through a single version signal instead of deep(state) so
  // large collections (1,000+ rows) never trigger HUGE_FAN_IN tracking.
  const [writeTick, setWriteTick] = createSignal(0);
  const setState = ((...args: Parameters<typeof rawSetState>) => {
    const res = rawSetState(...args);
    setWriteTick((n) => n + 1);
    return res;
  }) as typeof rawSetState;

  createEffect(
    () => writeTick(),
    (tick) => {
      if (tick === 0) return;
      const value = snapshot(state);
      const json = JSON.stringify(value);
      if (json === lastSynced) return;
      lastSynced = json;
      writeQueue = writeQueue
        .catch(() => {})
        .then(() => storage.setItem(storageKey, value));
    },
  );

  onSettled(() => {
    let disposed = false;
    let unwatch: (() => unknown) | undefined;
    void storage
      .watch(async (_event, changedKey) => {
        if (changedKey !== storageKey) return;
        // Wait for any in-flight local writes to finish before comparing, so an
        // earlier write's watch echo can't overwrite a newer local mutation.
        await writeQueue.catch(() => {});
        if (disposed) return;
        // Drivers without a native watch (e.g. memory) report this tab's own
        // writes too; only reload when storage differs from what we last
        // loaded or saved.
        const incoming = JSON.stringify(await storage.getItem(storageKey));
        if (incoming !== lastSynced) void refresh(state);
      })
      .then((stop) => {
        if (disposed) void stop();
        else unwatch = stop;
      });
    return () => {
      disposed = true;
      void unwatch?.();
    };
  });

  return [state, setState] as const;
}
