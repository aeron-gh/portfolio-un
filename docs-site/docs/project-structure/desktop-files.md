---
sidebar_position: 3
title: Desktop files
---

# Desktop files (`src/desktop/`)

The desktop is one Svelte app, mounted by `src/pages/desktop/index.astro`. Folders follow the parts of the system.

## Top level

| File | Job |
| --- | --- |
| `Desktop.svelte` | The root: picks the screen for the session state (boot, login, session, lock, off), sets the theme and accent, Esc-to-exit when embedded, idle lock, test hooks (`window.ubuntu`). |
| `env.ts` | The data the page hands to the desktop (name, avatar, wallpapers). |
| `embed.ts` | Talking to the homepage when running in its iframe (`?embed=1`): `desktop:ready`, `desktop:exit`. |
| `icons.ts` | Yaru icon name → URL of the committed file. |

## `boot/` (screens outside the session)

| File | Job |
| --- | --- |
| `Login.svelte` | GDM login: user list, "Not listed?", session chooser (Ubuntu / Ubuntu full screen), accessibility button. |
| `AuthPrompt.svelte` | The picture, the name and the password entry of the login and the lock screen (loaded while the user list shows). |
| `Lock.svelte` | The lock screen: clock, password prompt, notifications, and the screen turning off (loaded while the login screen shows). |
| `PowerOff.svelte` | The black "powered off" screen (loaded on demand). |

## `shell/` (GNOME Shell: everything around the windows)

