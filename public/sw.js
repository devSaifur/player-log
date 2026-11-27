// Lightweight local-first Service Worker for caching external game cover art
// (e.g. RAWG media.rawg.io) so covers load instantaneously offline across visits.
const COVER_CACHE_NAME = 'player-log-covers-v1';
const CACHEABLE_IMAGE_HOSTS = new Set(['media.rawg.io']);

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                (k.startsWith('player-log-covers-') ||
                  k.startsWith('my-games-covers-')) &&
                k !== COVER_CACHE_NAME,
            )
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (!CACHEABLE_IMAGE_HOSTS.has(url.hostname)) return;

  event.respondWith(
    caches.open(COVER_CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      // Cache both standard 200 and opaque cross-origin image responses
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    }),
  );
});
