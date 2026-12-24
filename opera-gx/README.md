# Tab Overflow Side Swipe for Opera GX

The Opera GX build of Tab Overflow Side Swipe. It brings back the two-finger
touchpad swipe for going **back** and **forward** through your history.

## Install

1. Keep this folder somewhere permanent, such as Documents, and not inside
   Opera GX's own profile folders. Opera GX runs the extension straight from
   this folder, so moving or deleting the folder removes the extension.
2. Open `opera://extensions` in Opera GX.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick this folder (the one with `manifest.json`
   directly inside it).
5. Find **Tab Overflow Side Swipe** in the list (open its details if you need
   to) and tick **Allow access to search page results**. Opera GX keeps
   extensions off search result pages (Google, Bing and others) until you do,
   so without it the gesture does nothing there.
6. Reload any tabs that were already open. The gesture works on pages loaded
   after the extension was installed.

Like every page-level gesture, the extension needs access to all websites: it
has to watch scroll events on every page to notice a swipe. It stores nothing
but your settings and makes no network requests.

## Use

Swipe two fingers as if scrolling the page towards its **left edge** to go
back, and towards its **right edge** to go forward. An arrow slides in from the
edge while you swipe and fills up as you get close; once it is filled the page
navigates.

Click the extension's toolbar icon for the settings (it sits behind the cube
icon until you pin it). If back and forward feel reversed, tick **Swap back and
forward** there.

## Good to know in Opera GX

- On search result pages the gesture only works once **Allow access to search
  page results** is ticked (step 5 above).
- The gesture cannot work on Opera GX's own pages (`opera://…`, the start
  page) or in the built-in PDF viewer, because Opera GX does not let
  extensions run there.
- For local `file://` pages, tick **Allow access to file URLs** for the
  extension as well.
- If Opera GX already goes back and forward on a two-finger swipe by itself
  (for example on a Mac where **System Settings → Trackpad → More Gestures →
  Swipe between pages** is on), you would get two navigations. Turn one of
  them off.

The settings, the rules for when a swipe navigates, and the Chrome and Brave
builds are described in the README at the top of the project.
