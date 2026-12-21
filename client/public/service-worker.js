const offlineCache = 'tarun-golf-offline-v1';
const offlinePage = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(offlineCache).then(cache =>
    cache.add(new Request(offlinePage, { cache: 'reload' }))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith('tarun-golf-offline-') && name !== offlineCache)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== self.location.origin || url.pathname !== '/') return;

  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(offlineCache);
    return (await cache.match(offlinePage)) ?? Response.error();
  }));
});
