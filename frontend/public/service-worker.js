/* ProfiCMS PWA service worker.
 * Never cache authenticated API responses, CSRF tokens, or inbox data.
 * Public JSON snapshots and offline draft writes are handled by IndexedDB in the app.
 */
const CACHE_VERSION = "proficms-static-v2";
const OFFLINE_PAGE = "/offline.html";
const PRECACHE_FILES = [
  OFFLINE_PAGE,
  "/favicon.svg",
  "/favicon.ico",
  "/apple-touch-icon.png",
  "/proficms-logo-mark.png",
  "/proficms-logo-lockup.png",
  "/proficms-pwa-192.png",
  "/proficms-pwa-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    await Promise.all(PRECACHE_FILES.map(async (url) => {
      try {
        const response = await fetch(url, { cache: "reload" });
        if (response.ok) await cache.put(url, response);
      } catch {
        // A single optional asset must not prevent the worker from installing.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("proficms-") && key !== CACHE_VERSION).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Do not cache API traffic: this includes session checks, login, CSRF, writes and inbox data.
  if (url.pathname.startsWith("/backend/api/") || url.pathname === "/backend/api") return;

  const isNavigation = request.mode === "navigate";
  const isUpload = url.pathname.startsWith("/backend/uploads/");
  const isStatic = ["script", "style", "image", "font", "worker"].includes(request.destination)
    || url.pathname.startsWith("/assets/")
    || /\.(?:js|css|png|jpe?g|webp|gif|svg|ico|woff2?)$/i.test(url.pathname);

  if (isNavigation) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cacheKey = new Request(`${url.origin}${url.pathname}`);
      try {
        const response = await fetch(request);
        const contentType = response.headers.get("content-type") || "";
        let looksLikeChallenge = false;
        if (response.ok && contentType.includes("text/html")) {
          const preview = await response.clone().text();
          looksLikeChallenge = /\/aes\.js|__test=|This site requires Javascript to work/i.test(preview);
        }
        // InfinityFree may append a short verification query during a redirect.
        // Cache only the completed application HTML, never the verification page.
        if (response.ok && contentType.includes("text/html") && !looksLikeChallenge) {
          await cache.put(cacheKey, response.clone());
        }
        return response;
      } catch {
        const exact = await cache.match(cacheKey);
        if (exact) return exact;
        const appShell = await cache.match("/");
        if (appShell) return appShell;
        return (await cache.match(OFFLINE_PAGE)) || Response.error();
      }
    })());
    return;
  }

  if (isUpload || isStatic) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request);
      if (cached) return cached;

      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return cached || Response.error();
      }
    })());
  }
});
