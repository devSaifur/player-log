import { afterEach, describe, expect, test, vi } from 'vitest';

import { createCheapSharkProvider } from './providers/cheapshark';
import { createRawgProvider } from './providers/rawg';
import { GameApiError, type FetchLike } from './types';

function jsonResponse(body: unknown, status = 200, statusText = 'OK'): Response {
  return new Response(JSON.stringify(body), {
    status,
    statusText,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('createRawgProvider', () => {
  test('reads VITE_RAWG_API_KEY lazily and supports explicit apiKey override', () => {
    vi.stubEnv('VITE_RAWG_API_KEY', '');
    const envProvider = createRawgProvider();
    expect(envProvider.id).toBe('rawg');
    expect(envProvider.requiresApiKey).toBe(true);
    expect(envProvider.isConfigured()).toBe(false);

    vi.stubEnv('VITE_RAWG_API_KEY', 'lazy-env-key');
    expect(envProvider.isConfigured()).toBe(true);

    const explicitlyDisabled = createRawgProvider({ apiKey: '' });
    expect(explicitlyDisabled.isConfigured()).toBe(false);

    const explicitlyConfigured = createRawgProvider({ apiKey: 'direct-key' });
    expect(explicitlyConfigured.isConfigured()).toBe(true);
  });

  test('throws NOT_CONFIGURED when API key is missing', async () => {
    const fetchMock = vi.fn<FetchLike>();
    const provider = createRawgProvider({ apiKey: '', fetchImpl: fetchMock });

    await expect(provider.searchGames('hades')).rejects.toMatchObject({
      name: 'GameApiError',
      provider: 'rawg',
      code: 'NOT_CONFIGURED',
    });

    await expect(provider.getGameById?.('3498')).rejects.toMatchObject({
      name: 'GameApiError',
      provider: 'rawg',
      code: 'NOT_CONFIGURED',
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('normalizes search results and handles missing/null fields honestly', async () => {
    const fetchMock = vi.fn<FetchLike>(async () =>
      jsonResponse({
        count: 42,
        next: 'https://api.rawg.io/api/games?page=2',
        results: [
          {
            id: 3498,
            name: '  Hades II  ',
            released: '2025-09-25',
            background_image: 'https://media.rawg.io/hades-2.jpg',
            platforms: [
              { platform: { id: 4, name: 'PC' } },
              { platform: { id: 7, name: 'Nintendo Switch' } },
              { platform: { id: 4, name: 'pc' } },
            ],
          },
          {
            id: 9999,
            name: 'Unannounced Project',
            released: '2027-01-01',
            tba: true,
            background_image: 'not-a-url',
            platforms: null,
            parent_platforms: [{ platform: { name: 'PlayStation' } }],
          },
          {
            id: 10000,
            name: 'Sparse Indie',
            released: null,
            background_image: null,
            platforms: null,
            parent_platforms: null,
          },
          {
            // Missing name -> filtered out
            id: 10001,
            name: '   ',
          },
        ],
      }),
    );

    const controller = new AbortController();
    const provider = createRawgProvider({ apiKey: 'test-key', fetchImpl: fetchMock });
    const result = await provider.searchGames('Hades', {
      page: 2,
      pageSize: 10,
      signal: controller.signal,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    const parsedUrl = new URL(String(calledUrl));
    expect(parsedUrl.origin + parsedUrl.pathname).toBe('https://api.rawg.io/api/games');
    expect(parsedUrl.searchParams.get('key')).toBe('test-key');
    expect(parsedUrl.searchParams.get('search')).toBe('Hades');
    expect(parsedUrl.searchParams.get('page')).toBe('2');
    expect(parsedUrl.searchParams.get('page_size')).toBe('10');
    expect(init?.signal).toBe(controller.signal);

    expect(result).toEqual({
      provider: 'rawg',
      total: 42,
      hasMore: true,
      items: [
        {
          name: 'Hades II',
          platform: ['PC', 'Nintendo Switch'],
          releaseDate: '2025-09-25',
          coverPhoto: 'https://media.rawg.io/hades-2.jpg',
          source: { provider: 'rawg', externalId: '3498' },
        },
        {
          name: 'Unannounced Project',
          platform: ['PlayStation'],
          releaseDate: null,
          coverPhoto: null,
          source: { provider: 'rawg', externalId: '9999' },
        },
        {
          name: 'Sparse Indie',
          platform: [],
          releaseDate: null,
          coverPhoto: null,
          source: { provider: 'rawg', externalId: '10000' },
        },
      ],
    });
  });

  test('returns empty result without network call for blank query', async () => {
    const fetchMock = vi.fn<FetchLike>();
    const provider = createRawgProvider({ apiKey: 'test-key', fetchImpl: fetchMock });

    const result = await provider.searchGames('   ');
    expect(result).toEqual({
      items: [],
      provider: 'rawg',
      total: 0,
      hasMore: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('getGameById normalizes game and returns null on 404 or blank ID', async () => {
    const fetchMock = vi.fn<FetchLike>(async (url) => {
      if (String(url).includes('/games/404')) {
        return jsonResponse({ detail: 'Not found.' }, 404, 'Not Found');
      }
      return jsonResponse({
        id: 28,
        name: 'Red Dead Redemption 2',
        released: '2018-10-26',
        background_image: 'https://media.rawg.io/rdr2.jpg',
        platforms: [{ platform: { name: 'PlayStation 4' } }, { platform: { name: 'PC' } }],
      });
    });

    const provider = createRawgProvider({ apiKey: 'test-key', fetchImpl: fetchMock });

    const game = await provider.getGameById?.('28');
    expect(game).toEqual({
      name: 'Red Dead Redemption 2',
      platform: ['PlayStation 4', 'PC'],
      releaseDate: '2018-10-26',
      coverPhoto: 'https://media.rawg.io/rdr2.jpg',
      source: { provider: 'rawg', externalId: '28' },
    });

    expect(await provider.getGameById?.('404')).toBeNull();
    expect(await provider.getGameById?.('   ')).toBeNull();
  });

  test('maps HTTP 429, HTTP 500, network failure, and invalid JSON to typed GameApiError', async () => {
    const rateLimited = createRawgProvider({
      apiKey: 'k',
      fetchImpl: vi.fn<FetchLike>(async () => jsonResponse({}, 429, 'Too Many Requests')),
    });
    await expect(rateLimited.searchGames('zelda')).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof GameApiError &&
        err.provider === 'rawg' &&
        err.code === 'RATE_LIMITED' &&
        err.status === 429,
    );

    const serverErr = createRawgProvider({
      apiKey: 'k',
      fetchImpl: vi.fn<FetchLike>(async () => jsonResponse({}, 500, 'Server Error')),
    });
    await expect(serverErr.searchGames('zelda')).rejects.toMatchObject({
      provider: 'rawg',
      code: 'HTTP',
      status: 500,
    });

    const networkErr = createRawgProvider({
      apiKey: 'k',
      fetchImpl: vi.fn<FetchLike>(async () => {
        throw new TypeError('Failed to fetch');
      }),
    });
    await expect(networkErr.searchGames('zelda')).rejects.toMatchObject({
      provider: 'rawg',
      code: 'NETWORK',
    });

    const badJson = createRawgProvider({
      apiKey: 'k',
      fetchImpl: vi.fn<FetchLike>(async () => new Response('not-json', { status: 200 })),
    });
    await expect(badJson.searchGames('zelda')).rejects.toMatchObject({
      provider: 'rawg',
      code: 'INVALID_RESPONSE',
    });

    const badShape = createRawgProvider({
      apiKey: 'k',
      fetchImpl: vi.fn<FetchLike>(async () => jsonResponse({ count: 0 })),
    });
    await expect(badShape.searchGames('zelda')).rejects.toMatchObject({
      provider: 'rawg',
      code: 'INVALID_RESPONSE',
    });
  });
});

describe('createCheapSharkProvider', () => {
  test('is configured by default with zero API keys', () => {
    const provider = createCheapSharkProvider();
    expect(provider.id).toBe('cheapshark');
    expect(provider.requiresApiKey).toBe(false);
    expect(provider.isConfigured()).toBe(true);
  });

  test('normalizes search results and supports client-side pagination slicing', async () => {
    const fetchMock = vi.fn<FetchLike>(async () =>
      jsonResponse([
        {
          gameID: '612',
          external: 'The Witcher: Enhanced Edition',
          thumb: 'https://shared.fastly.steamstatic.com/witcher.jpg',
        },
        {
          gameID: '613',
          external: 'The Witcher 2',
          thumb: '',
        },
        {
          gameID: '614',
          external: 'The Witcher 3: Wild Hunt',
          thumb: 'https://shared.fastly.steamstatic.com/witcher3.jpg',
        },
      ]),
    );

    const provider = createCheapSharkProvider({ fetchImpl: fetchMock });
    const page1 = await provider.searchGames('witcher', { page: 1, pageSize: 2 });

    const [calledUrl] = fetchMock.mock.calls[0];
    const parsedUrl = new URL(String(calledUrl));
    expect(parsedUrl.origin + parsedUrl.pathname).toBe('https://www.cheapshark.com/api/1.0/games');
    expect(parsedUrl.searchParams.get('title')).toBe('witcher');
    expect(parsedUrl.searchParams.get('limit')).toBe('3');

    expect(page1).toEqual({
      provider: 'cheapshark',
      hasMore: true,
      total: undefined,
      items: [
        {
          name: 'The Witcher: Enhanced Edition',
          platform: ['PC'],
          releaseDate: null,
          coverPhoto: 'https://shared.fastly.steamstatic.com/witcher.jpg',
          source: { provider: 'cheapshark', externalId: '612' },
        },
        {
          name: 'The Witcher 2',
          platform: ['PC'],
          releaseDate: null,
          coverPhoto: null,
          source: { provider: 'cheapshark', externalId: '613' },
        },
      ],
    });

    const page2 = await provider.searchGames('witcher', { page: 2, pageSize: 2 });
    expect(page2.items).toHaveLength(1);
    expect(page2.items[0].name).toBe('The Witcher 3: Wild Hunt');
    expect(page2.hasMore).toBe(false);
    expect(page2.total).toBe(3);
  });

  test('returns empty result without calling fetch for blank query', async () => {
    const fetchMock = vi.fn<FetchLike>();
    const provider = createCheapSharkProvider({ fetchImpl: fetchMock });
    expect(await provider.searchGames('  ')).toEqual({
      items: [],
      provider: 'cheapshark',
      total: 0,
      hasMore: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('getGameById normalizes details, handles missing releaseDate and empty-array not found', async () => {
    const fetchMock = vi.fn<FetchLike>(async (url) => {
      const id = new URL(String(url)).searchParams.get('id');
      if (id === '128') {
        return jsonResponse({
          info: {
            title: 'Hollow Knight',
            thumb: 'https://cdn.example.com/hk.jpg',
          },
          cheapestPriceEver: { price: '7.49', date: 1600000000 },
        });
      }
      if (id === '129') {
        return jsonResponse({
          info: {
            title: 'Celeste',
            thumb: 'https://cdn.example.com/celeste.jpg',
            releaseDate: 1516838400, // 2018-01-25T00:00:00.000Z
          },
        });
      }
      if (id === 'missing') {
        return jsonResponse([]);
      }
      return jsonResponse({}, 404, 'Not Found');
    });

    const provider = createCheapSharkProvider({ fetchImpl: fetchMock });

    expect(await provider.getGameById?.('128')).toEqual({
      name: 'Hollow Knight',
      platform: ['PC'],
      releaseDate: null,
      coverPhoto: 'https://cdn.example.com/hk.jpg',
      source: { provider: 'cheapshark', externalId: '128' },
    });

    expect(await provider.getGameById?.('129')).toEqual({
      name: 'Celeste',
      platform: ['PC'],
      releaseDate: '2018-01-25',
      coverPhoto: 'https://cdn.example.com/celeste.jpg',
      source: { provider: 'cheapshark', externalId: '129' },
    });

    expect(await provider.getGameById?.('missing')).toBeNull();
    expect(await provider.getGameById?.('404')).toBeNull();
    expect(await provider.getGameById?.('')).toBeNull();
  });

  test('maps HTTP, rate-limit, network, and invalid payload errors cleanly', async () => {
    const rateLimited = createCheapSharkProvider({
      fetchImpl: vi.fn<FetchLike>(async () => jsonResponse({}, 429)),
    });
    await expect(rateLimited.searchGames('portal')).rejects.toMatchObject({
      provider: 'cheapshark',
      code: 'RATE_LIMITED',
      status: 429,
    });

    const badPayload = createCheapSharkProvider({
      fetchImpl: vi.fn<FetchLike>(async () => jsonResponse({ not: 'an-array' })),
    });
    await expect(badPayload.searchGames('portal')).rejects.toMatchObject({
      provider: 'cheapshark',
      code: 'INVALID_RESPONSE',
    });

    const missingTitle = createCheapSharkProvider({
      fetchImpl: vi.fn<FetchLike>(async () => jsonResponse({ info: {} })),
    });
    await expect(missingTitle.getGameById?.('5')).rejects.toMatchObject({
      provider: 'cheapshark',
      code: 'INVALID_RESPONSE',
    });

    const httpErr = createCheapSharkProvider({
      fetchImpl: vi.fn<FetchLike>(async () => jsonResponse({}, 503, 'Service Unavailable')),
    });
    await expect(httpErr.getGameById?.('5')).rejects.toMatchObject({
      provider: 'cheapshark',
      code: 'HTTP',
      status: 503,
    });
  });
});
