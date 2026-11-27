import type { Game, GameStatus } from '../../components/games/types';

/** Current schema version written to all newly created/updated catalog records. */
export const CATALOG_SCHEMA_VERSION = 1;

/** Cloudflare D1 table name for the shared game catalog. */
export const CATALOG_TABLE = 'catalog_games';

/** Provenance metadata linking a catalog entry back to an upstream game API. */
export interface GameSource {
  /** Normalized provider identifier (e.g. `'rawg'`, `'cheapshark'`, `'igdb'`). */
  provider: string;
  /** Provider's unique game identifier stored as a trimmed string. */
  externalId: string;
}

/**
 * Canonical game record stored in the catalog database (`catalog_games` in Cloudflare D1
 * or staged locally in unstorage).
 */
export interface CatalogGame {
  id: string;
  name: string;
  /** Normalized, deduplicated list of platforms (handles single or multi-platform cleanly). */
  platform: string[];
  /** ISO `YYYY-MM-DD` release date, or `null` if unknown / TBA. */
  releaseDate: string | null;
  /** Cover artwork URL (`http://` or `https://`), or `null` if unavailable. */
  coverPhoto: string | null;
  /** Upstream API provenance used for deduplication and re-sync, or `null` for manual entries. */
  source: GameSource | null;
  /** Unix epoch timestamp in milliseconds. */
  createdAt: number;
  /** Unix epoch timestamp in milliseconds. */
  updatedAt: number;
  /** Schema revision number for forward-compatible migrations. */
  schemaVersion: number;
}

/**
 * Shape used when creating or importing a game into the catalog (e.g. from public APIs
 * or manual forms).
 */
export interface CatalogGameInput {
  /** Optional explicit record ID; derived deterministically when omitted. */
  id?: string;
  name: string;
  platform: string[];
  releaseDate: string | null;
  coverPhoto: string | null;
  source?: GameSource | null;
}

/** Partial update payload for mutable catalog game fields. */
export type CatalogGamePatch = Partial<
  Pick<CatalogGame, 'name' | 'platform' | 'releaseDate' | 'coverPhoto' | 'source'>
>;

export interface NormalizeCatalogGameOptions {
  /** Injectable timestamp in ms for deterministic testing (defaults to `Date.now()`). */
  now?: number;
  /** Existing record to preserve `id` and `createdAt` when normalizing an update/upsert. */
  existing?: CatalogGame;
}

/** Input payload compatible with the user's personal library `Game` type. */
export type LibraryGameInput = Omit<Game, 'id' | 'createdAt' | 'updatedAt'>;

export interface ToLibraryGameOptions {
  status?: GameStatus;
  /** Overrides the default `playingOn` selection (`game.platform[0] ?? ''`). */
  preferredPlatform?: string;
  /** Explicitly sets where the user plays the game (e.g. `'Steam'`, `'PS5'`, `'Emulation'`). */
  playingOn?: string;
  notes?: string;
  shelves?: string[];
}

export class CatalogValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogValidationError';
  }
}

const ISO_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

/**
 * Normalizes a platform list (or single platform string) into a trimmed,
 * case-insensitively deduplicated array while preserving first-seen casing.
 */
