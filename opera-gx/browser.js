/*
 * Tab Overflow Side Swipe — browser profile: Opera GX
 *
 * The Chrome, Brave and Opera GX builds share all of their code. This file,
 * manifest.json and README.md are the only ones that differ between them. It
 * holds the wording the settings page shows for this browser.
 */
const BROWSER = {
  id: 'opera-gx',
  name: 'Opera GX',
  // Where the gesture cannot work in this browser (shown at the bottom of the settings page).
  restricted: 'Opera GX does not let extensions run on its own pages (opera://…, the start page) or in the PDF viewer, so the gesture will not work there.',
  // An extra tip for this browser, or '' for none.
  tip: 'On search result pages (Google, Bing and others) the gesture only works after you tick “Allow access to search page results” for this extension on opera://extensions.'
};
