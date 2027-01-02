// Keeps nothing of the app or your data: only one page that says the server cannot be reached.
const OFF = "offline.html";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open("off1").then(c => c.addAll([OFF]))); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match(OFF)));
});