export function normalizePlatforms(
  platforms: readonly string[] | string | null | undefined,
): string[] {
  if (!platforms) return [];
  const rawList = typeof platforms === 'string' ? [platforms] : Array.isArray(platforms) ? platforms : [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

/**
 * Normalizes a release date to strict ISO `YYYY-MM-DD`, returning `null`
 * for empty, TBA, or invalid calendar dates.
 */
export function normalizeReleaseDate(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const match = ISO_DATE_PREFIX_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return `${match[1]}-${match[2]}-${match[3]}`;
}

/**
 * Normalizes a cover photo URL, allowing only `http:` and `https:` URLs
 * and returning `null` for empty or invalid values.
 */
export function normalizeCoverPhoto(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Validates and normalizes a `GameSource` object.
 * Returns `null` when omitted, and throws `CatalogValidationError` if provided
 * with an empty `provider` or `externalId`.
 */
export function normalizeGameSource(source: GameSource | null | undefined): GameSource | null {
  if (source == null) return null;
  const provider = typeof source.provider === 'string' ? source.provider.trim().toLowerCase() : '';
  const externalId = typeof source.externalId === 'string' ? source.externalId.trim() : '';

  if (!provider || !externalId) {
    throw new CatalogValidationError(
      'Game source requires both a non-empty provider and externalId.',
    );
  }

  return { provider, externalId };
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function slugifySegment(value: string, preserveCase = false): string {
  const normalized = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '');
  const base = preserveCase ? normalized : normalized.toLowerCase();
  const pattern = preserveCase ? /[^a-zA-Z0-9_-]+/g : /[^a-z0-9]+/g;
  return base.replace(pattern, '-').replace(/^-+|-+$/g, '');
}

function validateExplicitId(id: string): string {
  const trimmed = id.trim();
  if (!trimmed) {
    throw new CatalogValidationError('Catalog game id cannot be blank.');
  }
  if (trimmed.includes('/') || trimmed === '.' || trimmed === '..') {
    throw new CatalogValidationError(
      `Invalid catalog game id "${trimmed}": catalog IDs cannot contain "/" or be "." / "..".`,
    );
  }
  return trimmed;
}

/**
 * Builds a deterministic, URL-safe ID for a catalog game.
 *
 * Precedence:
 * 1. Explicit `input.id` (validated)
 * 2. Source-based ID: `<provider>__<externalId>`
 * 3. Name slug (+ release year when available): `manual__<slug>[__<year>]`
 */
export function buildCatalogGameId(
  input: Pick<CatalogGameInput, 'id' | 'name' | 'releaseDate' | 'source'>,
): string {
  if (input.id !== undefined && input.id.trim() !== '') {
    return validateExplicitId(input.id);
  }

  const source = normalizeGameSource(input.source);
  if (source) {
    const providerSlug = slugifySegment(source.provider) || `p-${fnv1aHex(source.provider)}`;
    const externalSlug =
      slugifySegment(source.externalId, true) || `e-${fnv1aHex(source.externalId)}`;
    return `${providerSlug}__${externalSlug}`;
  }

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) {
    throw new CatalogValidationError('Catalog game name is required to derive an id.');
  }

  const nameSlug = slugifySegment(name) || `g-${fnv1aHex(name.toLowerCase())}`;
  const normalizedDate = normalizeReleaseDate(input.releaseDate);
  const year = normalizedDate ? normalizedDate.slice(0, 4) : null;

  return year ? `manual__${nameSlug}__${year}` : `manual__${nameSlug}`;
}

/**
 * Validates and normalizes a `CatalogGameInput` into a full `CatalogGame` record.
 */
export function normalizeCatalogGameInput(
  input: CatalogGameInput,
  options?: NormalizeCatalogGameOptions,
): CatalogGame {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) {
    throw new CatalogValidationError('Catalog game name is required.');
  }

  const platform = normalizePlatforms(input.platform);
  const releaseDate = normalizeReleaseDate(input.releaseDate);
  const coverPhoto = normalizeCoverPhoto(input.coverPhoto);
  const source = normalizeGameSource(input.source);
  const now = options?.now ?? Date.now();
  const existing = options?.existing;

  const id = existing
    ? existing.id
    : buildCatalogGameId({
        id: input.id,
        name,
        releaseDate,
        source,
      });

  return {
    id,
    name,
    platform,
    releaseDate,
    coverPhoto,
    source,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
    schemaVersion: CATALOG_SCHEMA_VERSION,
  };
}

/**
 * Applies a partial `CatalogGamePatch` onto an existing `CatalogGame`, re-validating
 * and normalizing modified fields while preserving immutable system fields.
 */
export function applyCatalogGamePatch(
  existing: CatalogGame,
  patch: CatalogGamePatch,
  now: number = Date.now(),
): CatalogGame {
  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  if (!nextName) {
    throw new CatalogValidationError('Catalog game name cannot be empty.');
  }

  return {
    id: existing.id,
    name: nextName,
    platform:
      patch.platform !== undefined ? normalizePlatforms(patch.platform) : [...existing.platform],
    releaseDate:
      patch.releaseDate !== undefined
        ? normalizeReleaseDate(patch.releaseDate)
        : existing.releaseDate,
    coverPhoto:
      patch.coverPhoto !== undefined ? normalizeCoverPhoto(patch.coverPhoto) : existing.coverPhoto,
    source:
      patch.source !== undefined
        ? normalizeGameSource(patch.source)
        : existing.source
          ? { ...existing.source }
          : null,
    createdAt: existing.createdAt,
    updatedAt: now,
    schemaVersion: CATALOG_SCHEMA_VERSION,
  };
}

/**
 * Maps a `CatalogGame` (or `CatalogGameInput`) to a payload compatible with
 * the user library `Game` type in `src/components/games/types.ts`.
 */
export function toLibraryGameInput(
  game: CatalogGame | CatalogGameInput,
  options?: ToLibraryGameOptions,
): LibraryGameInput {
  const platforms = normalizePlatforms(game.platform);
  const playingOn =
    options?.playingOn?.trim() ||
    options?.preferredPlatform?.trim() ||
    platforms[0] ||
    '';
  const coverUrl = normalizeCoverPhoto(game.coverPhoto) ?? '';

  return {
    title: game.name.trim(),
    status: options?.status ?? 'backlog',
    platforms,
    playingOn,
    playtimeHours: null,
    completedAt: '',
    notes: options?.notes?.trim() ?? '',
    shelves: options?.shelves ? [...options.shelves] : [],
    coverUrl,
  };
}

function parseEpochMillis(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return fallback;
}

function parseSourceLenient(value: unknown): GameSource | null {
  if (value === null || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const provider = typeof record.provider === 'string' ? record.provider.trim().toLowerCase() : '';
  const externalId = typeof record.externalId === 'string' ? record.externalId.trim() : '';
  if (!provider || !externalId) return null;
  return { provider, externalId };
}

/**
 * Hydrates a raw record object (from Cloudflare D1 / Drizzle or local storage)
 * into a safe `CatalogGame`, applying schema defaults so older records or future
 * fields never break deserialization.
 */
export function hydrateCatalogGame(id: string, data: Record<string, unknown>): CatalogGame {
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const platform = normalizePlatforms(
    Array.isArray(data.platform) || typeof data.platform === 'string'
      ? (data.platform as string[] | string)
      : null,
  );
  const releaseDate = normalizeReleaseDate(
    typeof data.releaseDate === 'string' ? data.releaseDate : null,
  );
  const coverPhoto = normalizeCoverPhoto(
    typeof data.coverPhoto === 'string' ? data.coverPhoto : null,
  );
  const source = parseSourceLenient(data.source);
  const createdAt = parseEpochMillis(data.createdAt, 0);
  const updatedAt = parseEpochMillis(data.updatedAt, createdAt);
  const schemaVersion =
    typeof data.schemaVersion === 'number' &&
    Number.isFinite(data.schemaVersion) &&
    data.schemaVersion >= 1
      ? data.schemaVersion
      : CATALOG_SCHEMA_VERSION;

  return {
    id,
    name,
    platform,
    releaseDate,
    coverPhoto,
    source,
    createdAt,
    updatedAt,
    schemaVersion,
  };
}
