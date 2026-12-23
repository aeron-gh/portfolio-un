---
sidebar_position: 20
title: Firefox
---

# Firefox

A copy of **Firefox 162.0**, the snap Ubuntu 26.04 installs (`firefox 162.0-1`, revision 9313), with Firefox's new
"Nova" look. Firefox draws its own tab strip, but on Ubuntu it takes its colours from the system theme, so the window
uses Yaru's GTK3 colours and the pages inside use Firefox's own. Sizes, colours and text were read from the snap's
`omni.ja` and measured on the real snap.

| File | Job |
| --- | --- |
| `Firefox.svelte` | The window: tab strip, toolbar, keys, the page area, the link address box |
| `session.svelte.ts` | Tabs and their history: what each address shows, back and forward, and the list of pages visited |
| `UrlBar.svelte` | The address bar: the padlock or "Not Secure", the address with its domain picked out, search mode |
| `search.ts` | Loads the next three as one file, separate from the window |
| `Results.svelte` | The list under the address bar: its rows, the "Switch to Tab" pill, the action buttons |
| `Menu.svelte` | Draws a right-click menu, a list box's list or a bookmark folder's list, with submenus, and places it |
| `menus.ts` | What is in each right-click menu |
| `Panel.svelte` | What every toolbar panel shares: the box, its rows, the pages that slide in, the keys |
| `panels.ts` | Loads the panels, the tab card, the sidebar and what New Tab opens as one file, separate from the window |
| `AppMenu.svelte` | The ☰ panel with its lists: History, Bookmarks, Tab groups, More Tools, Help and Report |
| `AllTabs.svelte` | The tab list button's panel |
| `Account.svelte`, `Extensions.svelte` | The panels of those two buttons, signed out and with nothing installed |
| `Engines.svelte` | The search engine button's panel |
| `engines.ts` | The engines and their search addresses, what each search mode lists, the suggestions, and the site filled in while you type |
| `places.ts` | Loads the bookmark parts as one file, separate from the window, and holds Firefox's own four bookmarks |
| `folders.svelte.ts` | The bookmark folders and separators, and the order of what each folder holds |
| `Star.svelte` | The panel under the star: the name, the folder tree, New Folder, Save and Remove bookmark |
| `Saved.svelte` | The "Saved to bookmarks" bubble under the ☰ button |
| `Toolbar.svelte` | What the bookmarks toolbar holds, the lists of its folders, and their right-click menus |
| `dragging.ts` | Dragging on the bookmarks toolbar and in its lists: where a drop goes, and what opens on the way |
| `tab-dragging.ts` | Dragging a tab along the strip, onto the bookmarks toolbar, to another window or out of its own: how the others make room, and the small picture of its page |
| `MarkWindow.svelte` | The windows that add or edit a bookmark or a bookmark folder |
| `SiteProtection.svelte` | The shield's panel in the address bar |
| `TabCard.svelte` | The card under a tab the pointer rests on, with a small live picture of its page, and the list of tabs under a folded group's name |
| `GroupPanel.svelte` | The panel under a tab group's name: its colour, its name, and what to do with the group |
| `groups.ts` | The lists of tab groups in the tab menu, the tab list and the ☰ panel |
| `group-colors.ts` | The nine colours of a group, for both themes |
| `Sidebar.svelte` | The strip of tools the sidebar button shows |
| `FindBar.svelte` | The find bar at the bottom of a tab, loaded at the first Ctrl+F |
| `find.ts` | The search itself: finds the text, marks it, and reaches into frames |
| `NewTab.svelte` | The New Tab page and its shortcuts |
| `Shortcuts.svelte` | What a shortcut opens: its "…" menu, the Add and Edit window, the delete question |
| `Customize.svelte` | New Tab's Customize panel, behind the pencil button |
| `modal.ts` | The Escape and Tab keys of those two |
| `NetError.svelte` | The error pages: site not found, unable to connect, timed out, can't open in a frame |
| `AboutFirefox.svelte` | The About Mozilla Firefox window |
| `url.ts` | Turns typed text into an address or a Google search, and an address into the text the bar shows |
| `links.ts` | The New Tab shortcuts at start, and the rules for a new one: its address, name, place and colour |

