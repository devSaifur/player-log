import * as idbKeyval from 'idb-keyval';
import { createStorage, type Driver, type WatchEvent } from 'unstorage';
import indexedDbDriver from 'unstorage/drivers/indexedb';
import memoryDriver from 'unstorage/drivers/memory';

/**
 * Wraps an unstorage driver so writes are announced to other tabs over a
 * BroadcastChannel, and implements the driver's `watch` from those
 * announcements. The IndexedDB driver has no `watch` of its own, so without
 * this a second tab would never learn that the data changed.
 *
 * BroadcastChannel never delivers a message back to the tab that posted it,
 * so `storage.watch()` fires for changes made by *other* tabs only — local
 * writes are already in local state and need no echo.
 */
function withBroadcast(driver: Driver, channelName: string): Driver {
  if (typeof BroadcastChannel === 'undefined') return driver;
  const channel = new BroadcastChannel(channelName);
  const announce = (event: WatchEvent, key: string) =>
    channel.postMessage({ event, key });

  return {
    ...driver,
    name: `${driver.name ?? 'driver'}+broadcast`,
    setItem: driver.setItem
      ? async (key, value, opts) => {
          await driver.setItem!(key, value, opts);
          announce('update', key);
        }
      : undefined,
    setItemRaw: driver.setItemRaw
      ? async (key, value, opts) => {
          await driver.setItemRaw!(key, value, opts);
          announce('update', key);
        }
      : undefined,
    removeItem: driver.removeItem
      ? async (key, opts) => {
          await driver.removeItem!(key, opts);
          announce('remove', key);
        }
      : undefined,
    watch(callback) {
      const onMessage = (e: MessageEvent<{ event: WatchEvent; key: string }>) =>
        callback(e.data.event, e.data.key);
      channel.addEventListener('message', onMessage);
      return () => channel.removeEventListener('message', onMessage);
    },
    async dispose() {
      channel.close();
      await driver.dispose?.();
    },
  };
}

const DB_NAME = 'my-games';

/**
 * The app's local-first persistence layer: IndexedDB in the browser, an
 * in-memory driver wherever IndexedDB doesn't exist (the build-time
 * prerender, jsdom tests).
 *
 * This is an I/O handle, not reactive state — reactive state built on top of
 * it is created per Provider (see `createPersistedStore`).
 */
export const storage = createStorage({
  driver:
    typeof indexedDB === 'undefined'
      ? memoryDriver()
      : withBroadcast(
          indexedDbDriver({ dbName: DB_NAME, storeName: 'kv', lib: idbKeyval }),
          `${DB_NAME}:storage`,
        ),
});
