/*
 * Tab Overflow Side Swipe — content script
 *
 * Runs in every frame of every page. A two-finger trackpad swipe reaches the
 * page as a stream of `wheel` events. When a mostly-sideways swipe cannot be
 * used by anything scrollable under the pointer (and the page has not opted
 * out with `overscroll-behavior`), we ask the background worker to go back or
 * forward in the tab's history, mirroring the overscroll navigation Chrome
 * used to have built in.
 */
(() => {
  'use strict';

  const IS_TOP = (() => {
    try { return window.top === window; } catch (err) { return true; }
  })();

  const GESTURE_END_MS = 300;    // no wheel events for this long = the swipe (and its inertia) is over
  const VERTICAL_LATCH_PX = 60;  // this much vertical travel means the user is scrolling, not swiping
  const DEAD_ZONE_PX = 10;       // ignore tiny sideways jitter before showing anything
  const DEFAULTS = { enabled: true, threshold: 300, invert: false, showIndicator: true, disabledSites: [] };

  let settings = Object.assign({}, DEFAULTS);
  let siteDisabled = false;
  let ready = false;        // settings have been fetched from the background worker
  let initPromise = null;

  // Gesture state. A "gesture" is a run of wheel events separated by less than GESTURE_END_MS.
  let hacc = 0;             // signed horizontal travel so far (px); negative = towards the left edge
  let vacc = 0;             // absolute vertical travel so far (px)
  let latched = false;      // the page owns this gesture: it scrolled, handled the event, or opted out
  let fired = false;        // we already navigated during this gesture
  let suppressed = true;    // ignore everything until the trackpad goes quiet (fresh page, bfcache restore)
  let endTimer = 0;

  function armEndTimer() {
    clearTimeout(endTimer);
    endTimer = setTimeout(endGesture, GESTURE_END_MS);
  }

  function endGesture() {
    endTimer = 0;
    hacc = vacc = 0;
    latched = fired = suppressed = false;
    hideIndicator(false);
  }

  // Used on page start and bfcache restore: the inertia of the swipe that brought us
  // here is still arriving and must not count as a new swipe.
  function suppressUntilQuiet() {
    hacc = vacc = 0;
    latched = fired = false;
    suppressed = true;
    hideIndicator(true);
    armEndTimer();
  }

  function latch() {
    latched = true;
    hideIndicator(false);
  }

  /* ---------------- settings ---------------- */

  function applySettings(msg) {
    settings = Object.assign({}, DEFAULTS, (msg && msg.settings) || {});
    settings.threshold = Math.min(2000, Math.max(50, Number(settings.threshold) || DEFAULTS.threshold));
    siteDisabled = !!(msg && msg.siteDisabled);
  }

  function send(msg) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage(msg, response => {
          const err = chrome.runtime.lastError;
          if (err) reject(err); else resolve(response);
        });
      } catch (err) {
        reject(err); // e.g. the extension was reloaded and this context is orphaned
      }
    });
  }

  function ensureInit() {
    if (!initPromise) {
      initPromise = send({ type: 'init' }).then(
        res => { applySettings(res); ready = true; },
        () => { ready = true; } // background unreachable: run with defaults, fall back to history.back()
      );
    }
    return initPromise;
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync' || !initPromise) return;
      initPromise = null;
      ready = false;
      ensureInit();
    });
  } catch (err) { /* ignore */ }

  /* ---------------- wheel handling ---------------- */

  // Capture phase so pages that stop propagation cannot hide events from us. The real work is
  // deferred until the event has finished dispatching, so that `defaultPrevented` is final.
  window.addEventListener('wheel', e => {
    const path = e.composedPath(); // only populated while the event is dispatching
    setTimeout(processWheel, 0, e, path);
  }, { capture: true, passive: true });

  function processWheel(e, path) {
    if (e.ctrlKey) return; // pinch-to-zoom arrives as ctrl+wheel
    let dx = e.deltaX, dy = e.deltaY;
    if (e.deltaMode === 1) { dx *= 16; dy *= 16; }
    else if (e.deltaMode === 2) { dx *= window.innerWidth; dy *= window.innerHeight; }
    if (!dx && !dy) return;

    armEndTimer(); // any wheel activity extends the current gesture
    if (!ready) { ensureInit(); return; }
    if (suppressed || latched || fired) return;
    if (!settings.enabled || siteDisabled) return;

    const adx = Math.abs(dx), ady = Math.abs(dy);
    hacc += dx;
    vacc += ady;

    if (vacc > VERTICAL_LATCH_PX && vacc > Math.abs(hacc)) return latch();           // ordinary scrolling
    if (adx > ady && (e.defaultPrevented || pageConsumes(path, dx))) return latch(); // the page is using it

    const dist = Math.abs(hacc);
    if (dist < DEAD_ZONE_PX) return;
    const dir = dirFor(hacc);
    if (dist >= settings.threshold) {
      fired = true;
      showIndicator(dir, 1, true);
      requestNavigate(dir);
    } else {
      showIndicator(dir, dist / settings.threshold, false);
    }
  }

  function dirFor(h) { return ((h < 0) !== !!settings.invert) ? 'back' : 'forward'; }
  function dxFor(dir) { return ((dir === 'back') !== !!settings.invert) ? -1 : 1; }

  // Can anything under the pointer still scroll sideways in this direction, or does a scroll
  // container on the way up stop scroll chaining with overscroll-behavior? Either way the
  // browser itself would never have navigated, so neither do we.
  function pageConsumes(path, dx) {
    const html = document.documentElement;
    const body = document.body;
    const htmlOverflowX = html ? getComputedStyle(html).overflowX : 'visible';
    for (const node of path) {
      if (!(node instanceof Element) || node === html) continue;
      if (node === body && htmlOverflowX === 'visible') continue; // then body's overflow belongs to the viewport
      let cs;
      try { cs = getComputedStyle(node); } catch (err) { continue; }
      const ox = cs.overflowX;
      if (ox === 'visible' || ox === 'clip') continue; // not a scroll container
      if (ox !== 'hidden' && node.scrollWidth > node.clientWidth + 1 && canScroll(node, dx, cs.direction)) return true;
      const ob = cs.overscrollBehaviorX;
      if (ob === 'none' || ob === 'contain') return true; // scroll chaining stops here
    }
    return viewportConsumes(dx);
  }

  function viewportConsumes(dx) {
    const html = document.documentElement;
    if (!html) return false;
    const body = document.body;
    const hcs = getComputedStyle(html);
    const bcs = body ? getComputedStyle(body) : null;
    // Pages opt out of history navigation with overscroll-behavior-x on <html> (older Chrome: <body>).
    for (const cs of [hcs, bcs]) {
      if (cs && (cs.overscrollBehaviorX === 'none' || cs.overscrollBehaviorX === 'contain')) return true;
    }
    const ox = hcs.overflowX !== 'visible' ? hcs.overflowX : (bcs ? bcs.overflowX : 'visible');
    if (ox === 'hidden' || ox === 'clip') return false; // the user cannot scroll the viewport sideways
    const se = document.scrollingElement || html;
    if (se.scrollWidth <= se.clientWidth + 1) return false;
    return canScroll(se, dx, hcs.direction);
  }

  function canScroll(el, dx, direction) {
    const max = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft;
    if (direction === 'rtl') return dx < 0 ? left > 1 - max : left < -1; // scrollLeft runs from -max to 0
    return dx < 0 ? left > 1 : left < max - 1;
  }

  /* ---------------- navigation ---------------- */

  function requestNavigate(dir) {
    send({ type: 'navigate', dir }).then(
      res => { if (res && res.ok === false && res.error !== 'disabled') fallbackNavigate(dir); },
      () => fallbackNavigate(dir)
    );
  }

  function fallbackNavigate(dir) {
    if (!IS_TOP) return;
    try { if (dir === 'back') history.back(); else history.forward(); } catch (err) { /* ignore */ }
  }

  // Messages from the background worker (relayed from iframes in this tab).
  try {
    chrome.runtime.onMessage.addListener(msg => {
      if (!IS_TOP || !msg || typeof msg !== 'object') return;
      if (msg.type === 'frame-indicator') {
        ensureInit().then(() => {
          if (msg.hide || viewportConsumes(dxFor(msg.dir))) hideIndicator(false);
          else showIndicator(msg.dir, Number(msg.progress) || 0, !!msg.fired);
        });
      } else if (msg.type === 'frame-navigate') {
        ensureInit().then(() => {
          if (!settings.enabled || siteDisabled) return;
          if (viewportConsumes(dxFor(msg.dir))) return;
          requestNavigate(msg.dir);
        });
      }
    });
  } catch (err) { /* ignore */ }

  /* ---------------- indicator ---------------- */

  const HOST_STYLE = 'position:fixed !important;top:0 !important;left:0 !important;width:0 !important;' +
    'height:0 !important;overflow:visible !important;z-index:2147483647 !important;' +
    'pointer-events:none !important;margin:0 !important;padding:0 !important;border:0 !important;' +
    'display:block !important;transform:none !important;opacity:1 !important;visibility:visible !important;';

  const UI_CSS = `
    :host { all: initial; }
    .badge {
      --p: 0; --x: 0px; --sx: 1; --s: 1;
      position: fixed; top: 50%; width: 44px; height: 44px; margin-top: -22px;
      box-sizing: border-box; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: #fff;
      box-shadow: 0 2px 12px rgba(0,0,0,.28), 0 0 0 1px rgba(0,0,0,.08);
      opacity: 0;
      transform: translateX(var(--x)) scaleX(var(--sx)) scale(var(--s));
      transition: transform .09s ease-out, opacity .18s ease-out, background-color .15s ease-out;
      will-change: transform, opacity;
    }
    .badge::before {
      content: ''; position: absolute; inset: -4px; border-radius: 50%;
      background: conic-gradient(#1a73e8 calc(var(--p) * 360deg), transparent 0);
      -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3.5px));
      mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3.5px));
    }
    .badge[data-dir="back"] { left: 0; --x: calc(-100% - 8px + var(--p) * 68px); }
    .badge[data-dir="forward"] { right: 0; --sx: -1; --x: calc(100% + 8px - var(--p) * 68px); }
    .badge.visible { opacity: 1; }
    .badge.armed { background: #1a73e8; }
    .badge.armed::before { opacity: 0; }
    .badge.fired { --s: 1.12; }
    .badge.instant { transition: none; }
    svg { width: 22px; height: 22px; display: block; }
    path { fill: none; stroke: #3c4043; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
    .badge.armed path { stroke: #fff; }
    @media (prefers-color-scheme: dark) {
      .badge { background: #303134; box-shadow: 0 2px 12px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.08); }
      .badge::before { background: conic-gradient(#8ab4f8 calc(var(--p) * 360deg), transparent 0); }
      path { stroke: #e8eaed; }
      .badge.armed { background: #8ab4f8; }
      .badge.armed path { stroke: #202124; }
    }
    @media (prefers-reduced-motion: reduce) {
      .badge { transition: opacity .18s ease-out; }
    }
  `;

  let ui = null;
  let uiTimer = 0;
  const relay = { pending: null, timer: 0, shown: false };

  function ensureUI() {
    if (ui && ui.host.isConnected) return ui;
    const root = document.documentElement;
    if (!(root instanceof HTMLElement)) return null; // XML / SVG document: nowhere sensible to draw
    if (!ui) {
      try {
        const host = document.createElement('div');
        host.setAttribute('data-tab-overflow-side-swipe', '');
        host.style.cssText = HOST_STYLE;
        const shadow = host.attachShadow({ mode: 'closed' });
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(UI_CSS);
        shadow.adoptedStyleSheets = [sheet];
        const badge = document.createElement('div');
        badge.className = 'badge';
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arrow.setAttribute('d', 'M15 5l-7 7 7 7');
        svg.appendChild(arrow);
        badge.appendChild(svg);
        shadow.appendChild(badge);
        ui = { host, badge };
      } catch (err) {
        return null;
      }
    }
    root.appendChild(ui.host);
    return ui;
  }

  function showIndicator(dir, progress, fired) {
    if (!settings.showIndicator) return;
    if (!IS_TOP) return relayIndicator({ dir, progress, fired });
    const u = ensureUI();
    if (!u) return;
    clearTimeout(uiTimer);
    const p = Math.max(0, Math.min(1, progress));
    u.badge.classList.remove('instant');
    u.badge.dataset.dir = dir;
    u.badge.style.setProperty('--p', p.toFixed(3));
    u.badge.classList.toggle('armed', p >= 1);
    u.badge.classList.toggle('fired', !!fired);
    u.badge.classList.add('visible');
    if (fired) uiTimer = setTimeout(() => hideIndicator(false), 700);
  }

  function hideIndicator(instant) {
    if (!IS_TOP) {
      if (relay.shown) relayIndicator({ hide: true });
      return;
    }
    if (!ui) return;
    clearTimeout(uiTimer);
    ui.badge.classList.toggle('instant', !!instant);
    ui.badge.classList.remove('visible', 'armed', 'fired');
    ui.badge.style.setProperty('--p', '0');
  }

  // Iframes cannot draw over the whole page, so they send their progress to the top frame
  // (through the background worker), throttled to roughly one message per frame.
  function relayIndicator(payload) {
    if (payload.hide) {
      clearTimeout(relay.timer);
      relay.timer = 0;
      relay.pending = null;
      relay.shown = false;
      send({ type: 'indicator', hide: true }).catch(() => {});
      return;
    }
    relay.pending = payload;
    relay.shown = true;
    if (!relay.timer) {
      relay.timer = setTimeout(() => {
        relay.timer = 0;
        const p = relay.pending;
        relay.pending = null;
        if (p) send(Object.assign({ type: 'indicator' }, p)).catch(() => {});
      }, 16);
    }
  }

  /* ---------------- lifecycle ---------------- */

  window.addEventListener('pageshow', () => suppressUntilQuiet());
  window.addEventListener('pagehide', () => {
    clearTimeout(endTimer);
    endTimer = 0;
    hideIndicator(true);
  });
  suppressUntilQuiet();
})();
