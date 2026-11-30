
const CACHE_NAME = "global-learning-hub-v2";

const APP_FILES = [
  "./",
  "./index.html",
  "./offline.html",
  "./manifest.json",
  "./glh-icon.png"
];

// Install service worker and cache essential files
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// Activate new service worker and remove old cache
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Network-first strategy with offline fallback
self.addEventListener("fetch", event => {

  if (event.request.method !== "GET") return;

  const requestURL = new URL(event.request.url);

  // Handle only files from this website
  if (requestURL.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {

        if (response && response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, copy);
          });
        }

        return response;
      })

      .catch(async () => {

        const cached = await caches.match(event.request);

        if (cached) {
          return cached;
        }

        // Show offline page for unavailable navigation requests
        if (event.request.mode === "navigate") {
          return caches.match("./offline.html");
        }

        return new Response("", {
          status: 503,
          statusText: "Offline"
        });
      })
  );
});
