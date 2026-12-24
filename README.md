# Tab Overflow Side Swipe

A small Chrome extension that brings back the two-finger touchpad swipe for
going **back** and **forward** through your history, the "overscroll history
navigation" that Chrome used to have built in.

Swipe two fingers as if scrolling the page towards its **left edge** to go
back, and towards its **right edge** to go forward. With natural scrolling that
is a swipe to the right for back; with traditional scrolling it is a swipe to
the left. If it feels reversed, tick **Swap back and forward** in the settings.
An arrow slides in from the edge while you swipe and fills up as you get close;
once it is filled the page navigates.

## Install (unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this folder (the one with `manifest.json`).
4. Reload any tabs that were already open. The gesture works on pages loaded
   after the extension was installed.

Chrome will say the extension can "read and change all your data on all
websites". That is the permission every page-level gesture needs: the
extension has to watch scroll events on every page to notice a swipe. It
stores nothing but your settings and makes no network requests.

## Settings

Click the toolbar icon (or open the extension's options) to change:

- **On/off switch** for the whole extension.
- **Swipe distance**: how far you have to swipe before it navigates. Lower it
  for a quick flick, raise it if it triggers too easily.
- **Swap back and forward** if the directions feel reversed for your scrolling setup.
- **Show the arrow while swiping**.
- **Turned off on these sites**: a list of sites where the gesture is
  disabled (subdomains included). The popup has a one-click button for the
  site you are on.

## How it decides when to navigate

The gesture only fires when a mostly-sideways swipe cannot be used by
anything under the pointer, which is how Chrome's own behaviour worked:

- If anything under the pointer can still scroll sideways (a carousel, a wide
  table, the page itself), the swipe scrolls it instead. Once a swipe has
  scrolled something it will never navigate, even after hitting the edge; lift
  your fingers and swipe again.
- Pages that opt out with `overscroll-behavior-x: none` or `contain` (Google
  Maps, Figma, spreadsheets) are respected, and so are pages that handle wheel
  events themselves.
- Vertical and mostly-vertical scrolling never navigates.
- The trailing inertia of a swipe cannot trigger a second navigation on the
  page you land on.
- Swipes over iframes (embedded videos, ads) work too.

## Limitations

- Chrome does not let extensions run on its own pages (`chrome://…`, the New
  Tab page), the Chrome Web Store, or the built-in PDF viewer, so the gesture
  does nothing there. For local `file://` pages, enable **Allow access to file
  URLs** on the extension's details page.
- If your Chrome still navigates natively on a two-finger swipe (for example
  on a Mac where **System Settings → Trackpad → More Gestures → Swipe between
  pages** is on), you would get two navigations. Turn one of them off.
- A gesture inside an iframe is judged by the iframe's own content, so a
  horizontal scroller on the outer page that wraps the iframe is not detected.

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (Manifest V3). |
| `content.js` | Runs in every frame: watches wheel events, detects swipes, draws the arrow. |
| `background.js` | Service worker: performs the history navigation and relays iframe messages to the top frame. |
| `options.html` / `options.css` / `options.js` | Settings page, also used as the toolbar popup. |
| `icons/` | Toolbar and store icons. |
