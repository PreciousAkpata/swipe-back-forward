/*
 * Tab Overflow Side Swipe — background service worker
 *
 * The content script in each frame detects the swipe; this worker performs the
 * actual history navigation for the tab and relays messages from iframes to the
 * page's top frame (which draws the arrow indicator and has the final say).
 */

const DEFAULTS = {
  enabled: true,
  threshold: 300,      // px of sideways travel needed to navigate
  invert: false,       // swap which direction is back / forward
  showIndicator: true, // draw the sliding arrow while swiping
  disabledSites: []    // hostnames (and their subdomains) where the gesture is off
};

let settingsCache = null;

async function getSettings() {
  if (!settingsCache) {
    const stored = await chrome.storage.sync.get(DEFAULTS);
    settingsCache = Object.assign({}, DEFAULTS, stored);
  }
  return settingsCache;
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync') settingsCache = null;
});

function siteDisabledFor(url, settings) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch (err) {
    return false;
  }
  if (!host) return false;
  return (settings.disabledSites || []).some(site => host === site || host.endsWith('.' + site));
}

async function navigate(tabId, dir) {
  try {
    if (dir === 'back') await chrome.tabs.goBack(tabId);
    else await chrome.tabs.goForward(tabId);
    return { ok: true };
  } catch (err) {
    // Typically "Cannot find a next page in history" when there is nowhere to go.
    return { ok: false, error: String((err && err.message) || err) };
  }
}

async function handleMessage(msg, sender) {
  const settings = await getSettings();
  const tab = sender.tab;
  const tabId = tab ? tab.id : undefined;
  const topUrl = (tab && tab.url) || sender.url || '';

  switch (msg.type) {
    case 'init':
      return { settings, siteDisabled: siteDisabledFor(topUrl, settings) };

    case 'navigate':
      if (tabId === undefined) return { ok: false, error: 'no tab' };
      if (sender.frameId !== 0) {
        // A swipe inside an iframe: let the top frame confirm it (it knows whether the
        // page opted out of history navigation) and then ask us again from frame 0.
        await chrome.tabs.sendMessage(tabId, { type: 'frame-navigate', dir: msg.dir }, { frameId: 0 });
        return { ok: true, delegated: true };
      }
      if (!settings.enabled || siteDisabledFor(topUrl, settings)) return { ok: false, error: 'disabled' };
      return navigate(tabId, msg.dir);

    case 'indicator':
      // Progress of a swipe happening inside an iframe; the top frame draws it.
      if (tabId !== undefined && sender.frameId !== 0) {
        await chrome.tabs.sendMessage(tabId, Object.assign({}, msg, { type: 'frame-indicator' }), { frameId: 0 });
      }
      return { ok: true };

    default:
      return { ok: false, error: 'unknown message' };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;
  handleMessage(msg, sender).then(sendResponse, err => sendResponse({ ok: false, error: String(err) }));
  return true; // respond asynchronously
});
