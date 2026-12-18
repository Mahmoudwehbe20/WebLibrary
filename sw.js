const CACHE = "weblib-v38";
const SHELL = ["./","./home.js?v=1","./home.css?v=1","./console-picks.json","./console.css?v=3","./retro.js?version=26","./desktop-downloads.css?version=6","./desktop-downloads.js?version=18","./polish.css?version=16","./retro.css?version=16","./media-viewer.js?version=1","./media-viewer.css?version=1","./systems.json", "./manifest.webmanifest?version=6", "./extras.js?version=17", "./extras.css?version=5", "./wallpapers.js?version=5", "./charades.js?version=14", "./charades.css?version=8","./spectrum.js?version=10","./spectrum.css?version=10","./tournament.js?version=10","./tournament.css?version=10","./truth-dare-decks.js?version=14","./truth-dare.js?version=14","./truth-dare.css?version=14"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith("weblib-") && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.match("./")));
    return;
  }

  if (/\/(?:home\.(js|css)|console-picks\.json|console\.css|desktop-downloads\.(js|css)|polish\.css|media-viewer\.(?:js|css)|retro\.(js|css)|systems\.json|extras\.(js|css)|wallpapers\.js|(?:charades|spectrum|tournament|truth-dare(?:-decks)?)\.(js|css)|manifest\.webmanifest)$/.test(url.pathname)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }

  if (url.pathname.endsWith("/api/games") || /^\/retro\/(?:search|\d+)\.json$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          try { await cache.put(event.request, response.clone()); } catch {}
        }
        return response;
      } catch {
        return (await cache.match(event.request)) || new Response(null, { status: 503 });
      }
    })());
  }
});
