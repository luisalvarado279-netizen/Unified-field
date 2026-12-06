/* Unified Field: service worker mínimo para que la página sea instalable como app (PWA).
   No guarda copias: siempre pide la versión nueva al servidor. */
self.addEventListener("install", function(e){ self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function(e){
  e.respondWith(fetch(e.request).catch(function(){ return caches.match(e.request); }));
});
