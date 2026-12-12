/* PARAMIS LMS Service Worker — safe caching strategy.
 * Caches ONLY static assets, the app shell, and public resources.
 * NEVER caches: /api/* (auth, private tenant data), /app/* (personalized),
 * /classroom/* (BBB signed join URLs), /platform/* (admin), or auth responses.
 * On logout / tenant switch the client unregisters nothing but the cache
 * contains no private data, so no leakage is possible.
 */
const CACHE_NAME = "paramis-static-v1";
const OFFLINE_URL = "/offline";

const STATIC_ASSETS = [
  "/",
  "/login",
  "/register",
  "/status",
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/images/hero-lms.png",
  "/images/course-ai.jpg",
  "/images/course-web.jpg",
  "/images/course-business.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Never intercept API, private app shells, classroom, or platform routes.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/app/") ||
    url.pathname.startsWith("/classroom/") ||
    url.pathname.startsWith("/platform/") ||
    url.pathname.startsWith("/forgot-password") ||
    url.pathname.startsWith("/reset-password")
  ) {
    return;
  }

  // Network-first for navigations with offline fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          return res;
        })
        .catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // Cache-first for static assets (same-origin images, fonts, scripts).
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname.startsWith("/images/"))
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            return res;
          })
      )
    );
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
