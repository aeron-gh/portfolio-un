---
sidebar_position: 21
title: Settings
---

# Settings

A copy of **GNOME Settings 50.3** as Ubuntu 26.04 ships it (`gnome-control-center`). Labels, order, keywords and sizes
come from its source with Ubuntu's patches, and every screen was compared with the real app in light and dark.

It is **not finished**: only the Appearance page is built. So it opens only on the test address,
`/desktop/?test-apps`. A normal visitor does not see it (`testOnly` in `apps/registry.ts`).

| File | Job |
| --- | --- |
| `Settings.svelte` | The window: the list, the search, the menu, going back, the keys |
| `pages.ts` | Every page with its description and keywords, and how a search finds and orders them |
| `Appearance.svelte` | Style, Accent Color, Background |
| `PreferencesPage.svelte` | The scrolling column of groups each page is made of |
| `page-icon.ts` | A page's icon, also used by the Overview's search |
| `system/look.ts` | A change of style or accent, under GNOME's screen fade |
| `system/wallpaper.svelte.ts`, `system/wallpapers.ts` | The picture every screen draws, and the list of the 19 wallpapers |

## Behaviour worth knowing

- **One window.** Opening Settings again, or a page from the Overview, uses the window that is open (`single` in the
  registry). The last page is remembered.
- **The screen fade.** A new style or accent keeps the old screen for 250 ms and fades it out over 500 ms
  (`ScreenTransition` in GNOME Shell's `layout.js`). The browser's View Transitions do this. Clicks reach the new
  screen during the fade, and with reduced motion there is none.
- **A wallpaper fades in over one second**, over the old one. Under the screen fade it changes at once.
- **No wallpaper is ticked at first**, as on a fresh install. Seven wallpapers have a second picture for the dark style.
- **Each wallpaper is its own file** and loads only when it is chosen. The list shows small copies.
- **Search** sorts again after every letter, starting from the order it had, so "dark" puts Ubuntu Desktop before
  Appearance. Date & Time, Region & Language, Users and About are found too, though they are pages of System.
- **Arrow keys walk through a page one control at a time**: Down goes from Default to Dark, then to the first colour. The
  test holds the order recorded from the real app.

## Known differences

- **Add Picture…** does nothing yet.
- The pages other than Appearance show only their title.
- Tab at the last control leaves the window. In GTK it goes back to the first one.
