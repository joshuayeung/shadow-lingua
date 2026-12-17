const CACHE_NAME = 'shadow-lingua-offline-v1';
const SCOPE_URL = self.registration.scope;
const INDEX_URL = new URL('index.html', SCOPE_URL).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const response = await fetch(INDEX_URL, { cache: 'reload' });
      if (!response.ok) throw new Error(`Unable to cache app shell: ${response.status}`);
      const html = await response.clone().text();
      await cache.put(INDEX_URL, response);

      const assetUrls = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)]
        .map((match) => new URL(match[1], SCOPE_URL).href)
        .filter((url) => new URL(url).origin === self.location.origin);
      await Promise.all(
        assetUrls.map(async (url) => {
          const asset = await fetch(url);
          if (!asset.ok) throw new Error(`Unable to cache app asset: ${url}`);
          await cache.put(url, asset);
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

function responseForRange(response, rangeHeader) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match) return new Response(null, { status: 416 });

  return response.arrayBuffer().then((buffer) => {
    const size = buffer.byteLength;
    let start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    let end = match[2] && match[1] ? Number(match[2]) : size - 1;
    if (start >= size || end < start) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${size}` },
      });
    }

    end = Math.min(end, size - 1);
    const headers = new Headers(response.headers);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(buffer.slice(start, end + 1), { status: 206, headers });
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      if (request.mode === 'navigate') {
        try {
          const response = await fetch(request);
          if (response.ok) await cache.put(INDEX_URL, response.clone());
          return response;
        } catch {
          const fallback = await cache.match(INDEX_URL);
          if (fallback) return fallback;
          throw new Error('The app shell is not available offline yet.');
        }
      }

      const cacheKey = new Request(request.url);
      const cached = await cache.match(cacheKey);
      if (cached) {
        return request.headers.has('range')
          ? responseForRange(cached, request.headers.get('range'))
          : cached;
      }

      const response = await fetch(request);
      if (response.ok && response.status === 200) {
        await cache.put(cacheKey, response.clone());
      }
      return response;
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'PRECACHE_AUDIO' || !Array.isArray(event.data.urls)) return;

  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const urls = [...new Set(event.data.urls)].filter((value) => {
        try {
          return new URL(value).origin === self.location.origin;
        } catch {
          return false;
        }
      });
      let cached = 0;
      let failed = 0;

      for (const url of urls) {
        const key = new Request(url);
        if (await cache.match(key)) {
          cached++;
        } else {
          try {
            const response = await fetch(key);
            if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
            await cache.put(key, response);
            cached++;
          } catch (error) {
            failed++;
            console.error('Unable to cache study audio:', url, error);
          }
        }
        event.source?.postMessage({
          type: 'OFFLINE_CACHE_PROGRESS',
          cached,
          failed,
          total: urls.length,
        });
      }

      event.source?.postMessage({
        type: 'OFFLINE_CACHE_COMPLETE',
        cached,
        failed,
        total: urls.length,
      });
    })()
  );
});
