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
text goes into it. App results come
first, then one section per search provider, at most 5 rows each. Search providers belong to apps: files need Files, and
settings pages need [Settings](./settings.md), which visitors do not have yet. Esc clears the search first, then closes
the Overview.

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
