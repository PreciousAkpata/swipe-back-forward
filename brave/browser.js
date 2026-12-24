/*
 * Tab Overflow Side Swipe — browser profile: Brave
 *
 * The Chrome, Brave and Opera GX builds share all of their code. This file,
 * manifest.json and README.md are the only ones that differ between them. It
 * holds the wording the settings page shows for this browser.
 */
const BROWSER = {
  id: 'brave',
  name: 'Brave',
  // Where the gesture cannot work in this browser (shown at the bottom of the settings page).
  restricted: 'Brave does not let extensions run on its own pages (brave://…), the Chrome Web Store, or the PDF viewer, so the gesture will not work there.',
  // An extra tip for this browser, or '' for none.
  tip: ''
};
