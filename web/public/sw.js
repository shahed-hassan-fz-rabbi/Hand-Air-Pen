const CACHE_PREFIX = "likhio-web-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v2`;
const CORE_ROUTES = ["/offline", "/workspace", "/board/new", "/manifest.webmanifest", "/icon.svg"];
const REQUIRED_LOCAL_ASSETS = [
  "/models/hand_landmarker.task",
  "/mediapipe/wasm/vision_wasm_internal.js",
  "/mediapipe/wasm/vision_wasm_internal.wasm",
  "/mediapipe/wasm/vision_wasm_module_internal.js",
  "/mediapipe/wasm/vision_wasm_module_internal.wasm",
];

async function cacheAsset(cache, rawUrl) {
  try {
    const assetUrl = new URL(rawUrl, self.location.origin);
    if (assetUrl.origin !== self.location.origin) return;
    if (assetUrl.pathname !== "/icon.svg" &&
        !assetUrl.pathname.startsWith("/_next/static/") &&
        !assetUrl.pathname.startsWith("/fonts/") &&
        !assetUrl.pathname.startsWith("/mediapipe/") &&
        !assetUrl.pathname.startsWith("/models/")) return;
    const response = await fetch(assetUrl.href, { cache: "reload" });
    if (!response.ok) return;
    await cache.put(assetUrl.href, response.clone());
    if (response.headers.get("content-type")?.includes("text/css")) {
      const css = await response.text();
      const dependencies = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((match) => match[1]);
      await Promise.all(dependencies.map((url) => cacheAsset(cache, new URL(url, assetUrl).href)));
    }
  } catch {
    // An optional asset (for example, an unused model) must not block install.
  }
}

async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);
  for (const path of CORE_ROUTES) {
    try {
      const response = await fetch(path, { cache: "reload" });
      if (!response.ok) continue;
      try { await cache.put(new URL(path, self.location.origin).href, response.clone()); } catch { /* Keep online navigation usable if storage is full. */ }
      const html = await response.text();
      const assets = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map((match) => match[1]);
      await Promise.all(assets.map((url) => cacheAsset(cache, url)));
    } catch {
      // Installation can finish with the resources that did load; navigation falls back to /offline.
    }
  }
  await Promise.all(REQUIRED_LOCAL_ASSETS.map((path) => cacheAsset(cache, path)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    try { await cache.put(request, response.clone()); } catch { /* A full cache must not break the asset request. */ }
  }
  return response;
}

async function navigate(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    const path = new URL(request.url).pathname;
    if (response.ok && (path === "/" || path === "/workspace" || path === "/offline" || path === "/board/new" || path.startsWith("/board/"))) {
      try { await cache.put(request, response.clone()); } catch { /* Keep this navigation online even if the cache is full. */ }
    }
    return response;
  } catch {
    const cached = await cache.match(request) || await cache.match(new URL("/workspace", self.location.origin).href) || await cache.match(new URL("/offline", self.location.origin).href);
    return cached || new Response("Likhio is offline. Reconnect once to cache the browser workspace.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

function isOfflineAppPath(path) {
  return path === "/workspace" || path === "/board/new" || /^\/board\/[a-z0-9-]+$/i.test(path);
}

async function appFlight(request) {
  const cache = await caches.open(CACHE_NAME);
  const url = new URL(request.url);
  const key = new Request(new URL(`${url.pathname}?__likhio_flight=1`, self.location.origin));
  try {
    const response = await fetch(request);
    if (response.ok) {
      const headers = new Headers(response.headers);
      headers.delete("vary");
      try {
        await cache.put(key, new Response(response.clone().body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        }));
      } catch { /* Keep online navigation usable if the cache is full. */ }
    }
    return response;
  } catch {
    return await cache.match(key) || new Response("The offline app route is not cached yet. Reopen this board once while online.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Likhio-Offline-Miss": "1" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request));
  } else if ((request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) && isOfflineAppPath(url.pathname)) {
    event.respondWith(appFlight(request));
  } else if (url.pathname === "/icon.svg" || url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") ||
             url.pathname.startsWith("/mediapipe/") || url.pathname.startsWith("/models/")) {
    event.respondWith(cacheFirst(request));
  }
});
