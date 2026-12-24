/* Tab Overflow Side Swipe — settings page (used both as the toolbar popup and the options page) */

const DEFAULTS = { enabled: true, threshold: 300, invert: false, showIndicator: true, disabledSites: [] };
const $ = id => document.getElementById(id);

let settings = Object.assign({}, DEFAULTS);
let activeHost = ''; // hostname of the page in the active tab, when open as the toolbar popup

function normalizeSite(input) {
  let s = String(input || '').trim().toLowerCase();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(s)) s = 'http://' + s;
  try {
    return new URL(s).hostname.replace(/^www\./, '');
  } catch (err) {
    return '';
  }
}

function matches(host, site) {
  return host === site || host.endsWith('.' + site);
}

function hostDisabled(host) {
  return settings.disabledSites.some(site => matches(host, site));
}

async function load() {
  const stored = await chrome.storage.sync.get(DEFAULTS);
  settings = Object.assign({}, DEFAULTS, stored);
  if (!Array.isArray(settings.disabledSites)) settings.disabledSites = [];
  render();
}

async function save(patch) {
  Object.assign(settings, patch);
  await chrome.storage.sync.set(settings);
  render();
}

function render() {
  $('enabled').checked = settings.enabled;
  $('threshold').value = settings.threshold;
  $('thresholdValue').textContent = settings.threshold + ' px';
  $('invert').checked = settings.invert;
  $('showIndicator').checked = settings.showIndicator;
  document.body.classList.toggle('off', !settings.enabled);

  const list = $('siteList');
  list.textContent = '';
  for (const site of settings.disabledSites) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = site;
    name.title = site;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.addEventListener('click', () => save({ disabledSites: settings.disabledSites.filter(s => s !== site) }));
    li.append(name, remove);
    list.appendChild(li);
  }
  $('siteEmpty').hidden = settings.disabledSites.length > 0;

  const toggle = $('toggleSite');
  if (activeHost) {
    const disabled = hostDisabled(activeHost);
    toggle.hidden = false;
    toggle.textContent = (disabled ? 'Turn back on for ' : 'Turn off for ') + activeHost.replace(/^www\./, '');
    toggle.dataset.disabled = disabled ? '1' : '';
  } else {
    toggle.hidden = true;
  }
}

async function detectActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url && /^https?:/i.test(tab.url)) activeHost = new URL(tab.url).hostname.toLowerCase();
  } catch (err) {
    // No tab access here (for example when embedded in the browser's extensions page); the button stays hidden.
  }
}

// The wording that depends on the browser comes from browser.js, which differs between the
// Chrome, Brave and Opera GX builds. Without it the footer just keeps its generic sentence.
function renderBrowserNotes() {
  const profile = (typeof BROWSER === 'object' && BROWSER) || {};
  if (profile.restricted) $('restrictedNote').textContent = profile.restricted;
  if (profile.tip) {
    $('browserTip').textContent = profile.tip;
    $('browserTip').hidden = false;
  }
}

renderBrowserNotes();

$('enabled').addEventListener('change', e => save({ enabled: e.target.checked }));
$('invert').addEventListener('change', e => save({ invert: e.target.checked }));
$('showIndicator').addEventListener('change', e => save({ showIndicator: e.target.checked }));
$('threshold').addEventListener('input', e => { $('thresholdValue').textContent = e.target.value + ' px'; });
$('threshold').addEventListener('change', e => save({ threshold: Number(e.target.value) }));

$('addSiteForm').addEventListener('submit', e => {
  e.preventDefault();
  const site = normalizeSite($('siteInput').value);
  $('siteInput').value = '';
  if (!site || settings.disabledSites.includes(site)) return;
  save({ disabledSites: settings.disabledSites.concat(site) });
});

$('toggleSite').addEventListener('click', () => {
  if (!activeHost) return;
  if (hostDisabled(activeHost)) {
    save({ disabledSites: settings.disabledSites.filter(site => !matches(activeHost, site)) });
  } else {
    const site = normalizeSite(activeHost);
    if (site) save({ disabledSites: settings.disabledSites.concat(site) });
  }
});

chrome.storage.onChanged.addListener((changes, area) => { if (area === 'sync') load(); });

detectActiveTab().then(load);
