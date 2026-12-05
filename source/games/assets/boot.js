// Download once, report decoded bytes (also correct for gzip), then run in order.
(async () => {
  const loading = document.getElementById('game-loading');
  const progress = document.getElementById('game-loading-progress');
  const percent = document.getElementById('game-loading-percent');
  const message = document.getElementById('game-loading-message');
  const resources = JSON.parse(document.getElementById('game-resources').textContent);
  const cacheName = 'otter-games-20261205-local7';
  const versionKey = 'otter-games-last-ready-version';
  let lastVersion = null;
  try { lastVersion = localStorage.getItem(versionKey); } catch {}
  const previousCaches = typeof caches !== 'undefined' ? await caches.keys().catch(() => []) : [];
  const updating = lastVersion ? lastVersion !== cacheName : previousCaches.some(name => name.startsWith('otter-games-') && name !== cacheName);
  const cache = await (typeof caches !== 'undefined' ? caches.open(cacheName).catch(() => null) : null);
  let fromCache = true;
  const total = resources.reduce((sum, resource) => sum + resource.bytes, 0);
  const controller = new AbortController();
  let loaded = 0;
  const paint = (value, text) => {
    progress.value = value;
    percent.textContent = `${value}%`;
    message.textContent = text;
  };
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  async function download(resource) {
    const saved = cache && await cache.match(resource.src).catch(() => null);
    if (!saved) fromCache = false;
    const response = saved || await fetch(resource.src, {signal: controller.signal});
    if (!response.ok) throw new Error(`Failed to load ${resource.src}: ${response.status}`);
    const reader = response.body.getReader(), chunks = [];
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      paint(Math.min(90, Math.floor(loaded / total * 90)),
        updating ? `正在加载更新资源包 · ${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB` :
          fromCache ? '正在读取本地游戏资源…' : `下载游戏资源 ${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB`);
    }
    const blob = new Blob(chunks, {type: 'text/javascript'});
    if (!saved && cache) await cache.put(resource.src, new Response(blob, {headers:{'Content-Type':'text/javascript'}})).catch(() => {});
    return blob;
  }
  function execute(blob, resource) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      // Execute exactly the bytes shown in the progress bar, even if the worker
      // changes version during startup or storage is unavailable.
      const url = URL.createObjectURL(blob);
      script.src = url;
      script.onload = () => { URL.revokeObjectURL(url); script.remove(); resolve(); };
      script.onerror = () => { URL.revokeObjectURL(url); script.remove(); reject(new Error('Script execution failed')); };
      document.head.appendChild(script);
    });
  }
  try {
    paint(0, updating ? '正在加载更新资源包…' : '正在读取游戏资源…');
    const scripts = await Promise.all(resources.map(download));
    paint(90, updating ? '正在加载更新资源包，正在初始化游戏…' : '资源已下载，正在初始化游戏…');
    await nextFrame();
    await execute(scripts[0], resources[0]);
    await window.__bcardsReady;
    if (!window.__bcards) throw new Error('Game script did not initialize');
    paint(95, updating ? '更新资源包已就绪，正在准备游戏界面…' : '正在准备游戏界面…');
    await nextFrame();
    for (let i=1;i<scripts.length;i++) await execute(scripts[i], resources[i]);
    if (!window.__bcardsModsReady) throw new Error('Game controls did not initialize');
    await window.__bcardsModsReady;
    try { localStorage.setItem(versionKey, cacheName); } catch {}
    paint(100, '加载完成');
    await nextFrame();
    loading.remove();
  } catch (error) {
    controller.abort();
    message.textContent = '游戏资源加载失败，请检查网络后重试。';
    document.getElementById('game-loading-retry').hidden = false;
    console.error('Game startup failed', error);
    return;
  }
  // The worker caches only /games/. Saves and card generation stay in this browser.
  const status = document.getElementById('gameCacheStatus');
  if ('serviceWorker' in navigator) {
    if (status) status.textContent = '正在准备离线资源…';
    let updateButton;
    navigator.serviceWorker.addEventListener('message', event => {
      const data = event.data;
      if (data?.type !== 'GAME_CACHE_STATUS') return;
      if (!data.complete) {
        if (status) status.textContent = '离线资源未下载完整，联网后会重试';
        return;
      }
      const updated = data.cache !== cacheName;
      if (status) status.textContent = updated ? '新版本已缓存，重新打开即可使用' : '已缓存 · 可离线游玩';
      if (updated && status && !updateButton) {
        updateButton = document.createElement('button');
        updateButton.type = 'button';
        updateButton.className = 'mod-btn';
        updateButton.textContent = '使用新版本';
        updateButton.addEventListener('click', () => location.reload());
        status.parentElement.appendChild(updateButton);
      }
    });
    let registration;
    const inspect = () => registration.active?.postMessage({type:'GET_GAME_CACHE_STATUS'});
    const watch = worker => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated') inspect();
        if (worker.state === 'redundant' && status) status.textContent = '离线更新未完成，联网后会重试';
      });
    };
    const connect = () => navigator.serviceWorker.register('/games/sw.js', {scope:'/games/', updateViaCache:'none'})
      .then(next => {
        if (registration !== next) {
          registration = next;
          registration.addEventListener('updatefound', () => {
            if (registration.active && status) status.textContent = '正在加载更新资源包…';
            watch(registration.installing);
          });
        }
        watch(registration.installing || registration.waiting);
        inspect();
      }).catch(() => { if (status) status.textContent = '离线缓存未就绪，联网后会重试'; });
    // A failed first installation can remove the registration entirely, so
    // reconnect must register again instead of only updating the old handle.
    window.addEventListener('online', connect);
    connect();
  } else if (status) status.textContent = '当前浏览器不支持离线缓存';

  // Font downloads stay outside the critical path, as before.
  setTimeout(() => {
    const fonts = document.createElement('link');
    fonts.rel = 'stylesheet';
    fonts.href = '/games/assets/fonts.css?v=20261205-local7';
    fonts.onload = () => Promise.all([
      document.fonts.load('400 16px Archive', '人类档案馆'),
      document.fonts.load('750 16px Archive', '1000亿分之一')
    ]).then(() => document.dispatchEvent(new Event('archivefontsready')))
      .catch(() => {});
    document.head.appendChild(fonts);
  }, 1500);
})();
