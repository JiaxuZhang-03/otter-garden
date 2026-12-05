'use strict';

const fs = require('node:fs');
const path = require('node:path');

const output = path.join(__dirname, '..', 'public', 'sw.js');
const retirementWorker = `'use strict';

// OTTER_GARDEN_SW_RETIRED
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => !key.startsWith('otter-games-')).map(key => caches.delete(key)));
    await self.registration.unregister();

    const windows = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });
    for (const windowClient of windows) {
      if (!new URL(windowClient.url).pathname.startsWith('/games/')) windowClient.navigate(windowClient.url);
    }
  })());
});

self.addEventListener('fetch', event => {
  event.respondWith(fetch(event.request));
});
`;

fs.writeFileSync(output, retirementWorker);
console.log('Replaced the generated Service Worker with the cache-retirement worker.');
