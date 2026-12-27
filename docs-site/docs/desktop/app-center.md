---
sidebar_position: 17
title: App Center
---

# App Center

A copy of Ubuntu 26.04's **App Center**, the `snap-store` snap from the `2/stable/ubuntu-26.04` channel (revision 1522,
built from [ubuntu/app-center](https://github.com/ubuntu/app-center) at `bbc2ed78`). It is a Flutter app, so its sizes
and colours come from the app's source and the **yaru 12.0.0** Flutter theme, not from libadwaita. Its "apps" are the
projects in `src/content/profile.ts`.

| File | Job |
| --- | --- |
| `AppCenter.svelte` | The window: the pane, both title bars and every page |
| `catalog.ts` | Turns the profile and the GitHub data into apps, when the page is built |
| `store.ts` | Column widths, "Updated … ago", dates, search, saving installs, category names and banners |
| `icons/` | The yaru icons the app draws, cleaned with svgo |

## Where the apps come from

`buildCatalog()` runs in `src/pages/desktop/index.astro`, so the numbers are this build's. Each project becomes an
app:

| From the profile | In App Center |
| --- | --- |
| `oss` blocks | Publisher = the GitHub account, merged pull requests, the newest one's date as **Last updated**, every PR grouped by repo |
| `building` blocks | Publisher from the Repo link, the status in place of a rating |
| `earlier` rows | A short app with its one link |

The page writes the list into a `<script type="application/json" id="catalog">` block, and App Center reads it when
it opens. So the start-up code carries none of it. Icons are the GitHub accounts' avatars. One that fails to load
becomes yaru's grey placeholder icon.

App Center and Document Viewer use `<svelte:options css="injected" />`: their CSS arrives with their code instead of
sitting in the start-up page.

## What works

| Works | Not built yet |
| --- | --- |
| Explore: the Featured banner and its cards, the Categories grid, the Development and Productivity sections | The game night and Art and Design sections (no apps fit them) |
| The pane: Explore, Featured, Productivity, Development, Games, Manage, About | Add-ons (drivers and codecs) |
| Search (Ctrl+F, Enter), its results and its empty page | The suggestions under the field, Sort by and Filter by |
| An app's page: Install with its progress and Cancel, then Open and Uninstall | Ratings, screenshots, the Report button, the ⋯ menu |
| Manage: the updates row and the installed apps | Its filter row |
| About: the logo, the community link, the copyright | The contributors from GitHub |

**Open** opens the project's first link in a new browser tab. Installs are kept in `localStorage` under
`ubuntu.app-center.v1`.

## Behaviour worth knowing

- **The column.** Content sits in a centred column. Below 1080px of window it holds one card per row (556px wide),
  up to 1679px two (848px), and from 1680px three (1272px).
- **Banners hide their apps.** A banner shows a category's first three apps as icons, and the cards under it start
  with the fourth, as `CategorySnapList(hideBannerSnaps: true)` does.
- **Green, not orange.** yaru gives filled buttons its green "success" colour. Orange only marks focus.
- **Known differences.** The real app uses the older **Ubuntu** font that yaru bundles. Shipping a trimmed copy means
  renaming it under the Ubuntu Font Licence, so this uses Ubuntu Sans for now. There is no dark style yet.
