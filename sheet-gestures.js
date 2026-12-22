// Shared modal gestures. Coordinates stay in this closure; only the card moves.
(function () {
'use strict';
const controllers = new WeakMap();
const interactive = 'button, [role="button"], a, input, select, textarea, label, [contenteditable="true"], .history-header-toggle, .cat-drag-handle';
const headers = '.sheet-drag-handle, .sheet-header, .ios-modal-header';
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function bindSheetDrag(modal, onDismiss, scrollArea) {
  const card = modal?.querySelector('.ios-modal-card, .ios-action-sheet');
  if (!card || controllers.has(modal)) return;
  const scroller = scrollArea || card;
  let gesture = null;
  let motion = null;
  let suppressClick = false;

  function freeze() {
    const transform = getComputedStyle(card).transform;
    card.classList.add('sheet-gesture-controlled');
    card.style.transition = 'none';
    card.style.transform = transform === 'none' ? 'translateY(0px)' : transform;
    motion?.cancel();
    motion = null;
    return card.style.transform;
  }

  function releasePointer() {
    const previous = gesture;
    gesture = null;
    if (previous?.kind === 'pointer' && card.hasPointerCapture(previous.id)) {
      card.releasePointerCapture(previous.id);
    }
  }

  function reset() {
    releasePointer();
    motion?.cancel();
    motion = null;
    card.classList.remove('sheet-gesture-controlled');
    card.style.transform = '';
    card.style.transition = '';
  }

  function rebound() {
    const from = freeze();
    card.style.transform = 'translateY(0px)';
    const animation = card.animate([{ transform: from }, { transform: 'translateY(0px)' }], {
      duration: reducedMotion() ? 0 : 200,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
    });
    motion = animation;
    animation.finished.then(() => {
      if (motion === animation) {
        motion = null;
        // Keep the opening CSS animation disabled until hidden, so it cannot replay.
        card.style.transform = 'translateY(0px)';
      }
    }).catch(() => {});
  }

  function start(point, event, kind) {
    suppressClick = false;
    if (modal.classList.contains('modal-closing') || event.target.closest(interactive)) return;
    const fromBackdrop = event.target === modal;
    if (!fromBackdrop && !card.contains(event.target)) return;
    const offset = motion || card.getAnimations().some(a => a.playState === 'running') ? new DOMMatrixReadOnly(freeze()).m42 : 0;
    gesture = {
      kind, id: kind === 'touch' ? point.identifier : event.pointerId,
      startX: point.clientX, startY: point.clientY, offset,
      eligible: fromBackdrop || !!event.target.closest(headers) || scroller.scrollTop <= 0,
      mode: 'pending', dy: offset, lastY: point.clientY, lastTime: event.timeStamp,
      velocity: 0
    };
  }

  function move(point, event) {
    if (!gesture || modal.classList.contains('modal-closing')) return;
    const dx = point.clientX - gesture.startX;
    const dy = point.clientY - gesture.startY;
    if (gesture.mode === 'pending') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 4) return;
      gesture.mode = gesture.eligible && dy > Math.abs(dx) ? 'drag' : 'scroll';
      if (gesture.mode === 'drag') {
        freeze();
        suppressClick = true;
        if (gesture.kind === 'pointer') card.setPointerCapture(gesture.id);
      }
    }
    if (gesture.mode !== 'drag') return;
    if (event.cancelable) event.preventDefault();
    const elapsed = event.timeStamp - gesture.lastTime;
    if (elapsed > 0) gesture.velocity = (point.clientY - gesture.lastY) / elapsed;
    gesture.lastTime = event.timeStamp;
    gesture.lastY = point.clientY;
    // Always update after claiming the gesture, including a reversal back to zero.
    gesture.dy = Math.max(0, gesture.offset + dy);
    card.style.transform = `translateY(${gesture.dy}px)`;
  }

  function end(event, cancelled = false) {
    if (!gesture) return;
    const ended = gesture;
    releasePointer();
    if (ended.mode !== 'drag') {
      if (ended.offset) rebound();
      return;
    }
    const velocity = event.timeStamp - ended.lastTime <= 100 ? ended.velocity : 0;
    if (!cancelled && (ended.dy > 64 || (ended.dy > 24 && velocity > 0.45))) {
      onDismiss();
      // A form can reject dismissal (for example an invalid date).
      if (!modal.classList.contains('modal-closing') && modal.style.display !== 'none') rebound();
    } else {
      rebound();
    }
  }

  function onTouchMove(event) {
    if (gesture?.kind !== 'touch') return;
    if (event.touches.length !== 1) { attachTouchMove(false); end(event, true); return; }
    const point = Array.from(event.touches).find(touch => touch.identifier === gesture.id);
    if (point) move(point, event);
  }
  function attachTouchMove(eligible) {
    modal.removeEventListener('touchmove', onTouchMove, { passive: false });
    if (eligible) modal.addEventListener('touchmove', onTouchMove, { passive: false });
  }
  modal.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) { attachTouchMove(false); end(event, true); return; }
    if (!gesture) {
      start(event.touches[0], event, 'touch');
      attachTouchMove(!!gesture?.eligible);
    }
  }, { passive: true });
  modal.addEventListener('touchend', event => {
    if (gesture?.kind !== 'touch') return;
    const point = Array.from(event.changedTouches).find(touch => touch.identifier === gesture.id);
    if (point) {
      if (gesture.mode === 'drag' && point.clientY !== gesture.lastY) move(point, event);
      attachTouchMove(false);
      end(event);
    }
  }, { passive: false });
  modal.addEventListener('touchcancel', event => { attachTouchMove(false); end(event, true); }, { passive: true });

  // Touch has one owner above; pointer events add mouse/pen support without double handling it.
  modal.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0 && !gesture) start(event, event, 'pointer');
  });
  window.addEventListener('pointermove', event => {
    if (gesture?.kind === 'pointer' && gesture.id === event.pointerId) move(event, event);
  }, { passive: false });
  window.addEventListener('pointerup', event => {
    if (gesture?.kind === 'pointer' && gesture.id === event.pointerId) {
      if (event.clientY !== gesture.lastY) move(event, event);
      end(event);
    }
  });
  card.addEventListener('lostpointercapture', event => {
    if (gesture?.kind === 'pointer' && gesture.id === event.pointerId) end(event, true);
  });
  window.addEventListener('pointercancel', event => {
    if (gesture?.kind === 'pointer' && gesture.id === event.pointerId) end(event, true);
  });
  window.addEventListener('blur', event => end(event, true));
  modal.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) { event.preventDefault(); event.stopImmediatePropagation(); suppressClick = false; }
  }, true);

  controllers.set(modal, {
    reset,
    prepareClose() {
      releasePointer();
      return card.classList.contains('sheet-gesture-controlled') || card.getAnimations().some(a => a.playState === 'running') ? freeze() : null;
    }
  });
  new MutationObserver(() => { if (modal.style.display === 'none') reset(); })
    .observe(modal, { attributes: true, attributeFilter: ['style'] });
}

