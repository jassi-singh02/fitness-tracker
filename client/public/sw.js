// The service worker: keeps a copy of the app's own files, so it still opens with no signal.
// It never touches API calls. Workouts always come from the server, so they can't be out of date.
const CACHE = 'app-v2'
// Pictures the screens use that aren't in /assets
const PICTURES = ['/supergraphic-corner.svg']

// On install, save the page and the script and style files it names
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const page = await fetch('/', { cache: 'no-cache' })
    if (!page.ok) throw new Error(`Couldn't save the app (status ${page.status})`)
    const html = await page.clone().text()
    const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1])
    await cache.addAll([...files, ...PICTURES])
    await cache.put('/', page)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return

  if (event.request.mode === 'navigate' && url.pathname === '/') event.respondWith(openPage(event.request))
  else if (url.pathname.startsWith('/assets/') || PICTURES.includes(url.pathname)) event.respondWith(getAsset(event.request))
})

// The page: newest version if there's a connection, the saved one if not
async function openPage(request) {
  const cache = await caches.open(CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) await cache.put('/', response.clone())
    return response
  } catch (error) {
    const saved = await cache.match('/')
    if (saved) return saved
    throw error
  }
}

// Files in /assets never change once built, so the saved copy is always right.
// If a picture changes, change the name in CACHE too.
async function getAsset(request) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}
