import {
  clampPositiveInt,
  fetchJson,
  normalizeCoverUrl,
  normalizeReleaseDate,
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

export const CHEAPSHARK_PROVIDER_ID = 'cheapshark';
export const CHEAPSHARK_DEFAULT_BASE_URL = 'https://www.cheapshark.com/api/1.0';

export interface CheapSharkProviderOptions {
  baseUrl?: string;
  fetchImpl?: FetchLike;
}

interface CheapSharkSearchItem {
  gameID?: string | number;
  external?: string | null;
  thumb?: string | null;
}

interface CheapSharkGameDetails {
  info?: {
    title?: string | null;
    thumb?: string | null;
    releaseDate?: string | number | null;
  } | null;
}

function mapCheapSharkSearchItem(payload: unknown): CatalogGameInput | null {
  if (!payload || typeof payload !== 'object') return null;
  const item = payload as CheapSharkSearchItem;
  const name = typeof item.external === 'string' ? item.external.trim() : '';
  const externalId =
    item.gameID !== undefined && item.gameID !== null ? String(item.gameID).trim() : '';

  if (!name || !externalId) return null;

  return {
    name,
    platform: ['PC'],
    releaseDate: null,
    coverPhoto: normalizeCoverUrl(item.thumb),
    source: {
      provider: CHEAPSHARK_PROVIDER_ID,
      externalId,
    },
  };
}

/**
 * Zero-API-key, CORS-friendly public PC game search provider backed by CheapShark.
 *
 * CheapShark indexes PC digital storefronts, so normalized records carry `platform: ['PC']`
 * and `releaseDate: null` unless explicitly present in the game details payload.
 */
export function createCheapSharkProvider(
  options: CheapSharkProviderOptions = {},
): GameApiProvider {
  const baseUrl = (options.baseUrl ?? CHEAPSHARK_DEFAULT_BASE_URL).replace(/\/+$/, '');

  return {
    id: CHEAPSHARK_PROVIDER_ID,
    label: 'CheapShark',
    requiresApiKey: false,

    isConfigured(): boolean {
      return true;
    },

    async searchGames(query: string, searchOptions?: GameSearchOptions): Promise<GameSearchResult> {
      const trimmedQuery = query.trim();
      if (!trimmedQuery) {
        return {
          items: [],
          provider: CHEAPSHARK_PROVIDER_ID,
          total: 0,
          hasMore: false,
        };
      }

      const page = clampPositiveInt(searchOptions?.page, 1, 60);
      const pageSize = clampPositiveInt(searchOptions?.pageSize, 20, 60);
      const start = (page - 1) * pageSize;
      const end = start + pageSize;
      // CheapShark supports `limit` up to 60 and does not support server-side offset.
      // Request one extra record when possible to detect whether another page exists.
      const limit = Math.min(60, end + 1);

      const url = new URL(`${baseUrl}/games`);
      url.searchParams.set('title', trimmedQuery);
      url.searchParams.set('limit', String(limit));

      const data = await fetchJson<unknown>({
        provider: CHEAPSHARK_PROVIDER_ID,
        url: url.toString(),
        fetchImpl: options.fetchImpl,
        signal: searchOptions?.signal,
      });

      if (!Array.isArray(data)) {
        throw new GameApiError({
          provider: CHEAPSHARK_PROVIDER_ID,
          code: 'INVALID_RESPONSE',
          message: '[cheapshark] Expected a JSON array of games.',
        });
      }

      const mapped: CatalogGameInput[] = [];
      for (const entry of data) {
        const item = mapCheapSharkSearchItem(entry);
        if (item) mapped.push(item);
      }

      const items = mapped.slice(start, end);
      const hasMore = mapped.length > end;

      return {
        items,
        provider: CHEAPSHARK_PROVIDER_ID,
        total: hasMore ? undefined : mapped.length,
        hasMore,
      };
    },

    async getGameById(
      externalId: string,
      requestOptions?: GameRequestOptions,
    ): Promise<CatalogGameInput | null> {
      const trimmedId = externalId.trim();
      if (!trimmedId) return null;

      const url = new URL(`${baseUrl}/games`);
      url.searchParams.set('id', trimmedId);

      const data = await fetchJson<unknown>({
        provider: CHEAPSHARK_PROVIDER_ID,
        url: url.toString(),
        fetchImpl: options.fetchImpl,
        signal: requestOptions?.signal,
        notFoundAsNull: true,
      });

      if (data === null) return null;

      // CheapShark returns an empty array `[]` when a game ID does not exist.
      if (Array.isArray(data)) {
        if (data.length === 0) return null;
        throw new GameApiError({
          provider: CHEAPSHARK_PROVIDER_ID,
          code: 'INVALID_RESPONSE',
          message: `[cheapshark] Unexpected array response for game ID "${trimmedId}".`,
        });
      }

      if (typeof data !== 'object') {
        throw new GameApiError({
          provider: CHEAPSHARK_PROVIDER_ID,
          code: 'INVALID_RESPONSE',
          message: `[cheapshark] Expected a JSON object for game ID "${trimmedId}".`,
        });
      }

      const details = data as CheapSharkGameDetails;
      const title = typeof details.info?.title === 'string' ? details.info.title.trim() : '';
      if (!title) {
        throw new GameApiError({
          provider: CHEAPSHARK_PROVIDER_ID,
          code: 'INVALID_RESPONSE',
          message: `[cheapshark] Game details for ID "${trimmedId}" are missing info.title.`,
        });
      }

      return {
        name: title,
        platform: ['PC'],
        releaseDate: normalizeReleaseDate(details.info?.releaseDate),
        coverPhoto: normalizeCoverUrl(details.info?.thumb),
        source: {
          provider: CHEAPSHARK_PROVIDER_ID,
          externalId: trimmedId,
        },
      };
    },
  };
}
