# Tab Overflow Side Swipe

A small browser extension that brings back the two-finger touchpad swipe for
going **back** and **forward** through your history, the "overscroll history
navigation" that Chrome used to have built in.

It comes as three builds, one each for **Chrome**, **Brave** and **Opera GX**.
They have the same name, the same icon and the same code. Each build carries
its own manifest, wording and install notes for its browser.

| Browser | Folder to load | Extensions page |
| --- | --- | --- |
| Chrome | [`chrome/`](chrome/) | `chrome://extensions` |
| Brave | [`brave/`](brave/) | `brave://extensions` |
| Opera GX | [`opera-gx/`](opera-gx/) | `opera://extensions` |

Swipe two fingers as if scrolling the page towards its **left edge** to go
back, and towards its **right edge** to go forward. With natural scrolling that
is a swipe to the right for back; with traditional scrolling it is a swipe to
the left. If it feels reversed, tick **Swap back and forward** in the settings.
An arrow slides in from the edge while you swipe and fills up as you get close;
once it is filled the page navigates.

## Install (unpacked)

1. Download this project and keep it somewhere permanent, such as Documents.
   The browser runs the extension straight from the folder you load, so moving
   or deleting that folder removes the extension.
2. Open your browser's extensions page from the table above.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the folder for your browser from the table
   (the one with `manifest.json` directly inside it).
5. **Opera GX only:** find the extension in the list and tick **Allow access
   to search page results**. Opera GX keeps extensions off search result pages
   (Google, Bing and others) until you do.
6. Reload any tabs that were already open. The gesture works on pages loaded
   after the extension was installed.

Load one build per browser: two copies in the same browser would each navigate
on a swipe. Every build folder has its own README with these steps written out
for that browser.

The browser will say the extension can "read and change all your data on all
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

- Browsers do not let extensions run on their own pages (`chrome://…`,
  `brave://…`, `opera://…`, the New Tab or start page) or in the built-in PDF
  viewer, and Chrome and Brave also keep them off the Chrome Web Store, so the
  gesture does nothing there. For local `file://` pages, enable **Allow access
  to file URLs** on the extension's details page.
- In Opera GX the gesture does nothing on search result pages until **Allow
  access to search page results** is ticked for the extension.
- If your browser still navigates natively on a two-finger swipe (for example
  on a Mac where **System Settings → Trackpad → More Gestures → Swipe between
  pages** is on), you would get two navigations. Turn one of them off.
- A gesture inside an iframe is judged by the iframe's own content, so a
  horizontal scroller on the outer page that wraps the iframe is not detected.

## Project layout

`chrome/`, `brave/` and `opera-gx/` are each a complete extension that can be
loaded as it is.

| File (in every build folder) | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (Manifest V3). Its description names the build. |
| `browser.js` | The wording the settings page shows for this browser. |
| `README.md` | Install steps and notes for this browser. |
| `content.js` | Runs in every frame: watches wheel events, detects swipes, draws the arrow. |
| `background.js` | Service worker: performs the history navigation and relays iframe messages to the top frame. |
| `options.html` / `options.css` / `options.js` | Settings page, also used as the toolbar popup. |
| `icons/` | Toolbar and store icons. |

The first three files differ between the builds. Everything else is shared
code and must stay identical in all three folders, and the manifests must
match apart from `description`, so every build keeps the same name and
version. After changing shared code in one folder, copy it to the others and
check the result:

```sh
python3 tools/sync_builds.py chrome    # copy chrome/'s shared files to brave/ and opera-gx/
python3 tools/sync_builds.py --check   # confirm the three builds match
```
