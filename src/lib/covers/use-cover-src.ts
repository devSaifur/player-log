import { createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { Storage } from 'unstorage';
import {
  getLocalCover,
  getLocalGameCover,
  parseLocalCoverId,
  subscribeCoverChanges,
  subscribeGameCoverChanges,
} from './cover-store';

/**
 * Resolves a raw `coverUrl` for `<img src={...}>`:
 * - Standard `https://` URLs pass through synchronously.
 * - Legacy `local-cover://{id}` references resolve from IndexedDB.
 */
export function useCoverSrc(
  coverUrl: () => string,
  store?: Storage,
): () => string {
  const [resolvedLocal, setResolvedLocal] = createSignal<{
    id: string;
    dataUrl: string;
  } | null>(null);
  const [reloadTick, setReloadTick] = createSignal(0);

  const localId = createMemo(() => parseLocalCoverId(coverUrl()));

  onSettled(() =>
    subscribeCoverChanges((changedId) => {
      if (changedId === localId()) {
        setReloadTick((n) => n + 1);
      }
    }),
  );

  createEffect(
    () => {
      const id = localId();
      const tick = reloadTick();
      return { id, tick };
    },
    ({ id }) => {
      if (!id) {
        setResolvedLocal(null);
        return;
      }
      let cancelled = false;
      void getLocalCover(id, store).then((asset) => {
        if (cancelled) return;
        setResolvedLocal(
          asset ? { id, dataUrl: asset.dataUrl } : { id, dataUrl: '' },
        );
      });
      return () => {
        cancelled = true;
      };
    },
  );

  return createMemo(() => {
    const raw = coverUrl().trim();
    if (!raw) return '';
    const id = localId();
    if (!id) return raw;
    const match = resolvedLocal();
    return match && match.id === id ? match.dataUrl : '';
  });
}

/**
 * Resolves a game's cover artwork preferring any browser-local custom cover
 * override stored in IndexedDB (`game-cover-override:{gameId}`), falling back
 * to the game's synced remote `coverUrl` (or legacy `local-cover://` pointer).
 */
export function useGameCoverSrc(
  gameId: () => string,
  coverUrl: () => string,
  store?: Storage,
): {
  src: () => string;
  hasLocalOverride: () => boolean;
} {
  const fallbackSrc = useCoverSrc(coverUrl, store);
  const [override, setOverride] = createSignal<{
    gameId: string;
    dataUrl: string;
  } | null>(null);
  const [reloadTick, setReloadTick] = createSignal(0);

  onSettled(() =>
    subscribeGameCoverChanges((changedGameId) => {
      if (changedGameId === gameId()) {
        setReloadTick((n) => n + 1);
      }
    }),
  );

  createEffect(
    () => ({ id: gameId(), tick: reloadTick() }),
    ({ id }) => {
      if (!id) {
        setOverride(null);
        return;
      }
      let cancelled = false;
      void getLocalGameCover(id, store).then((asset) => {
        if (cancelled) return;
        setOverride(
          asset?.dataUrl ? { gameId: id, dataUrl: asset.dataUrl } : null,
        );
      });
      return () => {
        cancelled = true;
      };
    },
  );

  const localOverrideDataUrl = createMemo(() => {
    const current = override();
    return current && current.gameId === gameId() ? current.dataUrl : '';
  });

  const hasLocalOverride = createMemo(() => Boolean(localOverrideDataUrl()));
  const src = createMemo(() => localOverrideDataUrl() || fallbackSrc());

  return { src, hasLocalOverride };
}