function animateModalClose(modal, onClosed) {
  if (!modal || modal.style.display === 'none') { onClosed?.(); return; }
  if (modal.classList.contains('modal-closing')) return;
  const card = modal.querySelector('.ios-modal-card, .ios-action-sheet');
  const controller = controllers.get(modal);
  const fromBackground = getComputedStyle(modal).backgroundColor;
  const fromOpacity = card ? getComputedStyle(card).opacity : '1';
  const from = controller?.prepareClose();
  const currentY = from ? new DOMMatrixReadOnly(from).m42 : 0;
  const exitY = from ? Math.max(card.offsetHeight, window.innerHeight - card.getBoundingClientRect().top + currentY) + 24 : 0;
  modal.classList.add('modal-closing');
  let animations;
  if (from) {
    // Continue from the finger position, instead of restarting CSS keyframes at zero.
    const sheetExit = card.classList.contains('ios-action-sheet') || currentY > 24;
    animations = [card.animate([
      { transform: from, opacity: fromOpacity },
      { transform: sheetExit ? `translateY(${exitY}px)` : 'translateY(12px) scale(.985)', opacity: sheetExit ? 1 : 0 }
    ], {
      duration: reducedMotion() ? 0 : (parseFloat(getComputedStyle(card).getPropertyValue('--motion-exit')) || 160),
      easing: 'cubic-bezier(.4, 0, 1, 1)',
      fill: 'forwards'
    })];
  } else {
    animations = card ? card.getAnimations() : [];
  }
  // Reversing an opening overlay continues from its current dim level.
  const scrim = modal.animate([{ backgroundColor: fromBackground }, { backgroundColor: 'transparent' }], {
    duration: reducedMotion() ? 0 : (parseFloat(getComputedStyle(modal).getPropertyValue('--motion-exit')) || 160),
    easing: 'ease-in', fill: 'forwards'
  });
  animations.push(...modal.getAnimations());
  // Completion follows the browser's animation timeline at any refresh rate.
  Promise.all(animations.map(animation => animation.finished.catch(() => {}))).then(() => {
    if (!modal.classList.contains('modal-closing')) return;
    modal.style.display = 'none';
    animations.forEach(animation => animation.cancel());
    controller?.reset();
    modal.classList.remove('modal-closing');
    onClosed?.();
  });
}

