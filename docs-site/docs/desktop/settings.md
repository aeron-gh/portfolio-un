---
sidebar_position: 21
title: Settings
---

# Settings

A copy of **GNOME Settings 50.3** as Ubuntu 26.04 ships it (`gnome-control-center`). Labels, order, keywords and sizes
come from its source with Ubuntu's patches. Each page was compared with the real app in light and dark.

Every page is there. While the last details are checked, it opens only on the test address,
`/desktop/?test-apps`. A normal visitor does not see it (`testOnly` in `apps/registry.ts`).

| File | Job |
| --- | --- |
| `Settings.svelte` | The window: the list, the search, the menu, going back, the keys |
| `pages.ts` | Every page with its description and keywords, and how a search finds and orders them |
| `Panel.svelte` | One page: its header bar and content, and a page that slides over another one |
| `Appearance.svelte` | Style, Accent Color, Background |
| `WiFi.svelte` | The switches, the one network (Home), its QR code, and the saved networks |
| `NetworkOptions.svelte`, `IpPage.svelte`, `network.ts` | The window behind the cog of Home: five tabs, and which addresses are right |
| `ConnectionEditor.svelte`, `Notebook.svelte` | The frame of that window: Cancel, Apply and the tabs. The VPN window uses it too |
| `GtkDialog.svelte` | The frame of GTK's older windows, with *Cancel* on the left and the button that does it on the right |
| `Network.svelte`, `Proxy.svelte`, `proxy.ts` | The VPN list, and the proxy page under it |
| `VpnEditor.svelte`, `WireGuardPage.svelte`, `vpn.ts`, `vpn.svelte.ts` | The window that adds or changes a VPN, which keys and names are right, and the VPNs added |
| `PluginPage.svelte`, `PptpAdvanced.svelte`, `OpenVpnAdvanced.svelte`, `openvpn.ts` | The forms of PPTP and OpenVPN. `openvpn.ts` lists the fields of the *Advanced* window, what greys them out and what *Apply* keeps |
| `SecretEntry.svelte`, `FileButton.svelte` | A password with the icon that says who may read it, and the button of a file to choose |
| `HiddenNetwork.svelte`, `Hotspot.svelte` | The two other windows of the Wi-Fi page |
| `SecurityFields.svelte`, `security.ts` | The kinds of Wi-Fi security, and the fields each one has |
| `connection.svelte.ts` | The saved network, as Network Options left it, and whether media is shared on it |
| `OnlineAccounts.svelte`, `AccountDialog.svelte`, `providers.ts` | The list of services, one window that signs in to any of them, and its rules and error texts |
| `Sharing.svelte`, `MediaSharing.svelte` | The device name, and the window with the shared folders and networks |
| `Wellbeing.svelte`, `DurationRow.svelte`, `wellbeing.ts` | Screen time, its daily limit and break reminders, the row for a length of time, and the texts for both |
| `Bluetooth.svelte` | The switch, and a search that finds nothing: a page has no Bluetooth |
| `Displays.svelte`, `NightLight.svelte` | The visitor's own screen, and the Night Light page under it |
| `Sound.svelte`, `VolumeSlider.svelte`, `SpeakerTest.svelte`, `overamplify.ts` | Volume, balance, the system sounds' own volume, alert sounds, and the speaker test |
| `Power.svelte` | Battery level, Power Mode, screen blank and automatic suspend, as on a laptop |
| `Applications.svelte`, `AppPage.svelte`, `applications.ts` | Apps: the list with its search, and what each app may do |
| `AppFiles.svelte`, `AppStorage.svelte` | The two pages under a snap: the files and links it opens, and the space it takes |
| `DefaultApps.svelte`, `MediaRow.svelte` | Which app opens what, and what happens when a disc or a device is connected |
| `Notifications.svelte` | Do Not Disturb, and a page for each app |
| `Multitasking.svelte`, `Illustration.svelte` | Hot corner, screen edges and workspaces, with the pictures that take the accent colour |
| `Search.svelte`, `system/search-providers.ts` | Which apps answer a search in the Overview, and in what order |
| `SearchLocations.svelte`, `search-locations.ts` | The folders a search looks in |
| `Mouse.svelte`, `MouseTest.svelte` | Mouse & Touchpad with its two tabs, and the window to try clicks and scrolling |
| `Keyboard.svelte`, `AddSource.svelte`, `layouts.ts`, `short-names.ts` | Keyboard: the input sources, and the window that adds one of the 595 layouts |
| `SpecialKeyPage.svelte`, `special-keys.ts` | The Alternate Characters Key and Compose Key pages |
| `Shortcuts.svelte`, `ShortcutEditor.svelte`, `KeyCaps.svelte` | The list of shortcuts with its search, and the window that waits for a new key |
| `keybindings.ts`, `keybinding-list.ts` | Every shortcut with its start keys, and the rules: right keys, clashes, Replace, Reset |
| `row-drag.ts` | Dragging a row to another place, on the Search and Keyboard pages |
| `SplitRow.svelte`, `Film.svelte` | A choice between two short films, and a film drawn in the accent colour |
| `Color.svelte`, `AddProfile.svelte`, `color.ts` | Color Management: the screen with its profiles, the window that adds one, and their names and order |
| `Printers.svelte`, `AddPrinter.svelte` | Printers: the page without a printer, and the window that looks for one |
| `Accessibility.svelte`, `AccessSeeing.svelte`, `AccessHearing.svelte`, `AccessTyping.svelte`, `AccessPointing.svelte`, `AccessZoom.svelte` | Accessibility: the list, and the five pages under it |
| `TextSize.svelte`, `CursorSize.svelte`, `ScaleRow.svelte` | The window for the text size, the page for the cursor size, and a row with a slider |
| `UbuntuDesktop.svelte`, `DockDialog.svelte` | Desktop icons, the dock and tiling, and the window for more of the dock |
| `System.svelte` | The list of pages inside System. Each one loads when it is opened |
| `Region.svelte`, `LanguageDialog.svelte`, `FormatsDialog.svelte`, `locales.ts` | Region & Language: the 19 countries with English, and how each one writes dates, times and numbers |
| `DateTime.svelte`, `TimeDialog.svelte`, `TimeEditor.svelte`, `ZoneDialog.svelte`, `time-entry.ts` | Date & Time: the time zone, the clock's format, and setting the time by hand |
| `Users.svelte`, `UserPage.svelte`, `AddUser.svelte`, `EnterpriseLogin.svelte`, `PasswordDialog.svelte`, `Avatar.svelte`, `AvatarChooser.svelte`, `CropPicture.svelte`, `crop.ts`, `accounts.ts` | Users: names, pictures and passwords, and the rules for them |
| `RemoteDesktop.svelte`, `RemoteView.svelte`, `remote.svelte.ts`, `remote.ts` | Remote Desktop: its two tabs, the made-up passwords and the fingerprint |
| `SecureShell.svelte`, `About.svelte`, `SystemDetails.svelte`, `machine.ts` | Secure Shell, and the computer this desktop says it is |
| `Privacy.svelte` | The list of pages inside Privacy & Security. Each one loads when it is opened. Files asks for File History & Trash by its tag, `usage` |
| `ScreenLock.svelte`, `Location.svelte`, `Connectivity.svelte`, `Cameras.svelte`, `PermittedApps.svelte` | Its pages with a few switches, and the empty list of apps that asked |
| `FileHistory.svelte`, `files/housekeeping.ts` | File History & Trash, and what goes away by itself |
| `Telemetry.svelte`, `SystemReport.svelte`, `DeviceSecurity.svelte`, `reports.ts` | Telemetry and Device Security, and the reports they show and copy |
| `Group.svelte`, `NumberRow.svelte`, `LearnMore.svelte` | A titled group of rows, a list row whose choices are numbers, and a link under a list |
| `texts.ts` | How times, the battery and resolutions are written |
| `PreferencesPage.svelte` | The scrolling column of groups each page is made of |
| `page-icon.ts` | A page's icon, also used by the Overview's search |
| `system/prefs.svelte.ts`, `system/prefs.ts` | The choices only this app shows, saved apart from the shell's settings |
| `system/access.svelte.ts`, `system/access.ts` | The choices of Accessibility, in a file of their own, so the first download does not carry them |
| `system/clock.ts`, `system/zones.ts` | The clock's text in any time zone, and the list of zones with their countries |
| `system/account.svelte.ts` | The user's name and picture: the site's own until Users changes them |
| `system/locale.svelte.ts` | The language and formats of this session |
| `system/polkit.svelte.ts`, `shell/PolkitDialog.svelte` | The Shell's password windows: an administrator's with what it has allowed, and the one of *Enterprise Authentication* |
| `system/look.ts` | A change of style or accent, under GNOME's screen fade |
| `system/wallpaper.svelte.ts`, `system/wallpapers.ts` | The picture every screen draws, the list of the 19 wallpapers, and the visitor's own pictures |

