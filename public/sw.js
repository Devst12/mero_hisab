/* Hisab service worker: keeps the ledger shell available without a network. */
const VERSION = "hisab-v6";
const RSC_CACHE = `${VERSION}-rsc`;
const ROUTES = [
  "/",
  "/transactions",
  "/fitness",
  "/accounts",
  "/budgets",
  "/goals",
  "/reports",
  "/more",
  "/sync",
  "/settings",
];
const STATIC_FILES = [
  "/manifest.webmanifest",
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);

      // Cache each page and every hashed script/style/font it needs, so opening a
      // route that was never visited still hydrates with no signal.
      await Promise.allSettled([
        ...STATIC_FILES.map((url) => cache.add(new Request(url, { cache: "reload" }))),
        ...ROUTES.map((route) => precacheRoute(cache, route)),
      ]);

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("hisab-") && key !== VERSION && key !== RSC_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

const ASSET_PATTERN = /(?:src|href)="(\/_next\/static\/[^"]+)"/g;
const CSS_FONT_PATTERN = /url\((['"]?)([^)'"]+\.woff2?)\1\)/g;

async function precacheRoute(cache, route) {
  try {
    const response = await fetch(new Request(route, { cache: "reload" }));
    if (!response || !response.ok) return;
    const html = await response.clone().text();
    await cache.put(route, response);

    const assets = new Set();
    let match;
    while ((match = ASSET_PATTERN.exec(html)) !== null) assets.add(match[1]);

    await Promise.allSettled(
      [...assets].map(async (asset) => {
        const assetResponse = await fetch(new Request(asset, { cache: "reload" }));
        if (!assetResponse || !assetResponse.ok) return;
        if (asset.endsWith(".css")) {
          const css = await assetResponse.clone().text();
          const fonts = new Set();
          let cssMatch;
          // Font URLs inside the CSS are relative ("../media/…"), so resolve them
          // against the stylesheet's own URL before caching.
          while ((cssMatch = CSS_FONT_PATTERN.exec(css)) !== null) {
            fonts.add(new URL(cssMatch[2], new URL(asset, self.location.origin)).pathname);
          }
          await Promise.allSettled([...fonts].map((font) => cache.add(new Request(font, { cache: "reload" }))));
        }
        await cache.put(asset, assetResponse);
      }),
    );
  } catch {
    // A single failed route must never stop the rest of the shell from installing.
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request, { ignoreVary: true });
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  return cached || (await network) || new Response("Offline", { status: 503, statusText: "Offline" });
}

// React Server Component payloads live in their own cache so a flight payload can
// never be mistaken for a page when a navigation falls back to the cache.
async function networkFirstRsc(request) {
  const cache = await caches.open(RSC_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    return new Response("Offline", { status: 503, statusText: "Offline" });
  }
}

async function handleNavigation(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    // Exact path first: routes are precached as plain documents.
    let cached = await cache.match(new URL(request.url).pathname, { ignoreVary: true });
    if (!cached) {
      const fallback = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      if (fallback && (fallback.headers.get("content-type") || "").includes("text/html")) cached = fallback;
    }
    if (!cached) cached = await cache.match("/offline.html", { ignoreVary: true });
    return (
      cached ||
      new Response("You are offline. Open Hisab again when you have signal.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  // Client-side navigations fetch React Server Component payloads. Keep them
  // in the RSC cache so moving between tabs works with no signal.
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(networkFirstRsc(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});
