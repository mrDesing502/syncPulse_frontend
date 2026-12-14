// Service Worker de SyncPulse. Plantilla: el build (sw/plugin.ts) rellena la versión y la lista
// de precache y la emite como /sw.js. La app abre sin red desde la caché; /api y /health
// nunca se cachean (los datos viven en IndexedDB).
const VERSION = __VERSION__;
const PRECACHE = __PRECACHE__;
const CACHE = `syncpulse-${VERSION}`;
const NEVER_CACHE = [/^\/api(\/|$)/, /^\/health(\/|$)/];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("syncpulse-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Otro origen (p. ej. VITE_API_URL) o la API: directo a la red, sin caché.
  if (url.origin !== self.location.origin) return;
  if (NEVER_CACHE.some((re) => re.test(url.pathname))) return;

  if (req.mode === "navigate") {
    // SPA: cualquier ruta abre el index.html precacheado (cache-first para abrir sin red).
    event.respondWith(caches.match("/index.html").then((hit) => hit ?? fetch(req)));
    return;
  }
  event.respondWith(caches.match(req).then((hit) => hit ?? fetch(req)));
});
