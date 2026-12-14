---
sidebar_position: 4
title: The dock
---

# The Ubuntu Dock

Rules in `shell/dock.ts`, the right-click menu in `shell/dock-menu.ts` (loaded on first use), drawing in
`shell/Dock.svelte`. Values come from the ubuntu-dock extension's 26.04 defaults.

## Layout

- Left edge, full height under the top bar, **67px** wide: 66px of items and a 1px `#202020` edge. Opaque `#131313`.
  Items are 60px tall, 4px apart; the divider is 48px wide with 3px above and below.
- Pinned by default: **Firefox, Files, App Center**, and Help once it is built. These are the `favorite-apps` a
  default Ubuntu install has. Pinned apps are left out of the app grid.
- Pinned apps, then running apps that are not pinned, then a divider, Trash, and **Show Apps** (the Ubuntu logo) at
  the bottom.
- **Trash** opens the Trash in Files, and a Files window with a tab in the Trash counts as the Trash's. Its icon shows a
  full bin a second after the Trash gets items. When full, its menu offers **Empty Trash**, which asks first in a
  window of its own.
- A dot under an app for each open window (up to four).
- A tooltip with the app name after 300 ms of hover.

## Clicking an app (`focus-or-appspread`)

| App state | Click does |
| --- | --- |
| Not running | Opens it |
| Running, not focused | Focuses its most recent window |
| Focused, one window | Keeps it focused |
| Focused, several windows | Shows only that app's windows in the Overview (app spread) |

**Super+1 … Super+9** do the same for the first nine dock apps; with **Ctrl** they open a new window.

## Right-click menu

The app name as a header, then **Open Windows** with each window's title (when running), **New Window**, **Pin to
Dock** or **Unpin**, and **Quit** (when running). Arrow keys and Enter work; Esc closes only the menu. Pins are saved
(`ubuntu.dock.v1`); broken saved data falls back to the default pins.
