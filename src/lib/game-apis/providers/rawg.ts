import {
  clampPositiveInt,
  fetchJson,
  normalizeCoverUrl,
  normalizePlatformList,
  normalizeReleaseDate,
  readEnvVar,
} from '../http';
import {
  GameApiError,
  type CatalogGameInput,
  type FetchLike,
  type GameApiProvider,
  type GameRequestOptions,
  type GameSearchOptions,
  type GameSearchResult,
} from '../types';

export const RAWG_PROVIDER_ID = 'rawg';
export const RAWG_DEFAULT_BASE_URL = 'https://api.rawg.io/api';

export interface RawgProviderOptions {
  /**
   * Explicit RAWG API key. When omitted (`undefined`), falls back lazily to
   * `import.meta.env.VITE_RAWG_API_KEY`. Passing an empty string forces the
   * provider into an unconfigured state.
   */
  apiKey?: string;
  baseUrl?: string;
  fetchImpl?: FetchLike;
}

interface RawgPlatformEntry {
  platform?: {
    id?: number;
    name?: string | null;
  } | null;
}

interface RawgGamePayload {
  id?: number | string;
  name?: string | null;
  released?: string | null;
  tba?: boolean | null;
  background_image?: string | null;
  platforms?: RawgPlatformEntry[] | null;
  parent_platforms?: RawgPlatformEntry[] | null;
}

interface RawgSearchResponse {
  count?: number;
  next?: string | null;
  results?: unknown;
}

function extractPlatforms(payload: RawgGamePayload): string[] {
  const primary = Array.isArray(payload.platforms)
    ? payload.platforms.map((entry) => entry?.platform?.name)
    : [];
  const normalizedPrimary = normalizePlatformList(primary);
  if (normalizedPrimary.length > 0) return normalizedPrimary;

  const fallback = Array.isArray(payload.parent_platforms)
    ? payload.parent_platforms.map((entry) => entry?.platform?.name)
    : [];
  return normalizePlatformList(fallback);
}

function mapRawgGame(payload: unknown): CatalogGameInput | null {
  if (!payload || typeof payload !== 'object') return null;
  const game = payload as RawgGamePayload;
  const name = typeof game.name === 'string' ? game.name.trim() : '';
  const externalId =
    game.id !== undefined && game.id !== null ? String(game.id).trim() : '';

  if (!name || !externalId) return null;

  return {
    name,
    platform: extractPlatforms(game),
    releaseDate: game.tba ? null : normalizeReleaseDate(game.released),
    coverPhoto: normalizeCoverUrl(game.background_image),
    source: {
      provider: RAWG_PROVIDER_ID,
      externalId,
    },
  };
}

export function createRawgProvider(options: RawgProviderOptions = {}): GameApiProvider {
  const baseUrl = (options.baseUrl ?? RAWG_DEFAULT_BASE_URL).replace(/\/+$/, '');

  const resolveApiKey = (): string | undefined => {
    if (options.apiKey !== undefined) {
      const trimmed = options.apiKey.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    }
    return readEnvVar('VITE_RAWG_API_KEY');
  };

  const requireApiKey = (): string => {
    const key = resolveApiKey();
    if (!key) {
      throw new GameApiError({
        provider: RAWG_PROVIDER_ID,
        code: 'NOT_CONFIGURED',
        message:
          'RAWG API key is not configured. Set VITE_RAWG_API_KEY in .env.local or pass apiKey to createRawgProvider().',
      });
    }
    return key;
  };

  return {
    id: RAWG_PROVIDER_ID,
    label: 'RAWG',
    requiresApiKey: true,

    isConfigured(): boolean {
      return resolveApiKey() !== undefined;
    },

    async searchGames(query: string, searchOptions?: GameSearchOptions): Promise<GameSearchResult> {
      const apiKey = requireApiKey();
      const trimmedQuery = query.trim();

      if (!trimmedQuery) {
        return {
          items: [],
          provider: RAWG_PROVIDER_ID,
          total: 0,
          hasMore: false,
        };
      }

      const page = clampPositiveInt(searchOptions?.page, 1, 100);
      const pageSize = clampPositiveInt(searchOptions?.pageSize, 20, 40);

      const url = new URL(`${baseUrl}/games`);
      url.searchParams.set('key', apiKey);
      url.searchParams.set('search', trimmedQuery);
      url.searchParams.set('page', String(page));
      url.searchParams.set('page_size', String(pageSize));

      const data = await fetchJson<RawgSearchResponse>({
        provider: RAWG_PROVIDER_ID,
        url: url.toString(),
        fetchImpl: options.fetchImpl,
        signal: searchOptions?.signal,
      });

      if (!data || typeof data !== 'object' || !Array.isArray(data.results)) {
        throw new GameApiError({
          provider: RAWG_PROVIDER_ID,
          code: 'INVALID_RESPONSE',
          message: '[rawg] Expected a JSON object containing a "results" array.',
        });
      }

      const items: CatalogGameInput[] = [];
      for (const entry of data.results) {
        const mapped = mapRawgGame(entry);
        if (mapped) items.push(mapped);
      }

      const total = typeof data.count === 'number' && Number.isFinite(data.count)
        ? data.count
        : undefined;

      return {
        items,
        provider: RAWG_PROVIDER_ID,
        total,
        hasMore: Boolean(data.next),
      };
    },

    async getGameById(
      externalId: string,
      requestOptions?: GameRequestOptions,
    ): Promise<CatalogGameInput | null> {
      const apiKey = requireApiKey();
      const trimmedId = externalId.trim();
      if (!trimmedId) return null;

      const url = new URL(`${baseUrl}/games/${encodeURIComponent(trimmedId)}`);
      url.searchParams.set('key', apiKey);

      const data = await fetchJson<RawgGamePayload>({
        provider: RAWG_PROVIDER_ID,
        url: url.toString(),
        fetchImpl: options.fetchImpl,
        signal: requestOptions?.signal,
        notFoundAsNull: true,
      });

      if (data === null) return null;

      const mapped = mapRawgGame(data);
      if (!mapped) {
        throw new GameApiError({
          provider: RAWG_PROVIDER_ID,
          code: 'INVALID_RESPONSE',
          message: `[rawg] Game payload for ID "${trimmedId}" is missing required fields.`,
        });
      }

      return mapped;
    },
  };
}
