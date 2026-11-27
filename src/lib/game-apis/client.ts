import { createCheapSharkProvider } from './providers/cheapshark';
import { createRawgProvider } from './providers/rawg';
import {
  GameApiError,
  type CatalogGame,
  type CatalogGameInput,
  type CatalogImporter,
  type FetchLike,
  type GameApiProvider,
  type GameApiProviderSummary,
  type GameRequestOptions,
  type GameSearchOptions,
  type GameSearchResult,
} from './types';

export interface GameApiClientOptions {
  /**
   * Custom list of providers in priority order for auto-selection.
   * Defaults to `[createRawgProvider(), createCheapSharkProvider()]`.
   */
  providers?: readonly GameApiProvider[];
  /**
   * Optional preferred provider ID used when `search()` omits `provider`.
   * When unset, the first configured provider in registration order is used.
   */
  defaultProvider?: string;
  /**
   * Shared `fetch` implementation passed to the default providers when
   * `providers` is not explicitly supplied.
   */
  fetchImpl?: FetchLike;
  /**
   * Optional RAWG API key passed to the default RAWG provider when
   * `providers` is not explicitly supplied.
   */
  rawgApiKey?: string;
}

export interface GameClientSearchOptions extends GameSearchOptions {
  provider?: string;
}

export interface GameApiClient {
  listProviders(): GameApiProviderSummary[];
  getProvider(id: string): GameApiProvider | undefined;
  getDefaultProvider(): GameApiProvider;
  search(query: string, options?: GameClientSearchOptions): Promise<GameSearchResult>;
  getById(
    providerId: string,
    externalId: string,
    options?: GameRequestOptions,
  ): Promise<CatalogGameInput | null>;
  fetchAndImport(
    providerId: string,
    externalId: string,
    catalogManager: CatalogImporter,
    options?: GameRequestOptions,
  ): Promise<CatalogGame | null>;
  importSearchResult(
    item: CatalogGameInput,
    catalogManager: CatalogImporter,
  ): Promise<CatalogGame>;
  importSearchResults(
    items: readonly CatalogGameInput[],
    catalogManager: CatalogImporter,
  ): Promise<CatalogGame[]>;
}

export async function importSearchResult(
  item: CatalogGameInput,
  catalogManager: CatalogImporter,
): Promise<CatalogGame> {
  return catalogManager.importGame(item);
}

export async function importSearchResults(
  items: readonly CatalogGameInput[],
  catalogManager: CatalogImporter,
): Promise<CatalogGame[]> {
  if (items.length === 0) return [];
  if (catalogManager.importMany) {
    return catalogManager.importMany([...items]);
  }
  const imported: CatalogGame[] = [];
  for (const item of items) {
    imported.push(await catalogManager.importGame(item));
  }
  return imported;
}

/**
 * Creates a unified public game API client with provider registration,
 * automatic fallback to the first configured provider (RAWG when a key is set,
 * otherwise CheapShark), and catalog import helpers.
 *
 * To add future providers (e.g. IGDB or a proxied FreeToGame adapter),
 * implement `GameApiProvider` and pass it via `options.providers`.
 */
export function createGameApiClient(options: GameApiClientOptions = {}): GameApiClient {
  const registered: GameApiProvider[] = options.providers
    ? [...options.providers]
    : [
        createRawgProvider({ apiKey: options.rawgApiKey, fetchImpl: options.fetchImpl }),
        createCheapSharkProvider({ fetchImpl: options.fetchImpl }),
      ];

  const byId = new Map<string, GameApiProvider>();
  for (const provider of registered) {
    byId.set(provider.id, provider);
  }

  const requireProvider = (providerId: string): GameApiProvider => {
    const provider = byId.get(providerId);
    if (!provider) {
      const available = registered.map((p) => p.id).join(', ') || 'none';
      throw new GameApiError({
        provider: providerId,
        code: 'NOT_CONFIGURED',
        message: `Unknown game API provider "${providerId}". Registered providers: ${available}.`,
      });
    }
    return provider;
  };

  const getDefaultProvider = (): GameApiProvider => {
    if (options.defaultProvider !== undefined) {
      const preferred = requireProvider(options.defaultProvider);
      if (!preferred.isConfigured()) {
        throw new GameApiError({
          provider: preferred.id,
          code: 'NOT_CONFIGURED',
          message: `Default game API provider "${preferred.id}" is not configured.`,
        });
      }
      return preferred;
    }

    const configured = registered.find((provider) => provider.isConfigured());
    if (!configured) {
      throw new GameApiError({
        provider: 'client',
        code: 'NOT_CONFIGURED',
        message: 'No configured game API providers are available.',
      });
    }
    return configured;
  };

  const getById = async (
    providerId: string,
    externalId: string,
    requestOptions?: GameRequestOptions,
  ): Promise<CatalogGameInput | null> => {
    const provider = requireProvider(providerId);
    if (!provider.getGameById) {
      throw new GameApiError({
        provider: provider.id,
        code: 'NOT_CONFIGURED',
        message: `Game API provider "${provider.id}" does not support lookup by ID.`,
      });
    }
    return provider.getGameById(externalId, requestOptions);
  };

  return {
    listProviders(): GameApiProviderSummary[] {
      return registered.map((provider) => ({
        id: provider.id,
        label: provider.label,
        requiresApiKey: provider.requiresApiKey,
        configured: provider.isConfigured(),
      }));
    },

    getProvider(id: string): GameApiProvider | undefined {
      return byId.get(id);
    },

    getDefaultProvider,

    async search(query: string, searchOptions?: GameClientSearchOptions): Promise<GameSearchResult> {
      const provider = searchOptions?.provider
        ? requireProvider(searchOptions.provider)
        : getDefaultProvider();

      return provider.searchGames(query, {
        page: searchOptions?.page,
        pageSize: searchOptions?.pageSize,
        signal: searchOptions?.signal,
      });
    },

    getById,

    async fetchAndImport(
      providerId: string,
      externalId: string,
      catalogManager: CatalogImporter,
      requestOptions?: GameRequestOptions,
    ): Promise<CatalogGame | null> {
      const game = await getById(providerId, externalId, requestOptions);
      if (!game) return null;
      return importSearchResult(game, catalogManager);
    },

    importSearchResult,
    importSearchResults,
  };
}
