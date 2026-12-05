// Download once, report decoded bytes (also correct for gzip), then run in order.
(async () => {
  const loading = document.getElementById('game-loading');
  const progress = document.getElementById('game-loading-progress');
  const percent = document.getElementById('game-loading-percent');
  const message = document.getElementById('game-loading-message');
  const resources = JSON.parse(document.getElementById('game-resources').textContent);
  const cacheName = 'otter-games-20261205-local3';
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
    const saved = cache && await cache.match(resource.src);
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
        fromCache ? '正在读取本地游戏资源…' : `下载游戏资源 ${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB`);
    }
    const blob = new Blob(chunks, {type: 'text/javascript'});
    if (!saved && cache) await cache.put(resource.src, new Response(blob, {headers:{'Content-Type':'text/javascript'}})).catch(() => {});
    return blob;
  }
  function execute(blob, resource) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const url = navigator.serviceWorker?.controller ? null : URL.createObjectURL(blob);
      script.src = url || resource.src;
      script.onload = () => { if (url) URL.revokeObjectURL(url); script.remove(); resolve(); };
      script.onerror = () => { if (url) URL.revokeObjectURL(url); script.remove(); reject(new Error('Script execution failed')); };
      document.head.appendChild(script);
    });
  }
  try {
    paint(0, '正在读取游戏资源…');
    const scripts = await Promise.all(resources.map(download));
    paint(90, '资源已下载，正在初始化游戏…');
    await nextFrame();
    await execute(scripts[0], resources[0]);
    await window.__bcardsReady;
    if (!window.__bcards) throw new Error('Game script did not initialize');
    paint(95, '正在准备游戏界面…');
    await nextFrame();
    for (let i=1;i<scripts.length;i++) await execute(scripts[i], resources[i]);
    if (!window.__bcardsModsReady) throw new Error('Game controls did not initialize');
    await window.__bcardsModsReady;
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
    navigator.serviceWorker.register('/games/sw.js', {scope:'/games/', updateViaCache:'none'})
      .then(async registration => {
        const ready = () => { if (status) status.textContent = '已缓存 · 可离线游玩'; };
        if (registration.active) ready();
        const worker = registration.installing || registration.waiting;
        if (worker) worker.addEventListener('statechange', () => { if (worker.state === 'activated') ready(); });
        await navigator.serviceWorker.ready;ready();
      }).catch(() => { if (status) status.textContent = '当前浏览器未启用离线缓存'; });
  } else if (status) status.textContent = '当前浏览器不支持离线缓存';

  // Font downloads stay outside the critical path, as before.
  setTimeout(() => {
    const fonts = document.createElement('link');
    fonts.rel = 'stylesheet';
    fonts.href = '/games/assets/fonts.css?v=20261205-local3';
    fonts.onload = () => Promise.all([
      document.fonts.load('400 16px Archive', '人类档案馆'),
      document.fonts.load('750 16px Archive', '1000亿分之一')
    ]).then(() => document.dispatchEvent(new Event('archivefontsready')))
      .catch(() => {});
    document.head.appendChild(fonts);
  }, 1500);
})();
