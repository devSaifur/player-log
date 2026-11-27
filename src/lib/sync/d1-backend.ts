import {
  checkD1Connection,
  deleteLibrarySnapshot,
  pullLibrarySnapshot,
  pushLibrarySnapshot,
} from '../../server/library.functions';
import type { RemoteSyncBackend, SyncableLibraryDoc } from './types';

export interface D1LibraryOps {
  checkConnection: () => Promise<{ ok: true }>;
  pull: () => Promise<SyncableLibraryDoc | null>;
  push: (payload: SyncableLibraryDoc) => Promise<SyncableLibraryDoc>;
  remove?: () => Promise<void>;
}

export interface D1LibraryBackendOptions {
  /** Optional server-function overrides for isolated unit testing. */
  ops?: Partial<D1LibraryOps>;
}

const defaultOps: D1LibraryOps = {
  checkConnection: checkD1Connection,
  pull: pullLibrarySnapshot,
  push: pushLibrarySnapshot,
  remove: deleteLibrarySnapshot,
};

function formatD1SyncError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (
    raw.includes('Failed to fetch') ||
    raw.includes('ECONNREFUSED') ||
    raw.includes('NetworkError')
  ) {
    return new Error(
      'Unable to reach the Cloudflare Worker D1 server. Check your connection or local dev server.',
    );
  }
  return err instanceof Error ? err : new Error(raw);
}

/**
 * Cloudflare D1 backend for personal library sync via Solid Start `"use server"`
 * functions + Drizzle ORM 1.0 (normalized `games`, `shelves`, `game_shelves`,
 * `deleted_games`, and `app_settings` tables).
 *
 * Custom uploaded cover artwork stays strictly in browser IndexedDB (`src/lib/covers`)
 * and is never written to D1.
 */
export function createD1LibraryBackend(
  options: D1LibraryBackendOptions = {},
): RemoteSyncBackend {
  const ops: D1LibraryOps = {
    checkConnection: options.ops?.checkConnection ?? defaultOps.checkConnection,
    pull: options.ops?.pull ?? defaultOps.pull,
    push: options.ops?.push ?? defaultOps.push,
    remove: options.ops?.remove ?? defaultOps.remove,
  };
  let connected = false;

  return {
    mode: 'd1',

    async connect(): Promise<void> {
      if (connected) return;
      try {
        await ops.checkConnection();
        connected = true;
      } catch (err) {
        connected = false;
        throw formatD1SyncError(err);
      }
    },

    async pull(): Promise<SyncableLibraryDoc | null> {
      try {
        const data = await ops.pull();
        connected = true;
        return data ? structuredClone(data) : null;
      } catch (err) {
        connected = false;
        throw formatD1SyncError(err);
      }
    },

    async push(payload: SyncableLibraryDoc): Promise<SyncableLibraryDoc> {
      const copy = structuredClone(payload);
      try {
        const saved = await ops.push(copy);
        connected = true;
        return structuredClone(saved);
      } catch (err) {
        connected = false;
        throw formatD1SyncError(err);
      }
    },

    async setRemoteSnapshot(docPayload: SyncableLibraryDoc | null): Promise<void> {
      try {
        if (docPayload === null) {
          await ops.remove?.();
        } else {
          await ops.push(structuredClone(docPayload));
        }
      } catch (err) {
        throw formatD1SyncError(err);
      }
    },

    async mutateRemote(
      mutator: (current: SyncableLibraryDoc | null) => SyncableLibraryDoc,
    ): Promise<SyncableLibraryDoc> {
      try {
        const current = await ops.pull();
        const next = structuredClone(mutator(current));
        const saved = await ops.push(next);
        return structuredClone(saved);
      } catch (err) {
        throw formatD1SyncError(err);
      }
    },
  };
}
