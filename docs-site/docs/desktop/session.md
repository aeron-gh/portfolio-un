---
sidebar_position: 2
title: Boot, login, lock and power
---

# Boot, login, lock and power

## The session state machine

`system/session.ts` is a small table of moves; `Desktop.svelte` shows the screen for the current state.

```text
boot ──booted──▶ login ──login──▶ session ──lock──▶ lock
  ▲                ▲                │  ▲             │
  │                └────logout──────┘  └───unlock────┘
  └──restart── session / lock / login / off
off ◀──powerOff── any state
```

## Boot

The page starts with the Ubuntu boot animation (Plymouth), drawn in plain HTML and CSS so it paints with the page.
After boot it fades out and is hidden from screen readers.

## Login (GDM)

GDM (GNOME's login program) runs as a user of its own, so this screen is always dark and orange, whatever style and
accent the visitor chose.

- The user list shows **Abhishek Agarwal**. Click it or press Enter; the password step accepts any password.
  Another name or picture chosen in [Settings](./settings.md) shows here too, and *Automatic Login* skips this screen
  after a start.
- **Not listed?** asks for a user name and then for a password. Any name and any password log in.
- Esc or the round button beside the entry goes back to the list.
- The gear button (bottom right, on the password step) is the **session chooser**: *Ubuntu* or
  *Ubuntu (full screen)*. The choice is remembered (`ubuntu.session.v1`). A fresh Ubuntu has one session and no such
  button; with two it looks like this.
- The accessibility button (bottom right) opens ten switches, High Contrast to Mouse Keys. They show on and off, but
  change nothing yet.
- What is switched on here (these ten, Dark Style, Night Light, Do Not Disturb) belongs to GDM's user, not to the visitor.
  It is not saved.
- Embedded in the homepage, Esc on the user list goes back to the page; on the password step Esc first returns to the
  user list, as GDM does.

## The password entry

`boot/AuthPrompt.svelte` is the question both screens ask: picture, name and entry (GNOME's `authPrompt.js`). It loads
while the user list shows. If it cannot load, choosing the user logs in.

- The dots are as large as the Shell's (`shell/PasswordEntry.svelte`, also in the shell's password windows).
- The eye button shows the text. *Caps lock is on* appears under the entry when it is.
- A right-click opens a menu: *Copy* (only text that shows), *Paste* and *Show Text*. A page cannot see the clipboard, so
  *Paste* waits for a copy made in the desktop.
- Nothing typed is kept or sent. The entry is a text field drawn with dots, so the browser does not offer to save it.

## Lock screen

- **Super+L**, *Lock Screen* in Quick Settings, or 5 minutes without input locks the screen.
- **Locked by hand**, it slides in from the top, and 0.3 seconds later the screen turns off. Moving the pointer, a click
  or a key turns it on. A click does nothing else; a key also goes into the password entry.
- **Locked by the 5 minutes**, it is there at once and stays on.
- The clock shows the time and date over the blurred wallpaper. *Click or press a key to unlock* appears after 4 quiet
  seconds. A click, the wheel, a swipe up or any key except Shift and Caps Lock changes it for the password entry, and
  that key's character goes into the entry (GNOME's `unlockDialog.js` rule). Enter and Space only open it. Esc or 2 quiet
  minutes bring the clock back.
- The top bar is transparent and has no clock. Its [menus](./top-bar-and-quick-settings.md#at-the-login-and-while-locked)
  open here too. A click that only closes a menu does not open the password entry.
- **Notifications** that come while it is locked are listed at the bottom, one line per app, with a number when there are
  more than one. They turn the screen on. Their banners show after unlocking. *Lock Screen Notifications* in Settings
  turns the list off.
- The session stays alive underneath but is `inert`: nothing in it can take focus, and shortcuts are off. After unlocking,
  the window in use has the keys again.

## Log Out, Restart, Power Off

Chosen from the power menu in Quick Settings (or **Ctrl+Alt+Delete** for Log Out). Each opens GNOME's end-session
dialog:

| Dialog | Title | Text |
| --- | --- | --- |
| Log Out | Log Out Abhishek Agarwal | Abhishek Agarwal will be logged out automatically in 60 seconds |
| Restart | Restart | The system will restart automatically in 60 seconds |
| Power Off | Power Off | The system will power off automatically in 60 seconds |

- **Cancel** has keyboard focus; Esc cancels; Tab stays inside the dialog.
- The countdown shows tens (60, 50, …) and then every second for the last ten, like GNOME. At zero it runs the action.
- The screen behind gets GNOME's dark vignette (darker at the corners).
- **Log Out** closes every window and clears the notifications. **Restart** replays the boot screen. **Power Off** on
  the homepage shrinks the machine back into the page; on its own page it shows a black screen with a power button.
- Leaving the full-screen session also leaves browser full screen and releases the keyboard.

## Suspend

Suspend locks the screen and turns it black. The key or click that wakes it does nothing else, so the lock screen
underneath stays as it was.
