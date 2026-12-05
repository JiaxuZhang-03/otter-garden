// Browser-only save management for the reference UI. No external service requests.
window.LocalSync={
  status:()=>({}),
  downloadBackup:()=>{
    const url=URL.createObjectURL(new Blob([window.__bcards.exportSave()],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='100bcards-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
  },
  importSave:raw=>window.__bcards.importSave(typeof raw==='string'?raw:JSON.stringify(raw)),
  resetSave:()=>window.__bcards.resetSave()
};
/**
 * 1000亿分之一 · 本地增强插件（严格遵守 DEVELOPMENT_PLAN.md 兼容红线）
 * - F1: 底部卡包栏滚轮横滚 + 鼠标拖拽 + 左右箭头 + 「全部卡包」网格选择
 * - F2: 「连开多包」按钮（5 / 10 / 全开 / 自定义）+ 按稀有度排序的结果总览弹窗
 * - P2-10: 替换「关于」404 死链为可视化「本地存档管理」面板（备份 / 导入 / 导出图鉴 / 重置）
 * - P2-11: 图鉴搜索（姓名/地区/职业/朝代/编号）与多维排序
 */
(() => {
  const api = window.GameAPI;
  if (!api) return;

  const sync = window.LocalSync || null;
  const byId = (id) => document.getElementById(id);

  // =========================================================
  // 0. 注册新增文案的多语言翻译（避免命中通用 /^(.+)包$/ 正则）
  // =========================================================
  const enWords = {
    '全部卡包': 'All packs',
    '连开多包': 'Multi-open',
    '连开': 'Multi-open',
    '连开 5 包': 'Open 5',
    '连开 10 包': 'Open 10',
    '全部开启': 'Open all',
    '确认连开': 'Open',
    '自定义包数': 'Custom count',
    '连开结果': 'Batch results',
    '开包结果': 'Pack results',
    '从官方站提取存档': 'Import from 100bcards.com',
    '反向写回官方站': 'Export back to 100bcards.com',
    '新卡': 'NEW',
    '本地存档': 'Local save',
    '下载存档备份': 'Backup save',
    '导入存档文件': 'Import file',
    '导出图鉴 JSON': 'Export JSON',
    '导出图鉴 CSV': 'Export CSV',
    '粘贴官网或本地存档 JSON 后点下方导入': 'Paste save JSON here to import',
    '导入粘贴内容': 'Import JSON',
    '重开新档': 'Reset save',
    '再次点击确认重开': 'Click again to reset',
    '打开存档文件夹': 'Open save folder',
    '绑定本地自动同步文件': 'Bind local file',
    '搜索姓名、地区、职业、朝代或编号': 'Search name, place, role, era or ID',
    '图鉴排序': 'Sort binder',
    '常用排序': 'Standard',
    '单项极值（从高到低）': 'Top Stats',
    '最新获得': 'Newest',
    '综合评分': 'Top score',
    '出生早到晚': 'Oldest era',
    '出生晚到早': 'Latest era',
    '寿命最长': 'Longest life',
    '寿命从长到短': 'Longest life',
    '体质': 'Constitution',
    '智力': 'Intellect',
    '幸福': 'Happiness',
    '名气': 'Fame',
    '相貌': 'Appearance',
    '运气': 'Luck',
    '体质从高到低': 'Constitution',
    '智力从高到低': 'Intellect',
    '幸福从高到低': 'Happiness',
    '名气从高到低': 'Fame',
    '相貌从高到低': 'Appearance',
    '运气从高到低': 'Luck',
    '默认顺序': 'Default order',
    '评分从高到低': 'Score: high to low',
    '历史名人': 'Historical',
    '统计': 'Stats',
    '仅历史名人': 'Historical only',
    '历史名人收集': 'Historical Figures',
    '稀有度分布': 'Rarity Breakdown',
    '卡库之最': 'Collection Champions',
    '评分王': 'Top Score',
    '长寿王': 'Longest Life',
    '智力王': 'Top Intellect',
    '体质王': 'Top Constitution',
    '幸运王': 'Top Luck',
    '无匹配卡片': 'No matching cards',
    '关闭': 'Close',
    '跳过': 'Skip',
    '返回结果': 'Back to results',
    '上一张': 'Prev',
    '下一张': 'Next',
    '一键全领': 'Claim all',
    '秒开': 'Open all',
    '宝箱收获': 'Chest rewards',
    '点卡片查看详情或分享': 'Tap a card for details or share',
  };
  const extraLocales = {
    en: enWords,
    ja: {
      ...enWords,
      '全部卡包': 'すべてのパック',
      '连开多包': '一括開封',
      '连开 5 包': '5パック開封',
      '连开 10 包': '10パック開封',
      '全部开启': 'すべて開封',
      '确认连开': '開封する',
      '连开结果': '一括開封の結果',
      '新卡': 'NEW',
      '本地存档': 'ローカル保存',
      '下载存档备份': 'バックアップ保存',
      '导入存档文件': 'ファイル読込',
      '导出图鉴 JSON': '図鑑JSON出力',
      '导出图鉴 CSV': '図鑑CSV出力',
      '导入粘贴内容': 'JSONを取込',
      '重开新档': 'データ初期化',
      '关闭': '閉じる',
      '跳过': 'スキップ',
      '点卡片查看详情或分享': 'カードをタップして詳細やシェアを表示',
      '最新获得': '獲得順',
      '综合评分': '総合スコア',
      '寿命最长': '最長寿',
      '历史名人': '歴史人物',
      '统计': '統計',
    },
    ko: {
      ...enWords,
      '全部卡包': '전체 팩',
      '连开多包': '일괄 개봉',
      '连开 5 包': '5팩 개봉',
      '连开 10 包': '10팩 개봉',
      '全部开启': '모두 개봉',
      '确认连开': '개봉',
      '连开结果': '일괄 개봉 결과',
      '本地存档': '로컬 저장',
      '关闭': '닫기',
      '跳过': '건너뛰기',
      '历史名人': '역사 인물',
      '统计': '통계',
    },
  };
  // 为其余外语注入精确短语，防止命中通用「(.+)包」正则产生中英混译
  for (const [code] of api.LANGS) {
    if (code === 'zh' || code === 'zh-Hant' || extraLocales[code]) continue;
    extraLocales[code] = { '连开多包': 'Multi-open', '全部卡包': 'All packs', '连开 5 包': 'Open 5', '连开 10 包': 'Open 10', '跳过': 'Skip' };
  }
  api.addTranslations(extraLocales);

  // =========================================================
  // 1. F1: 底部卡包栏（滚轮横滚 + 鼠标拖拽 + 左右箭头 + 全部卡包）
  // =========================================================
  const trayWrap = byId('trayWrap');
  const tray = byId('tray');
  const trayShell = trayWrap?.querySelector('.tray-shell');

  let prevBtn = null;
  let nextBtn = null;
  let allPacksBtn = null;
  let trayCtrlRaf = 0;

  function scheduleTrayControls() {
    if (trayCtrlRaf) return;
    trayCtrlRaf = requestAnimationFrame(() => {
      trayCtrlRaf = 0;
      updateTrayControls();
    });
  }

  function updateTrayControls() {
    if (!tray || !prevBtn || !nextBtn || !allPacksBtn) return;
    const owned = api.ownedPacks();
    const hasOverflow = tray.scrollWidth > tray.clientWidth + 4;
    prevBtn.hidden = !hasOverflow;
    nextBtn.hidden = !hasOverflow;
    if (hasOverflow) {
      prevBtn.disabled = tray.scrollLeft <= 2;
      nextBtn.disabled = tray.scrollLeft + tray.clientWidth >= tray.scrollWidth - 2;
    }
    allPacksBtn.hidden = owned.length < 2;
    const countEl = allPacksBtn.querySelector('small');
    if (countEl) countEl.textContent = `×${owned.length}`;
  }

  function openAllPacksDialog() {
    const owned = api.ownedPacks();
    const save = api.getSave();
    const current = save.currentPack;
    const itemsHtml = owned.map((key) => {
      const kind = api.packKind(key);
      const cards = api.packCards(key);
      const count = api.shownCount(key);
      const active = key === current;
      return `<button type="button" class="mod-pack-item${active ? ' active' : ''}" data-mod-select-pack="${api.safe(key)}">
        <div class="mod-pack-item-top">
          <span class="mod-pack-item-name">${api.safe(kind.name)}</span>
          <span class="mod-pack-item-count">×${count}</span>
        </div>
        <span class="mod-pack-item-meta">${cards}张/包${active ? ' · 当前' : ''}</span>
      </button>`;
    }).join('');
    api.openDialog('全部卡包', `<div class="mod-pack-grid">${itemsHtml}</div>`);
  }

  if (trayWrap && tray && trayShell) {
    prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'mod-tray-nav';
    prevBtn.id = 'modTrayPrev';
    prevBtn.setAttribute('aria-label', '向左滚动卡包');
    prevBtn.textContent = '‹';
    prevBtn.hidden = true;

    nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'mod-tray-nav';
    nextBtn.id = 'modTrayNext';
    nextBtn.setAttribute('aria-label', '向右滚动卡包');
    nextBtn.textContent = '›';
    nextBtn.hidden = true;

    allPacksBtn = document.createElement('button');
    allPacksBtn.type = 'button';
    allPacksBtn.className = 'mod-all-packs-btn';
    allPacksBtn.id = 'modAllPacksBtn';
    allPacksBtn.innerHTML = '<span>全部</span><small></small>';
    allPacksBtn.hidden = true;

    trayWrap.insertBefore(prevBtn, trayShell);
    trayWrap.appendChild(nextBtn);
    trayWrap.appendChild(allPacksBtn);

    prevBtn.addEventListener('click', () => {
      tray.scrollBy({ left: -Math.max(160, tray.clientWidth * 0.7), behavior: 'smooth' });
    });
    nextBtn.addEventListener('click', () => {
      tray.scrollBy({ left: Math.max(160, tray.clientWidth * 0.7), behavior: 'smooth' });
    });
    allPacksBtn.addEventListener('click', () => {
      api.sfx('nav');
      openAllPacksDialog();
    });

    // 鼠标滚轮直接横向滚动
    tray.addEventListener('wheel', (e) => {
      if (tray.scrollWidth <= tray.clientWidth + 2) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta !== 0) {
        e.preventDefault();
        tray.scrollLeft += delta;
        updateTrayControls();
      }
    }, { passive: false });

    // 鼠标左键按住拖拽滑动（位移超过 6px 拦截误点击）
    let dragging = false;
    let dragged = false;
    let startX = 0;
    let startScroll = 0;

    tray.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (tray.scrollWidth <= tray.clientWidth + 2) return;
      dragging = true;
      dragged = false;
      startX = e.clientX;
      startScroll = tray.scrollLeft;
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (!dragged && Math.abs(dx) > 6) {
        dragged = true;
        tray.classList.add('mod-dragging');
      }
      if (dragged) {
        tray.scrollLeft = startScroll - dx;
        updateTrayControls();
      }
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      tray.classList.remove('mod-dragging');
      if (dragged) {
        setTimeout(() => { dragged = false; }, 60);
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    tray.addEventListener('click', (e) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    tray.addEventListener('scroll', scheduleTrayControls, { passive: true });

    // 暂停滚出视口的卡包 mini-sway 动画，避免 20+ 卡包导致合成器掉帧
    const trayVisibilityObserver = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => {
          for (const entry of entries) {
            entry.target.classList.toggle('mod-offscreen', !entry.isIntersecting);
          }
        }, { root: tray, rootMargin: '40px' })
      : null;

    const observeTrayChildren = () => {
      if (!trayVisibilityObserver) return;
      for (const child of tray.children) trayVisibilityObserver.observe(child);
    };
    observeTrayChildren();

    new MutationObserver(() => {
      observeTrayChildren();
      scheduleTrayControls();
    }).observe(tray, { childList: true });
    window.addEventListener('resize', scheduleTrayControls);
  }

  // =========================================================
  // 2. F2: 连开多包按钮 + 原版撕包/翻卡动画 + 左上角跳过按钮 + 结果总览
  // =========================================================
  const stage = byId('stage');
  let multiOpenBtn = null;
  let skipRevealBtn = null;
  let lastBatchCards = [];
  let lastBatchDisplayIndices = [];
  let activeBatchResult = null;
  let activeSinglePackResult = null;
  let singleCeremonyActive = false;
  let batchPreviewState = null;

  // 档位 A: 结果总览单卡详情切换条（上一张 / 计数 / 下一张）+ 左右滑动切卡
  let batchNavEl = null;
  let batchPrevBtn = null;
  let batchNextBtn = null;
  let batchPosEl = null;
  const resultViewEl = byId('resultView');
  const shareRowEl = byId('shareRow');
  if (resultViewEl && shareRowEl) {
    batchNavEl = document.createElement('div');
    batchNavEl.className = 'mod-batch-nav';
    batchNavEl.id = 'modBatchNav';
    batchNavEl.hidden = true;
    batchNavEl.innerHTML = `
      <button type="button" class="mod-btn mod-batch-nav-btn" id="modBatchPrevBtn">‹ 上一张</button>
      <span class="mod-batch-nav-pos" id="modBatchNavPos">1 / 1</span>
      <button type="button" class="mod-btn mod-batch-nav-btn" id="modBatchNextBtn">下一张 ›</button>
    `;
    shareRowEl.insertAdjacentElement('beforebegin', batchNavEl);
    batchPrevBtn = byId('modBatchPrevBtn');
    batchNextBtn = byId('modBatchNextBtn');
    batchPosEl = byId('modBatchNavPos');

    batchPrevBtn.addEventListener('click', () => {
      if (!batchPreviewState || batchPreviewState.pos <= 0) return;
      api.sfx('flip');
      openBatchPreviewAt(batchPreviewState.pos - 1);
    });
    batchNextBtn.addEventListener('click', () => {
      if (!batchPreviewState || batchPreviewState.pos >= batchPreviewState.displayIndices.length - 1) return;
      api.sfx('flip');
      openBatchPreviewAt(batchPreviewState.pos + 1);
    });

    // 移动端/触控板在结果详情页左右滑动切换上一张 / 下一张
    let previewSwipe = null;
    resultViewEl.addEventListener('pointerdown', (e) => {
      if (!batchPreviewState || !e.isPrimary || e.button !== 0 || byId('dialog')?.open) return;
      if (e.target.closest('button, a, input, textarea')) return;
      previewSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }, { passive: true });
    window.addEventListener('pointerup', (e) => {
      if (!previewSwipe || previewSwipe.id !== e.pointerId) return;
      const dx = e.clientX - previewSwipe.x;
      const dy = e.clientY - previewSwipe.y;
      previewSwipe = null;
      if (!batchPreviewState || api.getScreen() !== 'result' || byId('dialog')?.open) return;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0 && batchPreviewState.pos < batchPreviewState.displayIndices.length - 1) {
          api.sfx('flip');
          openBatchPreviewAt(batchPreviewState.pos + 1);
        } else if (dx > 0 && batchPreviewState.pos > 0) {
          api.sfx('flip');
          openBatchPreviewAt(batchPreviewState.pos - 1);
        }
      }
    }, { passive: true });
    window.addEventListener('pointercancel', () => { previewSwipe = null; }, { passive: true });
  }

  function updateBatchNavUI() {
    if (!batchNavEl) return;
    const active = !!(batchPreviewState && api.getScreen() === 'result' && batchPreviewState.displayIndices.length > 1);
    batchNavEl.hidden = !active;
    if (!active) return;
    const total = batchPreviewState.displayIndices.length;
    const pos = batchPreviewState.pos;
    if (batchPosEl) batchPosEl.textContent = `${pos + 1} / ${total}`;
    if (batchPrevBtn) {
      batchPrevBtn.disabled = pos <= 0;
      batchPrevBtn.textContent = `‹ ${api.tr('上一张')}`;
    }
    if (batchNextBtn) {
      batchNextBtn.disabled = pos >= total - 1;
      batchNextBtn.textContent = `${api.tr('下一张')} ›`;
    }
  }

  function openBatchPreviewAt(pos) {
    if (!batchPreviewState) return;
    const total = batchPreviewState.displayIndices.length;
    if (!total) return;
    const clamped = Math.min(Math.max(0, pos), total - 1);
    batchPreviewState.pos = clamped;
    const cardIdx = batchPreviewState.displayIndices[clamped];
    const person = lastBatchCards[cardIdx];
    if (!person) return;
    api.renderPerson(person, 'batch', false);
    updateBatchNavUI();
  }

  function exitBatchPreview(reopenSummary = false) {
    if (batchNavEl) batchNavEl.hidden = true;
    const ctx = batchPreviewState;
    batchPreviewState = null;
    if (reopenSummary && ctx?.summaryObj) {
      const highlightIdx = ctx.displayIndices[ctx.pos];
      api.show('home');
      renderBatchResultDialog(ctx.summaryObj, ctx.onlyNew, {
        highlightIdx,
        scrollTop: ctx.gridScrollTop,
      });
    }
  }

  window.__onBatchPreviewBack = () => exitBatchPreview(true);

  for (const navId of ['homeButton', 'binderButton', 'marketButton', 'trophyButton', 'giftButton']) {
    byId(navId)?.addEventListener('click', () => {
      if (batchPreviewState) exitBatchPreview(false);
    });
  }

  skipRevealBtn = document.createElement('button');
  skipRevealBtn.type = 'button';
  skipRevealBtn.className = 'mod-skip-btn';
  skipRevealBtn.id = 'modSkipRevealBtn';
  skipRevealBtn.innerHTML = '<span>跳过</span><span aria-hidden="true">⏭</span>';
  skipRevealBtn.hidden = true;
  document.body.appendChild(skipRevealBtn);

  skipRevealBtn.addEventListener('click', () => {
    api.sfx('nav');
    api.skipReveal();
  });

  // 桌面端快捷键：结果检视态支持 ←/→ 切卡与 Esc 返回总览；翻卡态支持 Space/→ 翻下一张与 Esc 跳过动画
  document.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (byId('dialog')?.open) return;
    if (batchPreviewState && api.getScreen() === 'result') {
      if (e.key === 'Escape') {
        e.preventDefault();
        api.sfx('nav');
        exitBatchPreview(true);
        return;
      }
      if (e.key === 'ArrowLeft' && batchPreviewState.pos > 0) {
        e.preventDefault();
        api.sfx('flip');
        openBatchPreviewAt(batchPreviewState.pos - 1);
        return;
      }
      if (e.key === 'ArrowRight' && batchPreviewState.pos < batchPreviewState.displayIndices.length - 1) {
        e.preventDefault();
        api.sfx('flip');
        openBatchPreviewAt(batchPreviewState.pos + 1);
        return;
      }
      return;
    }
    if (e.key === 'Escape' && skipRevealBtn && !skipRevealBtn.hidden) {
      e.preventDefault();
      api.sfx('nav');
      api.skipReveal();
    } else if ((e.key === ' ' || e.key === 'ArrowRight') && api.getScreen() === 'result') {
      const again = byId('againButton');
      if (again && !again.closest('[hidden]') && !again.classList.contains('waiting')) {
        e.preventDefault();
        again.click();
      }
    }
  });

  window.addEventListener('game:pack-opened', (ev) => {
    const detail = ev.detail;
    if (!detail || !Array.isArray(detail.cards) || detail.cards.length <= 1) return;
    if (!activeBatchResult) {
      activeSinglePackResult = detail;
      if (skipRevealBtn) skipRevealBtn.hidden = false;
    }
  });

  window.addEventListener('game:single-ceremony', (ev) => {
    singleCeremonyActive = !!ev.detail?.active;
    if (!skipRevealBtn) return;
    const keepForMulti = !!activeBatchResult || !!activeSinglePackResult || (api.getRevealRemaining?.() ?? 0) > 0;
    skipRevealBtn.hidden = !(singleCeremonyActive || keepForMulti);
  });

  window.addEventListener('game:reveal-state', (ev) => {
    const d = ev.detail || {};
    if (d.source !== 'batch' && batchPreviewState) {
      exitBatchPreview(false);
    }
    if (!skipRevealBtn) return;
    const inMultiReveal = d.source === 'home' && (d.total > 1 || !!activeBatchResult || !!activeSinglePackResult);
    const inSingleCeremony = d.source === 'home' && singleCeremonyActive;
    skipRevealBtn.hidden = !(inMultiReveal || inSingleCeremony);
  });

  window.addEventListener('game:reveal-end', (ev) => {
    singleCeremonyActive = false;
    if (skipRevealBtn) skipRevealBtn.hidden = true;
    updateMultiOpenButton();
    updateTrayControls();
    if (activeBatchResult) {
      const done = activeBatchResult;
      activeBatchResult = null;
      activeSinglePackResult = null;
      renderBatchResultDialog(done);
    } else if (activeSinglePackResult) {
      const done = activeSinglePackResult;
      activeSinglePackResult = null;
      if (ev?.detail?.skipped) {
        renderBatchResultDialog(done);
      }
    }
  });

  function canBatchOpenCurrent() {
    const save = api.getSave();
    const key = save.currentPack;
    if (!key) return { ok: false, key, count: 0 };
    const kindCode = String(key).split(':')[0];
    if (kindCode === 'past' || kindCode === 'namesake') return { ok: false, key, count: 0 };
    const count = api.shownCount(key);
    return { ok: count >= 2, key, count };
  }

  function updateMultiOpenButton() {
    if (!multiOpenBtn) return;
    const { ok, count } = canBatchOpenCurrent();
    multiOpenBtn.hidden = !ok;
    const badge = multiOpenBtn.querySelector('.mod-badge-num');
    if (badge) badge.textContent = `×${count}`;
  }

  function openBatchConfigDialog() {
    const { ok, key, count } = canBatchOpenCurrent();
    if (!ok) return;
    const kind = api.packKind(key);
    const cardsPerPack = api.packCards(key);
    const presets = [];
    if (count >= 5) presets.push(`<button type="button" class="mod-btn primary" data-mod-batch="5">连开 5 包</button>`);
    if (count >= 10) presets.push(`<button type="button" class="mod-btn primary" data-mod-batch="10">连开 10 包</button>`);
    presets.push(`<button type="button" class="mod-btn" data-mod-batch="${count}">全部开启（×${count}）</button>`);

    const defaultVal = Math.min(count, 5);
    api.openDialog(
      '连开多包',
      `<div class="mod-batch-box">
        <p class="mod-batch-info">${api.safe(kind.name)} · ${cardsPerPack}张/包 · 当前库存 <strong>×${count}</strong></p>
        <div class="mod-batch-presets">${presets.join('')}</div>
        <div class="mod-batch-custom">
          <input type="number" inputmode="numeric" class="mod-input" id="modBatchCountInput" min="1" max="${count}" value="${defaultVal}" placeholder="输入 1~${count}" aria-label="自定义包数">
          <button type="button" class="mod-btn primary" data-mod-batch="custom">确认连开</button>
        </div>
      </div>`
    );
  }

  let batchOnlyNew = false;
  let batchCanvasObserver = null;

  function renderBatchResultDialog(res, onlyNew = false, opts = null) {
    batchOnlyNew = onlyNew;
    lastBatchCards = res.cards.slice().sort((a, b) => b.tier - a.tier || b.score - a.score);
    const newSet = new Set(res.newKeys);
    const tierCounts = [0, 0, 0, 0, 0];
    for (const p of lastBatchCards) tierCounts[p.tier]++;

    const pills = [
      `<span class="mod-summary-pill">开启 ${res.openedPacks} 包 · 共 ${lastBatchCards.length} 张</span>`,
      `<span class="mod-summary-pill">新收录 ${res.newKeys.length} 张</span>`,
    ];
    if (res.levelAfter > res.levelBefore) {
      pills.push(`<span class="mod-summary-pill lvup">等级 ${res.levelBefore} → ${res.levelAfter}</span>`);
    }
    for (let t = 4; t >= 0; t--) {
      if (tierCounts[t] > 0) {
        const rk = api.RARITIES[t].key;
        pills.push(`<span class="rarity ${rk}">${rk} ×${tierCounts[t]}</span>`);
      }
    }
    if (res.newKeys.length > 0 && res.newKeys.length < lastBatchCards.length) {
      pills.push(`<button type="button" class="mod-summary-filter" data-mod-batch-only-new="1" aria-pressed="${onlyNew}">只看新卡</button>`);
    }

    const displayIndices = [];
    for (let i = 0; i < lastBatchCards.length; i++) {
      if (onlyNew && !newSet.has(api.personKey(lastBatchCards[i]))) continue;
      displayIndices.push(i);
    }
    lastBatchDisplayIndices = displayIndices;

    const cardsHtml = displayIndices.map((idx) => {
      const p = lastBatchCards[idx];
      const k = api.personKey(p);
      const rk = api.RARITIES[p.tier].key;
      const ageText = p.age >= 12 ? `${Math.floor(p.age / 12)}岁` : `${p.age}个月`;
      return `<button type="button" class="mod-result-card ${rk}" data-mod-open-batch-card="${idx}">
        ${newSet.has(k) ? '<span class="mod-new-tag">新卡</span>' : ''}
        <span class="mod-result-thumb"><canvas width="336" height="176" data-mod-batch-canvas="${idx}" aria-hidden="true"></canvas></span>
        <span class="mod-result-name">${api.safe(api.nameOf(p))}</span>
        <span class="mod-result-sub">${api.safe(p.place)} · ${ageText}</span>
        <span class="mod-result-foot"><span class="rarity ${rk}">${rk} ${p.score}</span><span class="mod-result-sub">${api.safe(p.role)}</span></span>
      </button>`;
    }).join('');

    window.__lastBatchSummaryObj = res;
    api.openDialog(
      res.singleMultiPack ? '开包结果' : '连开结果',
      `<div class="mod-summary-head">${pills.join('')}</div>
      <p class="mod-batch-info" style="margin-bottom:8px">点卡片查看详情或分享</p>
      <div class="mod-summary-grid" id="modSummaryGrid">${cardsHtml}</div>
      <div style="margin-top:10px;display:flex;justify-content:flex-end"><button type="button" class="mod-btn" data-mod-close-dialog="1">关闭</button></div>`
    );

    // 懒绘制缩略图：一次全开几十包时秒开弹窗、零主线程卡顿
    batchCanvasObserver?.disconnect();
    const grid = byId('modSummaryGrid');
    const canvases = grid ? [...grid.querySelectorAll('canvas[data-mod-batch-canvas]')] : [];
    const paintCanvas = (canvas) => {
      if (canvas.dataset.painted) return;
      canvas.dataset.painted = '1';
      const idx = Number(canvas.dataset.modBatchCanvas);
      const person = lastBatchCards[idx];
      if (person) api.portrait(canvas, person);
    };
    if (grid && typeof IntersectionObserver === 'function' && canvases.length > 16) {
      batchCanvasObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            paintCanvas(entry.target);
            batchCanvasObserver.unobserve(entry.target);
          }
        }
      }, { root: grid, rootMargin: '160px' });
      canvases.forEach((c) => batchCanvasObserver.observe(c));
    } else {
      canvases.forEach(paintCanvas);
    }

    // 返回原卡片位置定位 + 柔和金色高亮提示
    if (grid && opts) {
      if (typeof opts.scrollTop === 'number' && opts.scrollTop > 0) {
        grid.scrollTop = opts.scrollTop;
      }
      if (typeof opts.highlightIdx === 'number') {
        const targetBtn = grid.querySelector(`[data-mod-open-batch-card="${opts.highlightIdx}"]`);
        if (targetBtn) {
          const targetCanvas = targetBtn.querySelector('canvas[data-mod-batch-canvas]');
          if (targetCanvas) paintCanvas(targetCanvas);
          requestAnimationFrame(() => {
            targetBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            targetBtn.classList.add('mod-result-card-focus');
            setTimeout(() => targetBtn.classList.remove('mod-result-card-focus'), 1500);
          });
        }
      }
    }
  }

  function runBatchOpen(count) {
    const { ok, key } = canBatchOpenCurrent();
    if (!ok) return;
    api.closeDialog();
    const res = api.batchOpenPacks(key, count, { animate: true });
    if (!res) return;
    activeSinglePackResult = null;
    activeBatchResult = res;
    if (skipRevealBtn) skipRevealBtn.hidden = false;
    updateMultiOpenButton();
    updateTrayControls();
  }

  if (stage) {
    multiOpenBtn = document.createElement('button');
    multiOpenBtn.type = 'button';
    multiOpenBtn.className = 'mod-multi-open-btn';
    multiOpenBtn.id = 'modMultiOpenBtn';
    multiOpenBtn.innerHTML = '<span>连开多包</span><span class="mod-badge-num"></span>';
    multiOpenBtn.hidden = true;
    stage.appendChild(multiOpenBtn);

    multiOpenBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      api.sfx('nav');
      openBatchConfigDialog();
    });

    const pileCount = byId('pileCount');
    if (pileCount) {
      new MutationObserver(() => updateMultiOpenButton()).observe(pileCount, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
      });
    }
  }

  // =========================================================
  // 3. P2-10: 本地存档管理面板（替换原「关于」里的 404 死链）
  // =========================================================
  function downloadTextFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function exportCardsJson() {
    const cards = api.exportCollectedCards();
    downloadTextFile(
      JSON.stringify(cards, null, 2) + '\n',
      `100bcards-collection-${cards.length}.json`,
      'application/json;charset=utf-8'
    );
    return cards;
  }

  function exportCardsCsv() {
    const cards = api.exportCollectedCards();
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['key', 'id', 'name', 'tier', 'score', 'place', 'era', 'birth', 'year', 'ageMonths', 'role', 'favorite', 'wish'];
    const rows = [
      headers.join(','),
      ...cards.map((c) => headers.map((h) => esc(c[h])).join(',')),
    ];
    downloadTextFile(
      '\uFEFF' + rows.join('\r\n') + '\r\n',
      `100bcards-collection-${cards.length}.csv`,
      'text/csv;charset=utf-8'
    );
    return cards;
  }

  window.exportMyCards = exportCardsJson;

  let resetArmed = false;
  function openLocalSaveDialog() {
    resetArmed = false;
    const save = api.getSave();
    const st = sync?.status?.() || {};
    const modeLine = st.isTauri
      ? `存储模式：桌面客户端原生存档（<code>${api.safe(st.dataDir || 'data/save.json')}</code>）`
      : st.isLocalServer
        ? `存储模式：本地硬盘实时同步（<code>data/save.json</code> · rev ${st.rev}）`
        : st.boundFile
          ? `存储模式：浏览器本地存储 + 已绑定文件 <code>${api.safe(st.boundFile)}</code>`
          : '存储模式：浏览器 localStorage（可随时下载 JSON 备份）';
    const extraBtnHtml = st.isTauri
      ? '<button type="button" class="mod-btn" data-mod-save="openDir">打开存档文件夹</button>'
      : typeof sync?.bindLocalFile === 'function'
        ? '<button type="button" class="mod-btn" data-mod-save="bind">绑定本地自动同步文件</button>'
        : '';

    api.openDialog(
      '本地存档',
      `<div class="mod-save-panel">
        <div class="mod-save-status">
          <div>${modeLine}</div>
          <div>当前进度：已开启 <strong>${save.draws}</strong> 包 · 已收录 <strong>${save.keys.length}</strong> 张卡 · <strong>${save.favorites.length}</strong> 张收藏 · <strong>${save.level?.lv ?? 1}</strong> 级</div>
          <div>本地存档保存在当前浏览器，可下载备份或导入已有存档</div>
        </div>
        <div class="mod-save-actions">
          <button type="button" class="mod-btn primary" data-mod-save="backup">下载存档备份</button>
          <button type="button" class="mod-btn" data-mod-save="importFile">导入存档文件</button>
          <button type="button" class="mod-btn" data-mod-save="copyOfficialCmd">从官方站提取存档</button>
          <button type="button" class="mod-btn" data-mod-save="copyReverseCmd">反向写回官方站</button>
          <button type="button" class="mod-btn" data-mod-save="exportJson">导出图鉴 JSON</button>
          <button type="button" class="mod-btn" data-mod-save="exportCsv">导出图鉴 CSV</button>
          ${extraBtnHtml}
          <button type="button" class="mod-btn danger" id="modSaveResetBtn" data-mod-save="reset">重开新档</button>
        </div>
        <div class="mod-save-paste">
          <textarea class="mod-input" id="modSavePasteInput" placeholder="粘贴官网或本地存档 JSON 后点下方导入"></textarea>
          <button type="button" class="mod-btn" data-mod-save="importPaste">导入粘贴内容</button>
          <p class="mod-save-msg" id="modSaveMsg" role="status"></p>
        </div>
        <input type="file" id="modSaveFileInput" accept=".json,.txt,application/json,text/plain" hidden>
      </div>`
    );
  }

  window.__onShowAbout = () => {
    openLocalSaveDialog();
    return true;
  };

  // =========================================================
  // 4. P2-11: 图鉴搜索与排序
  // =========================================================
  byId('binderSort').hidden=true;
  const binderView = byId('binderView');
  const tierFilter = byId('tierFilter');
  const binderList = byId('binderList');
  const binderPager = byId('binderPager');
  const allTab = byId('allTab');
  const favoritesTab = byId('favoritesTab');

  let binderQuery = '';
  let binderSort = 'recent';
  let binderHistOnly = false;
  let binderStatsOpen = false;
  let modBinderPage = 0;
  const searchMetaCache = new Map();

  const BINDER_SORT_LABELS = {
    recent: '最新获得',
    scoreDesc: '综合评分',
    birthAsc: '出生早到晚',
    birthDesc: '出生晚到早',
    lifeDesc: '寿命从长到短',
    attr0: '体质从高到低',
    attr1: '智力从高到低',
    attr2: '幸福从高到低',
    attr3: '名气从高到低',
    attr4: '相貌从高到低',
    attr5: '运气从高到低',
  };

  function getBinderCardMeta(key) {
    let m = searchMetaCache.get(key);
    if (!m) {
      const p = api.loadCollectedPerson(key);
      m = {
        key,
        id: p.id,
        name: api.nameOf(p),
        isHistorical: Boolean(api.historicalById?.has(p.id)),
        tier: p.tier,
        score: p.score,
        birth: p.birth,
        life: p.life ?? -1,
        attrs: Array.isArray(p.attributes) ? p.attributes.map((s) => Number(s?.score ?? -1)) : [-1, -1, -1, -1, -1, -1],
        haystack: [
          p.name,
          api.nameOf(p),
          p.place,
          p.nation,
          p.era,
          p.role,
          String(p.id),
        ].join(' ').toLowerCase(),
      };
      searchMetaCache.set(key, m);
    }
    return m;
  }

  function isBinderModActive() {
    return binderQuery.trim().length > 0 || binderSort !== 'recent' || binderHistOnly;
  }

  function getNativeBinderFilter() {
    const favOnly = favoritesTab?.getAttribute('aria-pressed') === 'true';
    const activeTierBtn = tierFilter?.querySelector('button[aria-pressed="true"]');
    const tier = activeTierBtn ? Number(activeTierBtn.dataset.tier) : null;
    return { favOnly, tier: Number.isInteger(tier) ? tier : null };
  }

  function renderModBinder() {
    if (!binderList || !binderPager) return;
    const hitTip = byId('modBinderHitTip');
    byId('binderReset').hidden=!isBinderModActive()&&allTab?.getAttribute('aria-pressed')==='true'&&!tierFilter?.querySelector('button[aria-pressed="true"]');
    if (!isBinderModActive()) {
      if (hitTip) hitTip.hidden = true;
      api.renderBinder();
      return;
    }

    const save = api.getSave();
    byId('binderCount').textContent=`已收录 ${save.keys.length} 张卡 · ${save.favorites.length} 张已收藏`;
    const favored = new Set(save.favorites);
    const { favOnly, tier } = getNativeBinderFilter();
    const q = binderQuery.trim().toLowerCase();

    let keys = favOnly ? save.keys.filter((k) => favored.has(k)) : save.keys.slice();
    const metas = [];
    for (let i = 0; i < keys.length; i++) {
      const m = getBinderCardMeta(keys[i]);
      if (tier !== null && m.tier !== tier) continue;
      if (binderHistOnly && !m.isHistorical) continue;
      if (q && !m.haystack.includes(q)) continue;
      metas.push({ ...m, order: i });
    }

    if (binderSort === 'scoreDesc') {
      metas.sort((a, b) => b.score - a.score || b.tier - a.tier || b.order - a.order);
    } else if (binderSort === 'birthAsc') {
      metas.sort((a, b) => a.birth - b.birth || b.score - a.score);
    } else if (binderSort === 'birthDesc') {
      metas.sort((a, b) => b.birth - a.birth || b.score - a.score);
    } else if (binderSort === 'lifeDesc') {
      metas.sort((a, b) => b.life - a.life || b.score - a.score || b.order - a.order);
    } else if (binderSort.startsWith('attr')) {
      const idx = Number(binderSort.slice(4));
      metas.sort((a, b) => (b.attrs[idx] - a.attrs[idx]) || b.score - a.score || b.order - a.order);
    } else {
      metas.sort((a, b) => b.order - a.order);
    }

    if (hitTip) {
      hitTip.hidden = false;
      const sortLabel = BINDER_SORT_LABELS[binderSort] ? api.tr(BINDER_SORT_LABELS[binderSort]) : '';
      const parts = [`${metas.length}`];
      if (binderHistOnly) parts.push(api.tr('仅历史名人'));
      if (binderSort !== 'recent' && sortLabel) parts.push(sortLabel);
      hitTip.textContent = api.getLang() === 'zh'
        ? `筛选命中 ${parts[0]} 张卡${parts.length > 1 ? ' · ' + parts.slice(1).join(' · ') : ''}`
        : `${parts[0]} cards${parts.length > 1 ? ' · ' + parts.slice(1).join(' · ') : ''}`;
    }

    const pageSize = 20;
    const pages = Math.max(1, Math.ceil(metas.length / pageSize));
    modBinderPage = Math.min(Math.max(0, modBinderPage), pages - 1);
    binderPager.hidden = pages <= 1;
    binderPager.innerHTML =
      `<button type="button" data-mod-binder-page="-1" aria-label="上一页" ${modBinderPage ? '' : 'disabled'}>` +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
      `<span><b>${modBinderPage + 1}</b> / ${pages}</span>` +
      `<button type="button" data-mod-binder-page="1" aria-label="下一页" ${modBinderPage < pages - 1 ? '' : 'disabled'}>` +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';

    if (metas.length === 0) {
      binderList.innerHTML = '<p class="empty">无匹配卡片</p>';
      return;
    }

    const slice = metas.slice(modBinderPage * pageSize, (modBinderPage + 1) * pageSize);
    const people = slice.map((m) => api.loadCollectedPerson(m.key));
    binderList.innerHTML = people.map((p, i) => {
      const key = api.personKey(p);
      const active = favored.has(key);
      const label = active ? '取消收藏' : '收藏档案';
      return `<article class="binder-card rarity-frame ${api.RARITIES[p.tier].key}" style="--i:${Math.min(i, 12)}">
        <button type="button" class="binder-open" data-person="${key}">
          <span class="thumb"><canvas width="336" height="176" aria-hidden="true"></canvas></span>
          <span class="binder-meta"><strong>${api.safe(api.nameOf(p))}</strong><small>${api.safe(p.place)} · ${Math.floor(p.age / 12) || p.age}${p.age >= 12 ? '岁' : '个月'}</small></span>
        </button>
        <div class="portrait-meta binder-portrait-meta">${api.serial(p)}${api.cardGrade(p, key)}</div>
        <button type="button" class="binder-favorite favorite" data-favorite="${key}" aria-pressed="${active}" aria-label="${label}" title="${label}">${api.icon('heart')}</button>
      </article>`;
    }).join('');
    binderList.querySelectorAll('canvas').forEach((canvas, i) => api.portrait(canvas, people[i]));
  }

  function renderBinderStats() {
    const panel = byId('modBinderStatsPanel');
    if (!panel) return;
    panel.hidden = !binderStatsOpen;
    if (!binderStatsOpen) return;

    const save = api.getSave();
    const histTotal = api.historicalById?.size || 2000;
    const histIds = new Set();
    const tierCounts = [0, 0, 0, 0, 0];
    let topScore = null;
    let topLife = null;
    let topInt = null;
    let topCon = null;
    let topLuck = null;

    for (const k of save.keys) {
      const m = getBinderCardMeta(k);
      if (m.tier >= 0 && m.tier <= 4) tierCounts[m.tier]++;
      if (m.isHistorical) histIds.add(m.id);
      if (!topScore || m.score > topScore.score) topScore = m;
      if (m.life >= 0 && (!topLife || m.life > topLife.life)) topLife = m;
      if (!topInt || m.attrs[1] > topInt.attrs[1]) topInt = m;
      if (!topCon || m.attrs[0] > topCon.attrs[0]) topCon = m;
      if (!topLuck || m.attrs[5] > topLuck.attrs[5]) topLuck = m;
    }

    const histPct = Math.min(100, Math.round((histIds.size / histTotal) * 1000) / 10);
    const rarityBadges = [];
    for (let t = 4; t >= 0; t--) {
      if (tierCounts[t] > 0 && api.RARITIES[t]) {
        const rk = api.RARITIES[t].key;
        rarityBadges.push(`<span class="rarity ${rk}">${rk} ×${tierCounts[t]}</span>`);
      }
    }

    const fmtYears = (months) => {
      if (months < 0) return '-';
      const yrs = Math.floor(months / 12);
      return yrs > 0 ? `${yrs}岁` : `${months}个月`;
    };
    const champSpecs = [
      { label: api.tr('评分王'), m: topScore, val: topScore ? `${topScore.name} · ${topScore.score}` : '-' },
      { label: api.tr('长寿王'), m: topLife, val: topLife ? `${topLife.name} · ${fmtYears(topLife.life)}` : '-' },
      { label: api.tr('智力王'), m: topInt, val: topInt ? `${topInt.name} · ${topInt.attrs[1]}` : '-' },
      { label: api.tr('体质王'), m: topCon, val: topCon ? `${topCon.name} · ${topCon.attrs[0]}` : '-' },
      { label: api.tr('幸运王'), m: topLuck, val: topLuck ? `${topLuck.name} · ${topLuck.attrs[5]}` : '-' },
    ].filter((c) => c.m);

    const champsHtml = champSpecs
      .map(
        (c) => `<button type="button" class="mod-stat-champ-btn" data-mod-stat-card="${api.safe(c.m.key)}">
          <span class="mod-stat-champ-label">${api.safe(c.label)}</span>
          <span class="mod-stat-champ-val">${api.safe(c.val)}</span>
        </button>`
      )
      .join('');

    panel.innerHTML = `
      <div class="mod-stats-block">
        <div class="mod-stats-head">
          <span>🏛 ${api.safe(api.tr('历史名人收集'))}</span>
          <span>${histIds.size} / ${histTotal} (${histPct}%)</span>
        </div>
        <div class="mod-stats-bar"><div class="mod-stats-fill" style="width:${histPct}%"></div></div>
      </div>
      <div class="mod-stats-block">
        <div class="mod-stats-head"><span>✨ ${api.safe(api.tr('稀有度分布'))}</span><span>${save.keys.length}</span></div>
        <div class="mod-stats-rarities">${rarityBadges.join('') || '<span>0</span>'}</div>
      </div>
      ${
        champsHtml
          ? `<div class="mod-stats-block">
              <div class="mod-stats-head"><span>🏆 ${api.safe(api.tr('卡库之最'))}</span></div>
              <div class="mod-stats-champs">${champsHtml}</div>
            </div>`
          : ''
      }
    `;
  }

  function localizeModBinderControls() {
    const searchInput = byId('modBinderSearch');
    if (searchInput) searchInput.placeholder = api.tr('搜索姓名、地区、职业、朝代或编号');
    const sortLabel = byId('modBinderSortWrap')?.querySelector('label');
    if (sortLabel) sortLabel.textContent = api.tr('图鉴排序');
    const sortSelect = byId('modBinderSort');
    if (sortSelect) {
      const sortAria = api.tr('图鉴排序');
      sortSelect.setAttribute('aria-label', sortAria);
      sortSelect.title = sortAria;
      sortSelect.querySelectorAll('optgroup[data-i18n]').forEach((g) => {
        g.label = api.tr(g.dataset.i18n);
      });
      sortSelect.querySelectorAll('option[data-i18n]').forEach((o) => {
        o.textContent = api.tr(o.dataset.i18n);
      });
    }
    const histSpan = byId('modBinderHistBtn')?.querySelector('span');
    if (histSpan) histSpan.textContent = api.tr('历史名人');
    const statsSpan = byId('modBinderStatsBtn')?.querySelector('span');
    if (statsSpan) statsSpan.textContent = api.tr('统计');
    if (binderStatsOpen) renderBinderStats();
  }

  if (binderView && tierFilter && binderList) {
    const bar = document.createElement('div');
    bar.className = 'mod-binder-bar';
    bar.innerHTML = `
      <div class="mod-binder-search-wrap">
        <svg class="mod-binder-search-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg>
        <input type="search" class="mod-binder-search-input" id="modBinderSearch" placeholder="搜索姓名、地区、职业、朝代或编号" autocomplete="off">
        <button type="button" class="mod-binder-clear" id="modBinderClear" aria-label="清除" hidden>×</button>
      </div>
      <div class="mod-binder-sort-wrap" id="modBinderSortWrap">
        <label class="sr-only" for="modBinderSort">图鉴排序</label>
        <svg class="mod-binder-sort-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 4h12M2 8h9M2 12h6"/></svg>
        <select class="mod-binder-sort" id="modBinderSort" name="binderSort" aria-label="图鉴排序" title="排序方式">
          <optgroup label="常用排序" data-i18n="常用排序">
            <option value="recent" data-i18n="最新获得">最新获得</option>
            <option value="scoreDesc" data-i18n="综合评分">综合评分</option>
            <option value="birthAsc" data-i18n="出生早到晚">出生早到晚</option>
            <option value="birthDesc" data-i18n="出生晚到早">出生晚到早</option>
          </optgroup>
          <optgroup label="单项极值（从高到低）" data-i18n="单项极值（从高到低）">
            <option value="lifeDesc" data-i18n="寿命最长">寿命最长</option>
            <option value="attr0" data-i18n="体质">体质</option>
            <option value="attr1" data-i18n="智力">智力</option>
            <option value="attr2" data-i18n="幸福">幸福</option>
            <option value="attr3" data-i18n="名气">名气</option>
            <option value="attr4" data-i18n="相貌">相貌</option>
            <option value="attr5" data-i18n="运气">运气</option>
          </optgroup>
        </select>
        <svg class="mod-binder-sort-chevron" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>
      </div>
      <div class="mod-binder-tools">
        <button type="button" class="mod-binder-pill" id="modBinderHistBtn" aria-pressed="false">🏛 <span>历史名人</span></button>
        <button type="button" class="mod-binder-pill" id="modBinderStatsBtn" aria-pressed="false">📊 <span>统计</span></button>
      </div>
      <p class="mod-binder-hit-tip" id="modBinderHitTip" hidden></p>
    `;
    const statsPanel = document.createElement('div');
    statsPanel.className = 'mod-binder-stats';
    statsPanel.id = 'modBinderStatsPanel';
    statsPanel.hidden = true;
    tierFilter.insertAdjacentElement('afterend', bar);
    bar.insertAdjacentElement('afterend', statsPanel);

    const searchInput = byId('modBinderSearch');
    const clearBtn = byId('modBinderClear');
    const sortWrap = byId('modBinderSortWrap');
    const sortSelect = byId('modBinderSort');
    const histBtn = byId('modBinderHistBtn');
    const statsBtn = byId('modBinderStatsBtn');

    histBtn?.addEventListener('click', () => {
      binderHistOnly = !binderHistOnly;
      histBtn.setAttribute('aria-pressed', String(binderHistOnly));
      api.sfx('tick');
      modBinderPage = 0;
      renderModBinder();
    });
    statsBtn?.addEventListener('click', () => {
      binderStatsOpen = !binderStatsOpen;
      statsBtn.setAttribute('aria-pressed', String(binderStatsOpen));
      api.sfx('nav');
      renderBinderStats();
    });
    statsPanel.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mod-stat-card]');
      if (!btn) return;
      const key = btn.dataset.modStatCard;
      const p = key ? api.loadCollectedPerson(key) : null;
      if (p) {
        api.sfx('flip');
        api.renderPerson(p, 'binder', false);
      }
    });

    localizeModBinderControls();

    searchInput.addEventListener('input', () => {
      binderQuery = searchInput.value;
      clearBtn.hidden = !binderQuery;
      modBinderPage = 0;
      renderModBinder();
    });
    clearBtn.addEventListener('click', () => {
      binderQuery = '';
      searchInput.value = '';
      clearBtn.hidden = true;
      modBinderPage = 0;
      renderModBinder();
      searchInput.focus();
    });
    sortSelect.addEventListener('change', () => {
      binderSort = sortSelect.value;
      const isSorted = binderSort !== 'recent';
      sortSelect.toggleAttribute('data-sorted', isSorted);
      sortWrap?.classList.toggle('sorted', isSorted);
      modBinderPage = 0;
      renderModBinder();
    });

    byId('binderReset').addEventListener('click',()=>{
      binderQuery='';binderSort='recent';binderHistOnly=false;modBinderPage=0;
      searchInput.value='';clearBtn.hidden=true;sortSelect.value='recent';
      sortSelect.removeAttribute('data-sorted');sortWrap.classList.remove('sorted');histBtn.setAttribute('aria-pressed','false');
      renderModBinder();
    });
    binderList.addEventListener('click',e=>{if(e.target.closest('[data-favorite]'))requestAnimationFrame(()=>{renderModBinder();renderBinderStats();});});
    window.addEventListener('game:screen',e=>{if(e.detail.screen==='binder')requestAnimationFrame(()=>{renderModBinder();renderBinderStats();});});
    // 当原版筛选按钮或收藏切换后，如果搜索/排序处于激活状态则重新套用增强渲染
    const syncAfterNative = () => {
      if (!isBinderModActive()) return;
      modBinderPage = 0;
      requestAnimationFrame(renderModBinder);
    };
    allTab?.addEventListener('click', syncAfterNative);
    favoritesTab?.addEventListener('click', syncAfterNative);
    tierFilter.addEventListener('click', syncAfterNative);
    byId('binderButton')?.addEventListener('click', () => {
      if (isBinderModActive()) requestAnimationFrame(renderModBinder);
      if (binderStatsOpen) requestAnimationFrame(renderBinderStats);
    });
    binderPager?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mod-binder-page]');
      if (!btn || btn.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      modBinderPage += Number(btn.dataset.modBinderPage);
      api.sfx('flip');
      renderModBinder();
      document.querySelector('#frame > main').scrollTop = 0;
    });
  }

  // =========================================================
  // 5. 统一弹窗事件委托（全部卡包 / 连开多包 / 本地存档管理）
  // =========================================================
  const dialog = byId('dialog');
  if (dialog) {
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target?.id === 'modBatchCountInput') {
        e.preventDefault();
        const count = Number(e.target.value || 1);
        runBatchOpen(count);
      }
    });

    dialog.addEventListener('click', async (e) => {
      // 选包
      const packBtn = e.target.closest('[data-mod-select-pack]');
      if (packBtn) {
        const key = packBtn.dataset.modSelectPack;
        api.sfx('flip');
        api.selectPack(key);
        api.closeDialog();
        updateTrayControls();
        updateMultiOpenButton();
        return;
      }

      // 连开执行
      const batchBtn = e.target.closest('[data-mod-batch]');
      if (batchBtn) {
        const mode = batchBtn.dataset.modBatch;
        const count = mode === 'custom'
          ? Number(byId('modBatchCountInput')?.value || 1)
          : Number(mode);
        runBatchOpen(count);
        return;
      }

      // 切换连开结果「只看新卡」
      if (e.target.closest('[data-mod-batch-only-new]') && window.__lastBatchSummaryObj) {
        api.sfx('tick');
        renderBatchResultDialog(window.__lastBatchSummaryObj, !batchOnlyNew);
        return;
      }

      // 关闭按钮
      if (e.target.closest('[data-mod-close-dialog]')) {
        batchPreviewState = null;
        api.closeDialog();
        return;
      }

      // 从连开/开包结果点开单张卡片 -> 进入档位 A 检视态（支持上一张/下一张与返回结果原位）
      const cardBtn = e.target.closest('[data-mod-open-batch-card]');
      if (cardBtn) {
        const idx = Number(cardBtn.dataset.modOpenBatchCard);
        const person = lastBatchCards[idx];
        if (person && window.__lastBatchSummaryObj) {
          const grid = byId('modSummaryGrid');
          const displayList = lastBatchDisplayIndices.length
            ? lastBatchDisplayIndices.slice()
            : lastBatchCards.map((_, i) => i);
          const pos = Math.max(0, displayList.indexOf(idx));
          batchPreviewState = {
            summaryObj: window.__lastBatchSummaryObj,
            onlyNew: batchOnlyNew,
            displayIndices: displayList,
            pos,
            gridScrollTop: grid ? grid.scrollTop : 0,
          };
          api.sfx('flip');
          api.closeDialog();
          openBatchPreviewAt(pos);
        }
        return;
      }

      // 本地存档面板按钮
      const saveBtn = e.target.closest('[data-mod-save]');
      if (saveBtn) {
        const action = saveBtn.dataset.modSave;
        const msgEl = byId('modSaveMsg');
        const setMsg = (txt, isErr = false) => {
          if (!msgEl) return;
          msgEl.textContent = txt;
          msgEl.classList.toggle('err', isErr);
        };

        try {
          if (action === 'backup') {
            sync?.downloadBackup?.();
            setMsg('已触发存档备份下载');
          } else if (action === 'exportJson') {
            const list = exportCardsJson();
            setMsg(`已导出 ${list.length} 张卡片（JSON）`);
          } else if (action === 'exportCsv') {
            const list = exportCardsCsv();
            setMsg(`已导出 ${list.length} 张卡片（CSV）`);
          } else if (action === 'importFile') {
            byId('modSaveFileInput')?.click();
          } else if (action === 'copyOfficialCmd') {
            if (window.CloudSync?.openMigrate) {
              window.CloudSync.openMigrate();
              return;
            }
            const cmd = "(()=>{const r=localStorage.getItem('human-archive-pixel-2');if(!r){alert('未找到存档，请在 https://100bcards.com/ 执行');return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([r],{type:'application/json'}));a.download='100bcards-official-save.json';a.click();navigator.clipboard?.writeText?.(r).catch(()=>{});console.log('已下载 100bcards-official-save.json 并尝试复制到剪贴板');})();";
            try {
              await navigator.clipboard.writeText(cmd);
              setMsg('已复制提取命令！在电脑浏览器打开 https://100bcards.com/ 按 F12 → Console 粘贴回车，会自动下载存档并复制进剪贴板，回来点「导入存档文件」或直接粘贴导入');
            } catch {
              const box = byId('modSavePasteInput');
              if (box) {
                box.value = cmd;
                box.focus();
                box.select();
              }
              setMsg('提取命令已填入下方文本框，请全选复制后到 100bcards.com 按 F12 → Console 粘贴回车');
            }
          } else if (action === 'copyReverseCmd') {
            if (window.CloudSync?.openReverseMigrate) {
              window.CloudSync.openReverseMigrate();
              return;
            }
            const raw = localStorage.getItem(api.STORE) || JSON.stringify(api.getSave());
            const lang = localStorage.getItem(api.LANG_KEY) || 'zh';
            const cmd =
              '(()=>{' +
              'var raw=' + JSON.stringify(raw) + ',lang=' + JSON.stringify(lang) + ';' +
              'var s=JSON.parse(raw),curRaw=localStorage.getItem("human-archive-pixel-2"),cInfo="空白进度";' +
              'try{if(curRaw){var c=JSON.parse(curRaw);cInfo=(c.level&&c.level.lv||1)+"级 · "+(c.draws||0)+"包 · "+(c.keys&&c.keys.length||0)+"张卡";}}catch(_){}' +
              'var nInfo=(s.level&&s.level.lv||1)+"级 · "+(s.draws||0)+"包 · "+(s.keys&&s.keys.length||0)+"张卡";' +
              'if(!confirm("即将把存档写回当前页面（"+location.hostname+"）：\\n当前官网："+cInfo+"\\n即将写回："+nInfo+"\\n\\n确定覆写吗？（原官网存档会自动备份）"))return;' +
              'if(curRaw)localStorage.setItem("human-archive-pixel-2-backup-before-restore",curRaw);' +
              'localStorage.setItem("human-archive-pixel-2",raw);' +
              'if(lang)localStorage.setItem("archive-lang",lang);' +
              'location.reload();})();';
            try {
              await navigator.clipboard.writeText(cmd);
              setMsg('已复制官网写回命令！在电脑浏览器打开 https://100bcards.com/ 按 F12 → Console 粘贴回车并点确定，即可把当前存档 100% 无损写回官网');
            } catch {
              const box = byId('modSavePasteInput');
              if (box) {
                box.value = cmd;
                box.focus();
                box.select();
              }
              setMsg('官网写回命令已填入下方文本框，请全选复制后到 100bcards.com 按 F12 → Console 粘贴回车');
            }
          } else if (action === 'importPaste') {
            const raw = byId('modSavePasteInput')?.value?.trim();
            if (!raw) {
              setMsg('请先粘贴存档 JSON 内容', true);
              return;
            }
            if (window.CloudSync?.openImportText) {
              window.CloudSync.openImportText(raw);
              return;
            }
            setMsg('正在校验并导入存档…');
            await sync.importSave(raw);
          } else if (action === 'openDir') {
            await sync.openDataDir();
            setMsg('已打开本地存档文件夹');
          } else if (action === 'bind') {
            const name = await sync.bindLocalFile();
            setMsg(`已绑定本地文件：${name}`);
          } else if (action === 'reset') {
            if (window.CloudSync?.openResetDialog) {
              window.CloudSync.openResetDialog();
              return;
            }
            const info = api.getSave();
            const lv = info?.level?.lv ?? 1;
            const cards = Array.isArray(info?.keys) ? info.keys.length : 0;
            api.openDialog(
              '确认重开新档（高危操作）',
              `<div class="mod-save-panel">
                <div class="mod-save-status" style="border-color:rgba(180,35,24,0.35);background:#fff4f2;color:#7a1c14">
                  <div><strong>⚠️ 即将清空当前进度并重新开始：</strong></div>
                  <div>当前进度：<strong>${lv} 级</strong> · ${info?.draws ?? 0} 包 · ${cards} 张卡</div>
                  <div>确认前会自动先下载一份 <code>.json</code> 备份文件到本机。</div>
                </div>
                <input type="text" class="mod-input" id="modLocalResetInput" placeholder="请输入「重开」两字解锁按钮" autocomplete="off">
                <div class="mod-save-actions">
                  <button type="button" class="mod-btn danger" id="modLocalResetBtn" data-mod-save="confirmReset" disabled>确认备份并重开新档</button>
                  <button type="button" class="mod-btn" data-mod-close-dialog="1">取消</button>
                </div>
                <p class="mod-save-msg" id="modSaveMsg" role="status"></p>
              </div>`
            );
            const inp = byId('modLocalResetInput');
            const btn = byId('modLocalResetBtn');
            inp?.addEventListener('input', () => {
              if (btn) btn.disabled = inp.value.trim() !== '重开';
            });
            inp?.focus();
          } else if (action === 'confirmReset') {
            if (byId('modLocalResetInput')?.value?.trim() !== '重开') {
              setMsg('请先准确输入「重开」两字再点击确认', true);
              return;
            }
            sync?.downloadBackup?.();
            setMsg('已导出备份，正在重置存档…');
            await sync.resetSave();
          }
        } catch (err) {
          setMsg(`操作失败：${err?.message || err}`, true);
        }
      }
    });

    dialog.addEventListener('change', async (e) => {
      if (e.target?.id !== 'modSaveFileInput') return;
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const msgEl = byId('modSaveMsg');
      try {
        const text = await file.text();
        if (window.CloudSync?.openImportText) {
          window.CloudSync.openImportText(text);
          return;
        }
        if (msgEl) {
          msgEl.textContent = '正在校验并导入存档…';
          msgEl.classList.remove('err');
        }
        await sync.importSave(text);
      } catch (err) {
        if (msgEl) {
          msgEl.textContent = `导入失败：${err?.message || err}`;
          msgEl.classList.add('err');
        }
      }
    });
  }

  // 语言切换后刷新新增控件状态
  document.addEventListener('langchange', () => {
    searchMetaCache.clear();
    requestAnimationFrame(() => {
      updateTrayControls();
      updateMultiOpenButton();
      localizeModBinderControls();
      if (api.getScreen() === 'binder' && isBinderModActive()) renderModBinder();
    });
  });

  // 初始刷新
  requestAnimationFrame(() => {
    updateTrayControls();
    updateMultiOpenButton();
  });

  // =========================================================
  // 6. 市场「一键全部领取」按钮（合并单次云同步）
  // =========================================================
  byId('marketClaimAll').hidden=true;
  const marketBar = document.querySelector('#marketView .market-bar');
  const marketView = byId('marketView');
  let claimAllBtn = null;
  function updateClaimAllButton() {
    if (!claimAllBtn || typeof api.getMarketClaimableCount !== 'function') return;
    const count = api.getMarketClaimableCount();
    claimAllBtn.hidden = count < 1;
    if (count >= 1) {
      claimAllBtn.textContent = `✨ ${api.tr('一键全领')} (${count})`;
    }
  }
  if (marketBar && marketView && typeof api.claimAllMarket === 'function') {
    claimAllBtn = document.createElement('button');
    claimAllBtn.type = 'button';
    claimAllBtn.className = 'mod-market-claim-all';
    claimAllBtn.id = 'modClaimAllBtn';
    claimAllBtn.hidden = true;
    marketBar.appendChild(claimAllBtn);

    claimAllBtn.addEventListener('click', () => {
      const res = api.claimAllMarket();
      if (res?.claims > 0) {
        updateClaimAllButton();
        updateTrayControls();
        updateMultiOpenButton();
      }
    });

    byId('marketButton')?.addEventListener('click', () => {
      requestAnimationFrame(updateClaimAllButton);
    });
    marketView.addEventListener('click', () => {
      setTimeout(updateClaimAllButton, 60);
    });
    document.addEventListener('langchange', () => {
      requestAnimationFrame(updateClaimAllButton);
    });
    setInterval(() => {
      if (api.getScreen() === 'market') updateClaimAllButton();
    }, 1000);
  }

  // =========================================================
  // 7. 升级宝箱「秒开」（宝箱 >= 2 时跳过漫长飞包动画并汇总收获）
  // =========================================================
  const levelChestEl = byId('levelChest');
  let chestInstantBtn = null;
  function updateChestInstantBtn() {
    if (!chestInstantBtn || typeof api.getChestCount !== 'function') return;
    const n = api.getChestCount();
    chestInstantBtn.hidden = n < 2;
    if (n >= 2) {
      chestInstantBtn.textContent = `${api.tr('秒开')} ×${n}`;
    }
  }
  if (levelChestEl && typeof api.openAllChestsInstant === 'function') {
    chestInstantBtn = document.createElement('button');
    chestInstantBtn.type = 'button';
    chestInstantBtn.className = 'mod-chest-instant-btn';
    chestInstantBtn.id = 'modChestInstantBtn';
    chestInstantBtn.hidden = true;
    levelChestEl.insertAdjacentElement('afterend', chestInstantBtn);

    chestInstantBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const res = api.openAllChestsInstant();
      if (!res || !res.opened) return;
      updateChestInstantBtn();
      updateTrayControls();
      updateMultiOpenButton();
      const shelfRank = { gold: 3, purple: 2, blue: 1, normal: 0 };
      const entries = Object.entries(res.packs).sort((a, b) => {
        const sa = shelfRank[api.packKind(a[0]).shelf || 'normal'] ?? 0;
        const sb = shelfRank[api.packKind(b[0]).shelf || 'normal'] ?? 0;
        return sb - sa || b[1] - a[1];
      });
      const itemsHtml = entries
        .map(([key, cnt]) => {
          const kind = api.packKind(key);
          const cards = api.packCards(key);
          return `<div class="mod-snap-row">
            <div class="mod-snap-meta"><strong>${api.safe(kind.name)}</strong><span class="mod-snap-time">${cards} 张/包</span></div>
            <span class="mod-pack-item-count">×${cnt}</span>
          </div>`;
        })
        .join('');
      api.openDialog(
        '宝箱收获',
        `<div class="mod-save-panel">
          <div class="mod-save-status">已一次性开启 <strong>${res.opened}</strong> 个升级宝箱，全部卡包已收入底部卡包栏：</div>
          <div class="mod-snap-list">${itemsHtml}</div>
          <div style="display:flex;justify-content:flex-end"><button type="button" class="mod-btn primary" data-mod-close-dialog="1">关闭</button></div>
        </div>`
      );
    });

    new MutationObserver(() => updateChestInstantBtn()).observe(levelChestEl, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
    document.addEventListener('langchange', () => requestAnimationFrame(updateChestInstantBtn));
    requestAnimationFrame(updateChestInstantBtn);
  }

  // =========================================================
  // 8. 桌面端左右空白区域滚轮转发：在图鉴/市场/奖杯页，鼠标在居中 520px 外侧滚动也能顺滑上下翻页
  // =========================================================
  const mainScroller = document.querySelector('#frame > main');
  if (mainScroller) {
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.defaultPrevented) return;
      if (byId('dialog')?.open) return;
      const lvDlg = byId('levelDialog');
      if (lvDlg && !lvDlg.hidden) return;
      if (e.target?.closest?.('#frame > main, #tray, .tray-shell, dialog, .level-dialog')) return;
      if (mainScroller.scrollHeight <= mainScroller.clientHeight + 1) return;
      if (Math.abs(e.deltaY) < 0.5) return;
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 24;
      else if (e.deltaMode === 2) dy *= mainScroller.clientHeight;
      mainScroller.scrollTop += dy;
      e.preventDefault();
    }, { passive: false });
  }

  console.info(
    `[Mods] 本地增强插件就绪 | 已收集 ${api.getSave().keys.length} 张卡，累计开包 ${api.getSave().draws} 次`
  );
})();
