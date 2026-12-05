// Only game resources belong to this cache; progress is kept separately in localStorage.
const CACHE = 'otter-games-20261205-local3';
const FILES = [
  "/games/",
  "/games/100b/",
  "/games/assets/styles.css?v=20261205-local3",
  "/games/assets/reference-mods.css?v=20261205-local3",
  "/games/assets/mods.css?v=20261205-local3",
  "/games/assets/mobile.css?v=20261205-local3",
  "/games/assets/boot.js?v=20261205-local3",
  "/games/assets/game.js?v=20261205-local3",
  "/games/assets/reference-mods.js?v=20261205-local3",
  "/games/assets/mods.js?v=20261205-local3",
  "/games/assets/fonts.css?v=20261205-local3",
  "/games/assets/languages/ar.js?v=20261205-local1",
  "/games/assets/languages/de.js?v=20261205-local1",
  "/games/assets/languages/en.js?v=20261205-local1",
  "/games/assets/languages/es.js?v=20261205-local1",
  "/games/assets/languages/fr.js?v=20261205-local1",
  "/games/assets/languages/hi.js?v=20261205-local1",
  "/games/assets/languages/id.js?v=20261205-local1",
  "/games/assets/languages/it.js?v=20261205-local1",
  "/games/assets/languages/ja.js?v=20261205-local1",
  "/games/assets/languages/ko.js?v=20261205-local1",
  "/games/assets/languages/pt.js?v=20261205-local1",
  "/games/assets/languages/ru.js?v=20261205-local1",
  "/games/assets/languages/th.js?v=20261205-local1",
  "/games/assets/languages/tr.js?v=20261205-local1",
  "/games/assets/languages/vi.js?v=20261205-local1",
  "/games/assets/fonts/archive-400.woff",
  "/games/assets/fonts/archive-750.woff"
];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async url => {
      if (await cache.match(url)) return;
      const response = await fetch(url, {cache:'reload'});
      if (!response.ok) throw new Error('Offline resource unavailable: '+url);
      await cache.put(url,response);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('otter-games-') && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request=event.request, url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith('/games/'))return;
  event.respondWith((async () => {
    const cache=await caches.open(CACHE);
    const navigation=request.mode==='navigate';
    const key=navigation?(url.pathname.startsWith('/games/100b')?'/games/100b/':'/games/'):request;
    const cached=await cache.match(key);
    if(cached)return cached;
    const response=await fetch(request);
    if(response.ok)await cache.put(key,response.clone());
    return response;
  })());
});