## How a page is shown

A page loads inside the window in a frame. Before that, the [page check](../ci-and-deployment.md#the-page-check) in
the Worker asks whether the name exists and whether the site lets other sites frame it.

| The check says | Firefox shows |
| --- | --- |
| The site may be framed (Wikipedia, example.com, this site) | The page, with its own title and icon on the tab |
| The site refuses frames (`X-Frame-Options` or `frame-ancestors`: GitHub, LinkedIn, Google…) | "Firefox Can't Open This Page", and the site opens in a new tab of the visitor's own browser |
| The name does not exist | "This site can't be reached" |
| No answer within 10 seconds | "The connection has timed out" |
| Any other failure, or the visitor is offline | "Unable to connect" |

`file://` addresses read the same [file system](./file-system.md) the other apps use, so an HTML file opens from Files.
`about:newtab` and `about:home` show New Tab. Every other `about:` address shows a blank page.

## What works, and what does nothing yet

| Works | Does nothing yet |
| --- | --- |
| Tabs: open, close, reopen, switch, move, drag along the strip or to another window, Close Duplicate Tabs | Copying a tab with Ctrl while dragging, muted tabs, containers, Split View, Send to Mobile |
| Back, forward, reload, stop | Print…, Save Page As…, Settings, Downloads, Passwords |
| The address bar: search with Google, visit, sites filled in while you type, suggestions, Alt+Enter for a new tab, Ctrl+Enter for `www.….com` | New Private Window, and the dock's New Private Window and Open Profile Manager |
| Zoom, from 30% to 500% in Firefox's 16 steps | Troubleshoot Mode…, More Troubleshooting Information, Report Broken Site |
| New Window, Quit, About, Get Help, Share Ideas and Feedback | A custom image for a shortcut |
| Right-click menus: tabs, toolbars, Back and Forward, the address bar, New Tab | View All Tabs, and everything in More Tools |
| Bookmarks: the star and Ctrl+D, the toolbar and its menus, folders, separators, dragging, cut and paste, Ctrl+Shift+B | Tags, keywords, and Manage Bookmarks |
| Pinned tabs: pin and unpin from the menu, or by dragging | Scrolling the pinned tabs when they fill the strip |
| Tab groups: make, name, colour, fold, save, reopen, move to a window, and drag tabs in and out | Suggest more of my tabs |
| History: the pages visited, and Recently Closed Tabs | Clearing and managing history, and Recently Closed Windows |
| The tab list, Account and Extensions panels | Signing in, and adding extensions |
| Find in Page: Ctrl+F, Ctrl+G and F3, Highlight All, Match Case, Match Diacritics, Whole Words | Quick find with `/` and `'` |
| The shield: Enhanced Tracking Protection on or off for a site, Connection secure | Clear cookies and site data, Privacy Settings, More site information |
| The tab card, and the sidebar button with its strip of tools | The panels behind the sidebar's tools |
| New Tab's shortcuts: add, edit, unpin, dismiss | Dragging a shortcut to another place |
| New Tab's Customize panel: show or hide the shortcuts, and 1 to 4 rows of them | Its themes, wallpapers, widgets, stories and Manage more settings |
| The search engine button: six engines, Bookmarks, Tabs, History and Actions, and Ctrl+K | Its Settings, and every action but Firefox help |

## Behaviour worth knowing

- **The window opens at Firefox's own first size.** Firefox takes 90% of the screen, at most 1280 × 1040. On a 1920 × 1080
  screen that is 1280 × 972. When both sides come out smaller than the limits, it opens maximized instead.
- **New Tab puts the keyboard in the address bar**, as `gURLBar.select()` does in `browser-init.js`. A page that
  loads takes the keyboard back.
- **The address bar hides `https://` until you edit.** The first click selects the short address. A second click, or a
  cursor key, brings the full one back. Ctrl+L shows the full one at once.
- **A double click in the address takes one word, up to the dot.** Chromium would take `example.com` as one word.
- **New Tab's search box is a stand-in.** A click lights it up, but the address bar holds the keyboard. The first letter
  opens the address bar's list and fades the box. Firefox calls this the search handoff.
- **An engine picked in the address bar is for one search.** Firefox calls this search mode. It ends when a page loads,
  with the ×, or with Backspace at the start of the field. Each tab has its own. The codes that tell an engine the
  search came from Firefox are left out.
- **Typing fills in a site you know.** It comes from the history and the bookmarks, and works for one word with the cursor
  at the end. The added part is selected, so the next key replaces it. Firefox leaves out sites you rarely open. Here every
  known site counts, because the history is short.
- **Suggestions come from the bookmarks, the history and the open tabs.** Google's own suggestions are not fetched.
- **A sign and a space also start search mode**: `*` for bookmarks, `%` for tabs, `^` for history, `>` for actions, `?` for
  Google.
- **Going to a tab from the Tabs list closes the tab you came from**, if that one is an empty New Tab.
- **A dragged tab moves the others once it covers more than 80% of one.** The strip counts as 15 px taller during a drag.
  Let go close to the strip, and the tab goes back.
- **A tab pulled out of its window gets a new one.** The desktop places it, not the pointer: on Wayland an app has no say
  in that. An only tab stays where it is. Over another window's strip a tall pin shows the place, and no tab makes room.
- **A tab takes its history with it to another window, but its site loads again**, as its frame has to move in the document.
- **A new window is as big as the last one used**, and fills the screen if that one does.
- **Pinned tabs are the first ones in the list of tabs.** `addTab` moves a place that would break this rule.
- **Ctrl+W does not close a pinned tab.** It goes to the first other tab. A middle click and Close Tab do close it.
- **A tab held for half a second at the start of the strip opens the box that pins it**, if no tab is pinned yet.
- **A pinned tab is not pinned any more in a new group or a new window.**
- **A tab group is only what its tabs point to.** There is no list of groups, so a group is gone when its last tab leaves.
- **A tab held for 240 ms over another one makes a group of the two.** Without the wait it only goes past.
- **A folded group still shows the tab in front.** Ctrl+Tab and Alt+1 to Alt+9 skip the tabs that are out of sight.
- **A closed group comes back whole with Ctrl+Shift+T**, at the end of the strip. A saved one also waits in the lists of groups.
- **The pages keep their order when the tabs move.** A frame that is moved in the document loads its site again.
- **The small picture on a dragged tab is a second copy of the page**, without its scripts. No page may take a picture of
  another site.
- **Each tab remembers if the address bar had the keyboard.**
- **A new bookmark saves itself.** The star's panel closes after 3.5 seconds and keeps the bookmark. It stays open while
  the pointer is on it, or once anything in it is used. Only Cancel and Escape keep nothing.
- **Saving to the Bookmarks Toolbar shows that toolbar.** It normally shows on New Tab only. It stays until the tab or
  its page changes.
- **The "Saved to bookmarks" bubble shows three times.** After that Firefox trusts you to know, and so does this one.
- **Pages, folders and separators are three lists.** `marks` holds the pages, newest first, `dirs` holds the folders and
  `lines` holds the separators. So the ☰ list and the address bar never have to skip a folder or a line. Each item
  keeps its folder and its place there as a number.
- **A new bookmark or folder goes before the one you right-clicked.** On an empty part of the toolbar it goes last.
- **Sort By Name stops at a separator.** Each group between two lines is sorted on its own, folders first.
- **The middle of a folder means "into it".** On the toolbar the first quarter is before the folder and the last quarter
  after it. In a list it is the top and bottom fifth. A blue pin or a short line shows the place.
- **A folder opens after 350 ms under a drag**, and closes when the pointer goes elsewhere. The list a drag began in stays.
- **Ctrl makes a drag a copy.** A folder never goes into itself.
- **A tab, the page's icon in the address bar and a New Tab shortcut can be dragged onto the toolbar.** Each drop makes a new
  bookmark. The icon's panel opens on the click, not on the press, so a drag does not open it. Links inside a site's
  own page are not covered, as the desktop cannot see into its frame.
- **A bookmark gets the site's icon once its page has been opened.** Until then it is a globe.
- **A cut bookmark stays until it is pasted.** Then it moves, and the clipboard is empty. A copied one can be pasted again
  and again. A copied address becomes a new bookmark.
- **Copying an address copies all of it**, also the `https://` that the bar hides.
- **Deleting a folder deletes all that is in it**, and Firefox does not ask first.
- **New Folder keeps the folder even if you cancel the bookmark.** Firefox makes it at once. Escape in its name field only
  drops the name.
- **"Open All in Tabs" shows with two pages or more**, and the first of the new tabs is the one you see.
- **Ctrl+D does nothing on New Tab.** There is no star there to hang the panel on.
- **A press outside an open menu only closes the menu.** It does not reach the button under the pointer.
- **A right click inside a framed page shows the visitor's own browser menu.** A page cannot see clicks inside another
  site's frame.
- **The window title is the page title.** It reads "Example Domain — Mozilla Firefox", or just "Mozilla Firefox" on New
  Tab.
- **The shortcuts are pinned.** GitHub, LinkedIn, X, this site, the docs and the résumé. Each letter tile takes the
  colour Firefox gives that title: Firefox adds up the title's character codes and picks one of seven colours.
- **Unpin and Dismiss both take a shortcut away.** Firefox keeps an unpinned site only if it is one of the visitor's
  often visited sites, and here there are none. The address bar's list shows the same shortcuts. All of them come back
  after a reload.
- **A new shortcut goes last from the + button, and first from a "…" menu.** With 8 in a row, the + shows beside the last
  one while the pointer is on it, and a ninth starts a second row. Firefox stops at 4 rows.
- **The wallpaper boxes are empty.** Firefox downloads their pictures from Mozilla's server, and shows these plain boxes
  until they arrive.
- **Enter does not save the shortcut window.** Its buttons are Firefox's own elements, not a form's submit button.
- **Ctrl+Shift+T skips empty tabs.** A tab that only ever showed New Tab or a blank page is not kept when it closes.
  This is `#shouldSaveTabState` in Firefox's `SessionStore.sys.mjs`.
- **Only a page that loaded goes into History.** An error page does not, and neither does a site that refused the frame.
  The list keeps each address once, newest first, and shows 42 of them at most.
- **History and bookmarks last until the desktop is reloaded.** Closing Firefox does not clear them.
- **Find in Page cannot read other sites.** A browser never lets one site read another's text. The bar works on New Tab,
  the error pages, local files and pages of mraeron.tech. On any other site it shows no count, and never "Phrase not
  found".
- **Matches are painted, not selected.** Selecting one would take the keyboard out of the find field, so the bar uses
  the CSS Custom Highlight API. When the bar closes, the match becomes the selection, as in Firefox.
- **A local file runs the search for us.** Its frame lets nobody look inside, so `session.svelte.ts` adds one small
  script to the page. The find bar sends it the code of `finder` in `find.ts`, so `finder` must not use anything from
  outside itself.
- **The tab card shows the real page, made small.** A page may not take a picture of another site. So the hidden tab's
  own page moves to the browser's top layer, above everything, and CSS shrinks it onto the card. It does not load
  again.
- **The tab card waits half a second.** After one closes, the next opens at once for 300 ms. The tab in front gets a
  card without a picture.
- **Tracking protection is a switch, not a blocker.** Turning it off changes the shield and loads the page again, as
  Firefox does. Which trackers load in a framed page is up to the visitor's own browser.
- **Connection protections has no "Verified by" line.** A page cannot read another site's certificate.
- **The ☰ panel's lists keep its height. The other panels grow and shrink** to the page that slides in. A panel's place
  and size are whole pixels, as a Wayland popup's are.
- **Escape closes the About window**, as `aboutDialog.js` does.
- **Text keeps exact widths.** Chromium on Linux rounds each letter's width to a whole pixel, and Firefox does not.
  `text-rendering: geometricPrecision` on the window stops the rounding, so lines break where Firefox breaks them.
