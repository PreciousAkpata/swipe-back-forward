/*
 * Tab Overflow Side Swipe — browser profile: Chrome
 *
 * The Chrome, Brave and Opera GX builds share all of their code. This file,
 * manifest.json and README.md are the only ones that differ between them. It
 * holds the wording the settings page shows for this browser.
 */
const BROWSER = {
  id: 'chrome',
  name: 'Chrome',
  // Where the gesture cannot work in this browser (shown at the bottom of the settings page).
  restricted: 'Chrome does not let extensions run on its own pages (chrome://…), the Web Store, or the PDF viewer, so the gesture will not work there.',
  // An extra tip for this browser, or '' for none.
  tip: ''
};
