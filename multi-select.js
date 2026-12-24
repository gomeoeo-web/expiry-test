/* Batch Multi-Select Controller (Plan A gesture + Plan C flying stack motion)
 * Supports:
 * - Long-press (320ms) + continuous drag painting + edge auto-scroll
 * - Tap-to-toggle after lifting finger
 * - Move / Copy / Batch Delete across Today, Inventory, Pending, and Shared Space
 * - Undo snackbar (5s) for Move, Copy, and Delete
 * - Light, Dark, and AMOLED themes via multi-select.css tokens
 */
(function () {
  'use strict';

  const LONG_PRESS_MS = 320;
  const MOVE_CANCEL_PX = 10;
  const EDGE_SCROLL_TOP = 108;
  const EDGE_SCROLL_BOTTOM = 116;
  const EDGE_MAX_SPEED = 14;
  const UNDO_TIMEOUT_MS = 5000;
  const MAX_FLY_GHOSTS = 8;

  const ICONS = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    move: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>',
    pending: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path><path d="m3.3 7 8.7 5 8.7-5"></path><path d="M12 22V12"></path></svg>',
    shared: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>',
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>'
  };

  let host = null;
  let active = false;
  let scrubbing = false;
  let scrubMode = 'select'; // 'select' | 'deselect'
  let scope = null; // 'local' | 'pending' | 'shared'
  let scopeTab = null; // 'today' | 'inventory' | 'pending' | 'shared'
  const selectedIds = new Set();

  let pressTimer = 0;
  let pressPointerId = null;
  let pressStartX = 0;
  let pressStartY = 0;
  let pressCard = null;
  let pressCardId = null;
  let lastPointerY = 0;
  let lastPointerX = 0;
  let autoScrollRaf = 0;
  let lastHapticAt = 0;
  let suppressClickUntil = 0;
  let busy = false;

  // UI Elements
  let topBar = null;
  let topCountEl = null;
  let topAllBtn = null;
  let bottomBar = null;
  let btnMove = null;
  let btnCopy = null;
  let btnDelete = null;
  let sheetBackdrop = null;
  let sheetTitleEl = null;
  let sheetSubEl = null;
  let sheetOptionsEl = null;
  let sheetMode = 'move'; // 'move' | 'copy'
  let sheetOpen = false;
  let undoToast = null;
  let undoTimer = 0;
  let currentUndoFn = null;

  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  function haptic(style) {
    const now = performance.now();
    if (style === 'light' && now - lastHapticAt < 48) return;
    lastHapticAt = now;
    try {
      if (host && typeof host.haptic === 'function') host.haptic(style);
      else if (typeof window.appHaptic === 'function') window.appHaptic(style);
      else if (navigator.vibrate) navigator.vibrate(style === 'medium' ? 18 : 8);
    } catch {}
  }

  function getTabGrid(tab) {
    if (tab === 'today') return document.getElementById('itemsGrid');
    if (tab === 'inventory') return document.getElementById('inventoryItemsGrid');
    if (tab === 'pending') return document.getElementById('pendingItemsGrid');
    if (tab === 'shared') return document.getElementById('sharedItemsGrid');
    return null;
  }

  function getTabScope(tab) {
    if (tab === 'today' || tab === 'inventory') return 'local';
    if (tab === 'pending') return 'pending';
    if (tab === 'shared') {
      const f = host?.features110?.()?.sharedFilter?.() || 'active';
      if (f === 'active' || f === 'pending') return 'shared';
      return null;
    }
    return null;
  }

  function getCardId(card, currentScope) {
    if (!card) return null;
    if (currentScope === 'shared') return card.dataset.sharedId || null;
    return card.dataset.id || null;
  }

  function getVisibleSelectableCards() {
    const tab = active ? scopeTab : host?.currentTab?.();
    const grid = getTabGrid(tab);
    if (!grid) return [];
    const curScope = active ? scope : getTabScope(tab);
    if (!curScope) return [];
    return Array.from(grid.querySelectorAll('.ios-item-card')).filter(card => {
      if (card.closest('[hidden]') || card.style.display === 'none') return false;
      return !!getCardId(card, curScope);
    });
  }

  function findSelectableCardFromTarget(target) {
    if (!target || typeof target.closest !== 'function') return null;
    if (target.closest('button, input, select, textarea, a, [data-no-multiselect]')) return null;
    const card = target.closest('.ios-item-card');
    if (!card) return null;
    const tab = active ? scopeTab : host?.currentTab?.();
    const curScope = active ? scope : getTabScope(tab);
    if (!curScope) return null;
    const grid = getTabGrid(tab);
    if (!grid || !grid.contains(card)) return null;
    const id = getCardId(card, curScope);
    if (!id) return null;
    return { card, id, tab, scope: curScope };
  }

  function ensureCheckbox(card) {
    let box = card.querySelector(':scope > .ms-checkbox');
    if (!box) {
      box = document.createElement('span');
      box.className = 'ms-checkbox';
      box.setAttribute('aria-hidden', 'true');
      box.innerHTML = ICONS.check;
      card.appendChild(box);
    }
    return box;
  }

  function ensureUI() {
    if (topBar) return;

    topBar = document.createElement('div');
    topBar.className = 'ms-top-bar';
    topBar.setAttribute('role', 'toolbar');
    topBar.setAttribute('aria-label', '批次選取工具列');
    topBar.innerHTML = `
      <button type="button" class="ms-top-btn" data-ms-action="cancel">取消</button>
      <span class="ms-top-count" aria-live="polite">已選 0 項</span>
      <button type="button" class="ms-top-btn" data-ms-action="toggle-all">全選</button>
    `;
    topCountEl = topBar.querySelector('.ms-top-count');
    topAllBtn = topBar.querySelector('[data-ms-action="toggle-all"]');
    topBar.querySelector('[data-ms-action="cancel"]').addEventListener('click', () => exit());
    topAllBtn.addEventListener('click', () => toggleSelectAll());

    bottomBar = document.createElement('div');
    bottomBar.className = 'ms-bottom-bar';
    bottomBar.setAttribute('role', 'toolbar');
    bottomBar.setAttribute('aria-label', '批次操作');
    bottomBar.innerHTML = `
      <button type="button" class="ms-action-btn ms-btn-move" data-ms-action="move">${ICONS.move}<span>移動到</span></button>
      <button type="button" class="ms-action-btn ms-btn-copy" data-ms-action="copy">${ICONS.copy}<span>複製到</span></button>
      <button type="button" class="ms-action-btn ms-btn-delete" data-ms-action="delete">${ICONS.trash}<span>刪除</span></button>
    `;
    btnMove = bottomBar.querySelector('[data-ms-action="move"]');
    btnCopy = bottomBar.querySelector('[data-ms-action="copy"]');
    btnDelete = bottomBar.querySelector('[data-ms-action="delete"]');

    btnMove.addEventListener('click', () => openDestinationSheet('move'));
    btnCopy.addEventListener('click', () => openDestinationSheet('copy'));
    btnDelete.addEventListener('click', () => openDeleteConfirmSheet());

    sheetBackdrop = document.createElement('div');
    sheetBackdrop.className = 'ms-sheet-backdrop';
    sheetBackdrop.setAttribute('role', 'dialog');
    sheetBackdrop.setAttribute('aria-modal', 'true');
    sheetBackdrop.setAttribute('aria-hidden', 'true');
    sheetBackdrop.innerHTML = `
      <div class="ms-sheet" role="document">
        <div class="ms-sheet-handle" aria-hidden="true"></div>
        <div class="ms-sheet-header">
          <div>
            <h3 class="ms-sheet-title" id="msSheetTitle"></h3>
            <p class="ms-sheet-sub" id="msSheetSub"></p>
          </div>
          <button type="button" class="ms-sheet-close" aria-label="關閉">×</button>
        </div>
        <div class="ms-sheet-options"></div>
      </div>
    `;
    sheetTitleEl = sheetBackdrop.querySelector('#msSheetTitle');
    sheetSubEl = sheetBackdrop.querySelector('#msSheetSub');
    sheetOptionsEl = sheetBackdrop.querySelector('.ms-sheet-options');
    sheetBackdrop.querySelector('.ms-sheet-close').addEventListener('click', closeSheet);
    sheetBackdrop.addEventListener('click', event => {
      if (event.target === sheetBackdrop) closeSheet();
    });

    document.body.append(topBar, bottomBar, sheetBackdrop);
  }

  function updateBars() {
    if (!topBar) return;
    const count = selectedIds.size;
    topCountEl.textContent = `已選 ${count} 項`;
    const allCards = getVisibleSelectableCards();
    const allSelected = allCards.length > 0 && allCards.every(c => selectedIds.has(getCardId(c, scope)));
    topAllBtn.textContent = allSelected ? '取消全選' : '全選';
    const disabled = count === 0 || busy;
    btnMove.disabled = disabled;
    btnCopy.disabled = disabled;
    btnDelete.disabled = disabled;
  }

  function syncCardStates() {
    if (!active) return;
    const cards = getVisibleSelectableCards();
    for (const card of cards) {
      const id = getCardId(card, scope);
      card.classList.add('ms-selectable');
      ensureCheckbox(card);
      card.classList.toggle('ms-selected', selectedIds.has(id));
    }
    updateBars();
  }

  function setCardSelected(id, value, animatePop = false) {
    if (!id) return false;
    const had = selectedIds.has(id);
    if (value && !had) selectedIds.add(id);
    else if (!value && had) selectedIds.delete(id);
    else return false;

    const cards = getVisibleSelectableCards();
    for (const card of cards) {
      if (getCardId(card, scope) === id) {
        card.classList.add('ms-selectable');
        ensureCheckbox(card);
        card.classList.toggle('ms-selected', value);
        if (animatePop && value && !prefersReducedMotion()) {
          card.classList.remove('ms-selected-pop');
          void card.offsetWidth;
          card.classList.add('ms-selected-pop');
        }
      }
    }
    updateBars();
    return true;
  }

  function toggleSelectAll() {
    const cards = getVisibleSelectableCards();
    const ids = cards.map(c => getCardId(c, scope)).filter(Boolean);
    const allSelected = ids.length > 0 && ids.every(id => selectedIds.has(id));
    if (allSelected) {
      selectedIds.clear();
    } else {
      for (const id of ids) selectedIds.add(id);
    }
    haptic('light');
    syncCardStates();
  }

  function enter(initialCard, initialId, tab, targetScope) {
    ensureUI();
    active = true;
    scopeTab = tab;
    scope = targetScope;
    selectedIds.clear();
    document.body.classList.add('ms-active');

    topBar.classList.remove('is-closing');
    bottomBar.classList.remove('is-closing');
    requestAnimationFrame(() => {
      topBar.classList.add('is-open');
      bottomBar.classList.add('is-open');
    });

    syncCardStates();
    if (initialId) {
      setCardSelected(initialId, true, true);
    }
    haptic('medium');
  }

  function exit(options = {}) {
    stopAutoScroll();
    clearPressTimer();
    scrubbing = false;
    document.body.classList.remove('ms-scrubbing');

    if (sheetOpen) closeSheet();
    if (!active) return;

    active = false;
    selectedIds.clear();
    scope = null;
    scopeTab = null;

    document.querySelectorAll('.ios-item-card.ms-selectable, .ios-item-card.ms-selected').forEach(card => {
      card.classList.remove('ms-selectable', 'ms-selected', 'ms-selected-pop');
    });

    if (topBar) {
      topBar.classList.remove('is-open');
      topBar.classList.add('is-closing');
    }
    if (bottomBar) {
      bottomBar.classList.remove('is-open');
      bottomBar.classList.add('is-closing');
    }
    const cleanupDelay = prefersReducedMotion() || options.immediate ? 0 : 180;
    setTimeout(() => {
      if (!active) {
        document.body.classList.remove('ms-active');
        topBar?.classList.remove('is-closing');
        bottomBar?.classList.remove('is-closing');
      }
    }, cleanupDelay);
  }

  function clearPressTimer() {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = 0;
    }
  }

  function stopAutoScroll() {
    if (autoScrollRaf) {
      cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = 0;
    }
  }

  function hitTestAndPaint(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return;
    const card = el.closest?.('.ios-item-card');
    if (!card) return;
    const grid = getTabGrid(scopeTab);
    if (!grid || !grid.contains(card)) return;
    const id = getCardId(card, scope);
    if (!id) return;
    const changed = setCardSelected(id, scrubMode === 'select', true);
    if (changed) haptic('light');
  }

  function startAutoScrollLoop() {
    stopAutoScroll();
    const tick = () => {
      if (!scrubbing) return;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      let delta = 0;
      if (lastPointerY < EDGE_SCROLL_TOP) {
        const ratio = Math.min(1, (EDGE_SCROLL_TOP - lastPointerY) / EDGE_SCROLL_TOP);
        delta = -Math.max(2, Math.round(ratio * EDGE_MAX_SPEED));
      } else if (lastPointerY > vh - EDGE_SCROLL_BOTTOM) {
        const ratio = Math.min(1, (lastPointerY - (vh - EDGE_SCROLL_BOTTOM)) / EDGE_SCROLL_BOTTOM);
        delta = Math.max(2, Math.round(ratio * EDGE_MAX_SPEED));
      }
      if (delta !== 0) {
        window.scrollBy(0, delta);
        hitTestAndPaint(lastPointerX, lastPointerY);
      }
      autoScrollRaf = requestAnimationFrame(tick);
    };
    autoScrollRaf = requestAnimationFrame(tick);
  }

  function onPointerDown(event) {
    if (!host || busy || sheetOpen) return;
    if (host.isModalOpen?.()) return;
    if (event.button !== undefined && event.button !== 0) return;
    if (!event.isPrimary) {
      clearPressTimer();
      return;
    }
    const found = findSelectableCardFromTarget(event.target);
    if (!found) return;

    pressPointerId = event.pointerId;
    pressStartX = event.clientX;
    pressStartY = event.clientY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    pressCard = found.card;
    pressCardId = found.id;

    clearPressTimer();
    pressTimer = setTimeout(() => {
      pressTimer = 0;
      if (!pressCard || !pressCardId) return;
      suppressClickUntil = Date.now() + 500;
      if (!active) {
        scrubMode = 'select';
        enter(pressCard, pressCardId, found.tab, found.scope);
      } else {
        const willSelect = !selectedIds.has(pressCardId);
        scrubMode = willSelect ? 'select' : 'deselect';
        setCardSelected(pressCardId, willSelect, true);
        haptic('medium');
      }
      scrubbing = true;
      document.body.classList.add('ms-scrubbing');
      startAutoScrollLoop();
    }, LONG_PRESS_MS);
  }

  function onPointerMove(event) {
    if (pressPointerId !== null && event.pointerId !== pressPointerId) return;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;

    if (pressTimer) {
      if (Math.hypot(event.clientX - pressStartX, event.clientY - pressStartY) > MOVE_CANCEL_PX) {
        clearPressTimer();
        pressCard = null;
        pressCardId = null;
      }
      return;
    }

    if (scrubbing) {
      if (event.cancelable) event.preventDefault();
      hitTestAndPaint(event.clientX, event.clientY);
    }
  }

  function onPointerEnd(event) {
    if (pressPointerId !== null && event.pointerId !== pressPointerId) return;
    clearPressTimer();
    pressPointerId = null;
    pressCard = null;
    pressCardId = null;

    if (scrubbing) {
      scrubbing = false;
      stopAutoScroll();
      document.body.classList.remove('ms-scrubbing');
      suppressClickUntil = Date.now() + 360;
    }
  }

  function interceptClick(card, id) {
    if (Date.now() < suppressClickUntil) {
      suppressClickUntil = 0;
      return true;
    }
    if (!active) return false;
    const targetId = id || getCardId(card, scope);
    if (!targetId) return true;
    const next = !selectedIds.has(targetId);
    setCardSelected(targetId, next, true);
    haptic('light');
    return true;
  }

  function closeSheet() {
    if (!sheetOpen || !sheetBackdrop) return;
    sheetOpen = false;
    sheetBackdrop.classList.remove('is-open');
    sheetBackdrop.classList.add('is-closing');
    sheetBackdrop.setAttribute('aria-hidden', 'true');
    const delay = prefersReducedMotion() ? 0 : 180;
    setTimeout(() => {
      if (!sheetOpen) sheetBackdrop.classList.remove('is-closing');
    }, delay);
  }

  function openSheet(title, subtitle, options) {
    ensureUI();
    sheetTitleEl.textContent = title;
    sheetSubEl.textContent = subtitle || '';
    sheetOptionsEl.replaceChildren();
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ms-sheet-option' + (opt.className ? ' ' + opt.className : '');
      btn.innerHTML = `
        <span class="ms-option-icon">${opt.icon || ICONS.move}</span>
        <span class="ms-option-body">
          <span class="ms-option-title"></span>
          ${opt.desc ? '<span class="ms-option-desc"></span>' : ''}
        </span>
        <span class="ms-option-chevron" aria-hidden="true">›</span>
      `;
      btn.querySelector('.ms-option-title').textContent = opt.label;
      if (opt.desc) btn.querySelector('.ms-option-desc').textContent = opt.desc;
      btn.addEventListener('click', () => {
        closeSheet();
        opt.onClick();
      });
      sheetOptionsEl.appendChild(btn);
    }

    sheetOpen = true;
    sheetBackdrop.classList.remove('is-closing');
    sheetBackdrop.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      sheetBackdrop.classList.add('is-open');
    });
  }

  function openDestinationSheet(mode) {
    const count = selectedIds.size;
    if (!count || busy) return;
    sheetMode = mode;
    const isMove = mode === 'move';
    const verb = isMove ? '移動' : '複製';
    const f110 = host.features110?.();
    const connected = !!f110?.sharedConnected?.();
    const options = [];

    if (scope === 'local') {
      options.push({
        icon: ICONS.pending,
        label: `${verb}到「待用物品」`,
        desc: isMove ? '暫停計算使用天數，從目前清單移除' : '保留原物品，另建待用副本',
        onClick: () => runBatchAction(mode, 'pending')
      });
      if (connected) {
        options.push({
          icon: ICONS.shared,
          label: `${verb}到「共享空間」`,
          desc: isMove ? '同步給家人，並從本機移除' : '保留本機物品，同步一份副本到共享空間',
          onClick: () => runBatchAction(mode, 'shared')
        });
      } else {
        options.push({
          icon: ICONS.settings,
          label: '前往設定共享空間',
          desc: '尚未建立或加入共享空間，點擊前往設定',
          className: 'ms-option-setup',
          onClick: () => {
            exit();
            f110?.openSharedSettings?.();
          }
        });
      }
    } else if (scope === 'pending') {
      options.push({
        icon: ICONS.home,
        label: `${verb}回「使用中」`,
        desc: isMove ? '轉為使用中（今天起算），移出待用物品' : '保留待用物品，另建一份使用中副本',
        onClick: () => runBatchAction(mode, 'active')
      });
      if (connected) {
        options.push({
          icon: ICONS.shared,
          label: `${verb}到「共享空間」`,
          desc: isMove ? '轉為使用中並同步給家人，移出待用物品' : '保留待用物品，轉為使用中並複製到共享空間',
          onClick: () => runBatchAction(mode, 'shared')
        });
      } else {
        options.push({
          icon: ICONS.settings,
          label: '前往設定共享空間',
          desc: '尚未建立或加入共享空間，點擊前往設定',
          className: 'ms-option-setup',
          onClick: () => {
            exit();
            f110?.openSharedSettings?.();
          }
        });
      }
    } else if (scope === 'shared') {
      options.push({
        icon: ICONS.home,
        label: `${verb}到「本機（使用中）」`,
        desc: isMove ? '轉為本機使用中，並從共享空間移除' : '保留共享物品，在本機建立使用中副本',
        onClick: () => runBatchAction(mode, 'local_active')
      });
      options.push({
        icon: ICONS.pending,
        label: `${verb}到「本機（待用物品）」`,
        desc: isMove ? '移至本機待用物品，並從共享空間移除' : '保留共享物品，在本機建立待用副本',
        onClick: () => runBatchAction(mode, 'local_pending')
      });
    }

    openSheet(
      `${verb} ${count} 項物品到`,
      isMove ? '移動後會從原本的位置移除（支援復原）' : '複製會保留原物品並建立新 ID',
      options
    );
  }

  function openDeleteConfirmSheet() {
    const count = selectedIds.size;
    if (!count || busy) return;
    const isShared = scope === 'shared';
    openSheet(
      `刪除 ${count} 項物品？`,
      isShared ? '將移至共享空間的「最近刪除」，可於 5 秒內復原' : '將移至本機的「最近刪除」，可於 5 秒內復原',
      [
        {
          icon: ICONS.trash,
          label: `確認刪除這 ${count} 項物品`,
          desc: '不會立即永久抹除',
          className: 'ms-option-danger',
          onClick: () => runBatchDelete()
        }
      ]
    );
  }

  // Plan C: Gather selected cards into a deck -> swoosh to target dock button -> bounce + badge
  function playStackFlightAnimation(cards, targetTabId, count, options = {}) {
    if (prefersReducedMotion() || !cards.length) return Promise.resolve();
    const isDelete = !!options.isDelete;
    const isCopy = !!options.isCopy;
    const targetBtn = targetTabId ? document.getElementById(targetTabId) : null;
    const fallbackRect = bottomBar?.getBoundingClientRect();
    const targetRect = targetBtn
      ? targetBtn.getBoundingClientRect()
      : fallbackRect
        ? { left: fallbackRect.left + fallbackRect.width * 0.5, top: fallbackRect.top + 20, width: 40, height: 40 }
        : { left: window.innerWidth / 2, top: window.innerHeight - 50, width: 40, height: 40 };

    const destX = targetRect.left + targetRect.width / 2;
    const destY = targetRect.top + targetRect.height / 2;
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight * 0.48;

    const sample = cards.slice(0, MAX_FLY_GHOSTS);
    const ghosts = [];

    for (let i = 0; i < sample.length; i++) {
      const card = sample[i];
      const rect = card.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (isCopy) {
        card.classList.remove('ms-card-pulse-copy');
        void card.offsetWidth;
        card.classList.add('ms-card-pulse-copy');
      } else {
        card.classList.add(isDelete ? 'ms-card-exit-delete' : 'ms-card-exit-move');
      }

      const titleText = card.querySelector('.card-item-title')?.textContent?.trim() || '物品';
      const ghost = document.createElement('div');
      ghost.className = 'ms-fly-ghost' + (isDelete ? ' is-delete' : '');
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      ghost.style.width = `${Math.min(rect.width, 200)}px`;
      ghost.style.height = `${Math.min(rect.height, 64)}px`;
      ghost.innerHTML = `<span class="ms-fly-ghost-dot"></span><span class="ms-fly-ghost-title"></span>`;
      ghost.querySelector('.ms-fly-ghost-title').textContent = titleText;
      document.body.appendChild(ghost);
      ghosts.push({ el: ghost, rect, idx: i });
    }

    if (!ghosts.length) return Promise.resolve();

    return new Promise(resolve => {
      const anims = [];
      for (const g of ghosts) {
        const startCenterX = g.rect.left + Math.min(g.rect.width, 200) / 2;
        const startCenterY = g.rect.top + Math.min(g.rect.height, 64) / 2;
        const fanAngle = (g.idx - (ghosts.length - 1) / 2) * 3.5;
        const fanOffsetX = (g.idx - (ghosts.length - 1) / 2) * 6;
        const fanOffsetY = -g.idx * 3;
        const gatherX = centerX - startCenterX + fanOffsetX;
        const gatherY = centerY - startCenterY + fanOffsetY;
        const finalX = destX - startCenterX;
        const finalY = destY - startCenterY;

        if (typeof g.el.animate === 'function') {
          const anim = g.el.animate([
            { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 0.96, offset: 0 },
            { transform: `translate(${gatherX}px, ${gatherY}px) scale(0.84) rotate(${fanAngle}deg)`, opacity: 0.98, offset: 0.4 },
            { transform: `translate(${finalX}px, ${finalY}px) scale(0.22) rotate(${fanAngle * 0.5}deg)`, opacity: 0.15, offset: 1 }
          ], {
            duration: 460,
            delay: g.idx * 22,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards'
          });
          anims.push(anim.finished.catch(() => {}));
        }
      }

      Promise.all(anims).then(() => {
        for (const g of ghosts) g.el.remove();
        if (targetBtn) {
          targetBtn.classList.remove('ms-dock-pulse');
          void targetBtn.offsetWidth;
          targetBtn.classList.add('ms-dock-pulse');
          setTimeout(() => targetBtn.classList.remove('ms-dock-pulse'), 450);

          const badge = document.createElement('span');
          badge.className = 'ms-dock-fly-badge' + (isDelete ? ' is-delete' : '');
          badge.textContent = isDelete ? `-${count}` : `+${count}`;
          badge.style.left = `${destX}px`;
          badge.style.top = `${targetRect.top}px`;
          document.body.appendChild(badge);
          setTimeout(() => badge.remove(), 720);
        }
        resolve();
      });
    });
  }

  function showUndoToast(message, onUndo) {
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = 0;
    }
    if (undoToast) {
      undoToast.remove();
      undoToast = null;
    }
    currentUndoFn = typeof onUndo === 'function' ? onUndo : null;

    const el = document.createElement('div');
    el.className = 'ms-undo-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = `
      <span class="ms-undo-message"></span>
      ${currentUndoFn ? '<button type="button" class="ms-undo-btn">復原</button>' : ''}
      <span class="ms-undo-progress" aria-hidden="true"></span>
    `;
    el.querySelector('.ms-undo-message').textContent = message;
    if (currentUndoFn) {
      el.querySelector('.ms-undo-btn').addEventListener('click', async () => {
        const fn = currentUndoFn;
        currentUndoFn = null;
        dismissUndoToast();
        try {
          await fn();
          host.toast?.('已復原剛剛的操作');
        } catch (err) {
          host.toast?.(err?.message || '復原失敗');
        }
      });
    }
    document.body.appendChild(el);
    undoToast = el;
    requestAnimationFrame(() => el.classList.add('is-open'));

    undoTimer = setTimeout(() => dismissUndoToast(), UNDO_TIMEOUT_MS);
  }

  function dismissUndoToast() {
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = 0;
    }
    const el = undoToast;
    undoToast = null;
    if (!el) return;
    el.classList.remove('is-open');
    el.classList.add('is-closing');
    setTimeout(() => el.remove(), prefersReducedMotion() ? 0 : 180);
  }

  function cloneAsNewId(source) {
    const copy = JSON.parse(JSON.stringify(source));
    copy.id = 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    copy.createdAt = Date.now();
    copy.updatedAt = Date.now();
    copy.history = [];
    copy.openedDate = null;
    copy.snoozedUntil = null;
    return copy;
  }

  function convertToPendingState(item) {
    item.usageState = 'pending';
    item.startDate = null;
    item.plannedStartDate = item.plannedStartDate || null;
    item.durationDays = null;
    item.hasEndDate = !!item.endDate;
  }

  function convertToActiveState(item) {
    const today = host.today();
    item.usageState = 'active';
    item.startDate = today;
    item.plannedStartDate = null;
    if (item.hasEndDate !== false && item.endDate && item.endDate < today) {
      // Keep original endDate or let user adjust if already expired
    }
  }

  function targetTabIdFor(dest) {
    if (dest === 'pending' || dest === 'local_pending') return 'dockTabPending';
    if (dest === 'shared') return 'dockTabShared';
    if (dest === 'active' || dest === 'local_active') return 'dockTabToday';
    return null;
  }

  async function runBatchAction(mode, dest) {
    if (busy || !selectedIds.size) return;
    const isMove = mode === 'move';
    const ids = Array.from(selectedIds);
    const sourceScope = scope;
    const f110 = host.features110?.();
    const selectedCards = getVisibleSelectableCards().filter(c => selectedIds.has(getCardId(c, sourceScope)));

    busy = true;
    updateBars();

    try {
      await playStackFlightAnimation(selectedCards, targetTabIdFor(dest), ids.length, { isCopy: !isMove });

      if (sourceScope === 'local' || sourceScope === 'pending') {
        const items = host.getItems();
        const sources = ids.map(id => items.find(it => it.id === id)).filter(Boolean);
        if (!sources.length) return;

        if (dest === 'pending' || dest === 'active') {
          if (isMove) {
            const prevStates = sources.map(s => ({ id: s.id, snapshot: JSON.parse(JSON.stringify(s)) }));
            for (const item of sources) {
              if (dest === 'pending') {
                convertToPendingState(item);
                host.cancelNotification?.(item.id);
              } else {
                convertToActiveState(item);
                host.scheduleNotification?.(item);
              }
              item.updatedAt = Date.now();
            }
            host.saveItems();
            exit({ immediate: true });
            host.renderApp();
            const label = dest === 'pending' ? '待用物品' : '使用中';
            showUndoToast(`已移動 ${sources.length} 項至「${label}」`, () => {
              const list = host.getItems();
              for (const prev of prevStates) {
                const idx = list.findIndex(x => x.id === prev.id);
                if (idx >= 0) {
                  list[idx] = prev.snapshot;
                  if (prev.snapshot.usageState === 'pending') host.cancelNotification?.(prev.id);
                  else host.scheduleNotification?.(prev.snapshot);
                }
              }
              host.saveItems();
              host.renderApp();
            });
          } else {
            const createdIds = [];
            for (let i = sources.length - 1; i >= 0; i--) {
              const copy = cloneAsNewId(sources[i]);
              if (dest === 'pending') {
                convertToPendingState(copy);
              } else {
                convertToActiveState(copy);
                host.scheduleNotification?.(copy);
              }
              items.unshift(copy);
              createdIds.push(copy.id);
            }
            host.saveItems();
            exit({ immediate: true });
            host.renderApp();
            const label = dest === 'pending' ? '待用物品' : '使用中';
            showUndoToast(`已複製 ${createdIds.length} 項至「${label}」`, () => {
              const list = host.getItems();
              const idSet = new Set(createdIds);
              for (const id of createdIds) host.cancelNotification?.(id);
              host.setItems(list.filter(x => !idSet.has(x.id)));
              host.saveItems();
              host.renderApp();
            });
          }
        } else if (dest === 'shared') {
          if (!f110?.batchAddLocalToShared) throw new Error('共享空間尚未就緒');
          const createdSharedIds = await f110.batchAddLocalToShared(sources);
          if (isMove) {
            const removed = sources.map(s => JSON.parse(JSON.stringify(s)));
            const removeSet = new Set(sources.map(s => s.id));
            for (const id of removeSet) host.cancelNotification?.(id);
            host.setItems(items.filter(x => !removeSet.has(x.id)));
            host.saveItems();
            exit({ immediate: true });
            host.renderApp();
            showUndoToast(`已移動 ${sources.length} 項至「共享空間」`, async () => {
              await f110.batchRemoveSharedByIds?.(createdSharedIds);
              const list = host.getItems();
              for (let i = removed.length - 1; i >= 0; i--) {
                list.unshift(removed[i]);
                if (removed[i].usageState !== 'pending') host.scheduleNotification?.(removed[i]);
              }
              host.saveItems();
              host.renderApp();
            });
          } else {
            exit({ immediate: true });
            host.renderApp();
            showUndoToast(`已複製 ${createdSharedIds.length} 項至「共享空間」`, async () => {
              await f110.batchRemoveSharedByIds?.(createdSharedIds);
              host.renderApp();
            });
          }
        }
      } else if (sourceScope === 'shared') {
        const sharedSnap = f110?.sharedSnapshot?.();
        const sources = ids.map(id => sharedSnap?.items?.find(it => it.id === id)).filter(Boolean);
        if (!sources.length) return;
        const targetState = dest === 'local_pending' ? 'pending' : 'active';
        const createdLocalIds = await f110.batchCopySharedToLocal(sources, targetState);

        if (isMove) {
          await f110.batchDeleteSharedItems(ids);
          exit({ immediate: true });
          host.renderApp();
          const label = targetState === 'pending' ? '本機（待用物品）' : '本機（使用中）';
          showUndoToast(`已移動 ${sources.length} 項至「${label}」`, async () => {
            await f110.batchRestoreSharedItems(ids);
            const idSet = new Set(createdLocalIds);
            for (const id of createdLocalIds) host.cancelNotification?.(id);
            host.setItems(host.getItems().filter(x => !idSet.has(x.id)));
            host.saveItems();
            host.renderApp();
          });
        } else {
          exit({ immediate: true });
          host.renderApp();
          const label = targetState === 'pending' ? '本機（待用物品）' : '本機（使用中）';
          showUndoToast(`已複製 ${createdLocalIds.length} 項至「${label}」`, () => {
            const idSet = new Set(createdLocalIds);
            for (const id of createdLocalIds) host.cancelNotification?.(id);
            host.setItems(host.getItems().filter(x => !idSet.has(x.id)));
            host.saveItems();
            host.renderApp();
          });
        }
      }
      haptic('medium');
    } catch (err) {
      host.toast?.(err?.message || '批次操作失敗');
      syncCardStates();
    } finally {
      busy = false;
      updateBars();
    }
  }

  async function runBatchDelete() {
    if (busy || !selectedIds.size) return;
    const ids = Array.from(selectedIds);
    const sourceScope = scope;
    const f110 = host.features110?.();
    const selectedCards = getVisibleSelectableCards().filter(c => selectedIds.has(getCardId(c, sourceScope)));

    busy = true;
    updateBars();

    try {
      await playStackFlightAnimation(selectedCards, null, ids.length, { isDelete: true });

      if (sourceScope === 'shared') {
        await f110.batchDeleteSharedItems(ids);
        exit({ immediate: true });
        host.renderApp();
        showUndoToast(`已刪除 ${ids.length} 項共享物品`, async () => {
          await f110.batchRestoreSharedItems(ids);
          host.renderApp();
        });
      } else {
        const items = host.getItems();
        const trash = host.getTrash();
        const idSet = new Set(ids);
        const removed = [];
        const remaining = [];
        for (const it of items) {
          if (idSet.has(it.id)) {
            host.cancelNotification?.(it.id);
            removed.push(it);
            trash.unshift({ ...JSON.parse(JSON.stringify(it)), deletedAt: Date.now() });
          } else {
            remaining.push(it);
          }
        }
        host.setItems(remaining);
        host.saveItems();
        host.saveTrash();
        host.updateTrashBadge?.();
        exit({ immediate: true });
        host.renderApp();
        showUndoToast(`已刪除 ${removed.length} 項物品`, () => {
          const curItems = host.getItems();
          const curTrash = host.getTrash();
          const restoreSet = new Set(removed.map(x => x.id));
          host.setTrash(curTrash.filter(x => !restoreSet.has(x.id)));
          for (let i = removed.length - 1; i >= 0; i--) {
            curItems.unshift(removed[i]);
            if (removed[i].usageState !== 'pending') host.scheduleNotification?.(removed[i]);
          }
          host.saveItems();
          host.saveTrash();
          host.updateTrashBadge?.();
          host.renderApp();
        });
      }
      haptic('medium');
    } catch (err) {
      host.toast?.(err?.message || '刪除失敗');
      syncCardStates();
    } finally {
      busy = false;
      updateBars();
    }
  }

  function onKeyDown(event) {
    if (event.key !== 'Escape') return;
    if (sheetOpen) {
      event.preventDefault();
      closeSheet();
    } else if (active) {
      event.preventDefault();
      exit();
    }
  }

  function init(hostApi) {
    host = hostApi;
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('pointermove', onPointerMove, { passive: false });
    document.addEventListener('pointerup', onPointerEnd, true);
    document.addEventListener('pointercancel', onPointerEnd, true);
    document.addEventListener('keydown', onKeyDown);
  }

  window.expiryMultiSelect = {
    init,
    isActive: () => active,
    isGestureLocked: () => active || scrubbing,
    interceptClick,
    syncCardStates,
    onTabChange: () => { if (active) exit({ immediate: true }); },
    exit
  };
})();
