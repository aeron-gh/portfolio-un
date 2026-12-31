---
sidebar_position: 22
title: Help
---

# Help

A copy of **Yelp 49.0**, which Ubuntu 26.04 shows as "Help" (package `yelp 49.0-5ubuntu0.1`), with the real **Ubuntu
Desktop Guide** in it: all 320 pages of `gnome-user-docs 50.0` and `ubuntu-docs 26.04.1`. The window comes from Yelp's
source (`yelp-window.ui`, `yelp-window.c`, `yelp-search-entry.ui`).

| File | Job |
| --- | --- |
| `Help.svelte` | The window: header, search, bookmarks, Find in Page, menus and keys |
| `PageView.svelte` | One page, in a shadow root (a closed-off part of the page with its own CSS) |
| `book.ts` | Loads the guide, follows links, searches, and builds the results and error pages |
| `session.svelte.ts` | What is kept: bookmarks and text size. Also opens the guide at a page for other apps |
| `public/help/` | `pages.json` (every page and the stylesheet) and the figures. Made by a script |

## Where the pages come from

`scripts/help-pages.ts` turns the guide's source files into HTML with the same stylesheets that Yelp uses, so every page
looks as it does on Ubuntu. Run it again when Ubuntu updates its guide:

```bash
bun scripts/help-pages.ts <folder with the unpacked packages>
```

The script makes the start page in the light and in the dark style. Where the two differ, the colour becomes a CSS
variable. Rules for things the guide never uses are dropped.

Yelp draws its pages with WebKit, and a browser such as Chrome shares out some space in another way. `PageView.svelte`
corrects the letter widths, the columns of tables and the fonts of code and arrows. `WebBars.svelte` draws WebKit's
scroll bars.

`pages.json` is loaded when the first Help window opens, and never before. Figures load with the page that shows them.

## What works

- **Links** to pages and to sections, Back and Forward (also the mouse's side buttons), Previous and Next Page in the
  few series that have them. A web link opens in Firefox, an Install button in App Center.
- **Search** (Ctrl+S): a list of up to six pages while you type, and a page with all results. Nothing leaves the browser.
- **Find in Page** (Ctrl+F), **Bookmarks**, text size (Ctrl++ and Ctrl+-), the address of the page (Ctrl+L), sections
  that fold, and figures that zoom.
- **F1** and the Help entry in Files and Settings open the page about them.

## Behaviour worth knowing

- **The two searches differ.** The list finds a word anywhere, so `net` finds "network". It looks at titles,
  descriptions and keywords. The results page looks for whole words in the full text. `net*` finds words that begin with
  it, and `"two words"` must stand side by side.
- **The text size grows the whole page**, pictures too, as in Yelp. The size is shared by all windows and kept.
- **Going back** returns to the place where you left the page.

## Known differences

- **All Help** lists only this guide. Ubuntu also lists the help of single apps, such as Image Viewer.
- **Print…** and **Save Image As…** do nothing.
