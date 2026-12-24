# Tab Overflow Side Swipe for Brave

The Brave build of Tab Overflow Side Swipe. It brings back the two-finger
touchpad swipe for going **back** and **forward** through your history.

## Install

1. Keep this folder somewhere permanent, such as Documents. Brave runs the
   extension straight from this folder, so moving or deleting the folder
   removes the extension.
2. Open `brave://extensions` in Brave.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick this folder (the one with `manifest.json`
   directly inside it).
5. Reload any tabs that were already open. The gesture works on pages loaded
   after the extension was installed.

Brave will say the extension can "read and change all your data on all
websites". That is the permission every page-level gesture needs: the
extension has to watch scroll events on every page to notice a swipe. It
stores nothing but your settings and makes no network requests.

## Use

Swipe two fingers as if scrolling the page towards its **left edge** to go
back, and towards its **right edge** to go forward. An arrow slides in from the
edge while you swipe and fills up as you get close; once it is filled the page
navigates.

Click the extension's toolbar icon for the settings (it sits behind the
puzzle-piece icon until you pin it). If back and forward feel reversed, tick
**Swap back and forward** there.

## Good to know in Brave

- The gesture cannot work on Brave's own pages (`brave://…`, the New Tab
  page), the Chrome Web Store, or the built-in PDF viewer, because Brave does
  not let extensions run there.
- For local `file://` pages, enable **Allow access to file URLs** on the
  extension's details page.
- If Brave already goes back and forward on a two-finger swipe by itself (for
  example on a Mac where **System Settings → Trackpad → More Gestures → Swipe
  between pages** is on), you would get two navigations. Turn one of them off.

The settings, the rules for when a swipe navigates, and the Chrome and Opera GX
builds are described in the README at the top of the project.
