---
sidebar_position: 6
title: Top bar and Quick Settings
---

# Top bar and Quick Settings

## Top bar

- **Left:** workspace dots (no "Activities" text). The active dot is wider. There are always at least two, because
  GNOME keeps a spare empty workspace (`MIN_NUM_WORKSPACES`). Click to open the Overview.
- **Centre:** the clock, as GNOME prints it: `Oct 8␣09:05` (24-hour, zero-padded) or `Oct 8␣ 9:05 PM` (12-hour), where
  `␣` is an en space. It follows the visitor's locale. A dot appears next to it when there are unseen notifications.
  The clock is centred in the work area (beside the dock), not the screen, as `panel.js` does, and drawn at regular
  weight: Ubuntu's panel rule overrides Yaru's bold.
- **Right:** status icons in GNOME's order: Night Light (while the screen is warm), network, Do Not Disturb (when on), Airplane Mode
  (when on), volume, power profile (when not Balanced), battery.
- **Before them:** the keyboard layout in use (`en`), when there are two or more. See [below](#keyboard-layouts).

Hover draws a 17% highlight; an open menu 28%. The clock's highlight covers only the time, not the dot. Once a menu is
open, moving the mouse over another button opens that one's menu instead.

A click on the top bar does not take the keys away: when the menu closes, the window or the entry that had them has them
again (`panel.svelte.ts`).

## At the login and while locked

`TopBar.svelte` is on all three screens and opens the menus itself. They leave out what GNOME's session modes
(`sessionMode.js`) leave out:

| | Login | Locked |
| --- | --- | --- |
| Buttons | clock, keyboard layout, system | accessibility, keyboard layout, system |
| Quick Settings | no Take Screenshot, Settings or Lock Screen | no Settings or Lock Screen |
| Power menu | Suspend, Restart…, Power Off… | Suspend |
| Date menu | the date and the month | not there |

On both, no menu has a row that opens Settings, and the battery is not a button.

## Keyboard layouts

Add a second layout in Settings, Keyboard, and its short name shows in the top bar. The button's menu lists the layouts
in the order of Settings, with a dot at the one in use. **Super+Space** switches with a list, like Alt+Tab, with the last
used layout first. While a menu is open there is no list, and the next layout in the menu comes at once.

- Two layouts with the same short name get a number: `en₁`, `en₂`. These numbers have a font file of their own (1.2 KB),
  which the browser asks for only when it draws them.
- With *Switch input sources individually for each window*, every window keeps its own layout, and the Overview too.
- The button is as wide as the widest name, so it does not move when the layout changes.
- The code (`StatusMenus.svelte`, `InputMenu.svelte`, `input-sources.svelte.ts`) loads only when there is a button to show.
- Only the choice is real: the visitor's own keyboard layout types. *Show Keyboard Layout* does nothing yet, as it opens
  another program.

## Accessibility

The button left of the layouts shows while something in its menu is on, or always with *Always Show Accessibility Menu* in
Settings. The menu has ten switches. They are the same choices as in Settings, Accessibility.

- A click on a switch closes the menu. **Space** turns the switch and keeps the menu open.
- *Large Text* sets the text size to 1.25, or back to 1.
- **On/Off Shapes** draws a bar or a ring on every switch (`data-status-shapes` on the page's root).
- **Reduced Motion** fades the pages and dialogs of an app, which slide or grow without it (`data-reduced-motion`). As in GNOME 50, the
  Shell itself moves as before.
- **Visual Alerts** flashes the screen, or the window, when the alert sound plays (`system/bell.ts`). It goes dark for 50 ms at
  a time, twice when the last alert is over three seconds old, and not at all within half a second. So nothing flashes more
  than three times a second.
- The other switches are only saved so far.

## Quick Settings

Click the status icons or press **Super+S**.

| Row | Contents |
| --- | --- |
| System | Battery (icon and percentage), **Take Screenshot**, **Settings**, **Lock Screen**, **Power Off Menu** (Suspend, Restart…, Power Off…, Log Out…) |
| Sliders | Volume (the speaker icon mutes), Brightness |
| Tiles | Wi-Fi, Bluetooth, Power Mode, Night Light, Dark Style, Do Not Disturb, Airplane Mode |

### What each tile does

| Tile | Behaviour |
| --- | --- |
| Wi-Fi | Connected to "Home". Off → no network icon in the top bar. Browser offline → the "no route" icon. |
| Bluetooth | On/off; there are no devices, so its menu says *No available or connected devices*. |
| Power Mode | Balanced / Power Saver / Performance. A click toggles between Balanced and the last other mode. |
| Night Light | A warm 2700 K filter over the whole screen (lock screen included), from 20:00 to 6:00. By day the tile is on, but the colour and the top bar's icon wait for the evening, as in GNOME. |
| Dark Style | Switches the whole theme. |
| Do Not Disturb | Notifications still arrive but without banners. |
| Airplane Mode | Turns Wi–Fi and Bluetooth off; turning either back on ends it. |

Tiles with an arrow open a menu under their row. The rows below slide down to make room, and the rest of the panel
dims while it is open. The tile says "Wi-Fi" with a hyphen (the name NetworkManager gives it), while its menu header
says "Wi–Fi" with an en dash, as on Ubuntu. The brightness slider dims the screen, but never to black (0% is the
backlight's minimum, as on a laptop).

**Settings**, the battery, and the **All Networks**, **Bluetooth Settings** and **Power Settings** rows at the bottom of the
menus open [Settings](./settings.md). **Take Screenshot** belongs to a tool that is not built yet: a click only closes the
panel.

Every choice is saved in `ubuntu.settings.v1`.
