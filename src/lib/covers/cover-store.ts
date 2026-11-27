import type { Storage } from 'unstorage';
import { storage as defaultStorage } from '../storage';
import type { EncodedCoverFormat } from './image-encoder';

export const LOCAL_COVER_PREFIX = 'local-cover://';
export const COVER_STORAGE_PREFIX = 'cover-asset:';
export const GAME_COVER_OVERRIDE_PREFIX = 'game-cover-override:';

export interface LocalCoverAsset {
  id: string;
  dataUrl: string;
  mimeType: string;
  format: EncodedCoverFormat;
  bytes: number;
  width: number;
  height: number;
  updatedAt: number;
}

export type CoverChangeListener = (coverId: string) => void;
export type GameCoverChangeListener = (gameId: string) => void;

const listeners = new Set<CoverChangeListener>();
const gameCoverListeners = new Set<GameCoverChangeListener>();

function emitCoverChange(coverId: string) {
  for (const listener of listeners) {
    listener(coverId);
  }
}

function emitGameCoverChange(gameId: string) {
  for (const listener of gameCoverListeners) {
    listener(gameId);
  }
}

export function isLocalCoverUrl(url: string | null | undefined): boolean {
  return typeof url === 'string' && url.startsWith(LOCAL_COVER_PREFIX);
}

export function parseLocalCoverId(url: string | null | undefined): string | null {
  if (!isLocalCoverUrl(url)) return null;
  const id = (url as string).slice(LOCAL_COVER_PREFIX.length).trim();
  return id.length > 0 ? id : null;
}

export function toLocalCoverUrl(coverId: string): string {
  return `${LOCAL_COVER_PREFIX}${coverId}`;
}

export function createCoverId(): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `cov_${raw}`;
}

function keyFor(coverId: string): string {
  return `${COVER_STORAGE_PREFIX}${coverId}`;
}

function overrideKeyFor(gameId: string): string {
  return `${GAME_COVER_OVERRIDE_PREFIX}${gameId}`;
}

export function subscribeCoverChanges(listener: CoverChangeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeGameCoverChanges(
  listener: GameCoverChangeListener,
): () => void {
  gameCoverListeners.add(listener);
  return () => {
    gameCoverListeners.delete(listener);
  };
}

export async function saveLocalCover(
  asset: LocalCoverAsset,
  store: Storage = defaultStorage,
): Promise<LocalCoverAsset> {
  const copy: LocalCoverAsset = { ...asset };
  await store.setItem(keyFor(copy.id), copy);
  emitCoverChange(copy.id);
  return copy;
}

export async function getLocalCover(
  coverId: string,
  store: Storage = defaultStorage,
): Promise<LocalCoverAsset | null> {
  const saved = await store.getItem<LocalCoverAsset>(keyFor(coverId));
  return saved ? { ...saved } : null;
}

export async function deleteLocalCover(
  coverId: string,
  store: Storage = defaultStorage,
): Promise<void> {
  await store.removeItem(keyFor(coverId));
  emitCoverChange(coverId);
}

export async function listLocalCoverIds(
  store: Storage = defaultStorage,
): Promise<string[]> {
  const keys = await store.getKeys(COVER_STORAGE_PREFIX);
  return keys
    .map((k) =>
      k.startsWith(COVER_STORAGE_PREFIX)
        ? k.slice(COVER_STORAGE_PREFIX.length)
        : k,
    )
    .filter((id) => id.length > 0);
}

/**
 * Saves a browser-local custom cover image override for a game in IndexedDB
 * without modifying the game's synced remote `coverUrl` in Cloudflare D1.
 */
export async function setLocalGameCover(
  gameId: string,
  asset: LocalCoverAsset,
  store: Storage = defaultStorage,
): Promise<LocalCoverAsset> {
  const prevId = await getLocalGameCoverId(gameId, store);
  const saved = await saveLocalCover(asset, store);
  await store.setItem(overrideKeyFor(gameId), saved.id);
  if (prevId && prevId !== saved.id) {
    await store.removeItem(keyFor(prevId));
  }
  emitGameCoverChange(gameId);
  return saved;
}

export async function getLocalGameCoverId(
  gameId: string,
  store: Storage = defaultStorage,
): Promise<string | null> {
  const trimmed = gameId.trim();
  if (!trimmed) return null;
  const saved = await store.getItem<string>(overrideKeyFor(trimmed));
  return typeof saved === 'string' && saved.trim().length > 0
    ? saved.trim()
    : null;
}

export async function getLocalGameCover(
  gameId: string,
  store: Storage = defaultStorage,
): Promise<LocalCoverAsset | null> {
  const coverId = await getLocalGameCoverId(gameId, store);
  if (!coverId) return null;
  return getLocalCover(coverId, store);
}

export async function clearLocalGameCover(
  gameId: string,
  store: Storage = defaultStorage,
): Promise<void> {
  const trimmed = gameId.trim();
  if (!trimmed) return;
  const prevId = await getLocalGameCoverId(trimmed, store);
  await store.removeItem(overrideKeyFor(trimmed));
  if (prevId) {
    await store.removeItem(keyFor(prevId));
    emitCoverChange(prevId);
  }
  emitGameCoverChange(trimmed);
}
