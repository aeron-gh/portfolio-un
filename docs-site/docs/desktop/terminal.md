---
sidebar_position: 19
title: Terminal
---

# Terminal

A copy of **Ptyxis 50.1**, the terminal Ubuntu 26.04 ships as "Terminal" (package `ptyxis 50.1-1ubuntu2`). Inside it
runs a small **bash 5.3** set up the way Ubuntu's `/etc/skel/.bashrc` sets it up. The commands copy what Ubuntu 26.04
really runs: **uutils coreutils 0.10.0** (the Rust rewrite) for most of them, and **GNU coreutils 9.7** for `cp`, `mv`
and `rm`, which Ubuntu sends back to GNU. Every message was read from those sources.

| File | Job |
| --- | --- |
| `Terminal.svelte` | The window: header, tabs, the lines, the line being typed, menus, zoom, keys |
| `parse.ts` | Splits a line into words, quotes, pipes, `;` `&&` `||` and redirections |
| `shell.ts` | bash: the prompt, aliases, `~` `$VAR` and `*`, pipes, redirections, builtins, Tab completion |
| `commands.ts` | The programs: `ls`, `cat`, `head`, `tail`, `wc`, `sort`, `mkdir`, `rmdir`, `touch`, `rm`, `cp`, `mv`, `uname`, `date`… |
| `screen.ts` | Reads the colour and title escape codes a program prints, and keeps the lines |
| `selection.ts` | VTE's mouse selection: cells, words and lines, what is lit, what is copied |
| `fonts/noto-sans-size.woff` | Noto Sans cut down to digits and ×, for the size shown while resizing |

## What works, and what is not built yet

The items on the right look and sit as on Ubuntu, and choosing one only closes its menu.

| Works | Shown, not built yet |
| --- | --- |
| Commands on the same [file system](./file-system.md) the desktop and Files use | **Search…**: the find bar |
| Pipes, `>` `>>` `<` `2>` `2>&1`, `;` `&&` `||`, quotes, `~`, `$VAR`, `$?`, `*` and `?` | **Show Open Tabs**: the tab overview |
| The keys of bash's line editor: arrows, Home/End, history, Ctrl+A/E/K/U/W/L/C/D, Tab completion | **Preferences**, **Keyboard Shortcuts**, **Set Title**, **Inspect Terminal** |
| Tabs (Shift+Ctrl+T, Ctrl+Page Up/Down, Alt+1…9), New Window (Shift+Ctrl+N), the tab menu | **Move to New Window**, **Pin Tab** |
| Selecting with the mouse, Copy, Copy as HTML, Paste, Select All, Read-Only, Reset and Clear, zoom, F11, About | Programs that need a full screen or a network: `nano`, `less`, `top`, `sudo`, `apt`, `ssh`… say so |
| `xdg-open`, `nautilus`, `gnome-text-editor`, `loupe` and `papers` open the real apps, `gnome-control-center wifi` a page of Settings | |
| **Open in Terminal** in Files and on the desktop, and **Ctrl+Alt+T** from anywhere | |

## Behaviour worth knowing

- **It is dark even on a light desktop.** Ptyxis's `interface-style` setting starts at `dark`. The three circles in the
  menu switch it to Follow System Style or Light Style. The colours are Ubuntu's own palette (aubergine `#300A24`).
- **It opens at 80 × 24 cells.** The window is measured from the font, Ubuntu Sans Mono 11, once the font has loaded.
  The size shows at the bottom right for a second when the grid changes, as "80 × 24", in Noto Sans: Ptyxis asks for
  "Sans", and fontconfig on Ubuntu answers Noto Sans.
- **The window grows instead of the grid shrinking.** A second tab adds the tab bar under the header and the window
  grows by it; closing back to one tab shrinks it again. Ctrl+plus does the same with the zoom. Each time the window's
  top-left corner stays put, as Mutter only places a window when it first appears.
- **Selection is the terminal's own, not the page's.** As in VTE, selected cells swap their text and background
  colours. A double-click takes a word (`-`, `.`, `/`, `_`, `~` and a few others count as letters), a triple-click the
  whole line. When a selection runs on to the next line, the row it leaves is lit to its right edge. Paste stays
  greyed out until something has been copied: a web page cannot look at the clipboard first.
- **Tab completion lists choices as readline does.** Every column is as wide as the longest name plus two, so
  `cd D` then Tab twice prints `Desktop/   Documents/ Downloads/`. That is unlike `ls`, whose columns fit each name.
- **Unfocused, it fades like Ptyxis.** A click on the desktop leaves every window unfocused, as the desktop icons are a
  window of their own. The header and tab bar then turn almost the terminal's colour at half strength, and the cursor
  becomes a hollow box drawn just outside its cell.
- **The prompt is Ubuntu's.** `ubuntu@aeron:~$` in bold green and bold blue, and it also sets the window title. bash
  prints nothing else at start: Ubuntu 26.04 dropped the old "To run a command as administrator" hint.
- **`ls` sorts by bytes, not by language.** uutils compares raw bytes, so capitals come first and `snap` sits after
  `Videos`. GNU `ls` would sort it among the others. `ls` fills columns top to bottom with the most columns that fit.
- **The messages are uutils', not GNU's, except for cp, mv and rm.** So `mkdir Desktop` says
  `mkdir: Desktop: File exists`, with no "cannot create directory". `rm Desktop` says GNU's
  `rm: cannot remove 'Desktop': Is a directory`.
- **An unknown command gets command-not-found's short line**, `neofetch: command not found`. Without the package
  database there is no "can be installed with" advice.
- **A new tab starts where the active one is.** `exit` or Ctrl+D closes a tab, and the last tab closes the window.
- **Zoom has 29 steps** of √1.2, from 28% to 358%. Ctrl+plus and Ctrl+minus keep the grid and resize the window. The
  menu's buttons and Ctrl+wheel keep the window and change the grid.
