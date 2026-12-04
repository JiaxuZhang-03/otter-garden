// Keep the loading state until the game and its controls are ready.
Promise.all([window.__bcardsReady, window.__bcardsModsReady]).then(() => {
  if (!window.__bcards) throw new Error('Game script did not load');
  document.getElementById('game-loading').remove();
  if (document.documentElement.classList.contains('mobile-game')) return;

  // System fonts make the first game screen usable immediately. Load the
  // original fonts after startup and repaint the canvas artwork when ready.
  setTimeout(() => {
    const fonts = document.createElement('link');
    fonts.rel = 'stylesheet';
    fonts.href = '/games/assets/fonts.css?v=20261204-claimall';
    fonts.onload = () => Promise.all([
      document.fonts.load('400 16px Archive', '人类档案馆'),
      document.fonts.load('750 16px Archive', '1000亿分之一')
    ]).then(() => document.dispatchEvent(new Event('archivefontsready')))
      .catch(() => {}); // The system font remains usable if a font download fails.
    document.head.appendChild(fonts);
  }, 1500);
}).catch(error => {
  document.getElementById('game-loading-message').textContent = '游戏资源加载失败，请重试。';
  document.getElementById('game-loading-retry').hidden = false;
  console.error('Game startup failed', error);
});
