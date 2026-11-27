import type { CatalogGame, CatalogGameInput, GameSource } from '../db/schema';

export type { CatalogGame, CatalogGameInput, GameSource };

export type FetchLike = typeof fetch;

export type GameApiErrorCode =
  | 'NOT_CONFIGURED'
  | 'NETWORK'
  | 'HTTP'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE';

export interface GameApiErrorOptions {
  provider: string;
  code: GameApiErrorCode;
  message: string;
  status?: number;
  cause?: unknown;
}

export class GameApiError extends Error {
  readonly provider: string;
  readonly code: GameApiErrorCode;
  readonly status?: number;

  constructor(options: GameApiErrorOptions) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'GameApiError';
    this.provider = options.provider;
    this.code = options.code;
    this.status = options.status;
  }
}

export interface GameRequestOptions {
  signal?: AbortSignal;
}

export interface GameSearchOptions extends GameRequestOptions {
  page?: number;
  pageSize?: number;
}

export interface GameSearchResult {
  items: CatalogGameInput[];
  provider: string;
  total?: number;
  hasMore?: boolean;
}

/**
 * Contract implemented by every public game metadata provider (e.g. RAWG,
 * CheapShark, or a future IGDB / Steam proxy adapter).
 *
 * Implementations should:
 * - Stay honest about missing metadata (`releaseDate: null`, `coverPhoto: null`, `platform: []`).
 * - Accept an injectable `fetchImpl` so unit tests and server proxies work cleanly.
 * - Throw `GameApiError` for configuration, network, HTTP, rate-limit, and payload issues.
 */
export interface GameApiProvider {
  readonly id: string;
  readonly label: string;
  readonly requiresApiKey: boolean;
  isConfigured(): boolean;
  searchGames(query: string, options?: GameSearchOptions): Promise<GameSearchResult>;
  getGameById?(externalId: string, options?: GameRequestOptions): Promise<CatalogGameInput | null>;
}

export interface GameApiProviderSummary {
  id: string;
  label: string;
  requiresApiKey: boolean;
  configured: boolean;
}

/**
 * Minimal catalog persistence contract accepted by client import helpers.
 * Matches `CatalogManager` from `src/lib/db/catalog-manager.ts` without tight coupling.
 */
export interface CatalogImporter {
  importGame(input: CatalogGameInput): Promise<CatalogGame>;
  importMany?(inputs: CatalogGameInput[]): Promise<CatalogGame[]>;
}
