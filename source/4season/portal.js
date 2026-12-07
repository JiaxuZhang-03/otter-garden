(() => {
  const frame = document.querySelector('#game');
  const connection = document.querySelector('#connection');
  const message = document.querySelector('#connection-message');
  const retry = document.querySelector('#retry');
  let origin, timer;
  async function connect() {
    clearTimeout(timer); frame.hidden = true; connection.hidden = false; retry.hidden = true;
    message.textContent = '正在连接花园游戏服务器…';
    try {
      const response = await fetch('/4season/server.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('入口配置暂不可用');
      const config = await response.json();
      const url = new URL(config.url);
      if (url.protocol !== 'https:') throw new Error('游戏服务尚未上线');
      origin = url.origin; frame.src = url.href;
      timer = setTimeout(() => {
        message.textContent = '游戏服务器暂未连接。服务器电脑需保持开机联网，请稍后重试。';
        retry.hidden = false;
      }, 20000);
    } catch (e) { message.textContent = e.message; retry.hidden = false; }
  }
  addEventListener('message', event => {
    if (event.origin !== origin || event.source !== frame.contentWindow || event.data?.type !== 'SEASON_FOUR_READY') return;
    clearTimeout(timer); connection.hidden = true; frame.hidden = false;
  });
  retry.onclick = connect;
  connect();
})();
