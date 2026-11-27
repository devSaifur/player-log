import type { Storage } from 'unstorage';
import { storage as defaultStorage } from '../storage';
import {
  applyCatalogGamePatch,
  buildCatalogGameId,
  hydrateCatalogGame,
  normalizeCatalogGameInput,
  normalizeGameSource,
  type CatalogGame,
  type CatalogGameInput,
  type CatalogGamePatch,
  type GameSource,
} from './schema';

export type CatalogSortField = 'name' | 'updatedAt' | 'createdAt' | 'releaseDate';
export type SortDirection = 'asc' | 'desc';

export interface CatalogListOptions {
  limit?: number;
  platform?: string;
  provider?: string;
  orderBy?: CatalogSortField;
  direction?: SortDirection;
}

export interface CatalogSearchOptions {
  limit?: number;
}

export interface CatalogRepository {
  getById(id: string): Promise<CatalogGame | null>;
  findBySource(source: GameSource): Promise<CatalogGame | null>;
  list(options?: CatalogListOptions): Promise<CatalogGame[]>;
  searchByName(searchQuery: string, options?: CatalogSearchOptions): Promise<CatalogGame[]>;
  save(input: CatalogGameInput): Promise<CatalogGame>;
  saveMany(inputs: readonly CatalogGameInput[]): Promise<CatalogGame[]>;
  update(id: string, patch: CatalogGamePatch): Promise<CatalogGame | null>;
  remove(id: string): Promise<boolean>;
}

export interface LocalCatalogRepositoryOptions {
  /** Custom unstorage instance (defaults to the app's `storage` in `src/lib/storage.ts`). */
  storage?: Storage;
  /** Storage key namespace prefix (defaults to `'catalog:games'`). */
  namespace?: string;
  /** Injectable clock for deterministic timestamps in tests. */
  now?: () => number;
}

function compareNullableStrings(a: string | null, b: string | null, direction: SortDirection): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return direction === 'asc' ? a.localeCompare(b) : b.localeCompare(a);
}

function sortCatalogGames(
  games: CatalogGame[],
  field: CatalogSortField,
  direction: SortDirection,
): CatalogGame[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...games].sort((a, b) => {
    switch (field) {
      case 'name':
        return a.name.toLowerCase().localeCompare(b.name.toLowerCase()) * dir;
      case 'createdAt':
        return (a.createdAt - b.createdAt) * dir;
      case 'releaseDate':
        return compareNullableStrings(a.releaseDate, b.releaseDate, direction);
      case 'updatedAt':
      default:
        return (a.updatedAt - b.updatedAt) * dir;
    }
  });
}

/**
 * Local staging catalog repository backed by `unstorage` (IndexedDB in browser,
 * memory driver in tests). Allows offline catalog staging and syncing into D1.
 */
export class LocalCatalogRepository implements CatalogRepository {
  private readonly store: Storage;
  private readonly namespace: string;
  private readonly now: () => number;

  constructor(options?: LocalCatalogRepositoryOptions) {
    this.store = options?.storage ?? defaultStorage;
    this.namespace = (options?.namespace ?? 'catalog:games').replace(/:+$/, '');
    this.now = options?.now ?? (() => Date.now());
  }

  private keyFor(id: string): string {
    return `${this.namespace}:${encodeURIComponent(id)}`;
  }

  private idFromKey(key: string): string | null {
    const prefix = `${this.namespace}:`;
    if (!key.startsWith(prefix)) return null;
    const encoded = key.slice(prefix.length);
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  }

  private async loadAll(): Promise<CatalogGame[]> {
    const keys = await this.store.getKeys(this.namespace);
    const results: CatalogGame[] = [];

    for (const key of keys) {
      const id = this.idFromKey(key);
      if (!id) continue;
      const raw = await this.store.getItem<Record<string, unknown>>(key);
      if (!raw || typeof raw !== 'object') continue;
      results.push(hydrateCatalogGame(id, raw));
    }

    return results;
  }