| File | Job |
| --- | --- |
| `Session.svelte` | The logged-in session: wallpaper, top bar, desktop icons, windows, dock, and the on-demand surfaces. Quits every app when the session ends. |
| `TopBar.svelte` | The top bar: workspace dots, clock (with the unread dot), status icons. It loads and shows Quick Settings and the date menu. |
| `status.ts` | The top bar's status icons, and how far the brightness slider dims. |
| `QuickSettings.svelte`, `quick-settings.ts`, `Slider.svelte` | Quick Settings: system row, volume and brightness sliders, the seven tiles and their menus. Also the login screen's ten accessibility switches. |
| `ScreenFilters.svelte`, `ScreenExtras.svelte`, `NightLight.svelte` | Brightness (dimming overlay), what loads only when it is first on, and one of those: Night Light (warm overlay). |
| `DateMenu.svelte`, `Calendar.svelte` | The date menu: notifications on the left; Today, calendar and events on the right. |
| `Banner.svelte`, `MessageCard.svelte` | Notification banners and the notification card used everywhere. |
| `WellbeingWatch.svelte`, `Breaks.svelte`, `DailyLimit.svelte`, `wellbeing-message.ts` | What the Wellbeing page asks for, loaded when some of it is on: the break reminders with their dark screen and sound, the daily limit with its grey screen, and the message each of them keeps. |
| `Dock.svelte`, `dock.ts`, `dock-menu.ts` | The Ubuntu Dock: pinned and running apps, running dots, tooltips, menus, Show Apps. The menu builder (`dock-menu.ts`) loads on first right-click. |
| `Overview.svelte`, `overview.ts`, `overview.svelte.ts` | Activities Overview: window picker, workspaces, search, app grid. |
| `AppGrid.svelte`, `app-grid.ts` | The app grid: pages, folders, drag to reorder. |
| `SearchResults.svelte`, `search.ts` | Overview search results, their ranking and the arrow keys between them. |
| `Keyboard.svelte` | Every keyboard shortcut (see [Keyboard shortcuts](../desktop/keyboard-shortcuts.md)). |
| `Switcher.svelte`, `SwitcherList.svelte`, `switcher.svelte.ts` | Alt+Tab, Super+Tab and Alt+\` switchers. |
| `EndSessionDialog.svelte` | Log Out / Restart / Power Off dialogs with the 60-second countdown. |
| `ModalDialog.svelte`, `PolkitDialog.svelte` | The frame of the shell's own dialogs, and the password window ("Authentication Required"). |
| `PasswordEntry.svelte` | The Shell's password entry: large dots, the eye button and the caps lock line. |
| `SuspendScreen.svelte` | The dark screen after Suspend. |
| `Dialog.svelte` | The "no app installed" dialog for files. |
| `PopupMenu.svelte`, `menu.ts` | Shell popup menus (dock menu, session chooser). |
| `StatusMenus.svelte`, `StatusMenu.svelte`, `InputMenu.svelte`, `AccessMenu.svelte` | The top bar's buttons for the keyboard layout and for accessibility, loaded when one of them shows, and the button with a menu they share. |
| `AccessEffects.svelte` | The marks on the page's root that shapes and reduced motion follow. |
| `DesktopIcons.svelte` | Desktop icons: grid, drag, selection, right-click menus, rename, clipboard, arrange. |
| `GtkMenu.svelte`, `desktop-menu.ts` | The desktop's GTK-style menus and their items. |
| `RenamePopover.svelte` | The "Folder name" / "File name" popover. |
| `desktop-grid.ts`, `desktop-arrange.ts` | Icon grid maths and the sort orders. |
| `clipboard.svelte.ts` | Files cut or copied, waiting for Paste. |
| `file-icons.ts` | Which icon a file gets, its custom icon, and the "no app" dialog text. |
| `file-chooser.ts` | Asks Files for a file chooser attached to an app's window, and hands back the answer. |
| `file-manager.svelte.ts` | Which places each Files window shows, so the dock can tell a Trash window from Files. |
| `panel.svelte.ts` | Which top-bar menu is open (only one at a time), what had the keys before it, and the login screen's own switches. |
| `surfaces.ts` | Loads surfaces on first use and prefetches them when the browser is idle. |
| `focus-trap.ts` | Keeps Tab inside modal dialogs. |
| `layout.ts` | Shell geometry: top bar 32px, dock 66px, the work area. |

## `wm/` (the window manager)

| File | Job |
| --- | --- |
| `windows.ts` | The model: open, focus, stack, maximise, tile, move, resize, workspaces. Pure and unit-tested. |
| `wm.svelte.ts` | The live window manager: the shared state, animation phases, launch, close, minimise, quit all. |
| `tiling.ts` | Edge snapping rules (Tiling Assistant). |
| `switcher.ts` | Switcher order: most recently used first. |
| `Window.svelte` | One window: libadwaita-style frame, drag, resize, animations, keyboard focus. The app draws its own header bar. |
| `WindowLayer.svelte` | All windows, the snap preview, workspace slides, the shade of the tiling list. |
| `tiling-list.ts`, `free-space.ts` | After tiling: which space is free, and which apps the list offers for it. |
| `TilingShade.svelte` | The dark shade behind that list. |

## `system/` (state and rules not tied to one surface)

| File | Job |
| --- | --- |
| `session.ts`, `session.svelte.ts` | The session state machine: boot → login → session ⇄ lock, power off, restart. |
| `settings.ts`, `settings.svelte.ts` | Settings (style, accent, Night Light, Power Mode, radios, volume, brightness…), loaded safely from storage. |
| `prefs.ts`, `prefs.svelte.ts` | The choices only the Settings app shows, loaded with it. |
| `account.svelte.ts`, `locale.svelte.ts` | The user's name and picture, and the formats of this session. |
| `polkit.svelte.ts` | What needs the password, and for how long it is allowed. |
| `zones.ts`, `zones.txt` | The time zones with their countries and letters (IST, GMT…). |
| `night-light.ts`, `night-light.svelte.ts` | Night Light's colour for each hour, and its preview. |
| `look.ts` | A change of style or accent, under GNOME's screen fade. |
| `wallpaper.svelte.ts`, `wallpapers.ts` | The wallpaper in use, and the list of all of them (loaded when needed). |
| `shortcuts.ts` | Key event → action table. |
| `fullscreen.ts` | The full-screen session (Fullscreen API + Keyboard Lock). |
| `drag-grab.ts` | A drag, for any app: it holds the pointer and the keys, shows the cursor, and slides the picture back. |
| `access.ts`, `access.svelte.ts` | The choices of Settings > Accessibility and their defaults. |
| `layers.svelte.ts` | The stack of open overlays: who gets the keys, when Esc may leave the page. |
| `clock.ts`, `battery.ts`, `devices.svelte.ts` | Clock text, battery icon and label, live battery and network state. |
| `calendar.ts` | The six-week month grid and date headings. |
| `notifications.ts`, `notifications.svelte.ts` | Notification grouping, time words, the banner queue, welcome and reset notices. |
| `breaks.ts`, `day-use.ts`, `activity.ts`, `play.ts`, `bell.ts` | When a break is due and what is said about it; how long the computer was used today; when somebody last touched the mouse or a key; playing a sound; the alert sound with its flash. |
| `end-session.ts`, `end-session.svelte.ts`, `actions.ts` | End-session texts and countdown, the open dialog, Suspend, the power menu actions. |

## `fs/` (the file system)

| File | Job |
| --- | --- |
| `vfs.ts` | The in-browser file system: one tree; changes saved as an overlay. |
| `fs.svelte.ts` | The shared instance and a version counter that changes on every write. |
| `seed.ts` | Builds the starting tree at build time: `~/Desktop/README.md`, documents, projects, open-source work, system files. |
| `system/` | Real Ubuntu files: `/etc/os-release`, `lsb-release`, `issue`, and the default `~/.bashrc`, `~/.profile`, `~/.bash_logout`. |

## `apps/`, `theme/`, `assets/`

| Path | Contents |
| --- | --- |
| `apps/registry.ts` | Every app the desktop knows: built apps load on demand; the others are marked as not built yet; the two test apps load only with `?test-apps`. |
| `apps/open.ts`, `apps/opener.ts` | Which app opens a file type, and what a double-click does. |
| `apps/adw/` | The libadwaita kit every app uses: header bar, popovers and menus, dialogs, tab bar, status page, colours and buttons. See [Apps](../desktop/apps.md). |
| `apps/text-editor/` | [Text Editor](../desktop/text-editor.md). |
| `apps/files/` | [Files](../desktop/files.md). |
| `apps/settings/` | [Settings](../desktop/settings.md). |
| `apps/help/` | [Help](../desktop/help.md). Its pages are in `public/help/`. |
| `apps/icons.ts`, `apps/icons/` | Yaru icons only the apps draw, so the login does not load their addresses. |
| `apps/test-window/` | *Test Window* and *Test Utility*, used by the browser tests. |
| `theme/tokens.css` | Every colour and size, light and dark, from Yaru and GNOME Shell. |
| `theme/base.css` | Reset, fonts, symbolic icons (`.sym`), reduced motion. |
| `assets/icons/` | The shell's Yaru icons (symbolic SVGs and colour WebPs), fetched from a pinned Yaru commit. |
| `assets/wallpapers/` | The Ubuntu 26.04 wallpapers as AVIF, each loaded when chosen, plus tiny placeholders for the default one. |
