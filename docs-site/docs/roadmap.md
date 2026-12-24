---
sidebar_position: 10
title: Roadmap
---

# Roadmap

The shell is done: boot, login, lock, top bar, Quick Settings, dock, windows, Overview, search, notifications,
desktop icons. Seven apps are built: **[Text Editor](./desktop/text-editor.md)**, **[Files](./desktop/files.md)**,
**[Image Viewer](./desktop/image-viewer.md)**, **[Document Viewer](./desktop/document-viewer.md)**,
**[Terminal](./desktop/terminal.md)**, **[App Center](./desktop/app-center.md)** and **[Firefox](./desktop/firefox.md)**.
The next work is **[Settings](./desktop/settings.md)** (its window and fourteen pages are built, and it stays hidden
until more pages are), then Music, Help, About and the screenshot tool.

## Next: the apps

Every app not built yet is listed in `src/desktop/apps/registry.ts` with `built: false`. That flag keeps an app out of the
dock, the app grid and search until it works. So the dock order is already right, and once an app works, showing it
is a small change in one file.

| Phase | Apps | Notes |
| --- | --- | --- |
| 1 | **Text Editor** (done), **Files** (done but the name clash dialog), **Image Viewer** (done: browse, zoom, rotate, Properties, see [Image Viewer](./desktop/image-viewer.md)), **Document Viewer** (done: pages, thumbnails, zoom, Night Mode) | All four work on the [file system](./desktop/file-system.md). Files came in parts: browse and manage; search, Recent, Starred, bookmarks, tabs, typing a path and dragging; then Properties, the file chooser (which turns on Text Editor's Open and Save As…), Move to… and Copy to…. The name clash dialog is the last part |
| 2 | **Terminal** (done: tabs, pipes, redirections, Tab completion, see [Terminal](./desktop/terminal.md)) | Looks like Ptyxis, the terminal Ubuntu 26.04 ships, and runs `bash`-like commands on the same file system |
| 3 | **Firefox** (done: tabs, the address bar, New Tab, error pages, see [Firefox](./desktop/firefox.md)) | Looks like the Firefox 162 snap. Sites that refuse frames open in the visitor's own browser |
| 4 | **Settings**, **Music**, **Help**, **App Center** (done: your projects as apps, see [App Center](./desktop/app-center.md)), **About**, and the screenshot tool | Settings is a window over the settings store that already exists. Wi-Fi, Bluetooth, Displays, Sound, Power, Multitasking, Appearance, Apps, Notifications, Search, Ubuntu Desktop, Mouse & Touchpad, Privacy & Security and System are done, the others come next. It adds Privacy → "Reset this computer". App Center lists the projects as apps to install. Music plays the Spotify playlist |

When an app is built, the greyed-out desktop menu items that need it (Show in Files, Open in Terminal, Properties,
Change Background…) turn on too. Real Files has no "Reset" menu item, so putting the files back to the seed waits for
Settings → Privacy. Until then, clearing the site's data in the browser does it.

### Adding an app

See [Apps and the libadwaita kit](./desktop/apps.md#adding-an-app).

## Smaller items

| Item | Now | Ubuntu |
| --- | --- | --- |
| Tile preview and workspace dot animation | Animate `width` | Should animate `transform`, which the browser can do without re-laying-out the page |
| Super+1 … 9 | Reads the dock pins from saved data | Should read the dock's live copy, so a change made a moment ago is always seen |
| Files: long names in the path bar | Scroll | Buttons also shrink, cut in the middle, down to 7 characters |
| Files: previews of PDF files | The file's icon | The first page, from Papers' thumbnailer |
| Files: folder colours | Orange only | Yaru has a folder set for each accent colour; this waits for Settings |
| Files: searching inside PDFs | Names only | `localsearch` reads a PDF's text |
| Files: dropping an image on the icon in Properties | Nothing | Makes it the custom icon |
| Files: search by a specific type or date range | Greyed out | Dialogs to pick a type, or a range on a calendar |
| Text Editor: other languages | Only Markdown is coloured | GtkSourceView also colours shell scripts (`.bashrc`), `.desktop` files and more |
| Text Editor: drafts after logout | Lost | Text Editor restores the last session, unsaved drafts included |
| Text Editor: undo after switching tabs | Gone: the browser keeps one undo list for the whole page, so each tab's text box starts a fresh one | Each tab keeps its own undo history |
| Dock menu: App Details | Opens App Center on its first page | Opens the page of that app |
| Desktop icons: rubber-band selection | Not built | Drag on empty desktop to draw a box and select the icons inside |
| Desktop icons: Keep Stacked by type | Greyed out | Groups files of one type into a stack |
| Drag and drop with the desktop | Between Files windows only | Desktop icons take drops from Files, and the desktop's icons can be dragged into it |
| Firefox: links inside a page | The page follows the link, but the address bar, title and Back do not | They follow every page the tab shows. A cross-origin frame cannot report where it went |
| Firefox: PDF addresses | The visitor's browser shows the PDF with its own viewer | Firefox's pdf.js viewer, the one Document Viewer already uses |
| Firefox: other `about:` pages and missing files | A blank page | Each `about:` page, and the "File not found" page |
| Firefox: the menus' other views | History, Bookmarks, More Tools and the rest close the menu | Each slides in its own view |
| Firefox: find bar, fullscreen, private window, profile manager | Not built | Ctrl+F, F11, Ctrl+Shift+P and the dock's Open Profile Manager |
| Firefox: results while typing | One row: "Search with Google" or "Visit" | Google's suggestions, history and bookmarks, and the "Press tab to select" engines |
| Firefox: tabs | No containers or Split View, and groups suggest no tabs | New Container Tab and Add Split View work, and a group suggests more of the open tabs |
| Firefox: the page's right-click menu | Nothing on New Tab and error pages. Inside a site, the visitor's browser shows its own menu | Firefox's page menu |
| Firefox: the domain in the address bar | The last two parts of the name are picked out | The public suffix list, so `bbc.co.uk` is picked out whole |
| Firefox: VPN button and New Tab "…" menus | Not shown, or do nothing | The VPN button, the shortcut menus and the Add Shortcut dialog |
| Firefox: the About window's title bar | Drawn from GTK3's Yaru CSS, not checked against a screenshot | The real window, on a screen with a window manager |
| Text widths in the other apps | Chromium on Linux rounds each letter to a whole pixel | GTK4 and GNOME Shell keep fractional widths. Only Firefox's window turns the rounding off so far |
