---
sidebar_position: 4
title: The dock
---

# The Ubuntu Dock

Rules in `shell/dock.ts`, the right-click menu in `shell/dock-menu.ts` (loaded on first use), drawing in
`shell/Dock.svelte`. Values come from the ubuntu-dock extension's 26.04 defaults, and were measured on the real one.

## Layout

- Left edge, full height under the top bar, **67px** wide: 66px of items and a 1px `#202020` edge. Opaque `#131313`.
  Items are 60px tall with 12px corners, 4px apart; the divider is 48px wide with 3px above and below.
- Pinned by default: **Firefox, Files, App Center**, and Help once it is built. These are the `favorite-apps` a
  default Ubuntu install has. Pinned apps are left out of the app grid.
- Pinned apps, a divider, then running apps that are not pinned, Trash, and **Show Apps** (the Ubuntu logo) at the
  bottom.
- **Trash** opens the Trash in Files, and a Files window with a tab in the Trash counts as the Trash's. Its icon shows a
  full bin a second after the Trash gets items. When full, its menu offers **Empty Trash**, which asks first in a
  window of its own.
- A dot for each open window (up to four), in the accent colour, on the side of the screen's edge.
- A tooltip with the app name after 300 ms of hover.

## Its other forms

[Settings](./settings.md) → Ubuntu Desktop changes these. The dock reads them itself, so it is right from its first
frame.

| Choice | What changes |
| --- | --- |
| Icon Size | The dock is 19px wider than its icons. The theme has its own drawings for 16, 24, 32 and 64px and up; those load only when needed (`shell/dock-art.ts`) |
| Position on Screen | Left, right or bottom. Labels, menus and dots turn to the other side |
| Panel Mode off | A rounded box as long as its icons, 4px from the edge, in the middle of its side |
| Auto-hide the Dock | It slides away only while a window covers its place. The pointer at that edge calls it back after 250 ms, and it leaves 200 ms after the pointer does. The Overview always shows it |
| Show Trash | Takes the Trash out |

`shell/layout.ts` works out the room that is left for windows. `besideDock()` gives the same without auto-hide: the
Overview and the desktop icons always keep the dock's place free.

## Clicking an app (`focus-or-appspread`)

| App state | Click does |
| --- | --- |
| Not running | Opens it |
| Running, not focused | Focuses its most recent window |
| Focused, one window | Keeps it focused |
| Focused, several windows | Shows only that app's windows in the Overview (app spread) |

**Super+1 … Super+9** do the same for the first nine dock apps; with **Ctrl** they open a new window.

## Right-click menu

From top to bottom:

| Row | When | What it does |
| --- | --- | --- |
| **All Windows** | The app has windows | Unfolds a small picture of each window |
| **New Window**, and the launcher's own actions | Always | Opens a window |
| Files' bookmarks, by name | Files runs, and 12 seconds longer | Opens the folder in a new window |
| **Pin to Dock** or **Unpin** | Not for the Trash | Saved in `ubuntu.dock.v1`; broken saved data falls back to the default pins |
| **App Details** | Firefox and App Center, which are snaps | Opens App Center |
| **Quit** | The app has windows | Closes them all |

The pictures come in the order the windows were used. Windows of other workspaces come last, after a line. A click brings
the window to the front, and the cross in its corner closes it while the menu stays open. A picture is 250 by 150 px at
most, with the window's shadow. It is a copy taken when the part unfolds, so it does not move as the real one does. When
the menu would be higher than the work area, only the pictures scroll.

Arrow keys and Enter work. Right unfolds **All Windows** and Left folds it back. Esc closes only the menu.