## Behaviour worth knowing

- **One window.** Opening Settings again, or a page from the Overview, uses the window that is open (`single` in the
  registry). The last page is remembered.
- **The screen fade.** A new style or accent keeps the old screen for 250 ms and fades it out over 500 ms
  (`ScreenTransition` in GNOME Shell's `layout.js`). The browser's View Transitions do this. Clicks reach the new
  screen during the fade, and with reduced motion there is none.
- **A page can open over another one** (`onback` on `Panel`). It slides in from the right on a spring. Escape,
  Alt+Left and the button back leave it, and the row that opened it gets the focus back.
- **Volume, Wi-Fi, Bluetooth, Airplane Mode, Power Mode, Do Not Disturb and Night Light are the shell's own settings**, so Quick Settings
  changes with them.
- **Overamplification** lets the volume go to 153% (11 dB), here and in Quick Settings. Turning it off brings a louder
  volume back to 100%.
- **The QR code of Home is a real one** for a made-up password. It is a saved picture (`art/home-qr.svg`), so no code for
  making one is loaded.
- **Network Options works on a copy.** Only *Apply* puts it in place. *Apply* is off while a field is wrong, by the same
  rules as the real one: an address without a netmask is fine, and a DNS server beside *Automatic* gives only a warning.
- **The proxy page has two speeds.** The switch counts at once. Everything else waits for *Save*, and while it waits there
  is no way back but *Save* or *Cancel*.
- **A WireGuard VPN is checked as NetworkManager does it**: the key is 32 bytes, the interface name has at most 15, and a
  peer without a public key does not save.
- **The *Advanced* window of OpenVPN and PPTP works on a copy**: *Apply* hands it back, *Cancel* drops it. A number behind an
  unticked box is not kept, so it shows its first value the next time, as Ubuntu's does.
- **All seven sign-in windows are one component.** `providers.ts` lists the fields of each, and says when *Sign In* wakes up.
- **What is typed in a sign-in window is never saved or sent.** It is gone when the window closes, and a test holds that.
- **Enterprise Authentication asks for its password in a window of the Shell**, over the whole screen. *Cancel* there ends
  the sign-in with "Operation was cancelled". *Remember this password* remembers nothing.
- **The Shell's password windows draw larger dots than the apps**, as in Ubuntu. They come from a font with one glyph,
  `shell/fonts/password-balls.woff`.
- **Escape closes every attached window** (`wm/Window.svelte`). One with an `autofocus` control gives it the focus.
- **The hidden network window is as large as its fields.** Its sizes are measured, one for each kind of security.
- **Multitasking and Ubuntu Desktop change the shell at once.** The [dock](./dock.md), the
  [desktop icons](./desktop-icons.md) and the [windows](./window-manager.md) read the choices themselves.
- **Enhanced Tiling and Window Resize take turns.** Turning the first off turns the second on, and back.
- **Apps shares its switches.** Search and Notifications on an app's page are the same choices as on the Search and
  Notifications pages. Autostart opens the app at the next login.
- **A permission of a snap asks for the password**, as snapd does, and its switch does not move before that. The
  permissions are saved, but nothing here can be taken from an app.
- **Default Apps and Files & Links decide what a double-click opens** (`handlers` in `apps/open.ts`). With Firefox chosen
  for Photos, a picture opens as Firefox's own picture page (`firefox/image-page.ts`).
- **Search changes the Overview at once.** The order of the list is the order of the results, and an app that is switched
  off gives none. Rows move by dragging or with their menu. App Center and Firefox answer through Shell extensions, so
  they stay last and *App Search* does not stop them.
- **Search Locations are the folders of the index**, for the Overview and for [Files](./files.md). At first that is Home,
  with all below it.
- **Graphics Tablets and Mobile Network are found by a search only**, as on a computer without that hardware.
- **The films of Mouse & Touchpad play under the pointer** and stop where they are.
- **A changed shortcut works at once.** Settings and the Shell use the same names and the same way to write a key, so there
  is nothing to translate. Only the changed ones are saved. See [Keyboard shortcuts](./keyboard-shortcuts.md).
- **"4 modified" is right on a new system.** Ubuntu's tiling takes Super and the arrows for itself, and leaves *Maximize
  window* and three others with no key.
- **A custom shortcut's command runs in the Terminal's own shell**, without a window. `nautilus` opens Files, and
  `mkdir ~/New` makes a folder.
- **While the editor waits for a key, the desktop gets none**, so Super+L can be pressed there without locking.
- **A row with an arrow and a switch** (`adw/ExpanderRow.svelte`) opens when it is turned on. A click on its title opens and
  closes it only while it is on.
- **Night Light follows its times** (20:00 to 6:00). Turned on by day, it changes nothing yet. Moving *Color
  Temperature* shows the colour for five seconds.
- **Displays shows the visitor's real screen.** A page cannot turn or scale it, so another choice gives Ubuntu's own
  message, "Changes Cannot be Applied", with *Cancel*.
- **A wallpaper fades in over one second**, over the old one. Under the screen fade it changes at once.
- **No wallpaper is ticked at first**, as on a fresh install. Seven wallpapers have a second picture for the dark style.
- **Add Picture… copies the picture** to `~/.local/share/backgrounds`, with the time in its name. It does not choose it.
  The cross hides a picture, and the file is deleted when the message with *Undo* goes away.
- **Select a File… cuts a square** out of a picture for the avatar. The square moves and grows by the rules of the real
  window (`crop.ts`), and never leaves the picture.
- **Each wallpaper is its own file** and loads only when it is chosen. The list shows small copies.
- **Any password opens the locks.** Users, Remote Login and Secure Shell ask for one, as on Ubuntu. The right lasts five
  minutes and ends with the window. No typed password is saved or sent anywhere: a new one is checked by Ubuntu's rules
  and then forgotten.
- **A new name or picture shows everywhere**: at login, on the lock screen and when logging out.
- **Automatic Login skips the login screen**, but only after a start, not after *Log Out*. Ubuntu does the same.
- **Automatic Time Zone needs Location.** With both on, the visitor's own zone counts and the *Time Zone* row is off. At
  first both are off, as on a fresh install.
- **File History is what Files calls Recent.** With it off, a new [Files](./files.md) window has no *Recent*. As in
  GTK, the list itself changes only when it is next written: opening a file then drops what Settings no longer allows.
  [Text Editor](./text-editor.md) empties its own list in the same way.
- **Automatically Empty Trash really deletes.** It looks at login, every hour, and when the choice changes.
- **Lock Screen on Suspend** off brings the desktop back at once after Suspend.
- **Device Security checks for 1.5 seconds** from the moment Privacy & Security opens, as the real one does.
- **Nothing is reported to anyone.** *Show Report* makes its text in the browser, about the invented computer.
- **Formats count from the next login on**, so Region & Language shows a banner with *Log Out…* after a change. Until a
  country is chosen, dates follow the visitor's browser.
- **About shows an invented computer** (`machine.ts`), never the visitor's.
- **Search** sorts again after every letter, starting from the order it had, so "dark" puts Ubuntu Desktop before
  Appearance. Date & Time, Region & Language, Users and About are found too, though they are pages of System.
- **Arrow keys walk through a page one control at a time**: Down goes from Default to Dark, then to the first colour. The
  test holds the order recorded from the real app.

## Known differences

- *Connect* and *Turn On* only close their windows: a page can join no network and open no hotspot.
- A forgotten network is joined again with one click. Ubuntu asks for the password first.
- What Network Options changes is kept until the page is loaded again, and the network is always listed as "Home".
- There are no certificates to choose, so those lists do nothing.
- The proxy is only saved: the browser keeps its own way to the network.
- A VPN connects to nothing, and is kept until the page is loaded again.
- An OpenVPN connection can be filled in but not added: each of its four types needs a certificate or a key file, and there
  are none to choose. Ubuntu keeps *Add* grey for the same reason.
- The bar chart the Wellbeing page shows after some days of use is not built: it stays as on a fresh system. The
  [break reminders](notifications-and-date-menu.md#break-reminders) and the
  [daily limit](notifications-and-date-menu.md#the-daily-limit) work.
- *Add Printer…* looks for three seconds and finds nothing: a page cannot look for printers.
- The color profiles are only saved: a page cannot load one into the screen. *Import File…* knows no file to import.
- Media Sharing is only saved: a page cannot serve files to a TV. File Sharing is not in the list, as on Ubuntu, which
  does not install it.
- No online account can be added. A page can ask no mail server, so *Sign In* ends as it does in Ubuntu when the server is
  not found, and a sign-in with the browser waits until its window is closed.
- *Import from file…* refuses every file, in the words Ubuntu uses for one that is no VPN.
- The other pages show only their title.
- Of Accessibility, the [menu in the top bar](./top-bar-and-quick-settings.md#accessibility), *On/Off Shapes*, *Reduced
  Motion*, *Visual Alerts* and *Overamplification* work. The other choices are only saved so far. *Configure* and the
  crosshairs' *Color* do nothing yet.
- No computer can connect to Remote Desktop or Secure Shell: a page has no ports. The switches, names and passwords
  look and work as in the real app.
- *Security Center* does nothing yet.
- *Connectivity*, *Cameras* and the *Telemetry* choices are only saved. No app here uses the camera or sends a report.
- *Delete Temporary Files…* asks, but there are none to delete.
- Users added in Users do not show on the login screen.
- *Add Enterprise Login* answers "Domain not found" for every domain.
- The list of common passwords is short, so a few weak ones pass that Ubuntu refuses.
- *Select a File…*, *Manage Installed Languages* and *Software Updates* do nothing yet.
- Screen blank, the lock after it, suspend, dimming and the power button are saved, but do nothing: a page cannot do them.
- All of Mouse & Touchpad is only saved: a page cannot change the mouse. *Test Settings* shows the visitor's real clicks.
- The input sources change only the [top bar](./top-bar-and-quick-settings.md#keyboard-layouts), and the two special keys
  are only saved: the visitor's own keyboard layout types. *View Keyboard Layout* does nothing yet, as it opens another
  program.
- A shortcut for something this desktop cannot do yet, such as a screenshot or *Zoom in*, can be set but does nothing.
- The Search list has no Clocks, because this desktop has no Clocks app.
- *Balance* and *Startup Sound* are saved, but change nothing yet. The alert sound plays only when it is chosen.
- Nothing on this desktop sends notifications yet, so the switches of each app are only saved.
- *Hibernate* is not in the power button's list. Ubuntu shows it only where hibernation is set up.
- Tab at the last control leaves the window. In GTK it goes back to the first one.