  async getById(id: string): Promise<CatalogGame | null> {
    const trimmed = id.trim();
    if (!trimmed) return null;
    const raw = await this.store.getItem<Record<string, unknown>>(this.keyFor(trimmed));
    if (!raw || typeof raw !== 'object') return null;
    return hydrateCatalogGame(trimmed, raw);
  }

  async findBySource(source: GameSource): Promise<CatalogGame | null> {
    const normalized = normalizeGameSource(source);
    if (!normalized) return null;

    const deterministicId = buildCatalogGameId({
      name: 'lookup',
      releaseDate: null,
      source: normalized,
    });
    const direct = await this.getById(deterministicId);
    if (
      direct?.source &&
      direct.source.provider === normalized.provider &&
      direct.source.externalId === normalized.externalId
    ) {
      return direct;
    }

    const all = await this.loadAll();
    return (
      all.find(
        (g) =>
          g.source !== null &&
          g.source.provider === normalized.provider &&
          g.source.externalId === normalized.externalId,
      ) ?? null
    );
  }

  async list(options?: CatalogListOptions): Promise<CatalogGame[]> {
    let games = await this.loadAll();

    const platform = options?.platform?.trim();
    if (platform) {
      games = games.filter((g) => g.platform.includes(platform));
    }

    const provider = options?.provider?.trim().toLowerCase();
    if (provider) {
      games = games.filter((g) => g.source?.provider === provider);
    }

    const orderField = options?.orderBy ?? 'updatedAt';
    const direction = options?.direction ?? (orderField === 'name' ? 'asc' : 'desc');
    games = sortCatalogGames(games, orderField, direction);

    if (options?.limit !== undefined && options.limit > 0) {
      return games.slice(0, options.limit);
    }

    return games;
  }

  async searchByName(
    searchQuery: string,
    options?: CatalogSearchOptions,
  ): Promise<CatalogGame[]> {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) return [];

    const all = await this.loadAll();
    const matches = all.filter((g) => g.name.toLowerCase().includes(normalizedQuery));

    matches.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(normalizedQuery) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(normalizedQuery) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });

    if (options?.limit !== undefined && options.limit > 0) {
      return matches.slice(0, options.limit);
    }

    return matches;
  }

  async save(input: CatalogGameInput): Promise<CatalogGame> {
    const normalizedSource = normalizeGameSource(input.source);
    let existing: CatalogGame | null = null;

    if (normalizedSource) {
      existing = await this.findBySource(normalizedSource);
    }
    if (!existing) {
      const derivedId = buildCatalogGameId({
        id: input.id,
        name: input.name,
        releaseDate: input.releaseDate,
        source: normalizedSource,
      });
      existing = await this.getById(derivedId);
    }

    const game = normalizeCatalogGameInput(input, {
      now: this.now(),
      existing: existing ?? undefined,
    });
    await this.store.setItem(this.keyFor(game.id), game);
    return game;
  }

  async saveMany(inputs: readonly CatalogGameInput[]): Promise<CatalogGame[]> {
    if (inputs.length === 0) return [];
    const savedById = new Map<string, CatalogGame>();
    for (const input of inputs) {
      const saved = await this.save(input);
      savedById.set(saved.id, saved);
    }
    return Array.from(savedById.values());
  }

  async update(id: string, patch: CatalogGamePatch): Promise<CatalogGame | null> {
    const existing = await this.getById(id);
    if (!existing) return null;

    const updated = applyCatalogGamePatch(existing, patch, this.now());
    await this.store.setItem(this.keyFor(updated.id), updated);
    return updated;
  }

  async remove(id: string): Promise<boolean> {
    const trimmed = id.trim();
    if (!trimmed) return false;
    const key = this.keyFor(trimmed);
    const exists = await this.store.hasItem(key);
    if (!exists) return false;
    await this.store.removeItem(key);
    return true;
  }

  /** Removes all staged catalog records in this namespace. */
  async clear(): Promise<number> {
    const keys = await this.store.getKeys(this.namespace);
    for (const key of keys) {
      await this.store.removeItem(key);
    }
    return keys.length;
  }
}
