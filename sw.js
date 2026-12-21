/* 拾阶 · 考研工作台 — offline app shell service worker */
const CACHE_VERSION = 'shijie-v1.1.0';
const CACHE_PREFIX = 'shijie-';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Page navigations: fresh HTML when online, cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          await cache.put('./index.html', fresh.clone());
        }
        return fresh;
      } catch (error) {
        const cached = await cache.match('./index.html');
        if (cached) return cached;
        return new Response(
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>拾阶 · 离线</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#F3EEE3;color:#1B2B24;font-family:system-ui,sans-serif"><div style="padding:28px;text-align:center"><h1 style="font-size:22px">暂时离线</h1><p style="color:#5C675C">拾阶还没有完成首次缓存。请连接网络后再打开一次。</p></div></body>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })());
    return;
  }

  // Static assets: serve cached shell immediately, revalidate quietly in the background.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const cached = await cache.match(request);
    const networkPromise = fetch(request)
      .then(async (response) => {
        if (response && response.ok) await cache.put(request, response.clone());
        return response;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(networkPromise.then(() => undefined));
      return cached;
    }
    const fresh = await networkPromise;
    if (fresh) return fresh;
    return new Response('', { status: 503, statusText: 'Offline' });
  })());
});
