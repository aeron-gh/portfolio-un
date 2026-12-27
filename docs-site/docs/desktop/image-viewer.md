---
sidebar_position: 18
title: Image Viewer
---

# Image Viewer

A copy of **Loupe 50.0**, the image viewer Ubuntu 26.04 ships as "Image Viewer" (package `loupe 50.0-0ubuntu2`).
Labels, sizes and rules come from its source (`image_window.ui`, `image_view.ui`, `properties_view.ui`, `zoom.rs`,
`style.css`) and libadwaita 1.9.

| File | Job |
| --- | --- |
| `ImageViewer.svelte` | The window: start and error pages, the picture, the floating buttons, Properties, menus and keys |
| `view.ts` | The folder's order, the first window size, zoom steps, and how sizes and dates are written |

## What works, and what is greyed out

| Works | Greyed out, and why |
| --- | --- |
| Opening a picture from the desktop, Files, or **Open…** (Ctrl+O) through the file chooser | **Open With…**, **Print…**: a browser has no way to do them |
| Previous and next through the picture's folder: the arrows, ← →, Page Up/Down, Home, End | **Edit Image**: the crop editor is not built |
| Zoom: + and -, 0 (best fit), 1 2 3, the mouse wheel, the toggle, the level menu and a typed level | **More Information** on the error page |
| Rotate (Ctrl+R, Shift+Ctrl+R, the menu), drag to move a zoomed picture, Ctrl+arrows | **Help**, **Keyboard Shortcuts** |
| Properties (F9), Delete with Undo, Shift+Delete, Copy, **Set as Background…** (Ctrl+F8), fullscreen (F11 or a double-click), New Window, About | Dragging files in, and the dark-on-transparent background switch |

## Behaviour worth knowing

- **The first window fits the picture.** It takes 40 % of the screen's area (80 % on screens up to 1280×1024), never
  shows the picture above 100 %, and stays inside the screen. Only the first picture sizes the window. Browsing does
  not resize it.
- **Best fit never enlarges.** A small picture stays at 100 %. A zoom that lands within a quarter step of best fit
  goes back to it. Each step is ×1.5, a wheel notch is ×1.3, and 2000 % is the most.
- **The folder's order** is by name, with numbers in order: `shot2` comes before `shot10`. Hidden files are left out.
  The ends do not wrap around.
- **The floating buttons** fade out after 3 seconds without a mouse move, and come back when the mouse moves.
- **Delete** moves the picture to the Trash and shows the next one, or the one before. Deleting the last one goes back
  to the start page.
- **Fullscreen** is the browser's, on the window. The header lies over the picture and fades with the buttons.

## Known differences

- The **Image Format** row names the format from the file type. Loupe asks its image loader, glycin, which also adds
  ", transparent" and the bit depth.
- **File Created** is never shown: the file system keeps no creation time. Loupe hides the row in the same way when it
  has no value.
- Zoom is not animated yet. Loupe eases each zoom over 200 ms.
