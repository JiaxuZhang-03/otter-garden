// Only game resources belong to this cache; progress is kept separately in localStorage.
const CACHE = 'otter-games-20261205-local5';
const FILES = [
  "/games/",
  "/games/100b/",
  "/games/assets/styles.css?v=20261205-local5",
  "/games/assets/reference-mods.css?v=20261205-local5",
  "/games/assets/mods.css?v=20261205-local5",
  "/games/assets/mobile.css?v=20261205-local5",
  "/games/assets/boot.js?v=20261205-local5",
  "/games/assets/game.js?v=20261205-local5",
  "/games/assets/reference-mods.js?v=20261205-local5",
  "/games/assets/mods.js?v=20261205-local5",
  "/games/assets/fonts.css?v=20261205-local5",
  "/games/assets/languages/ar.js?v=20261205-local5",
  "/games/assets/languages/de.js?v=20261205-local5",
  "/games/assets/languages/en.js?v=20261205-local5",
  "/games/assets/languages/es.js?v=20261205-local5",
  "/games/assets/languages/fr.js?v=20261205-local5",
  "/games/assets/languages/hi.js?v=20261205-local5",
  "/games/assets/languages/id.js?v=20261205-local5",
  "/games/assets/languages/it.js?v=20261205-local5",
  "/games/assets/languages/ja.js?v=20261205-local5",
  "/games/assets/languages/ko.js?v=20261205-local5",
  "/games/assets/languages/pt.js?v=20261205-local5",
  "/games/assets/languages/ru.js?v=20261205-local5",
  "/games/assets/languages/th.js?v=20261205-local5",
  "/games/assets/languages/tr.js?v=20261205-local5",
  "/games/assets/languages/vi.js?v=20261205-local5",
  "/games/assets/fonts/archive-400.woff",
  "/games/assets/fonts/archive-750.woff"
];
let preparing;
function prepareCache() {
  if (preparing) return preparing;
  preparing = (async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async url => {
      if (await cache.match(url)) return;
      const entry = url === '/games/' || url === '/games/100b/';
      // Entry URLs have no version in normal navigation. Bypass a CDN's older
      // document and refuse to publish an entry from a different deployment.
      const response = await fetch(entry ? url+'?v='+CACHE.slice('otter-games-'.length) : url, {cache:'reload'});
      if (!response.ok) throw new Error('Offline resource unavailable: '+url);
      if (entry && !(await response.clone().text()).includes(FILES.find(file => file.includes('/boot.js?')))) {
        throw new Error('Game entry version is not ready: '+url);
      }
      await cache.put(url,response);
    }));
  })().finally(() => { preparing = null; });
  return preparing;
}
async function cleanUnusedVersions() {
  // A tab can still need its version's lazy locales/fonts after an upgrade.
  // Reclaim old versions only when no loaded game tab is using them.
  const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
  if (windows.some(client => new URL(client.url).pathname.startsWith('/games/'))) return;
  const names = await caches.keys();
  // CacheStorage lists caches in creation order. Never remove a newer cache
  // that another worker is still installing.
  const currentIndex = names.indexOf(CACHE);
  if (currentIndex < 0) return;
  await Promise.all(names.slice(0,currentIndex).filter(name => name.startsWith('otter-games-')).map(name => caches.delete(name)));
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await prepareCache();
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await cleanUnusedVersions();
    await self.clients.claim();
    for (const client of await self.clients.matchAll({type:'window'})) {
      client.postMessage({type:'GAME_CACHE_STATUS',cache:CACHE,complete:true});
    }
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type !== 'GET_GAME_CACHE_STATUS') return;
  event.waitUntil(prepareCache().then(() => {
    event.source?.postMessage({type:'GAME_CACHE_STATUS',cache:CACHE,complete:true});
  }, () => {
    event.source?.postMessage({type:'GAME_CACHE_STATUS',cache:CACHE,complete:false});
  }));
});
self.addEventListener('fetch', event => {
  const request=event.request, url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith('/games/'))return;
  event.respondWith((async () => {
    const cache=await caches.open(CACHE).catch(()=>null);
    const navigation=request.mode==='navigate';
    if(navigation)event.waitUntil(cleanUnusedVersions().catch(()=>{}));
    const key=navigation?(url.pathname.startsWith('/games/100b')?'/games/100b/':'/games/'):request;
    const cached=cache&&await cache.match(key).catch(()=>null);
    if(cached)return cached;
    if(!navigation){
      // Earlier releases used a different version for their language files.
      // Match the exact request, rather than guessing its cache from ?v=.
      const names=await caches.keys().catch(()=>[]);
      for(const oldName of names.reverse().filter(name=>name.startsWith('otter-games-')&&name!==CACHE)){
        const old=await caches.open(oldName).then(cache=>cache.match(request)).catch(()=>null);
        if(old)return old;
      }
    }
    const response=await fetch(request);
    const path=typeof key==='string'?key:url.pathname+url.search;
    if(response.ok&&cache&&FILES.includes(path))await cache.put(key,response.clone()).catch(()=>{});
    return response;
  })());
});
