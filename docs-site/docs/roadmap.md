---
sidebar_position: 10
title: Roadmap
---

# Roadmap

The shell is done: boot, login, lock, top bar, Quick Settings, dock, windows, Overview, search, notifications,
desktop icons. **[Text Editor](./desktop/text-editor.md)** and **[Files](./desktop/files.md)** are built, on the
shared [libadwaita kit](./desktop/apps.md). The next work is the last part of Files, the dialog for names that clash,
then the other apps.

## Next: the apps

Every app not built yet is listed in `src/desktop/apps/registry.ts` with `built: false`. That flag keeps an app out of the
dock, the app grid and search until it works. So the dock order is already right, and once an app works, showing it
is a small change in one file.

| Phase | Apps | Notes |
| --- | --- | --- |
| 1 | **Text Editor** (done), **Files** (done but the name clash dialog), **Image Viewer** (done: browse, zoom, rotate, Properties, see [Image Viewer](./desktop/image-viewer.md)), **Document Viewer** (done: pages, thumbnails, zoom, Night Mode) | All four work on the [file system](./desktop/file-system.md). Files came in parts: browse and manage; search, Recent, Starred, bookmarks, tabs, typing a path and dragging; then Properties, the file chooser (which turns on Text Editor's Open and Save As…), Move to… and Copy to…. The name clash dialog is the last part |
| 2 | **Terminal** (done: tabs, pipes, redirections, Tab completion, see [Terminal](./desktop/terminal.md)) | Looks like Ptyxis, the terminal Ubuntu 26.04 ships, and runs `bash`-like commands on the same file system |
| 3 | **Firefox** | A browser window that looks like Firefox |
| 4 | **Settings**, **Music**, **Help**, **App Center** (done: your projects as apps, see [App Center](./desktop/app-center.md)), **About**, and the screenshot tool | Settings is a window over the settings store that already exists. It adds Privacy → "Reset this computer". App Center lists the projects as apps to install. Music plays the Spotify playlist |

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
| Desktop icons: rubber-band selection | Not built | Drag on empty desktop to draw a box and select the icons inside |
| Desktop icons: Keep Stacked by type | Greyed out | Groups files of one type into a stack |
| Drag and drop with the desktop | Between Files windows only | Desktop icons take drops from Files, and the desktop's icons can be dragged into it |
