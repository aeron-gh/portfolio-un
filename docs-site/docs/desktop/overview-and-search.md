---
sidebar_position: 5
title: Overview, search and app grid
---

# Overview, search and app grid

## Opening it

| Way | Opens |
| --- | --- |
| **Super** (press and release) | The window picker |
| The workspace dots in the top bar | The window picker |
| **Super+A** or **Show Apps** in the dock | The app grid |

Ubuntu turns off GNOME's top-left **hot corner**. With *Hot Corner* on in Settings → Multitasking, the pointer in that
corner opens or closes the Overview, with three ripples (`shell/HotCorner.svelte`). A page cannot feel a push against its
edge, so touching the corner is enough.

## Window picker

The real windows shrink into their places (they are the live windows, transformed, not copies), with a 250 ms
animation. Hover shows the title and a close button; click a window to focus it; drag a window onto a workspace
thumbnail to move it there. Workspace thumbnails appear when there is more than one workspace in use.
The card shows the wallpaper of the whole screen, cut to the work area. The next workspace's card is beside it at 94%.
The layout rules are those of `overviewControls.js`, with ubuntu-dock's changes (`shell/overview.ts`).

## Search

The search entry ("Type to search") has no focus when the Overview opens, as in GNOME. Start typing anywhere and the
text goes into it. Apps come first, at most 6 in one row, then one section per search provider (an app that answers
searches), at most 5 rows each. Esc or the button in the entry clears the search. Another Esc closes the Overview.

| Provider | Answers with |
| --- | --- |
| [Settings](./settings.md) | Its pages. Visitors do not have it yet |
| [Files](./files.md) | Files and folders of the index, from two letters on |
| [App Center](./app-center.md) | Apps that are not installed, half a second after the last key |
| Firefox | "Search online", for every search |

- Apps are found as GLib finds them (`shell/search.ts` `searchApps`): by name, program, keywords and generic name. The
  start of a word counts more than its middle.
- Power Off, Restart, Lock Screen, Log Out, Suspend and Take a Screenshot are found as well, after the apps.
- The words searched for are bold in each description.
- The app's own button on the left says how many more there are, and opens the same search in that app.
- Enter opens the first result. Tab and the arrow keys walk through all of them, and typing goes back to the entry.
- "No results" shows only when Firefox is switched off in Settings → Search. The order of the apps is set there too.

## App grid

- Tiles are fitted the way `iconGrid.js` does it (`shell/app-grid.ts` `gridLayout`): 112px tiles of 64px icons, 32px
  apart, the gap growing to at most 36px, with 10% of the width on each side kept for the page arrows. At 1920×1080
  that is **10 columns × 5 rows**. Smaller boxes get fewer tiles, then smaller icons.
- Two workspace previews above the grid at 15% size, 24px apart; the ones not in use shrink to 94%.
- Pinned apps are not shown. On a first visit the grid has Utilities, Terminal and Text Editor: GNOME's saved
  layout places Utilities, the rest follow by name.
- **Utilities** holds Document Viewer and Image Viewer (`misc/config.js`). Its dialog is 550px square, centred on the
  screen, over an 80% black shade. The pencil renames the folder; the name is saved (`ubuntu.app-folder-name.v1`).
- Pages with dots below; scroll or drag to change page (400 ms).
- Folders open as a dialog. Drag an icon to reorder it; the order is saved (`ubuntu.app-grid.v1`) and broken saved
  data falls back to the default order.
- Apps that are not built yet are hidden.
