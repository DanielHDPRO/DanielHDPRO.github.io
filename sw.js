const CACHE_NAME = "prestahd-pro-web-v85.24-iosfix2";
const CORE_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept the standalone /descargar landing page or its static assets (avoids 301 redirect ERR_FAILED)
  if (
    url.pathname === "/descargar" ||
    url.pathname.startsWith("/descargar/") ||
    url.pathname === "/descargar.html" ||
    url.pathname.startsWith("/landing/")
  ) {
    return;
  }

  // Network-first (bypassing HTTP cache on HTML navigations) so viewport/app updates arrive immediately on iPhone Safari
  const networkFetch = req.mode === "navigate"
    ? fetch(req.url, { cache: "no-store", redirect: "follow" })
    : fetch(req);

  event.respondWith(
    networkFetch
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        // Prevent browsers from rejecting redirected responses on navigate requests with net::ERR_FAILED
        if (res && res.redirected && req.mode === "navigate") {
          return new Response(res.body, {
            status: res.status,
            statusText: res.statusText,
            headers: res.headers,
          });
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || caches.match("/index.html"))
      )
  );
});