function containModalScroll(backdrop) {
  let lastY = null;
  let scrollEl = null;
  let bypassTouch = false;
  backdrop.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) {
      lastY = null;
      scrollEl = null;
      bypassTouch = false;
      return;
    }
    lastY = event.touches[0].clientY;
    bypassTouch = !!event.target.closest?.('input[type="range"], canvas.is-painting');
    scrollEl = null;
    if (!bypassTouch) {
      for (let el = event.target; el && el !== backdrop; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) {
          scrollEl = el;
          break;
        }
      }
    }
  }, { passive: true });
  backdrop.addEventListener('touchmove', event => {
    if (lastY === null || event.touches.length !== 1 || event.defaultPrevented) return;
    const y = event.touches[0].clientY;
    const dy = y - lastY;
    lastY = y;
    if (!backdrop.classList.contains('modal-closing')) {
      if (bypassTouch) return;
      if (scrollEl && ((dy > 0 && scrollEl.scrollTop > 0) || (dy < 0 && scrollEl.scrollTop + scrollEl.clientHeight < scrollEl.scrollHeight - 1))) return;
    }
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
}

window.SheetGestures = { bindSheetDrag, animateModalClose, containModalScroll };

// Safari's browser chrome must follow the same dimmed field as the safe area.
// Avoid per-frame :root custom-property mutations during modal entry animations,
// which trigger full-document style recalculation and frame drops.
let syncingStatusBar = false;
let statusBarVarTimer = 0;
function applyStatusBarVar(root, color) {
  if (root.style.getPropertyValue('--status-bar-background') !== color) {
    root.style.setProperty('--status-bar-background', color);
  }
}
function syncStatusBar(deferVar = false) {
  if (syncingStatusBar) return;
  syncingStatusBar = true;
  try {
    const root = document.documentElement;
    const base = getComputedStyle(root).getPropertyValue('--app-header-background').trim();
    const channels = base.match(/^#([\da-f]{6}|[\da-f]{3})$/i);
    if (!channels) return;
    let hex = channels[1];
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    let rgb = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
    for (const modal of document.querySelectorAll('.ios-modal-backdrop, .ios-action-backdrop, .cloud-consent-overlay')) {
      if (modal.hidden || modal.classList.contains('modal-closing') || modal.classList.contains('is-closing')) continue;
      const style = getComputedStyle(modal);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.05) continue;
      const dimValue = style.getPropertyValue('--overlay-dim').trim() || style.backgroundColor;
      const tint = dimValue.match(/[\d.]+/g)?.map(Number);
      if (!tint || tint.length < 3) continue;
      const alpha = tint[3] ?? 1;
      rgb = rgb.map((value, i) => Math.round(value * (1 - alpha) + tint[i] * alpha));
    }
    const color = '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');
    // Updating root.style.backgroundColor and metaThemeColor avoids inheriting a custom property
    // recalculation across all DOM nodes during the opening/closing animation frame.
    if (root.style.backgroundColor !== color) root.style.backgroundColor = color;
    const meta = document.getElementById('metaThemeColor');
    if (meta && meta.content !== color) meta.content = color;
    clearTimeout(statusBarVarTimer);
    if (deferVar && !reducedMotion()) {
      statusBarVarTimer = setTimeout(() => applyStatusBarVar(root, color), 240);
    } else {
      applyStatusBarVar(root, color);
    }
  } finally {
    syncingStatusBar = false;
  }
}
function observeStatusBar() {
  const observer = new MutationObserver(() => syncStatusBar(true));
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const meta = document.getElementById('metaThemeColor');
  if (meta) observer.observe(meta, { attributes: true, attributeFilter: ['content'] });
  const watchOverlay = modal => {
    observer.observe(modal, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    modal.addEventListener('animationend', () => syncStatusBar(false));
    modal.addEventListener('transitionend', () => syncStatusBar(false));
  };
  document.querySelectorAll('.ios-modal-backdrop, .ios-action-backdrop, .cloud-consent-overlay').forEach(watchOverlay);
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType === 1 && node.matches('.cloud-consent-overlay')) watchOverlay(node);
    }
    syncStatusBar(true);
  }).observe(document.body, { childList: true });
  syncStatusBar(false);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observeStatusBar, { once: true });
else observeStatusBar();
})();
