const CACHE_NAME = 'dgp-media-v3'

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith('dgp-media-') && name !== CACHE_NAME).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)

  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return
  if (url.pathname.startsWith('/api/')) return
  // Never cache Vite's development modules or optimizer output. Their URLs
  // are mutable between server runs and stale React copies break hook context.
  if (url.pathname.startsWith('/node_modules/') || url.pathname.startsWith('/@vite/') || url.pathname.startsWith('/src/') || url.searchParams.has('v')) return

  const isMedia = request.destination === 'image' || request.destination === 'video' || request.destination === 'font'
  const isBuildAsset = url.pathname.startsWith('/assets/') && /\.(?:js|css)$/i.test(url.pathname)
  if (!isMedia && !isBuildAsset) return

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    const cached = await cache.match(request)
    if (cached) return cached

    try {
      const response = await fetch(request)
      const contentType = response.headers.get('content-type') || ''
      const isValidMedia = request.destination === 'image'
        ? contentType.startsWith('image/')
        : request.destination === 'video'
          ? contentType.startsWith('video/')
          : request.destination === 'font'
            ? /font|woff|ttf|otf/i.test(contentType)
            : true

      if (response.ok && response.type === 'basic' && isValidMedia) {
        await cache.put(request, response.clone())
      }
      return response
    } catch (error) {
      if (isMedia) {
        const fallback = await cache.match(request, { ignoreSearch: true })
        if (fallback) return fallback
      }
      throw error
    }
  })())
})
