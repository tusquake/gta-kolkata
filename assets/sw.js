/* GTA Kolkata service worker.
 * - hashed build files under /assets/ : cache-first (their names change with their content)
 * - index.html / navigations           : network-first, cached copy when offline
 * - icons, manifest, models, draco, basis : stale-while-revalidate
 * - /api/*, audio, other origins, non-GET : never touched (always the network)
 * The pure helpers at the top are unit-tested (src/pwa/sw.test.ts). */
const VERSION = 'v1';
const SHELL_CACHE = 'gtak-shell-' + VERSION;
const ASSET_CACHE = 'gtak-assets-' + VERSION;
const STATIC_CACHE = 'gtak-static-' + VERSION;
const KEEP = [SHELL_CACHE, ASSET_CACHE, STATIC_CACHE];
const SHELL_URLS = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

/** Which strategy handles a request: 'bypass' | 'cache-first' | 'network-first' | 'swr'. */
function strategyFor(url, method, mode, origin) {
  if (method !== 'GET') return 'bypass';
  let u;
  try {
    u = new URL(url, origin);
  } catch (e) {
    return 'bypass';
  }
  if (u.origin !== origin) return 'bypass';
  const p = u.pathname;
  if (p === '/api' || p.startsWith('/api/')) return 'bypass';
  if (p === '/sw.js') return 'bypass';
  if (p.startsWith('/audio/')) return 'bypass'; // large, range-requested media
  if (p.startsWith('/assets/')) return 'cache-first';
  if (mode === 'navigate' || p === '/' || p === '/index.html') return 'network-first';
  if (
    p.startsWith('/icons/') ||
    p.startsWith('/models/') ||
    p.startsWith('/draco/') ||
    p.startsWith('/basis/') ||
    p.startsWith('/textures/') ||
    p === '/manifest.webmanifest'
  )
    return 'swr';
  return 'bypass';
}

/** Only complete, same-origin successful responses are worth keeping. */
function isCacheable(status, type) {
  return status === 200 && (type === 'basic' || type === 'default');
}

/** The cache a strategy stores into. */
function cacheNameFor(strategy) {
  return strategy === 'cache-first' ? ASSET_CACHE : strategy === 'network-first' ? SHELL_CACHE : STATIC_CACHE;
}

/** /assets/... URLs referenced by an index.html (scripts, stylesheets, preloads). */
function extractAssetUrls(html) {
  const out = [];
  const re = /(?:src|href)\s*=\s*["'](\/assets\/[^"'#?\s]+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

/** Old cache names that this version no longer uses. */
function staleCaches(names) {
  return names.filter((n) => n.startsWith('gtak-') && !KEEP.includes(n));
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function' && self.registration) {
  self.addEventListener('install', (event) => {
    event.waitUntil(
      (async () => {
        const shell = await caches.open(SHELL_CACHE);
        await Promise.all(SHELL_URLS.map((u) => shell.add(u).catch(() => undefined)));
        // Warm the hashed build files the shell references so the game starts offline.
        try {
          const res = await fetch('/', { cache: 'no-cache' });
          if (res.ok) {
            const assets = await caches.open(ASSET_CACHE);
            await Promise.all(
              extractAssetUrls(await res.text()).map((u) => assets.add(u).catch(() => undefined)),
            );
          }
        } catch (e) {
          /* offline install: runtime caching will fill in later */
        }
      })(),
    );
    // No skipWaiting here: the page shows an "update available" toast and asks for it.
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        for (const n of staleCaches(await caches.keys())) await caches.delete(n);
        await self.clients.claim();
      })(),
    );
  });

  self.addEventListener('message', (event) => {
    const d = event.data;
    if (d && d.type === 'SKIP_WAITING') self.skipWaiting();
    if (d && d.type === 'CACHE_URLS' && Array.isArray(d.urls)) {
      event.waitUntil(
        (async () => {
          const assets = await caches.open(ASSET_CACHE);
          for (const u of d.urls.slice(0, 80)) {
            if (typeof u !== 'string') continue;
            if (strategyFor(u, 'GET', 'no-cors', self.location.origin) !== 'cache-first') continue;
            if (await assets.match(u)) continue;
            await assets.add(u).catch(() => undefined);
          }
        })(),
      );
    }
  });

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    const strategy = strategyFor(req.url, req.method, req.mode, self.location.origin);
    if (strategy === 'bypass') return;
    const name = cacheNameFor(strategy);
    event.respondWith(
      (async () => {
        const cache = await caches.open(name);
        const store = (res) => {
          if (isCacheable(res.status, res.type)) cache.put(req, res.clone()).catch(() => undefined);
          return res;
        };
        if (strategy === 'cache-first') {
          const hit = await cache.match(req);
          return hit || store(await fetch(req));
        }
        if (strategy === 'network-first') {
          try {
            return store(await fetch(req));
          } catch (e) {
            const hit = (await cache.match(req)) || (await cache.match('/'));
            if (hit) return hit;
            throw e;
          }
        }
        // stale-while-revalidate
        const hit = await cache.match(req);
        const fresh = fetch(req).then(store, () => undefined);
        return hit || (await fresh) || Response.error();
      })(),
    );
  });
}
