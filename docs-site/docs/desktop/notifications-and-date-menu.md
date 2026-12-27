---
sidebar_position: 7
title: Notifications and date menu
---

# Notifications and date menu

## Banners

New notifications drop in under the top bar, centred (200 ms). A banner stays 4 seconds once it has arrived, waits
while the pointer is on it, and leaves 200 ms after the pointer does. Clicking it opens it (and removes it); the close
button removes it. Several notifications queue and show one after another. With **Do Not Disturb** on there are no
banners, but the notifications are still listed. While the date menu is open there are none either. While the screen is
locked they wait: the [lock screen](./session.md#lock-screen) lists them, and the banners come after unlocking.

- Going over a banner with the pointer opens it: its buttons show. One that comes up under the pointer stays closed until
  the pointer has left it and come back.
- With nobody at the computer a banner stays, until 2 seconds after somebody touches the mouse or a key.
- A program can keep one notification and change its text. It shows itself again then, and a click does not remove it.

## The date menu

Click the clock or press **Super+V**. The menu opens centred under the clock. Opened by its key, the newest message has
the focus.

- **Left:** notifications, one group per app, newest app first. A group of two or more collapses into a stack (the
  newest card on top, the next two peeking out below it); click to expand, Esc or the collapse button to fold it.
  Each card shows the app, a time in GNOME's words ("Just now", "5 minutes ago", "Yesterday", …), the title and one line
  of text. **Clear** removes everything. With nothing to show: *No Notifications*.
- **Right:** the **Today** button (weekday and full date), a six-week **calendar** (week start from the locale,
  zero-padded days like `07`, weekends greyed, today in the accent colour), **Events** (*Today*, *No Events*) and
  **Add World Clocks…**.
- The Today button is greyed out while today is selected, as in GNOME, since it would do nothing. Events takes no
  clicks (there is no calendar app). Add World Clocks… just closes the menu until there is a Clocks app.

## The unread dot

A dot appears next to the clock for notifications nobody has seen yet: ones that arrived while Do Not Disturb was on.
A notification counts as seen once it showed as a banner or the date menu opened.

## Break reminders

Turned on in **Settings → Wellbeing**, they follow GNOME's `breakManager.js`.

| | Eyesight | Movement |
| --- | --- | --- |
| Every | 20 minutes | 30 minutes, or as chosen |
| For | 20 seconds | 5 minutes, or as chosen |
| Told 2 minutes before | no | yes |

- A break counts as taken when nobody touches anything for its length. It does not matter if it was due.
- When one is due, a message asks for it, with **Delay** (3 minutes) and **Take**. After a minute it says how late you are.
- After 10 seconds without a touch the break begins: the screen darkens to 60 % and the message counts down. At its end
  the screen is back at once, with a sound.
- **Skip** and the close button start the time from the beginning.
- A click on the message opens the Wellbeing page.

What happens inside a page in Firefox is unknown to the desktop, so nobody counts as away while the pointer is over one.

## The daily limit

Also turned on in **Settings → Wellbeing**. It follows GNOME's `timeLimitsManager.js`.

- A day begins at 3 at night. Its use is saved, so it goes on after a reload and is the same in all tabs opened later.
- Time counts until 5 minutes after the last touch of the mouse or a key.
- A message comes 10 minutes before the end and one when the limit is reached. The second one comes again after a new login.
- With **Grayscale** on, the whole screen then loses its colour within 3 seconds.
- More time, or no limit, brings the colour back at once.
- While no limit is on, nothing is counted. The first limit takes the time since the page was opened as used.

## Built-in notifications

| When | From | Says |
| --- | --- | --- |
| A visitor's first login | Welcome | *Welcome to Ubuntu 26.04 LTS*: start with README.md on your desktop |
| The saved files could not be read | System | *This computer was reset* |
