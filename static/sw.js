// Trackosh Service Worker (lightweight, network-first so updates always show fast)
const TZ_CACHE = "trackosh-shell-v3";
const TZ_SHELL = ["/", "/static/logo.png?v=2", "/static/manifest.json?v=2"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(TZ_CACHE).then((cache) => cache.addAll(TZ_SHELL).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== TZ_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Always bypass cache for live API, bill PDF links, and cross-origin requests
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/bill")) {
    return;
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(TZ_CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
