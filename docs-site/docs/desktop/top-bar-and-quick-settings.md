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
  The clock is centred in the work area (right of the dock), not the screen, as `panel.js` does, and drawn at regular
  weight: Ubuntu's panel rule overrides Yaru's bold.
- **Right:** status icons in GNOME's order: Night Light (while the screen is warm), network, Do Not Disturb (when on), Airplane Mode
  (when on), volume, power profile (when not Balanced), battery.

Hover draws a 17% highlight; an open menu 28%. The clock's highlight covers only the time, not the dot.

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

Some controls belong to apps that do not exist here yet: **Take Screenshot**, **Settings**, and the **All Networks**,
**Bluetooth Settings** and **Power Settings** rows at the bottom of the menus. They are drawn as on Ubuntu, and a click
just closes the panel.

Every choice is saved in `ubuntu.settings.v1`.
