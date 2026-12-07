const CACHE = "ogretmen-ajandasi-v42";
const PRECACHE = [
  "/",
  "/styles.css",
  "/css/tabler-app.css",
  "/app.js",
  "/logo.svg",
  "/icons.svg",
  "/manifest.webmanifest",
  "/brand/mebajanda-logo-horizontal-color.svg",
  "/brand/mebajanda-favicon.svg",
  "/brand/mebajanda-symbol-color.svg",
  "/brand/mebajanda-symbol-white.svg",
  "/brand/mebajanda-logo-horizontal-color.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate" || url.pathname.endsWith(".js") || url.pathname.endsWith(".css") || url.pathname === "/icons.svg") {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok) await cache.put(request.mode === "navigate" ? "/" : request, response.clone());
    return response;
  } catch (error) {
    const cached = await caches.match(request.mode === "navigate" ? "/" : request);
    if (cached) return cached;
    return new Response("Çevrimdışısınız. Bağlantı gelince Öğretmen Ajandası yeniden açılır.", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    return new Response("", { status: 504 });
  }
}
