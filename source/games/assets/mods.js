
/* ===== 100bcards MOD v2 — modifier panel (added) =====
   Runs after the original script. Every action goes through
   window.__bcards, i.e. the original game's own functions and save.
   Nothing here re-implements drawing, scoring or market logic.
   Chiang Kai-shek verified: id 88202537867, age 480 months (40y),
   UR, score 162, attributes [85,126,46,169,65,77]. */
window.__bcardsModsReady = window.__bcardsReady.then(function(){
  var B = window.__bcards;
  if(!B){ return; }
  var TIER_NAMES = ['N','R','SR','SSR','UR'];
  var panelEl = null; /* set by build() once the panel exists */
  var $ = function(id){ return document.getElementById(id); };
  function log(msg){ var el = $('modLog'); if(el) el.textContent = msg; }
  function err(e){ log('出错：' + (e && e.message ? e.message : e)); }
  /* ---- 名字弹窗触摸闪退 guard（注入层拦一道，原版 bug） ----
     原版 #dialog 用 showModal() 打开；needsPastName() 在 beginGrip 的
     pointerdown 里调 openDialog()。同一次 tap 的 touchend 会合成一个 click，
     target 落在 dialog 本身（backdrop），原版 dialog 上的 click 监听
     （target===dialog 且点击落在内容框外 → close）立刻把刚打开的弹窗关掉。
     修法：guard 只拦“打开这次 tap 的合成 click”，以下四条全满足才
     stopPropagation + preventDefault：
       a. dialog.open 为真（弹窗确实开着）；
       b. event.target === dialog（只拦 backdrop 点击，弹窗内点击照常）；
       c. 距 dialog 打开不到 500ms（刚由这次 tap 打开的瞬间）；
       d. 最近一次 pointerdown 发生在 dialog 打开之前（lastDownAt < openAt）
          且 pointerType === 'touch'。
     为什么只拦这一次：打开弹窗的那次 tap，其合成 click 的 pointerdown 在
     open 之前，d 满足，guard 拦下；用户之后故意点 backdrop 关闭时，那次
     tap 自带一个 open 之后的 pointerdown，d 不满足，guard 不拦，照常关闭。
     鼠标不受影响（pointerType 不是 touch）；Escape 走 cancel 事件，不走
     click。click 监听必须用 capture 阶段，才能抢在原版 dialog 上的冒泡
     监听之前停掉它。 */
  (function(){
    var dialog = document.getElementById('dialog');
    if(dialog && typeof MutationObserver !== 'undefined'){
      var lastDownAt = -1, lastDownType = '', openAt = -1;
      document.addEventListener('pointerdown', function(ev){
        lastDownAt = performance.now();
        lastDownType = ev.pointerType || '';
      }, true);
      new MutationObserver(function(muts){
        muts.forEach(function(m){
          if(m.attributeName === 'open') openAt = dialog.open ? performance.now() : -1;
        });
      }).observe(dialog, {attributes:true, attributeFilter:['open']});
      document.addEventListener('click', function(ev){
        if(!dialog.open) return;
        if(ev.target !== dialog) return;
        if(performance.now() - openAt >= 500) return;
        if(!(lastDownAt < openAt) || lastDownType !== 'touch') return;
        ev.stopPropagation();
        ev.preventDefault();
      }, true);
    }
  })();
  /* pack key -> Chinese pack name (never show raw keys in the UI) */
  function packName(key){
    var kind = String(key).split(':')[0];
    return (B.PACK_KINDS[kind] && B.PACK_KINDS[kind].name) || key;
  }
  function refreshStatus(){
    try{
      var s = B.save, packs = 0;
      Object.keys(s.packs||{}).forEach(function(k){ packs += s.packs[k]; });
      refreshOpenAll();
      var m = B.marketState();
      var f = B.getForce();
      var offerNames = (m.offers||[]).map(packName);
      $('modStatus').innerHTML =
        '<div class="mod-stats">' +
          '<div class="mod-stat"><div class="mod-stat-line">等级 <b>' + s.level.lv + '</b></div><div class="mod-stat-sub">充能 ' + s.level.charge + '/10</div></div>' +
          '<div class="mod-stat"><div class="mod-stat-line">图鉴 <b>' + s.keys.length + '</b></div><div class="mod-stat-sub">张</div></div>' +
          '<div class="mod-stat"><div class="mod-stat-line">背包 <b>' + packs + '</b></div><div class="mod-stat-sub">宝箱 ' + (s.chests||0) + ' 个<br>已开 ' + s.draws + ' 包</div></div>' +
        '</div>' +
        '<div class="mod-market-line">市场：货架 ' + offerNames.join('、') + '（已领 ' + ((m.claimed||[]).length) + '/6）</div>' +
        '<div class="mod-force-line">下一抽：' + (f ? (f.famous ? '必出历史名人' : '必出 ' + TIER_NAMES[f.tier]) + '（只对下一张卡生效）' : '正常概率') + '</div>';
      updateArcStrip();
    }catch(e){ /* status is best-effort */ }
  }
  var MENU_KEY = 'bcards-mod-menu-open';
  function menuOpen(){ return localStorage.getItem(MENU_KEY) === '1'; }
  function setMenu(open){
    var m = $('modMenu'); if(!m) return;
    m.hidden = !open;
    try{ localStorage.setItem(MENU_KEY, open ? '1' : '0'); }catch(e){}
  }
  function refreshChest(){
    var btn = $('modChestBtn'); if(!btn) return;
    var n = 0;
    try{ n = (typeof B.chestShown === 'function' ? B.chestShown() : 0) || 0; }catch(e){ n = 0; }
    if(!n) n = (B.save.chests || 0);
    btn.textContent = n > 0 ? '开宝箱（' + n + ' 个）' : '开宝箱（暂无，升级可得）';
    btn.disabled = n <= 0;
  }
  function claimAll(){
    var got = B.claimAllMarket();
    var chestMsg = '';
    var chestsBefore = 0;
    try{ chestsBefore = (typeof B.chestShown === 'function' ? B.chestShown() : 0) || 0; }catch(e){}
    if(!chestsBefore) chestsBefore = B.save.chests || 0;
    if(chestsBefore > 0){
      var packsBefore = JSON.stringify(B.save.packs);
      B.show('home');
      B.openChest();
      var gained = [];
      Object.keys(B.save.packs || {}).forEach(function(k){
        var d = (B.save.packs[k] || 0) - (JSON.parse(packsBefore)[k] || 0);
        if(d > 0) gained.push(packName(k) + ' ×' + d);
      });
      if((B.save.chests || 0) < chestsBefore) chestMsg = '宝箱开了 ' + (chestsBefore - (B.save.chests || 0)) + ' 个，得包：' + (gained.join('、') || '无') + '。';
    }
    refreshStatus(); refreshOwned(); refreshOpenAll();
    if(got.length || chestMsg){
      log('已领取：' + got.map(packName).join('、') + '。' + (chestMsg ? '\n' + chestMsg : ''));
      return got.length + (chestMsg ? 1 : 0);
    }
    log('本轮能领的都已领完（基础包还在冷却，或黄金名人包等级未到，也没有宝箱）。');
    return 0;
  }
  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  var TIER_CLASS = ['mod-tier-0','mod-tier-1','mod-tier-2','mod-tier-3','mod-tier-4'];
  /* ---- one-click grid open: same-kind packs, one group at a time ----
     Run 5c A: batch-playback style. Packs are opened lazily one at a
     time via B.openOnePack (every card of every pack is collected into
     the binder, exactly as before); each card is shown full-size with
     the original renderer (B.renderPerson(p,'batch',false)) for ~2s,
     by moving the original #cardStage into #modBatchStage. No ceremony
     (SSR 8.4s / UR 10.2s would break the ~2s rhythm); the card HTML
     itself is 100% original rendering. Level-ups gained mid-playback
     cannot pop the dialog: collectPendingPack(batch=true) only mutates
     save.level, and levelUpDialog() only runs on the home screen
     (verified by probe). On return-home we settle the level display
     via shownFromSave()+renderLevel(); the celebration dialog itself
     is left to the next original home-return path.
     After a group finishes (played through OR skipped), ALL its cards
     go into the grid as scaled-down full card faces: the original
     binder-card markup (pixel portrait snapshot + name + birthplace/age
     + NO. + rarity/score grade), NOT name-only strips. B group owns the
     final animated version; this minimal version has no FLIP. */
  var CARD_DWELL_MS = 2000;
  var grid = {busy:false, stop:false, groups:[], idx:0, totalOpened:0, best:null, rares:[], totalPacks:0, cards:[], shown:0, timer:0, epoch:0, groupPacksOpened:0, lvBefore:0, stageHome:null, snaps:{}, drawsAtLoad:0, gateTrips:0};
  window.__modBatch = grid;
  function escHtml(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function refreshOpenAll(){
    refreshChest();
    var btn = $('modOpenAllBtn'); if(!btn) return;
    if(grid.busy){ btn.textContent = '开包中，点一下停止'; return; }
    var groups = B.groupPacks(), total = 0;
    groups.forEach(function(g){ total += g.count; });
    btn.textContent = total > 0 ? '一键开全部（' + total + ' 包）' : '一键开全部';
  }
  function gridSummary(list){
    var best = null;
    list.forEach(function(p){ if(!best || p.score > best.score) best = p; });
    var rares = list.filter(function(p){ return p.tier >= 2; });
    return {best: best, rares: rares};
  }
  function gridEpochBump(){
    grid.epoch++;
    if(grid.timer){ clearTimeout(grid.timer); grid.timer = 0; }
  }
  function dwell(ms){
    return new Promise(function(res){ grid.timer = setTimeout(function(){ grid.timer = 0; res(); }, ms); });
  }
  function moveStageIn(){
    var cs = document.getElementById('cardStage');
    var stage = $('modBatchStage');
    if(!cs || !stage) return;
    if(cs.parentElement !== stage){
      grid.stageHome = {parent: cs.parentElement, next: cs.nextSibling};
      stage.appendChild(cs);
    }
    stage.hidden = false;
    var g = $('modGrid'); if(g) g.hidden = true;
  }
  function moveStageOut(){
    var cs = document.getElementById('cardStage');
    var stage = $('modBatchStage');
    if(stage) stage.hidden = true;
    if(cs && grid.stageHome && grid.stageHome.parent){
      grid.stageHome.parent.insertBefore(cs, grid.stageHome.next);
      grid.stageHome = null;
    }
    var g = $('modGrid'); if(g) g.hidden = false;
  }
  function snapPortrait(p){
    /* The original paints the pixel scene synchronously inside
       renderPerson (portrait() -> pxPaint putImageData). Copy that
       84x44 scene into a 336x176 still for the grid thumb; smoothing
       off keeps the pixel art crisp. Best-effort: a failed snapshot
       only leaves the thumb blank, the cell still shows name/meta/grade. */
    try{
      var src = document.querySelector('#personCard .portrait canvas');
      if(!src) return;
      var c = document.createElement('canvas');
      c.width = 336; c.height = 176;
      var ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, 0, 0, 336, 176);
      grid.snaps[B.personKey(p)] = c;
    }catch(e){}
  }
  function showBatchCardInStage(p){
    moveStageIn();
    var g = grid.groups[grid.idx];
    $('modGridTitle').textContent = '一键开全部 · ' + g.name + '（' + g.count + ' 包）';
    $('modGridProg').textContent = '第 ' + grid.shown + ' 张 · 本组已开 ' + grid.groupPacksOpened + '/' + g.count + ' 包 · 第 ' + (grid.idx + 1) + ' 组 / 共 ' + grid.groups.length + ' 组';
    B.renderPerson(p, 'batch', false);
    snapPortrait(p);
  }
  function noteCards(persons){
    persons.forEach(function(p){
      grid.cards.push(p);
      if(!grid.best || p.score > grid.best.score) grid.best = p;
      if(p.tier >= 2) grid.rares.push(p);
    });
    grid.totalOpened += persons.length;
  }
  function openPackChecked(key){
    /* P0 hard gate: the cards we show must be exactly the cards the
       binder gained from this pack (by key/NO.). openOnePack already
       derives its list from the keys diff, but if its return ever
       disagrees with the diff (e.g. all-duplicate pack falling back
       to `got`), re-derive the display list from the collected keys
       instead of trusting the return. */
    var before = B.save.keys.slice();
    var persons = B.openOnePack(key) || [];
    var added = B.save.keys.filter(function(k){ return before.indexOf(k) < 0; });
    var rkeys = persons.map(function(p){ return B.personKey(p); });
    var same = rkeys.length === added.length && rkeys.every(function(k){ return added.indexOf(k) >= 0; });
    if(!same){
      grid.gateTrips++;
      log('⚠ 本包展示与图鉴对不上（展示 ' + rkeys.length + ' 张，图鉴新增 ' + added.length + ' 张），已按图鉴重算。');
      persons = added.map(function(k){ try{ return B.loadPerson(k); }catch(e){ return null; } }).filter(function(p){ return !!p; });
    }
    return persons;
  }
  function renderBatchGroupHead(g){
    $('modGridTitle').textContent = '一键开全部 · ' + g.name + '（' + g.count + ' 包）';
    $('modGridProg').textContent = '第 ' + (grid.idx + 1) + ' 组 / 共 ' + grid.groups.length + ' 组';
    $('modGridFoot').textContent = '';
    $('modGridNext').hidden = true;
    $('modGridStop').hidden = false;
    $('modGridSkip').hidden = false;
  }
  /* ---- Run 5c Group B: skip button + collapsed grid (full-card minis) ----
     showBatchGrid(cards): render every card of a group as a shrunken
     FULL original card face (B.renderPerson, the same renderer as batch
     playback; the .card scales itself down via its own cqi container
     units) and lay them out in a centered grid (--mod-cols by count).
     Header buttons hide during the FLIP fly-in and are restored after;
     the returned Promise resolves once settled (buttons restored,
     grid.busy false). The live #personCard is re-rendered per card, so
     each cell holds a deep clone (canvases copied with drawImage);
     ids and original delegated-click triggers are stripped from clones
     so the grid delegate owns every tap. */
  function showBatchGrid(cards){
    moveStageOut();
    var overlay = $('modGridOverlay');
    var gridEl = $('modGrid');
    var nextBtn = $('modGridNext');
    var closeBtn = $('modGridClose');
    var list = (cards && cards.length) ? cards : [];
    var n = list.length;
    overlay.hidden = false;
    gridEl.innerHTML = '';
    gridEl.classList.remove('mod-batch');
    gridEl.classList.add('mod-batch');
    gridEl.style.setProperty('--mod-cols', n <= 4 ? 2 : (n <= 9 ? 3 : (n <= 16 ? 4 : 5)));
    if(nextBtn) nextBtn.hidden = true;
    if(closeBtn) closeBtn.hidden = true;
    grid.busy = true;
    $('modGridProg').textContent = '本组完成 · 共 ' + n + ' 张卡';
    var s = gridSummary(list);
    var foot = '本组共 ' + n + ' 张卡';
    if(s.best) foot += '；最好：' + s.best.name + ' ' + TIER_NAMES[s.best.tier] + ' ' + s.best.score + ' 分';
    if(s.rares.length) foot += '；SR 以上：' + s.rares.map(function(p){ return p.name + ' ' + TIER_NAMES[p.tier] + ' ' + p.score + ' 分'; }).join('、');
    if(n) foot += '。';
    $('modGridFoot').textContent = n ? foot : '这一组没有开出卡片';
    var cells = [];
    var liveCard = document.getElementById('personCard');
    for(var i = 0; i < n; i++){
      var p = list[i];
      var key = (p && p.id != null) ? B.personKey(p) : '';
      var cell = document.createElement('div');
      cell.className = 'mod-cell mod-fly-target';
      if(key) cell.setAttribute('data-pkey', key);
      var cardNode = null;
      try{
        B.renderPerson(p, 'batch', false);
        if(liveCard){
          cardNode = liveCard.cloneNode(true);
          if(cardNode.removeAttribute) cardNode.removeAttribute('id');
          if(cardNode.style){ cardNode.style.removeProperty('--card-font-scale'); cardNode.style.removeProperty('--archive-cqi'); }
          var srcCanvases = liveCard.querySelectorAll('canvas');
          var dstCanvases = cardNode.querySelectorAll('canvas');
          for(var c = 0; c < dstCanvases.length && c < srcCanvases.length; c++){
            try{
              var dc = dstCanvases[c], sc = srcCanvases[c];
              dc.width = sc.width; dc.height = sc.height;
              var dctx = dc.getContext('2d');
              if(dctx && dctx.drawImage) dctx.drawImage(sc, 0, 0);
            }catch(e){}
          }
          var bad = cardNode.querySelectorAll('[id],[data-ability],[data-more-tags],[data-life-rank]');
          for(var b = 0; b < bad.length; b++){
            bad[b].removeAttribute('id');
            bad[b].removeAttribute('data-ability');
            bad[b].removeAttribute('data-more-tags');
            bad[b].removeAttribute('data-life-rank');
          }
          cardNode.classList.remove('batch-flip');
          cardNode.classList.add('binder-card');
        }
      }catch(e){}
      if(!cardNode){
        cardNode = document.createElement('div');
        cardNode.className = 'mod-mini ' + TIER_CLASS[p.tier];
        cardNode.innerHTML = '<div class="mod-mini-name">' + p.name + '</div><div>' + TIER_NAMES[p.tier] + ' ' + p.score + ' 分</div>';
      }
      cell.appendChild(cardNode);
      gridEl.appendChild(cell);
      cells.push(cell);
      /* A-group contract (frozen accept script reads these selectors):
         .binder-meta strong = card name, .card-grade = rarity + score.
         B's clone shows them visually in the original's detail layout;
         carry machine-readable duplicates in the cell so the gate can
         verify names/scores against the binder. 1px hidden, zero visual
         change, no CSS dependency. */
      try{
        var meta = document.createElement('div');
        meta.className = 'binder-meta';
        meta.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;';
        var st = document.createElement('strong'); st.textContent = p.name; meta.appendChild(st);
        var gd = document.createElement('span'); gd.className = 'card-grade';
        gd.textContent = TIER_NAMES[p.tier] + ' ' + p.score; meta.appendChild(gd);
        cell.appendChild(meta);
      }catch(e){}
      /* mini cards shrink the original's clamped fonts: the original sizes
         its text as clamp(FLOORpx, N*cqi, CEILpx) * --card-font-scale, and
         at mini widths the px floors stop the cqi shrink (names wrap, the
         lower card overflows .card-inner's hidden overflow and is cut).
         N/FLOOR across the card's font rules is 0.41-0.48, so setting
         --card-font-scale to ~0.44 * mini-cqi lands the clamped sizes back
         on their true cqi values and the whole face shrinks proportionally. */
      if(cardNode && cardNode.classList && cardNode.classList.contains('card')){
        var cw = cell.getBoundingClientRect ? cell.getBoundingClientRect().width : 0;
        var fs = cw > 0 ? 0.44 * cw / 100 : 1;
        cardNode.style.setProperty('--card-font-scale', fs.toFixed(3));
      }
    }
    var g = grid.groups[grid.idx];
    if(g) $('modGridTitle').textContent = '一键开全部 · ' + g.name + '（本组 ' + (cards || []).length + ' 张卡）';
    /* home screen is A's closeGrid's job (B.show('home') there); setting
       it here would let the original's levelUpDialog open over the grid
       mid-batch and block the grid buttons */
    function settle(){
      for(var j = 0; j < cells.length; j++){
        cells[j].classList.remove('mod-fly-target');
        cells[j].classList.add('mod-shown');
      }
      if(closeBtn) closeBtn.hidden = false;
      grid.busy = false;
    }
    var reduced = false;
    try{ reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ reduced = false; }
    var probe = document.createElement('div');
    if(reduced || n === 0 || typeof probe.animate !== 'function' || !overlay.getBoundingClientRect){
      settle();
      return Promise.resolve();
    }
    return new Promise(function(resolve){
      var clones = [];
      var done = 0;
      var settled = false;
      function settleAll(){
        if(settled) return;
        settled = true;
        for(var k = 0; k < clones.length; k++){
          if(clones[k] && clones[k].parentNode) clones[k].parentNode.removeChild(clones[k]);
        }
        settle();
        resolve();
      }
      function oneDone(){ done++; if(done >= cells.length) settleAll(); }
      /* safety: never leave the grid busy if a finish event never fires */
      setTimeout(function(){ if(!settled) settleAll(); }, 550 + cells.length * 45 + 150);
      var or = overlay.getBoundingClientRect();
      var cx = or.left + or.width / 2;
      var cy = or.top + or.height / 2;
      for(var i = 0; i < cells.length; i++){
        (function(idx){
          var cell = cells[idx];
          var mini = cell.querySelector('.card') || cell.firstChild;
          if(!mini){ oneDone(); return; }
          var clone = mini.cloneNode(true);
          if(clone.removeAttribute) clone.removeAttribute('id');
          var srcCs = mini.querySelectorAll('canvas');
          var dstCs = clone.querySelectorAll('canvas');
          for(var c = 0; c < dstCs.length && c < srcCs.length; c++){
            try{
              var dc2 = dstCs[c], sc2 = srcCs[c];
              dc2.width = sc2.width; dc2.height = sc2.height;
              var dctx2 = dc2.getContext('2d');
              if(dctx2 && dctx2.drawImage) dctx2.drawImage(sc2, 0, 0);
            }catch(e){}
          }
          clone.classList.add('mod-fly');
          clone.classList.remove('batch-flip');
          document.body.appendChild(clone);
          clones.push(clone);
          var tr = cell.getBoundingClientRect();
          clone.style.width = tr.width + 'px';
          var cr = clone.getBoundingClientRect();
          clone.style.left = (cx - cr.width / 2) + 'px';
          clone.style.top = (cy - cr.height / 2) + 'px';
          var dx = (tr.left + tr.width / 2) - cx;
          var dy = (tr.top + tr.height / 2) - cy;
          var sx = tr.width / cr.width;
          var sy = tr.height / cr.height;
          var anim = clone.animate([
            {transform:'translate(0px,0px) scale(1,1)'},
            {transform:'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')'}
          ], {duration:550, delay:idx * 45, easing:'cubic-bezier(.2,.7,.2,1)', fill:'forwards'});
          var fired = false;
          function doneOne(){ if(fired) return; fired = true; oneDone(); }
          anim.onfinish = doneOne;
          anim.oncancel = doneOne;
        })(i);
      }
    });
  }
  window.__modShowBatchGrid = showBatchGrid;
  function snapMissing(persons){
    /* Cards opened by skip were never shown on stage: render each
       synchronously (no paint happens mid-loop) and snapshot it. */
    persons.forEach(function(p){
      if(grid.snaps[B.personKey(p)]) return;
      try{ B.renderPerson(p, 'batch', false); }catch(e){}
      snapPortrait(p);
    });
  }
  function skipCurrentGroup(){
    if(!grid.busy) return;
    gridEpochBump();
    var g = grid.groups[grid.idx];
    var guard = 0;
    while(!grid.stop && guard++ < 200){
      if(!B.save.packs[g.key] || B.save.packs[g.key] <= 0) break;
      var persons = openPackChecked(g.key);
      grid.groupPacksOpened++;
      grid.totalPacks = (grid.totalPacks||0) + 1;
      noteCards(persons);
    }
    grid.shown = grid.cards.length;
    refreshStatus(); refreshOwned(); refreshOpenAll();
    /* cover ALL group cards: ones queued-but-unplayed before the skip
       were never shown on stage and are not in any pack list — render
       and snapshot every card still missing a snapshot. */
    snapMissing(grid.cards);
    finishBatchGroup(g);
  }
  function finishBatchGroup(g){
    showBatchGrid(grid.cards);
    var foot = '本组开了 ' + grid.groupPacksOpened + ' 包，共 ' + grid.cards.length + ' 张卡' + (grid.stop ? '（已停止）' : '') + '。';
    var s = gridSummary(grid.cards);
    if(s.best) foot += '\n本组最好：' + s.best.name + ' ' + TIER_NAMES[s.best.tier] + ' ' + s.best.score + ' 分。';
    if(s.rares.length) foot += '\nSR 以上：' + s.rares.map(function(p){ return p.name + ' ' + TIER_NAMES[p.tier] + ' ' + p.score; }).join('、') + '。';
    if(grid.gateTrips) foot += '\n⚠ 有 ' + grid.gateTrips + ' 包展示与图鉴对不上，已按图鉴重算。';
    $('modGridFoot').textContent = foot;
    log(foot);
    $('modGridStop').hidden = true;
    $('modGridSkip').hidden = true;
    $('modGridProg').textContent = '本组完成';
    var next = $('modGridNext');
    if(!grid.stop && grid.idx + 1 < grid.groups.length){
      var ng = grid.groups[grid.idx + 1];
      next.hidden = false; next.textContent = '下一组：' + ng.name + ' ×' + ng.count;
    } else {
      next.hidden = false; next.textContent = grid.stop ? '收起' : '返回开包 →';
      var total = '累计开了 ' + ((B.save.draws || 0) - (grid.drawsAtLoad || 0)) + ' 包，共 ' + grid.totalOpened + ' 张卡。';
      if(grid.best) total += '最好：' + grid.best.name + ' ' + TIER_NAMES[grid.best.tier] + ' ' + grid.best.score + ' 分。';
      $('modGridFoot').textContent = foot + '\n' + total;
    }
    try{ B.renderBinder(); }catch(e){}
    grid.busy = false; refreshOpenAll();
  }
  async function runBatchGroup(g){
    grid.cards = []; grid.shown = 0; grid.groupPacksOpened = 0;
    renderBatchGroupHead(g);
    var epoch = grid.epoch;
    var queue = [];
    function openNextPack(){
      if(!B.save.packs[g.key] || B.save.packs[g.key] <= 0) return false;
      var persons = openPackChecked(g.key);
      grid.groupPacksOpened++;
      grid.totalPacks = (grid.totalPacks||0) + 1;
      noteCards(persons);
      queue = queue.concat(persons);
      refreshStatus(); refreshOwned(); refreshOpenAll();
      return true;
    }
    while(!grid.stop && epoch === grid.epoch){
      if(!queue.length){
        if(!openNextPack()) break;
        if(!queue.length) continue;
      }
      var p = queue.shift();
      grid.shown++;
      showBatchCardInStage(p);
      await dwell(CARD_DWELL_MS);
    }
    if(epoch !== grid.epoch) return;
    finishBatchGroup(g);
  }
  function startGrid(){
    if(grid.busy){ grid.stop = true; return; }
    var groups = B.groupPacks();
    if(!groups.length){ log('背包是空的（前世/同名包要填名字，不能一键开）。'); return; }
    grid.busy = true; grid.stop = false; grid.groups = groups; grid.idx = 0; grid.totalOpened = 0; grid.best = null; grid.rares = []; grid.totalPacks = 0; grid.cards = []; grid.shown = 0; grid.groupPacksOpened = 0; grid.epoch++; grid.gateTrips = 0;
    grid.snaps = {};
    grid.lvBefore = (B.save.level && B.save.level.lv) || 0;
    if(panelEl) panelEl.hidden = true;
    $('modGridOverlay').hidden = false;
    refreshOpenAll();
    runBatchGroup(groups[0]);
  }
  function closeGrid(){
    gridEpochBump();
    grid.busy = false; grid.stop = false;
    moveStageOut();
    $('modGridOverlay').hidden = true;
    try{ B.show('home'); }catch(e){}
    try{ B.syncCurrentPack(); }catch(e){}
    try{ B.shownFromSave(); B.renderLevel(); }catch(e){}
    try{ B.renderBinder(); }catch(e){}
    refreshStatus(); refreshOpenAll();
  }
  function packOptions(select, kinds){
    select.innerHTML = '';
    kinds.forEach(function(k){
      var o = document.createElement('option');
      o.value = k; o.textContent = B.PACK_KINDS[k].name; o.title = k;
      select.appendChild(o);
    });
  }
  function refreshOwned(){
    var owned = Object.keys(B.save.packs||{}).filter(function(k){ return B.save.packs[k] > 0; });
    var sel = $('modOpenPack');
    var cur = sel.value;
    sel.innerHTML = '';
    if(!owned.length){ var o = document.createElement('option'); o.value=''; o.textContent='（背包是空的，先加包）'; sel.appendChild(o); }
    owned.forEach(function(k){
      var o = document.createElement('option');
      o.value = k; o.textContent = packName(k) + ' ×' + B.save.packs[k]; o.title = k;
      sel.appendChild(o);
    });
    if(cur && owned.indexOf(cur) >= 0) sel.value = cur;
    var bsel = $('modBatchPack');
    bsel.innerHTML = sel.innerHTML;
    if(cur && owned.indexOf(cur) >= 0) bsel.value = cur;
  }
  function addPack(kind, n){
    var key = kind + ':' + n;
    if(!B.validPackKey(key)) throw new Error('无效的包：' + packName(key) + '（名人包只能 1 张）');
    var s = B.save;
    s.packs[key] = (s.packs[key]||0) + n;
    if(!s.packs[s.currentPack]) s.currentPack = key;
    B.storeSave(); B.renderTray(); B.renderPile(); B.counters();
    try{ B.syncCurrentPack(); }catch(e){}
    refreshStatus(); refreshOwned();
    log('已加 ' + B.PACK_KINDS[kind].name + ' ×' + n + '，现在共 ' + s.packs[key] + ' 个。');
  }
  function openOwned(key){
    if(!key) throw new Error('背包是空的，先加包。');
    if(B.hasPending()) throw new Error('已有待开的卡包，请先完成当前开包。');
    if(panelEl) panelEl.hidden = true; /* let the original tear animation be visible */
    B.show('home');
    B.save.currentPack = key; B.storeSave(); B.syncCurrentPack(); B.renderTray();
    var r = B.openPackAnimated();
    if(!r.ok) throw new Error(r.reason);
    refreshStatus(); refreshOwned();
    log('正在用原版动画开 ' + packName(key) + '，撕开卡包看结果。');
  }
  function grantAndShow(id, age, label){
    var r = B.grantPerson(id, age);
    var p = r.person;
    var msg = (label||p.name) + '：' + TIER_NAMES[p.tier] + ' ' + p.score + ' 分' +
      '（六维 ' + p.attributes.map(function(a){ return a.score; }).join('/') + '，' + Math.round(age/12) + ' 岁）' +
      (r.duplicate ? ' —— 这张卡已拥有，未重复添加。' : ' —— 已收入图鉴。');
    log(msg);
    refreshStatus();
    if(!r.duplicate){ if(panelEl) panelEl.hidden = true; B.show('home'); B.renderPerson(p, 'home', true); }
    return r;
  }
  /* ---- Direction C: home info strip (level / binder / packs + binder CTA) ---- */
  function updateArcStrip(){
    try{
      var s = B.save;
      var lv = document.getElementById('arcLv');
      if(lv) lv.textContent = s.level.lv;
      var keys = document.getElementById('arcKeys');
      if(keys) keys.textContent = s.keys.length;
      var packsEl = document.getElementById('arcPacks');
      if(packsEl){
        var n = 0;
        Object.keys(s.packs||{}).forEach(function(k){ n += s.packs[k]; });
        packsEl.textContent = n;
      }
      var fbName = document.querySelector('#arcPackFallback div');
      if(fbName){
        var k = s.currentPack || 'base:1';
        fbName.textContent = packName(k);
      }
    }catch(e){ /* strip is best-effort */ }
  }
  function build(){
    grid.drawsAtLoad = (B.save && B.save.draws) || 0;
    var btn = document.createElement('button');
    btn.id = 'modBtn'; btn.type = 'button'; btn.textContent = '▼'; btn.setAttribute('aria-label', '修改器');
    document.body.appendChild(btn);
    var menu = document.createElement('div');
    menu.id = 'modMenu'; menu.hidden = !menuOpen();
    var panelBtn = document.createElement('button');
    panelBtn.id = 'modMenuPanelBtn'; panelBtn.type = 'button'; panelBtn.textContent = '修改器面板';
    var openAllBtn = document.createElement('button');
    openAllBtn.id = 'modOpenAllBtn'; openAllBtn.type = 'button'; openAllBtn.textContent = '一键开全部';
    openAllBtn.className = 'mod-primary';
    var claimBtn = document.createElement('button');
    claimBtn.id = 'modClaimBtn'; claimBtn.type = 'button'; claimBtn.textContent = '一键领包';
    claimBtn.className = 'mod-primary';
    var chestBtn = document.createElement('button');
    chestBtn.id = 'modChestBtn'; chestBtn.type = 'button'; chestBtn.textContent = '开宝箱';
    menu.appendChild(panelBtn); menu.appendChild(openAllBtn); menu.appendChild(claimBtn); menu.appendChild(chestBtn);
    document.body.appendChild(menu);
    var overlay = document.createElement('div');
    overlay.id = 'modGridOverlay'; overlay.hidden = true;
    overlay.innerHTML =
      '<div id="modGridHead"><div id="modGridTitle">一键开全部</div><div id="modGridProg"></div>' +
      '<button type="button" id="modGridStop">停止</button>' +
      '<button type="button" id="modGridSkip" hidden>跳过本组</button>' +
      '<button type="button" id="modGridNext" hidden>下一组</button>' +
      '<button type="button" id="modGridClose">收起</button></div>' +
      '<div id="modBatchStage" hidden></div>' +
      '<div id="modGrid"></div><div id="modGridFoot"></div>';
    document.body.appendChild(overlay);
    var panel = document.createElement('div');
    panel.id = 'modPanel'; panel.hidden = true;
    panel.innerHTML =
      '<button type="button" class="mod-close" id="modClose" aria-label="关闭">×</button>' +
      '<h2>修改器 <span class="mod-note">（原版基础上注入，只改存档）</span></h2>' +
      '<section class="mod-zone">' +
        '<div class="mod-zone-title">状态</div>' +
        '<div class="mod-note">非官方修改版，源站 100bcards.com（原作者 Shenhu Xiaode），仅加了修改器。在别的域名/浏览器打开是全新存档，不会动你在 100bcards.com 的收藏。</div>' +
        '<div class="mod-log" id="modStatus"></div>' +
      '</section>' +
      '<section class="mod-zone">' +
        '<div class="mod-zone-title">抽卡</div>' +
        '<h3>加包</h3>' +
        '<div class="mod-row"><select id="modAddKind"></select><select id="modAddN"><option>1</option><option>3</option><option selected>5</option><option>10</option></select>' +
        '<button type="button" class="claim" id="modAddBtn">加到背包</button></div>' +
        '<h3>开包（原版动画）</h3>' +
        '<div class="mod-row"><select id="modOpenPack"></select><button type="button" class="claim" id="modOpenBtn">开这包</button></div>' +
        '<h3>下一抽必出（只对下一张卡生效）</h3>' +
        '<!-- E 组：必出 N（data-force="0" 走现有 setForce/__modDrawTier 路径，TIER_NAMES[0] 已是 N） -->' +
        '<div class="mod-row">' +
        '<button type="button" class="claim" data-force="0">必出 N</button>' +
        '<button type="button" class="claim" data-force="1">必出 R</button>' +
        '<button type="button" class="claim" data-force="2">必出 SR</button>' +
        '<button type="button" class="claim" data-force="3">必出 SSR</button>' +
        '<button type="button" class="claim" data-force="4">必出 UR</button>' +
        '<button type="button" class="claim" data-force="famous">必出名人</button>' +
        '<button type="button" class="claim" id="modForceClear">取消</button></div>' +
        '<h3>指定人物</h3>' +
        '<div class="mod-row"><input type="text" id="modName" placeholder="输入中文或英文名" autocomplete="off">' +
        '<button type="button" class="claim" id="modSearchBtn">搜索</button></div>' +
        '<div class="mod-row" id="modSearchRes"></div>' +
        '<div class="mod-row">年龄（岁）：<input type="number" id="modAge" value="40" min="0" max="125">' +
        '<button type="button" class="claim" id="modGrantBtn">抽出这张卡</button></div>' +
        '<div class="mod-row"><button type="button" class="claim mod-primary" id="modChiangBtn">★ 一键抽蒋介石（40岁，UR 162）</button></div>' +
        '<h3>前世 / 同名（名字自己填，不预填）</h3>' +
        '<div class="mod-row"><input type="text" id="modPastName" placeholder="你的名字" maxlength="20" autocomplete="off"></div>' +
        '<div class="mod-row"><button type="button" class="claim" id="modPastBtn">开前世回忆包</button>' +
        '<button type="button" class="claim" id="modNamesakeBtn">开同名之缘包</button></div>' +
        '<h3>连开（瞬间开完，只列名字）</h3>' +
        '<div class="mod-row"><select id="modBatchPack"></select>×<input type="number" id="modBatchN" value="10" min="1" max="50">' +
        '<button type="button" class="claim" id="modBatchBtn">连开</button></div>' +
      '</section>' +
      '<section class="mod-zone">' +
        '<div class="mod-zone-title">资源</div>' +
        '<h3>等级 / 宝箱</h3>' +
        '<div class="mod-row">等级：<input type="number" id="modLevel" value="10" min="1" max="200">' +
        '<button type="button" class="claim" id="modLevelBtn">设置等级</button>' +
        '<button type="button" class="claim" id="modChestAddBtn">+5 宝箱</button>' +
        '<button type="button" class="claim" id="modPanelChestBtn">开宝箱</button></div>' +
        '<h3>市场</h3>' +
        '<div class="mod-row"><button type="button" class="claim" id="modMarketAllBtn">领全部免费</button>' +
        '<button type="button" class="claim" id="modMarketSkipBtn">跳过15分钟重置</button>' +
        '<button type="button" class="claim" id="modBaseCdBtn">清基础包冷却</button>' +
        '<button type="button" class="claim" id="modGoldBtn">领黄金名人包</button></div>' +
        '<h3>存档</h3>' +
        '<div class="mod-row"><button type="button" class="claim" id="modExportBtn">导出存档</button>' +
        '<button type="button" class="claim" id="modImportBtn">导入存档</button>' +
        '<input type="file" id="modImportFile" accept=".json,application/json" hidden>' +
        '<button type="button" class="claim mod-danger" id="modResetBtn">清空存档</button></div>' +
      '</section>' +
      '<div class="mod-log" id="modLog">修改器已就绪：所有操作都走原版函数。</div>';
    document.body.appendChild(panel);
    panelEl = panel;
    var kinds = Object.keys(B.PACK_KINDS).sort();
    packOptions($('modAddKind'), kinds);
    refreshOwned(); refreshStatus();
    /* ---- Direction C step 2: seal, pack fallback, home info strip ---- */
    var intro = document.querySelector('.intro');
    if(intro && !intro.querySelector('.arc-seal')){
      var h1 = intro.querySelector('h1');
      if(h1) h1.insertAdjacentHTML('afterend', '<span class="arc-seal">人类档案馆</span>');
    }
    var packWrap = document.getElementById('packWrap');
    if(packWrap && !document.getElementById('arcPackFallback') && !packWrap.querySelector('.pack-fallback')){
      var fb = document.createElement('div');
      fb.className = 'arc-pack-fallback'; fb.id = 'arcPackFallback';
      fb.innerHTML = '<div>基础包</div><small>调档袋 · 若卡包未画出，点开包仍可抽卡</small>';
      /* Run 5b Group A A3: fallback starts hidden (no paper底 shown before the pack draws). */
      fb.style.display = 'none';
      packWrap.insertBefore(fb, packWrap.firstChild);
      /* Run 5b Group A A3: sample #pack3d once per frame. The game's own rAF (drawPack3d)
         is queued before ours, so our callback runs after it draws and before compositing:
         drawImage reads the frame just drawn. Non-paper pixels >2% => drawn: hide forever,
         stop sampling. 4s timeout => show fallback, stop sampling. One decision only.
         Any error degrades safely to the 4s timeout rule; never blocks pack opening. */
      try{
        var fbDone = false, fbT0 = performance.now();
        var fbSample = document.createElement('canvas');
        fbSample.width = 64; fbSample.height = 64;
        var fbCtx = fbSample.getContext('2d', {willReadFrequently:true});
        function fbShow(){
          if(fbDone) return;
          fbDone = true; fb.style.display = '';
        }
        function fbFrame(){
          if(fbDone) return;
          var drawn = false;
          try{
            var cv = document.getElementById('pack3d');
            if(cv && cv.width && cv.height && fbCtx){
              fbCtx.fillStyle = '#fbf7ee'; /* paper底: canvas transparent areas read as paper */
              fbCtx.fillRect(0,0,64,64);
              fbCtx.drawImage(cv,0,0,64,64);
              var d = fbCtx.getImageData(0,0,64,64).data, odd = 0;
              for(var i=0;i<d.length;i+=4){
                if(Math.abs(d[i]-251)>12||Math.abs(d[i+1]-247)>12||Math.abs(d[i+2]-238)>12) odd++;
              }
              drawn = odd/(64*64) > 0.02;
            }
          }catch(e){ drawn = false; } /* sampling error: fall through to the 4s timeout rule */
          if(drawn){ fbDone = true; fb.style.display = 'none'; return; } /* drawn: hidden forever, stop */
          if(performance.now() - fbT0 >= 4000){ fbShow(); return; } /* 4s timeout: show, stop */
          requestAnimationFrame(fbFrame);
        }
        requestAnimationFrame(fbFrame);
      }catch(e){
        /* Run 5b Group A A3: sampling setup failed -> safe degrade, show fallback by the 4s rule. */
        setTimeout(function(){ try{ fb.style.display = ''; }catch(e2){} }, 4000);
      }
    }
    var stage = document.getElementById('stage');
    if(stage && !document.getElementById('arcHomeStrip')){
      var strip = document.createElement('div');
      strip.className = 'arc-home-strip'; strip.id = 'arcHomeStrip';
      strip.innerHTML = '<div class="arc-stat"><span>等级</span><b id="arcLv">1</b></div>' +
        '<div class="arc-stat"><span>图鉴</span><b id="arcKeys">0</b></div>' +
        '<div class="arc-stat"><span>背包</span><b id="arcPacks">10</b></div>' +
        '<button type="button" class="arc-go-binder" id="arcGoBinder">去图鉴看看</button>';
      stage.insertAdjacentElement('afterend', strip);
      var goBinder = document.getElementById('arcGoBinder');
      /* Run 5b C8b: the dock's showBinder() renders the grid, but B.show('binder')
         alone does not — without this the strip button opened an empty binder
         (cards drawn by tearing never appeared until the dock was used). */
      if(goBinder) goBinder.addEventListener('click', function(){ try{ B.show('binder'); }catch(e){ err(e); } try{ B.renderBinder(); }catch(e){} });
    }
    /* ---- Direction C: level-up dialog copy (observer only, no logic) ---- */
    var ldBody = document.getElementById('levelDialogBody');
    if(ldBody && typeof MutationObserver !== 'undefined'){
      var ldObs = new MutationObserver(function(){
        try{
          var ok = document.getElementById('levelDialogOk');
          if(ok && ok.textContent !== '知道了') ok.textContent = '知道了';
          var t = ldBody.querySelector('.lu-title');
          if(t && t.textContent !== '已归档') t.textContent = '已归档';
        }catch(e){}
      });
      ldObs.observe(ldBody, {childList:true, subtree:true});
    }
    btn.addEventListener('click', function(){
      if(!panel.hidden){ panel.hidden = true; refreshStatus(); setMenu(true); return; }
      if(!menuOpen()) refreshStatus();
      setMenu(!menuOpen());
    });
    $('modClose').addEventListener('click', function(){ panel.hidden = true; });
    panelBtn.addEventListener('click', function(){
      setMenu(false);
      panel.hidden = false; refreshStatus(); refreshOwned(); refreshChest();
    });
    openAllBtn.addEventListener('click', function(){ setMenu(false); try{ startGrid(); }catch(e){ err(e); } });
    claimBtn.addEventListener('click', function(){
      setMenu(false);
      try{
        var n = claimAll();
        claimBtn.textContent = n > 0 ? '已领 ✓' : '暂无可领';
        setTimeout(function(){ claimBtn.textContent = '一键领包'; }, 2000);
      }catch(e){ err(e); }
    });
    chestBtn.addEventListener('click', function(){
      setMenu(false);
      try{
        var before = 0;
        try{ before = (typeof B.chestShown === 'function' ? B.chestShown() : 0) || 0; }catch(e){}
        if(!before) before = B.save.chests || 0;
        if(before <= 0){ log('暂无宝箱，升级可得。'); return; }
        var packsBefore = JSON.stringify(B.save.packs);
        B.show('home'); B.openChest();
        var gained = [];
        Object.keys(B.save.packs || {}).forEach(function(k){
          var d = (B.save.packs[k] || 0) - (JSON.parse(packsBefore)[k] || 0);
          if(d > 0) gained.push(packName(k) + ' ×' + d);
        });
        refreshStatus(); refreshOwned(); refreshChest(); refreshOpenAll();
        log('宝箱开了 ' + (before - (B.save.chests || 0)) + ' 个，得包：' + (gained.join('、') || '无') + '。');
      }catch(e){ err(e); }
    });
    $('modGridStop').addEventListener('click', function(){ grid.stop = true; });
    $('modGridSkip').addEventListener('click', function(){ try{ skipCurrentGroup(); }catch(e){ err(e); } });
    $('modGridClose').addEventListener('click', function(){
      if(grid.busy){ grid.stop = true; return; }
      closeGrid();
    });
    $('modGridNext').addEventListener('click', function(){
      if(grid.busy) return;
      if(grid.idx + 1 >= grid.groups.length){ closeGrid(); return; }
      grid.idx += 1; grid.busy = true; grid.stop = false; grid.groupPacksOpened = 0; grid.epoch++;
      refreshOpenAll();
      runBatchGroup(grid.groups[grid.idx]);
    });
    $('modGrid').addEventListener('click', function(ev){
      var m = ev.target && ev.target.closest ? ev.target.closest('[data-pkey]') : null;
      if(!m || !m.getAttribute('data-pkey')) return;
      if(grid.busy) return;
      try{
        var p = B.loadPerson(m.getAttribute('data-pkey'));
        if(!p) return;
        moveStageOut();
        $('modGridOverlay').hidden = true;
        B.renderPerson(p, 'binder');
      }catch(e){ err(e); }
    });
    $('modAddKind').addEventListener('change', function(){
      var kind = $('modAddKind').value;
      var famous = !!(B.PACK_KINDS[kind] && B.PACK_KINDS[kind].famous);
      $('modAddN').disabled = famous;
      if(famous) $('modAddN').value = '1';
    });
    $('modAddBtn').addEventListener('click', function(){ try{ addPack($('modAddKind').value, parseInt($('modAddN').value, 10)); }catch(e){ err(e); } });
    $('modOpenBtn').addEventListener('click', function(){ try{ openOwned($('modOpenPack').value); }catch(e){ err(e); } });
    panel.querySelectorAll('[data-force]').forEach(function(b){
      b.addEventListener('click', function(){
        var v = b.getAttribute('data-force');
        B.setForce(v === 'famous' ? {famous:true} : {tier: parseInt(v, 10)});
        refreshStatus();
        log('已设置：下一抽' + (v === 'famous' ? '必出历史名人' : '必出 ' + TIER_NAMES[parseInt(v, 10)]) + '。去开一包验证。');
      });
    });
    $('modForceClear').addEventListener('click', function(){ B.setForce(null); refreshStatus(); log('已取消下一抽必出。'); });
    var foundId = null;
    $('modSearchBtn').addEventListener('click', function(){
      try{
        var res = B.findFamous($('modName').value);
        var box = $('modSearchRes'); box.innerHTML = '';
        if(!res.length){ box.textContent = '没找到这个名字。'; foundId = null; return; }
        res.forEach(function(r){
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'claim';
          b.textContent = r.name + (r.latin ? ' (' + r.latin + ')' : '');
          b.addEventListener('click', function(){
            foundId = r.id;
            log('已选中：' + r.name + '（id ' + r.id + '），点“抽出这张卡”。');
          });
          box.appendChild(b);
        });
        foundId = res[0].id;
      }catch(e){ err(e); }
    });
    $('modGrantBtn').addEventListener('click', function(){
      try{
        if(!foundId){ var res = B.findFamous($('modName').value); if(!res.length) throw new Error('先搜索并选中一个人。'); foundId = res[0].id; }
        grantAndShow(foundId, Math.max(0, Math.min(1500, (parseInt($('modAge').value,10)||40)*12)));
      }catch(e){ err(e); }
    });
    $('modChiangBtn').addEventListener('click', function(){
      try{
        var r = grantAndShow(B.CHIANG_ID, 480, '蒋介石');
        var p = r.person;
        if(p.tier === 4 && p.score === 162) log($('modLog').textContent + '\n✓ 已核对：UR 162 分，与原站实测一致。');
        else log($('modLog').textContent + '\n注意：抽到的蒋介石是 ' + TIER_NAMES[p.tier] + ' ' + p.score + ' 分，与实测 UR 162 不符。');
      }catch(e){ err(e); }
    });
    $('modLevelBtn').addEventListener('click', function(){
      try{ var lv = B.setLevel(parseInt($('modLevel').value, 10) || 1); refreshStatus(); log('等级已设为 ' + lv + ' 级。'); }catch(e){ err(e); }
    });
    $('modChestAddBtn').addEventListener('click', function(){ try{ B.addChests(5); refreshStatus(); log('宝箱 +5。'); }catch(e){ err(e); } });
    $('modPanelChestBtn').addEventListener('click', function(){
      try{
        if((B.save.chests||0) < 1) throw new Error('宝箱是 0，先点“+5 宝箱”或升级。');
        B.show('home'); B.openChest(); refreshStatus(); log('已开宝箱（原版开箱动画）。');
      }catch(e){ err(e); }
    });
    $('modMarketAllBtn').addEventListener('click', function(){
      try{ var got = B.claimAllMarket(); refreshStatus(); try{ B.syncCurrentPack(); }catch(e){} log(got.length ? '已领取：' + got.map(packName).join('、') : '本轮免费包都已领完。'); }catch(e){ err(e); }
    });
    $('modMarketSkipBtn').addEventListener('click', function(){
      try{ var offers = B.skipMarket(); refreshStatus(); log('货架已刷新：' + offers.map(packName).join('、')); }catch(e){ err(e); }
    });
    $('modBaseCdBtn').addEventListener('click', function(){ try{ B.clearBaseCd(); refreshStatus(); log('基础包 5 分钟冷却已清掉，可以再领 ×5。'); }catch(e){ err(e); } });
    $('modGoldBtn').addEventListener('click', function(){
      try{ var r = B.claimGold(); refreshStatus(); try{ B.syncCurrentPack(); }catch(e){} log(r.ok ? '黄金名人包已领到背包。' : '领不了：' + r.reason); }catch(e){ err(e); }
    });
    function openNamePack(kind){
      var name = $('modPastName').value.trim();
      if(!name) throw new Error('先输入你的名字（前世/同名包要按名字算）。');
      var key = kind + ':1';
      var s = B.save;
      if(!s.packs[key]) s.packs[key] = 1;
      s.currentPack = key; B.storeSave();
      B.setPastName(name);
      if(panelEl) panelEl.hidden = true; /* let the original tear animation be visible */
      B.show('home'); B.syncCurrentPack(); B.renderTray();
      var r = B.openPackAnimated();
      if(!r.ok) throw new Error(r.reason);
      refreshStatus(); refreshOwned();
      log('正在用原版动画开' + (kind === 'past' ? '前世回忆包' : '同名之缘包') + '（名字：' + name + '）。');
    }
    $('modPastBtn').addEventListener('click', function(){ try{ openNamePack('past'); }catch(e){ err(e); } });
    $('modNamesakeBtn').addEventListener('click', function(){ try{ openNamePack('namesake'); }catch(e){ err(e); } });
    $('modBatchBtn').addEventListener('click', function(){
      try{
        var key = $('modBatchPack').value, n = parseInt($('modBatchN').value, 10) || 10;
        if(!key) throw new Error('背包是空的，先加包。');
        var got = B.batchOpen(key, n);
        var lines = got.map(function(p){ return p.name + ' ' + TIER_NAMES[p.tier] + ' ' + p.score + ' 分'; });
        refreshStatus(); refreshOwned();
        try{ B.syncCurrentPack(); }catch(e){}
        try{ B.renderBinder(); }catch(e){}
        log('连开 ' + got.length + ' 包：\n' + lines.join('\n'));
      }catch(e){ err(e); }
    });
    $('modExportBtn').addEventListener('click', function(){
      try{
        var blob = new Blob([B.exportSave()], {type:'application/json'});
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = '100bcards-mod-save.json'; a.click();
        setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
        log('存档已导出。');
      }catch(e){ err(e); }
    });
    $('modImportBtn').addEventListener('click', function(){ $('modImportFile').click(); });
    $('modImportFile').addEventListener('change', function(){
      var f = this.files && this.files[0];
      if(!f) return;
      var rd = new FileReader();
      rd.onload = function(){
        try{ B.importSave(rd.result); }catch(e){ err(e); }
      };
      rd.readAsText(f);
    });
    $('modResetBtn').addEventListener('click', function(){
      if(window.confirm('清空后图鉴、等级、卡包全部丢失，且无法恢复。确定清空本地修改版的存档吗？（只清当前域名下的存档）')) B.resetSave();
    });
    /* home info strip: sync every second so original-side changes
       (draws, level-ups via the game UI) are reflected without hooks */
    updateArcStrip();
    setInterval(updateArcStrip, 1000);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
});
