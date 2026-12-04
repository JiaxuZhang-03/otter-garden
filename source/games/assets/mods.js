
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
  // Reference interaction: select quantity, use original reveals, inspect sorted results.
  function escHtml(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  var multiResult=null, multiCards=[], onlyNew=false, summaryOpen=false, previewOpen=false;
  function refreshOpenAll(){
    refreshChest();
    var count=B.save.packs[B.save.currentPack]||0;
    var allowed=!['past','namesake'].includes(B.save.currentPack.split(':')[0]);
    var button=$('modMultiOpenBtn');
    if(button){button.hidden=!allowed||count<2;button.textContent='连开多包 ×'+count;}
  }
  function openMultiConfig(key){
    if(B.getScreen()!=='home'){
      B.openDialog('连开多包','<p>请先返回主页，完成当前卡片查看后再开包。</p>');return;
    }
    var groups=B.groupPacks();
    if(!groups.length){B.openDialog('连开多包','<p>暂无可连开的卡包。前世包和同名包需要填写名字，请单独开启。</p>');return;}
    key=groups.some(g=>g.key===key)?key:groups[0].key;
    var group=groups.find(g=>g.key===key),count=group.count;
    var choices=groups.map(g=>'<option value="'+escHtml(g.key)+'"'+(g.key===key?' selected':'')+'>'+escHtml(g.name)+' ×'+g.count+'</option>').join('');
    var presets=[5,10].filter(n=>n<=count).map(n=>'<button type="button" class="claim" data-multi-count="'+n+'">连开 '+n+' 包</button>').join('');
    B.openDialog('连开多包','<div class="multi-config"><label>卡包<select id="multiPackSelect">'+choices+'</select></label><p>'+group.cardsPerPack+' 张/包 · 当前库存 ×'+count+'</p><div class="multi-actions">'+presets+'<button type="button" class="claim" data-multi-count="'+count+'">全部开启（×'+count+'）</button></div><div class="multi-actions"><input id="multiCount" type="number" inputmode="numeric" min="1" max="'+count+'" value="'+Math.min(5,count)+'" aria-label="自定义包数"><button type="button" class="claim" data-multi-count="custom">确认连开</button></div><p id="multiMessage" role="status"></p></div>');
    $('multiPackSelect').addEventListener('change',e=>openMultiConfig(e.target.value));
  }
  function showMultiSummary(){
    var result=multiResult,newKeys=new Set(result.newKeys);
    summaryOpen=true;previewOpen=false;
    $('multiPreviewNav').hidden=true;
    var visible=multiCards.map((p,i)=>({p,i})).filter(({p})=>!onlyNew||newKeys.has(B.personKey(p)));
    var cards=visible.map(({p,i})=>'<button type="button" class="multi-result rarity-frame '+TIER_NAMES[p.tier]+'" data-multi-card="'+i+'"><canvas width="336" height="176" aria-hidden="true"></canvas><strong>'+escHtml(B.nameOf(p))+'</strong><span>'+TIER_NAMES[p.tier]+' · '+p.score+' 分'+(newKeys.has(B.personKey(p))?' · 新卡':'')+'</span></button>').join('');
    B.openDialog('连开结果','<p>开启 '+result.count+' 包 · 共 '+result.cards.length+' 张 · 新收录 '+result.newKeys.length+' 张</p><p>按稀有度、评分从高到低排列，点卡片查看详情。</p><div class="multi-actions"><button type="button" class="claim" id="multiOnlyNew" aria-pressed="'+onlyNew+'">只看新卡</button><button type="button" class="claim" id="multiDone">返回开包</button></div><div class="multi-results">'+(cards||'<p>本次没有新卡。</p>')+'</div>');
    $('dialogBody').querySelectorAll('.multi-result canvas').forEach((canvas,i)=>B.portrait(canvas,visible[i].p));
    $('multiOnlyNew').addEventListener('click',()=>{onlyNew=!onlyNew;showMultiSummary();});
    $('multiDone').addEventListener('click',()=>{$('dialog').close();});
  }
  function previewMultiCard(index){
    summaryOpen=false;previewOpen=true;
    $('dialog').close();
    B.renderPerson(multiCards[index],'binder',false);
    $('resultBackLabel').textContent='返回连开结果';
    var nav=$('multiPreviewNav');nav.hidden=false;
    nav.innerHTML='<button type="button" class="claim" data-multi-prev="'+(index-1)+'" '+(index===0?'disabled':'')+'>上一张</button><span>'+(index+1)+' / '+multiCards.length+'</span><button type="button" class="claim" data-multi-prev="'+(index+1)+'" '+(index===multiCards.length-1?'disabled':'')+'>下一张</button>';
  }
  function buildMultiOpen(){
    var button=document.createElement('button');
    button.id='modMultiOpenBtn';button.type='button';button.className='claim multi-open';
    $('stage').insertAdjacentElement('afterend',button);
    button.addEventListener('click',()=>openMultiConfig(B.save.currentPack));
    var skip=document.createElement('button');
    skip.id='multiSkip';skip.type='button';skip.textContent='跳过 · 查看结果';skip.className='claim';skip.hidden=true;
    document.body.appendChild(skip);
    skip.addEventListener('click',()=>B.finishMultiOpen());
    var nav=document.createElement('div');nav.id='multiPreviewNav';nav.className='multi-actions';nav.hidden=true;
    $('shareRow').insertAdjacentElement('beforebegin',nav);
    nav.addEventListener('click',e=>{var b=e.target.closest('[data-multi-prev]');if(b&&!b.disabled)previewMultiCard(Number(b.dataset.multiPrev));});
    $('resultBack').addEventListener('click',e=>{
      if(!previewOpen)return;e.preventDefault();e.stopImmediatePropagation();showMultiSummary();
    },true);
    $('dialog').addEventListener('close',()=>{
      if(!summaryOpen)return;
      summaryOpen=false;previewOpen=false;nav.hidden=true;
      B.returnFromMultiOpen();refreshStatus();refreshOwned();
    });
    $('dialogBody').addEventListener('click',e=>{
      var selected=e.target.closest('[data-multi-count]');
      if(selected){
        var input=$('multiCount'),count=selected.dataset.multiCount==='custom'?Number(input.value):Number(selected.dataset.multiCount);
        if(!Number.isInteger(count)||count<1||count>Number(input.max)){$('multiMessage').textContent='请输入 1 至 '+input.max+' 之间的整数。';return;}
        var key=$('multiPackSelect').value;
        $('dialog').close();
        if(B.startMultiOpen(key,count)){skip.hidden=false;skip.disabled=true;}
        else B.openDialog('暂时无法连开','<p>请等待当前开包或切换动画结束后重试。</p>');
        return;
      }
      var card=e.target.closest('[data-multi-card]');if(card)previewMultiCard(Number(card.dataset.multiCard));
    });
    window.addEventListener('multiopen:ready',()=>{skip.disabled=false;});
    window.addEventListener('multiopen:complete',e=>{
      skip.hidden=true;multiResult=e.detail;onlyNew=false;
      multiCards=multiResult.cards.slice().sort((a,b)=>b.tier-a.tier||b.score-a.score);
      showMultiSummary();refreshOpenAll();
    });
    new MutationObserver(refreshOpenAll).observe($('pileCount'),{childList:true,characterData:true,subtree:true});
    refreshOpenAll();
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
    buildMultiOpen();
    var btn = document.createElement('button');
    btn.id = 'modBtn'; btn.type = 'button'; btn.textContent = '▼'; btn.setAttribute('aria-label', '修改器');
    document.body.appendChild(btn);
    var menu = document.createElement('div');
    menu.id = 'modMenu'; menu.hidden = !menuOpen();
    var panelBtn = document.createElement('button');
    panelBtn.id = 'modMenuPanelBtn'; panelBtn.type = 'button'; panelBtn.textContent = '修改器面板';
    var openAllBtn = document.createElement('button');
    openAllBtn.id = 'modOpenAllBtn'; openAllBtn.type = 'button'; openAllBtn.textContent = '连开多包';
    openAllBtn.className = 'mod-primary';
    var claimBtn = document.createElement('button');
    claimBtn.id = 'modClaimBtn'; claimBtn.type = 'button'; claimBtn.textContent = '一键领包';
    claimBtn.className = 'mod-primary';
    var chestBtn = document.createElement('button');
    chestBtn.id = 'modChestBtn'; chestBtn.type = 'button'; chestBtn.textContent = '开宝箱';
    menu.appendChild(panelBtn); menu.appendChild(openAllBtn); menu.appendChild(claimBtn); menu.appendChild(chestBtn);
    document.body.appendChild(menu);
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
    openAllBtn.addEventListener('click', function(){ setMenu(false); try{ openMultiConfig(B.save.currentPack); }catch(e){ err(e); } });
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
