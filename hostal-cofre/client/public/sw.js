const CACHE_NAME = 'coffee-th-v3'

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter(
            (key) =>
              key !== CACHE_NAME &&
              (key.startsWith('coffee-th-') || key.startsWith('hostal-cofee-')),
          )
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/')
  )
    return

  event.respondWith(
    (async () => {
      // Never read another application's cache, even if the origin was reused.
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(request)
      const documentRequest = request.mode === 'navigate' || url.pathname === '/manifest.json'
      if (cached && !documentRequest) return cached
      try {
        const response = await fetch(request)
        if (response.ok && response.type !== 'opaque') await cache.put(request, response.clone())
        return response
      } catch {
        return cached || Response.error()
      }
    })(),
  )
})
