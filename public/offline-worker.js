/* Unic 0.6.3 migration: retires legacy offline schedule caches and service worker. */
'use strict';

self.addEventListener('install', function (event) {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      return key.indexOf('unic-shell-') === 0 ? caches.delete(key) : Promise.resolve(false);
    }));
    await self.registration.unregister();
    await self.clients.claim();
  })());
});
