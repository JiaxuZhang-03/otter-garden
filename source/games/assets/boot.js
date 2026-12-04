// Download once, report decoded bytes (also correct for gzip), then run in order.
(async () => {
  const loading = document.getElementById('game-loading');
  const progress = document.getElementById('game-loading-progress');
  const percent = document.getElementById('game-loading-percent');
  const message = document.getElementById('game-loading-message');
  const resources = JSON.parse(document.getElementById('game-resources').textContent);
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
    const response = await fetch(resource.src, {signal: controller.signal});
    if (!response.ok) throw new Error(`Failed to load ${resource.src}: ${response.status}`);
    const reader = response.body.getReader(), chunks = [];
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      paint(Math.min(90, Math.floor(loaded / total * 90)),
        `下载游戏资源 ${(loaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB`);
    }
    return new Blob(chunks, {type: 'text/javascript'});
  }
  function execute(blob) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script'), url = URL.createObjectURL(blob);
      script.src = url;
      script.onload = () => { URL.revokeObjectURL(url); script.remove(); resolve(); };
      script.onerror = () => { URL.revokeObjectURL(url); script.remove(); reject(new Error('Script execution failed')); };
      document.head.appendChild(script);
    });
  }
  try {
    paint(0, '正在下载游戏资源…');
    const scripts = await Promise.all(resources.map(download));
    paint(90, '资源已下载，正在初始化游戏…');
    await nextFrame();
    await execute(scripts[0]);
    await window.__bcardsReady;
    if (!window.__bcards) throw new Error('Game script did not initialize');
    paint(95, '正在准备游戏界面…');
    await nextFrame();
    await execute(scripts[1]);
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
  if (document.documentElement.classList.contains('mobile-game')) return;

  // Font downloads stay outside the critical path, as before.
  setTimeout(() => {
    const fonts = document.createElement('link');
    fonts.rel = 'stylesheet';
    fonts.href = '/games/assets/fonts.css?v=20261204-progress1';
    fonts.onload = () => Promise.all([
      document.fonts.load('400 16px Archive', '人类档案馆'),
      document.fonts.load('750 16px Archive', '1000亿分之一')
    ]).then(() => document.dispatchEvent(new Event('archivefontsready')))
      .catch(() => {});
    document.head.appendChild(fonts);
  }, 1500);
})();
