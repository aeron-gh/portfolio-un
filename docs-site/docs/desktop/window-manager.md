---
sidebar_position: 3
title: Window manager
---

# Window manager

The model is `wm/windows.ts` (pure, unit-tested); the live state and animations are in `wm/wm.svelte.ts`;
`wm/Window.svelte` draws one window.

## Windows

| Action | Behaviour |
| --- | --- |
| Open | Centred in the work area. The next window opens 50px right and 50px down, as Mutter's `place.c` does; when that leaves the screen, it opens 50px right of the centre. Animation: 150 ms, growing from the bottom centre. |
| Move | Drag the header bar. At least 40px of the header always stays inside the work area. |
| Resize | Drag any edge or corner, never below the app's minimum size. |
| Maximise | Header button, double-click the header, **Super+Up**. A morph animation (250 ms). |
| Minimise | Header button or **Super+H**. The window flies into its dock icon (400 ms). |
| Close | Header button or **Alt+F4** (150 ms fade and shrink). |

A dialog such as a file chooser is attached to its window, as in Ubuntu. It stays centred on the window, the window
behind it is dimmed, and dragging it moves the window. It can't be tiled or minimised on its own, and it closes when
its window does.

The work area is the screen minus the 32px top bar and the 67px [dock](./dock.md), on the side where it is. When the browser window shrinks, every window
is pulled back inside, and maximised or tiled windows re-fit.

The frame copies libadwaita: 15px corners, a 47px header bar, round minimise / maximise / close buttons on the right,
and dimmed contents in windows that are not focused.

## Tiling (Ubuntu's Tiling Assistant)

Drag a window to an edge and release:

| Edge | Result |
| --- | --- |
| Left / right | Left or right half |
| Corners | Quarters |
| Bottom | Bottom half |
| Top | Maximise; hold for 600 ms to get the top half instead |

**Super+Left** / **Super+Right** tile from the keyboard.

Windows tiled side by side are a **group**: when one comes to the front, the others come with it (`groupTiles`). A window
tiled over a part of a group starts a new one.

### The tiling list

If the group leaves one free half or quarter, a list in that space offers the other apps (`wm/tiling-list.ts`). A dark
shade covers the other windows. The list is drawn by the same code as Super+Tab (`Switcher.svelte`).

| Keys and buttons | Result |
| --- | --- |
| ←, → (also A, D and H, L) | Previous or next app |
| ↑, ↓ (also W, S and K, J) | To the windows of the app and back |
| Enter, Space, right or middle button | Put the selected window into the free space |
| The same with Shift or Alt | Fill only the first or the second half, then offer the rest |
| Esc, Tab, a click beside the list | Close it |

Minimised windows are offered last. Without *Tile Groups* there is no list, because the extension stops before it.

[Settings](./settings.md) → Ubuntu Desktop can turn the popup, the groups or the whole extension off. Without the
extension GNOME's own rules are left: halves within 48px of the sides, full size at the top bar, no quarters. That is
*Window Resize* on the Multitasking page, and it can be off too.

## Focus and stacking

Clicking a window raises and focuses it; keyboard focus goes into it. Closing or minimising the focused window focuses
the next one in stacking order.

## Workspaces

Workspaces are dynamic, as on Ubuntu: there is always one empty workspace at the end. Switch with **Super+Page Up/Down**
or **Ctrl+Alt+Left/Right**; move the focused window with **Super+Shift+Page Up/Down**. The top bar's dots show the
workspaces; the active one is wider.

*Fixed Number of Workspaces* in Settings keeps 1 to 36 of them, empty or not. Windows of a workspace that goes away move
to the last one.

## Switchers

| Keys | Switches between |
| --- | --- |
| **Alt+Tab** | Windows on this workspace, most recent first |
| **Super+Tab** | Apps on every workspace, or only on this one when Settings says so (the dock does the same) |
| **Alt+\`** | Windows of the current app |
| **Super+Space** | [Keyboard layouts](./top-bar-and-quick-settings.md#keyboard-layouts) |

A quick press and release switches straight to the previous window; holding the modifier shows the popup after
150 ms, or at the second press. Tab / Shift+Tab and the mouse wheel move, releasing the modifier picks, Esc or a click
outside cancels. The pointer is ignored for 500 ms after the popup appears, so a popup that opens under the mouse does
not jump to the item there.

**Alt+Tab** shows a small picture of each window with its app's icon in the corner, and one title below for the selected
window. Minimised windows come last. **W** or **F4** closes the selected window.

**Super+Tab** shows the apps. A small arrow marks an app with more than one window, and after half a second these
windows show in a second list below. **↓** goes down to them, **↑** back up. **W** or **F4** closes the selected window
there, and **Q** quits the app. Picking an app brings all its windows to the front, picking one window only that one.
**Alt+\`** is the same popup with the second list open from the start.

When there are more apps than fit, their icons shrink from 64 px down to 16 px. Windows keep their size, and the row
scrolls instead.

| File | What it does |
| --- | --- |
| `wm/switcher.ts` | Which windows and apps, in which order |
| `shell/switcher.svelte.ts` | What is selected, and when the popup shows. Part of the start-up code |
| `shell/Switcher.svelte`, `SwitcherList.svelte`, `AppWindows.svelte` | The popup, a list, and the second list. Loaded on first use |
| `shell/switcher-list.ts` | Icon sizes, scrolling, and the place of the second list |
| `shell/WindowPicture.svelte`, `window-copy.ts` | The small pictures: copies of the windows, which do not move. The dock's menu uses them too |
