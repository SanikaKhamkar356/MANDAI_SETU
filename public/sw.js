/**
 * MANDISETU Safe Service Worker
 * - Caches ONLY verified same-origin static shell & build assets.
 * - NEVER caches /api/* requests, authenticated endpoints, Firebase/Firestore/Google APIs, or error responses.
 * - Provides honest offline JSON status for /api/* and offline.html fallback for offline navigation.
 */

const CACHE_NAME = 'mandisetu-static-v2';
const SAFE_STATIC_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

function isSafeStaticRequest(url) {
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith('/api/')) return false;

  return (
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname === '/offline.html' ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/icon.svg' ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/assets/')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SAFE_STATIC_SHELL))
      .catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Never intercept or cache cross-origin calls (Firebase Auth, Firestore, Fonts, data.gov.in)
  if (url.origin !== self.location.origin) return;

  // Never cache dynamic API routes: pass through network-only, and return honest 503 if offline
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            JSON.stringify({
              ok: false,
              offline: true,
              error: 'Device is offline. Live market, AI, and admin services are unavailable.',
            }),
            {
              status: 503,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store',
              },
            }
          )
      )
    );
    return;
  }

  // SPA navigation: network-first with cached /index.html -> /offline.html fallback
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone)).catch(() => undefined);
          }
          return res;
        })
        .catch(async () => {
          const cachedIndex = await caches.match('/index.html');
          return cachedIndex || caches.match('/offline.html');
        })
    );
    return;
  }

  // Only cache verified safe static assets
  if (!isSafeStaticRequest(url)) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
