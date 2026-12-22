const CACHE_NAME = "likhio-web-shell-v1";
const CORE_ROUTES = ["/offline", "/workspace", "/board/new", "/manifest.webmanifest", "/icon.svg"];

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
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("likhio-web-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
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

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request));
  } else if (url.pathname === "/icon.svg" || url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") ||
             url.pathname.startsWith("/mediapipe/") || url.pathname.startsWith("/models/")) {
    event.respondWith(cacheFirst(request));
  }
});
