import type { ConnectivityState } from './types';

export interface ConnectivityMonitorOptions {
  /**
   * Optional async reachability check run when `navigator.onLine` is true.
   * Defaults to trusting `navigator.onLine` (safe offline, in SSR, and in tests).
   */
  probe?: () => Promise<boolean>;
  /** Initial simulated-offline override (default: false). */
  initialSimulatedOffline?: boolean;
  /** Custom EventTarget for tests; defaults to `window` when available. */
  eventTarget?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  /** Custom navigator reader for tests; defaults to `globalThis.navigator`. */
  getNavigatorOnline?: () => boolean;
}

export type ConnectivityListener = (state: ConnectivityState) => void;

export interface ConnectivityMonitor {
  /** Current known state without running an async probe. */
  getState(): ConnectivityState;
  /** Synchronous check of current online status (accounting for simulated offline). */
  isOnline(): boolean;
  /** Whether local simulated-offline mode is enabled. */
  isSimulatedOffline(): boolean;
  /** Toggle local simulated-offline override for testing offline-first behavior. */
  setSimulatedOffline(offline: boolean): void;
  /** Actively check internet connectivity (navigator.onLine + optional probe). */
  check(): Promise<boolean>;
  /** Subscribe to connectivity state transitions. Returns an unsubscribe callback. */
  subscribe(listener: ConnectivityListener): () => void;
  /** Start listening to browser online/offline events. */
  start(): void;
  /** Stop listening to browser online/offline events. */
  stop(): void;
}

function defaultGetNavigatorOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  if (typeof navigator.onLine !== 'boolean') return true;
  return navigator.onLine;
}

export function createConnectivityMonitor(
  options: ConnectivityMonitorOptions = {},
): ConnectivityMonitor {
  const getNavigatorOnline =
    options.getNavigatorOnline ?? defaultGetNavigatorOnline;
  const eventTarget =
    options.eventTarget ??
    (typeof window !== 'undefined' ? window : undefined);

  let simulatedOffline = options.initialSimulatedOffline ?? false;
  let state: ConnectivityState =
    simulatedOffline || !getNavigatorOnline() ? 'offline' : 'online';
  let started = false;

  const listeners = new Set<ConnectivityListener>();

  const emit = (next: ConnectivityState) => {
    if (state === next) return;
    state = next;
    for (const listener of listeners) {
      listener(state);
    }
  };

  const computeSyncState = (): ConnectivityState =>
    simulatedOffline || !getNavigatorOnline() ? 'offline' : 'online';

  const onBrowserOnline = () => {
    if (simulatedOffline) return;
    emit('online');
  };

  const onBrowserOffline = () => {
    emit('offline');
  };

  return {
    getState() {
      return state;
    },

    isOnline() {
      return !simulatedOffline && getNavigatorOnline() && state !== 'offline';
    },

    isSimulatedOffline() {
      return simulatedOffline;
    },

    setSimulatedOffline(offline: boolean) {
      if (simulatedOffline === offline) return;
      simulatedOffline = offline;
      emit(computeSyncState());
    },

    async check(): Promise<boolean> {
      if (simulatedOffline || !getNavigatorOnline()) {
        emit('offline');
        return false;
      }

      if (!options.probe) {
        emit('online');
        return true;
      }

      emit('checking');
      try {
        const reachable = await options.probe();
        const online = !simulatedOffline && getNavigatorOnline() && reachable;
        emit(online ? 'online' : 'offline');
        return online;
      } catch {
        emit('offline');
        return false;
      }
    },

    subscribe(listener: ConnectivityListener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    start() {
      if (started) return;
      started = true;
      emit(computeSyncState());
      if (eventTarget) {
        eventTarget.addEventListener('online', onBrowserOnline);
        eventTarget.addEventListener('offline', onBrowserOffline);
      }
    },

    stop() {
      if (!started) return;
      started = false;
      if (eventTarget) {
        eventTarget.removeEventListener('online', onBrowserOnline);
        eventTarget.removeEventListener('offline', onBrowserOffline);
      }
    },
  };
}
