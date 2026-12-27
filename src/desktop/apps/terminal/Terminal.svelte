<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts" module>
  import sizeFont from './fonts/noto-sans-size.woff?url';
  /** interface-style (gschema:181-185): dark even on a light desktop, shared by every Terminal window. */
  const prefs = $state<{ style: 'follow' | 'light' | 'dark' }>({ style: 'dark' }); // ponytail: not kept across reloads
  /** Paste waits for a copy here: a page cannot see the clipboard (ptyxis-terminal.c:196 checks it). */
  const clip = $state({ copied: false });
  // The size overlay's "Sans" is Noto Sans on Ubuntu (fontconfig's 60-latin.conf): its digits and × only.
  if (typeof FontFace !== 'undefined') void document.fonts.add(new FontFace('Noto Sans Size', `url(${sizeFont})`)).load('1em "Noto Sans Size"');
</script>

<script lang="ts">
  // Terminal: Ptyxis 50.1 as Ubuntu builds it (ptyxis-window.ui, ptyxis-terminal.ui, Ubuntu palette).
  import { tick, untrack } from 'svelte';
  import { fs } from '../../fs/fs.svelte';
  import { icon } from '../icons';
  import { currentStyle } from '../../system/settings.svelte';
  import { useWindow } from '../../wm/window-context';
  import { close, fitToContent, launch } from '../../wm/wm.svelte';
  import HeaderBar from '../adw/HeaderBar.svelte';
  import { keepFocus } from '../adw/keep-focus';
  import Popover from '../adw/Popover.svelte';
  import PopoverMenu, { type MenuSection } from '../adw/PopoverMenu.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import TabBar from '../adw/TabBar.svelte';
  import Toast from '../adw/Toast.svelte';
  import { openPath } from '../opener';
  import { appById, type AppId, type AppProps } from '../registry';
  import { matches, PROGRAMS } from './commands';
  import appIcon from './icons/org.gnome.Ptyxis.png?url';
  import { Screen } from './screen';
  import { cut, empty, locate, resolve, selectedHtml, selectedText, within, type Hit, type Sel } from './selection';
  import { Shell, tilde } from './shell';

  const icons = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const sym = (name: string) => icons[`./icons/${name}.svg`] ?? icon(name);

  let { winId, args }: AppProps = $props();
  const startIn = (args as { cwd?: string } | undefined)?.cwd; // Open in Terminal, from Files or the desktop
  const w = useWindow();

  // ---- colours: Ubuntu.palette from color-palette.patch, and those ptyxis-palette.c derives
  const PALETTE = {
    dark: {
      bg: '#300A24', fg: '#FFFFFF', top: '#42072F', topFg: '#FFFFFF', back: '#320C26', backFg: '#FAF9FA', bell: '#703F37', size: '#4B133A',
      colors: ['#1B1B1B', '#CC1A12', '#4E9A06', '#C4A000', '#3667A6', '#7F5985', '#06989A', '#D5D5D5', '#838383', '#F93632', '#8AE234', '#FCE94F', '#729FCF', '#AD7FA8', '#34E2E2', '#EEEEEC'],
    },
    light: {
      bg: '#F8F8F8', fg: '#121212', top: '#F8F8F8', topFg: '#111111', back: '#F6F6F6', backFg: '#181818', bell: '#DAD6C1', size: '#ECECEC',
      colors: ['#F2F2F2', '#F93B2E', '#3F7E04', '#A88F00', '#5B91D7', '#A77DAD', '#047B7D', '#1B1B1B', '#707070', '#CE191C', '#26420C', '#80721B', '#395E86', '#80577C', '#064141', '#212121'],
    },
  };
  const dark = $derived(prefs.style === 'follow' ? currentStyle() === 'dark' : prefs.style === 'dark');
  const pal = $derived(PALETTE[dark ? 'dark' : 'light']);
  $effect(() => {
    w.win.style = prefs.style === 'follow' ? undefined : prefs.style;
  });

  // ---- tabs: each has its own bash and its own screen
  type Tab = {
    id: string; title: string; input: string; cursor: number; pending: string | null; histAt: number; draft: string; zoom: number; readOnly: boolean;
    sel: Sel | null;
  };
  const shells = new Map<string, { shell: Shell; screen: Screen }>();
  let tabs = $state<Tab[]>([]);
  let current = $state('');
  let ver = $state(0); // bumped when a screen changes: Screen is a plain class, not state
  const tab = $derived(tabs.find((t) => t.id === current) ?? tabs[0]);
  const live = $derived(tab && shells.get(tab.id)!);
  // ponytail: every line is copied on each change, fine up to the 10000-line scrollback
  const rows = $derived((void ver, live ? live.screen.lines.map((l) => l.map((r) => ({ ...r }))) : []));
  let exiting = false;

  const host = {
    columns: () => cols,
    exit: () => (exiting = true),
    open: (path: string | null, app?: string, args?: unknown) => {
      const entry = app ? appById(app as AppId) : null;
      if (!path) void launch(app as AppId, args);
      else if (entry?.open) void entry.open(path);
      else if (entry) void launch(entry.id, { path });
      else void openPath(path);
    },
  };

  function addTab(from = tab) {
    const id = `${Date.now()}-${Math.random()}`;
    const shell = new Shell(fs(), host, PROGRAMS);
    const dir = from ? shells.get(from.id)!.shell.cwd : startIn; // a new tab starts where the last one is (ptyxis-window.c:544-570)
    if (dir && fs().stat(dir)?.kind === 'dir') [shell.cwd, shell.env.PWD] = [dir, dir];
    const screen = new Screen((title) => {
      const t = tabs.find((x) => x.id === id);
      if (t) t.title = title;
    });
    shells.set(id, { shell, screen });
    tabs.push({ id, title: 'Terminal', input: '', cursor: 0, pending: null, histAt: 0, draft: '', zoom: from?.zoom ?? 0, readOnly: false, sel: null });
    current = id;
    write(id, shell.prompt()); // bash prints nothing at start-up, only the prompt
  }

  function closeTab(id: string) {
    const at = tabs.findIndex((t) => t.id === id);
    if (at < 0) return;
    shells.delete(id);
    tabs.splice(at, 1);
    if (!tabs.length) return close(winId); // the last tab closes the window (ptyxis-window.c:389-395)
    if (current === id) current = tabs[Math.min(at, tabs.length - 1)].id;
  }

  const step = (by: number) => tab && (current = tabs[(tabs.indexOf(tab) + by + tabs.length) % tabs.length].id); // wraps
  function moveTab(by: number) {
    const at = tab ? tabs.indexOf(tab) : -1;
    if (at < 0 || !tabs[at + by]) return;
    [tabs[at], tabs[at + by]] = [tabs[at + by], tabs[at]];
  }

  function write(id: string, text: string) {
    const s = shells.get(id)!.screen;
    const kept = s.lines;
    s.write(text);
    const over = s.lines.length - 10000; // scrollback-lines (gschema:276-287)
    if (over > 0) s.lines.splice(0, over);
    if (s.lines !== kept || over > 0) clearSelection(id); // the selected text is gone, or has moved up
    ver++;
  }

  function clearScreen(t: Tab) {
    shells.get(t.id)!.screen.lines = [[]];
    clearSelection(t.id);
    ver++;
  }

  // ---- the line being typed: readline's emacs keys
  function edit(t: Tab, input: string, cursor: number) {
    [t.input, t.cursor] = [input, Math.max(0, Math.min(cursor, input.length))];
  }
  const insert = (t: Tab, s: string) => edit(t, t.input.slice(0, t.cursor) + s + t.input.slice(t.cursor), t.cursor + s.length);

  function enter(t: Tab) {
    const { shell } = shells.get(t.id)!;
    const line = (t.pending ?? '') + t.input;
    write(t.id, `${t.input}\n`);
    [t.input, t.cursor, t.draft] = ['', 0, ''];
    exiting = false;
    const more = shell.run(line, (s) => write(t.id, s)) === 'more';
    t.pending = more ? `${line}\n` : null;
    t.histAt = shell.history.length;
    if (exiting) return closeTab(t.id);
    write(t.id, more ? '> ' : shell.prompt()); // PS2, or PS1
  }

  function interrupt(t: Tab) {
    const { shell } = shells.get(t.id)!;
    write(t.id, `${t.input}^C\n`); // readline echoes ^C, bash adds the newline (sig.c:473-477)
    [t.input, t.cursor, t.pending, t.histAt] = ['', 0, null, shell.history.length];
    if (shell.status < 128) shell.status = 130;
    write(t.id, shell.prompt());
  }

  function recall(t: Tab, by: number) {
    const { history } = shells.get(t.id)!.shell;
    const at = t.histAt + by;
    if (at < 0 || at > history.length) return bell();
    if (t.histAt === history.length) t.draft = t.input;
    t.histAt = at;
    const text = at === history.length ? t.draft : history[at];
    edit(t, text, text.length);
  }

  let tabbed = false; // the key before was Tab too: list the matches (complete.c:467-469)
  function completeWord(t: Tab, again: boolean) {
    const { shell } = shells.get(t.id)!;
    const before = t.input.slice(0, t.cursor);
    const word = before.match(/(?:\\.|[^\s;|&<>])*$/)![0];
    const found = shell.complete(word, /(^|[;|&])\s*$/.test(before.slice(0, before.length - word.length)));
    const swap = (to: string) => edit(t, before.slice(0, before.length - word.length) + to + t.input.slice(t.cursor), t.cursor - word.length + to.length);
    if (found.length === 1) return swap(found[0].word + (found[0].dir ? '/' : ' '));
    if (!found.length) return bell();
    let common = found[0].word;
    for (const f of found) while (!f.word.startsWith(common)) common = common.slice(0, -1);
    if (common.length > word.length) swap(common);
    if (!again) return bell();
    // ponytail: no "Display all N possibilities?" question, the list just prints
    write(t.id, `${t.input}\n${matches(found.map((f) => ({ name: f.shown, dir: !!f.dir })), cols)}${shell.prompt()}`);
  }

  let ringing = $state(false);
  let bellTimer: ReturnType<typeof setTimeout>;
  function bell() {
    ringing = false;
    void tick().then(() => (ringing = true)); // visual-bell for 500 ms (ptyxis-window.c:2525-2546)
    clearTimeout(bellTimer);
    bellTimer = setTimeout(() => (ringing = false), 500);
  }

  // ---- zoom: 29 steps of √1.2 around 100% (ptyxis-tab.c:130-165)
  const scale = (z: number) => 1.2 ** (z / 2);
  const zoomLabel = $derived(!tab?.zoom ? '100%' : `${Math.round(scale(tab.zoom) * 100)}%`);
  async function zoom(by: number | null, refit = false) {
    if (!tab) return;
    const [c, r] = grid();
    tab.zoom = by === null ? 0 : Math.max(-14, Math.min(14, tab.zoom + by));
    await tick();
    measure();
    if (refit) fit(c, r, true); // only a shortcut keeps the grid and resizes the window (ptyxis-window.c:745-753)
  }

  // ---- size: 80 × 24 cells of Ubuntu Sans Mono 11, plus the padding (style.css:15-18)
  let root = $state<HTMLElement>();
  let full = $state(false);
  let top = $state<HTMLElement>();
  let term = $state<HTMLElement>();
  let probe = $state<HTMLElement>();
  let cell = $state({ w: 0, h: 0 });
  let tw = $state(0);
  let th = $state(0);
  const cols = $derived(cell.w ? Math.max(1, Math.floor((tw - 12) / cell.w)) : 80);
  const lines = $derived(cell.h ? Math.max(1, Math.floor((th - 10) / cell.h)) : 24); // clientHeight: the padding, not the margin
  // offsetWidth of 100 × 10 cells: the opening scale animation does not change it, and rounding stays small
  const measure = () => probe && (cell = { w: probe.offsetWidth / 100, h: probe.offsetHeight / 10 });
  /** The window around a grid, from its top-left when `keep`: Mutter places a window only once. */
  const fit = (c: number, r: number, keep = false) => top && fitToContent(winId, top.offsetHeight + r * cell.h + 11, c * cell.w + 12, keep);

  /** The grid now. The window's own size is right at once, but tw and th wait for the next frame. */
  function grid(): [number, number] {
    if (!top || !cell.w || w.win.state !== 'normal') return [cols, lines];
    const { w: ww, h } = w.win.rect;
    return [Math.max(1, Math.floor((ww - 12) / cell.w)), Math.max(1, Math.floor((h - top.offsetHeight - 11) / cell.h))];
  }

  addTab();
  $effect(() => root?.focus({ preventScroll: true })); // the window frame takes focus first (Window.svelte)
  $effect(() => {
    if (!probe) return;
    const family = getComputedStyle(probe).fontFamily.split(',')[0]; // only the font: its failed local() fallback rejects at once
    void document.fonts.load(`16px ${family}`).catch(() => {}).then(() => (measure(), fit(80, 24)));
  });

  // With the tab bar the window grows and keeps its grid, then shrinks back (ptyxis-window.c:160-162).
  let barShown = false;
  $effect(() => {
    const now = tabs.length > 1;
    if (now === barShown) return;
    barShown = now;
    const [c, r] = untrack(() => [cols, lines]);
    void tick().then(() => w.win.state === 'normal' && fit(c, r, true));
  });

  $effect(() => {
    void tab?.zoom;
    void tick().then(measure); // another tab may have another zoom
  });

  // "80 × 24" at the bottom right for a second when the grid changes (ptyxis-terminal.c:969-1005)
  let sized = $state<string | null>(null);
  let sizeTimer: ReturnType<typeof setTimeout>;
  let lastSize = '';
  const opened = performance.now();
  $effect(() => {
    const text = `${cols} × ${lines}`;
    if (!cell.w || text === lastSize) return;
    lastSize = text;
    if (performance.now() - opened < 1000 || w.win.state === 'maximized' || full) return; // the first fit is not a resize
    sized = text;
    clearTimeout(sizeTimer);
    sizeTimer = setTimeout(() => (sized = null), 1000);
  });

  // ---- title: the shell's OSC title, then the folder (OSC 7 from /etc/profile.d/vte-2.91.sh)
  const cwd = $derived((void ver, live ? tilde(live.shell.cwd) : '~'));
  $effect(() => {
    w.win.title = tab?.title ?? 'Terminal';
  });

  // ---- selection: VTE's own, cell by cell (selection.ts), not the page's
  const display = $derived(rows.map((l, i) => (i === rows.length - 1 && tab?.input ? [...l, { text: tab.input }] : l)));
  const texts = $derived(display.map((l) => l.map((r) => r.text).join('')));
  const range = $derived(tab?.sel ? resolve(tab.sel, texts) : null);
  const picked = $derived(range && !empty(range) ? range : null);
  const atEnd = (i: number) => (i === texts.length - 1 && tab && tab.cursor === tab.input.length ? 1 : 0); // the cursor's cell
  let dragging = false;
  function cellAt(e: MouseEvent): Hit {
    const r = term!.getBoundingClientRect();
    const lens = texts.map((t, i) => t.length + atEnd(i));
    return locate(lens, cols, (e.clientX - r.left - 6) / cell.w, Math.floor((e.clientY - r.top - 7 + term!.scrollTop) / cell.h));
  }
  function press(e: MouseEvent) {
    if (e.button !== 0 || !tab) return;
    const h = cellAt(e);
    const mode = ((((e.detail || 1) - 1) % 3) + 1) as Sel['mode']; // a click, a double-click, a triple-click
    tab.sel = e.shiftKey && tab.sel ? { ...tab.sel, b: h } : { a: h, b: h, mode }; // Shift+click extends it
    dragging = true;
  }
  function drag(e: MouseEvent) {
    if (dragging && tab?.sel) tab.sel.b = cellAt(e);
  }
  /** The cells after a line's text that a selected newline paints, to the row's right edge. */
  function tailCells(i: number) {
    const n = texts[i].length + atEnd(i);
    return n ? (cols - (n % cols)) % cols : cols;
  }
  function clearSelection(id: string) {
    const t = tabs.find((x) => x.id === id);
    if (t) t.sel = null;
  }

  // ---- clipboard
  let toast = $state<string | null>(null);
  async function copy(html = false) {
    if (!picked) return;
    const text = selectedText(texts, picked);
    if (html) {
      const blob = (t: string, type: string) => new Blob([t], { type });
      const rich = selectedHtml(display, texts, picked, pal.colors);
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': blob(rich, 'text/html'), 'text/plain': blob(text, 'text/plain') })]);
    } else await navigator.clipboard.writeText(text);
    clip.copied = true;
    toast = 'Copied to clipboard';
  }
  async function paste() {
    const text = await navigator.clipboard.readText().catch(() => '');
    if (tab && text && !tab.readOnly) insert(tab, text); // bracketed paste: it waits for Enter (rltty.c:703-711)
  }
  function selectAll() {
    // ponytail: stops at the last line's newline, VTE also lights the empty rows under it
    const last = { line: texts.length - 1, off: texts.at(-1)!.length, right: true };
    if (tab) tab.sel = { a: { line: 0, off: 0, right: false }, b: last, mode: 1 };
  }

  // ---- menus
  const fullscreen = () => (full ? void document.exitFullscreen() : void root?.requestFullscreen());
  let mainButton = $state<HTMLElement>();
  let menu = $state<{ anchor: HTMLElement; point?: { x: number; y: number }; sections: MenuSection[] } | null>(null);
  let about = $state<Promise<typeof import('../adw/AboutDialog.svelte')> | null>(null);
  const shut = (fn: () => unknown) => () => ((menu = null), fn());

  const mainMenu = (): MenuSection[] => [
    themeRow,
    zoomRow,
    [
      { label: 'New Tab', accel: 'Shift+Ctrl+T', onactivate: shut(() => addTab()) },
      { label: 'New Window', accel: 'Shift+Ctrl+N', onactivate: shut(() => launch('terminal')) },
    ],
    // ponytail: shown as on Ubuntu but not built yet (they close the menu): the tab overview and Preferences
    [{ label: 'Show Open Tabs', accel: 'Shift+Ctrl+O', onactivate: shut(() => {}) }],
    [{ label: full ? 'Leave Fullscreen' : 'Fullscreen', accel: 'F11', onactivate: shut(fullscreen) }],
    [
      { label: 'Preferences', accel: 'Ctrl+,', onactivate: shut(() => {}) },
      { label: 'Keyboard Shortcuts', accel: 'Ctrl+?', onactivate: shut(() => {}) },
      { label: 'About', onactivate: shut(() => (about = import('../adw/AboutDialog.svelte'))) },
    ],
  ];
  // ponytail: Search, Set Title and Inspect Terminal look as on Ubuntu but only close the menu
  const termMenu = (t: Tab): MenuSection[] => {
    const sel = !!picked;
    return [
      [{ label: 'Search…', accel: 'Shift+Ctrl+F', onactivate: shut(() => {}) }],
      [
        { label: 'Copy', accel: 'Shift+Ctrl+C', disabled: !sel, onactivate: shut(() => copy()) },
        ...(sel ? [{ label: 'Copy as HTML', onactivate: shut(() => copy(true)) }] : []),
        { label: 'Paste', accel: 'Shift+Ctrl+V', disabled: !clip.copied, onactivate: shut(paste) },
      ],
      [
        { label: 'Select All', accel: 'Shift+Ctrl+A', onactivate: shut(selectAll) },
        { label: 'Select None', onactivate: shut(() => (t.sel = null)) },
      ],
      [{ label: 'Read-Only', checked: t.readOnly, onactivate: shut(() => (t.readOnly = !t.readOnly)) }],
      [
        { label: 'Reset', onactivate: shut(() => {}) }, // VTE's modes only: nothing here changes on screen
        { label: 'Reset and Clear', onactivate: shut(() => clearScreen(t)) },
      ],
      [{ label: 'Set Title', onactivate: shut(() => {}) }],
      [...(full ? [{ label: 'Leave Fullscreen', accel: 'F11', onactivate: shut(fullscreen) }] : []), { label: 'Inspect Terminal', onactivate: shut(() => {}) }],
    ];
  };
  // ponytail: Move to New Window, Pin Tab and Set Title look as on Ubuntu but only close the menu
  const tabMenu = (id: string): MenuSection[] => {
    return [
      [
        { label: 'Move Left', accel: 'Shift+Ctrl+Page Up', onactivate: shut(() => moveTab(-1)) }, // never off (ptyxis-window.c:1027)
        { label: 'Move Right', accel: 'Shift+Ctrl+Page Down', onactivate: shut(() => moveTab(1)) },
        { label: 'Move to New Window', onactivate: shut(() => {}) },
      ],
      [{ label: 'Pin Tab', onactivate: shut(() => {}) }],
      [{ label: 'Set Title', onactivate: shut(() => {}) }],
      [
        { label: 'Close Other Tabs', onactivate: shut(() => tabs.filter((t) => t.id !== id).forEach((t) => closeTab(t.id))) },
        { label: 'Close Tab', accel: 'Shift+Ctrl+W', onactivate: shut(() => closeTab(id)) },
      ],
    ];
  };
  const toggleMain = () => (menu = menu?.anchor === mainButton || !mainButton ? null : { anchor: mainButton, sections: mainMenu() });
  function context(e: MouseEvent) {
    e.preventDefault();
    // Ptyxis points at a 1x1 box at the click, so the menu hangs from its bottom (ptyxis-terminal.c:260).
    if (tab && term) menu = { anchor: term, point: { x: e.clientX, y: e.clientY + 1 }, sections: termMenu(tab) };
  }

  // ---- keys: Ptyxis's shortcuts (gschema), then readline's
  function keys(e: KeyboardEvent) {
    const t = tab;
    if (!t || e.isComposing || menu) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
    const go = (fn: () => unknown) => (e.preventDefault(), fn(), void tick().then(() => term?.scrollTo({ top: term.scrollHeight })));
    if (ctrl && e.shiftKey) {
      const act: Record<string, () => unknown> = {
        C: copy, V: paste, T: () => addTab(), N: () => launch('terminal'), W: () => closeTab(t.id), Q: () => close(winId), A: selectAll,
        PageUp: () => moveTab(-1), PageDown: () => moveTab(1), '+': () => zoom(1, true), '_': () => zoom(-1, true),
      };
      if (act[k]) return e.preventDefault(), void act[k]();
    }
    if (ctrl && ['=', '+', '-', '0'].includes(k)) return e.preventDefault(), void zoom(k === '0' ? null : k === '-' ? -1 : 1, true);
    if (ctrl && (k === 'PageUp' || k === 'PageDown')) return e.preventDefault(), step(k === 'PageUp' ? -1 : 1);
    if (e.altKey && !e.ctrlKey && /^[0-9]$/.test(k)) return e.preventDefault(), tabs[(Number(k) + 9) % 10] && (current = tabs[(Number(k) + 9) % 10].id);
    if (k === 'F11') return e.preventDefault(), fullscreen();
    if (k === 'F10' && !e.shiftKey) return e.preventDefault(), toggleMain();
    if ((k === 'F10' && e.shiftKey) || k === 'ContextMenu') {
      e.preventDefault();
      const r = term!.getBoundingClientRect();
      return (menu = { anchor: term!, point: { x: r.left + 20, y: r.top + 20 }, sections: termMenu(t) });
    }
    const altgr = e.getModifierState('AltGraph'); // some keyboards send AltGr as Ctrl+Alt
    if (t.readOnly || e.metaKey || (e.altKey && !ctrl && !altgr)) return;
    const before = t.input.slice(0, t.cursor);
    const again = tabbed;
    tabbed = k === 'Tab';
    if (k === 'Tab') return go(() => completeWord(t, again));
    if (k === 'Enter') return go(() => enter(t));
    if (k === 'Backspace' || (ctrl && k === 'H')) return go(() => (t.cursor ? edit(t, before.slice(0, -1) + t.input.slice(t.cursor), t.cursor - 1) : bell()));
    if (k === 'Delete') return go(() => edit(t, before + t.input.slice(t.cursor + 1), t.cursor));
    if (k === 'ArrowLeft' || (ctrl && k === 'B')) return go(() => edit(t, t.input, t.cursor - 1));
    if (k === 'ArrowRight' || (ctrl && k === 'F')) return go(() => edit(t, t.input, t.cursor + 1));
    if (k === 'Home' || (ctrl && k === 'A')) return go(() => edit(t, t.input, 0));
    if (k === 'End' || (ctrl && k === 'E')) return go(() => edit(t, t.input, t.input.length));
    if (k === 'ArrowUp' || (ctrl && k === 'P')) return go(() => recall(t, -1));
    if (k === 'ArrowDown' || (ctrl && k === 'N')) return go(() => recall(t, 1));
    if (ctrl && k === 'K') return go(() => edit(t, before, t.cursor));
    if (ctrl && k === 'U') return go(() => edit(t, t.input.slice(t.cursor), 0));
    if (ctrl && k === 'W') return go(() => edit(t, before.replace(/\S*\s*$/, '') + t.input.slice(t.cursor), before.replace(/\S*\s*$/, '').length));
    if (ctrl && k === 'L') return go(() => (clearScreen(t), write(t.id, t.pending === null ? shells.get(t.id)!.shell.prompt() : '> ')));
    if (ctrl && k === 'C') return go(() => interrupt(t));
    if (ctrl && k === 'D') {
      if (t.input) return go(() => (t.cursor < t.input.length ? edit(t, before + t.input.slice(t.cursor + 1), t.cursor) : bell()));
      return go(() => (t.pending === null ? closeTab(t.id) : interrupt(t))); // EOF on an empty line: bash exits
    }
    if (e.key.length === 1 && (altgr || !e.ctrlKey)) return go(() => insert(t, e.key));
  }

  function wheel(e: WheelEvent) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    void zoom(e.deltaY < 0 ? 1 : -1); // enable-zoom-scroll-ctrl
  }

  let focused = $state(true);
  let typed = $state(0); // the cursor blinks again after each key
</script>

{#snippet themeRow()}
  <!-- Radio-like check buttons: the tooltip and the accessible name differ (ptyxis-theme-selector.ui). -->
  <div class="themes" role="radiogroup">
    {#each [['follow', 'Follow System Style', 'Follow system style'], ['light', 'Light Style', 'Light style'], ['dark', 'Dark Style', 'Dark style']] as [id, tip, label] (id)}
      <button class="theme {id}" role="radio" aria-label={label} title={tip} aria-checked={prefs.style === id} onclick={() => (prefs.style = id as typeof prefs.style)}>
        {#if prefs.style === id}<span class="badge"><span class="sym" style:--icon={`url(${icon('object-select-symbolic')})`}></span></span>{/if}
      </button>
    {/each}
  </div>
{/snippet}

{#snippet zoomRow()}
  <div class="zoom">
    <!-- The accessible names are "Zoom out" and "Zoom in", the tooltips capitalised (ptyxis-window.c:1499-1546). -->
    <button class="adw-button flat circular" aria-label="Zoom out" title="Zoom Out" disabled={tab?.zoom === -14} onclick={() => zoom(-1)}>
      <span class="sym" style:--icon={`url(${icon('zoom-out-symbolic')})`}></span>
    </button>
    <button class="adw-button flat pill" title="Reset Zoom" disabled={!tab?.zoom} onclick={() => zoom(null)}>{zoomLabel}</button>
    <button class="adw-button flat circular" aria-label="Zoom in" title="Zoom In" disabled={tab?.zoom === 14} onclick={() => zoom(1)}>
      <span class="sym" style:--icon={`url(${icon('zoom-in-symbolic')})`}></span>
    </button>
  </div>
{/snippet}

<svelte:document onfullscreenchange={() => (full = !!root && document.fullscreenElement === root)} oncopy={() => (clip.copied = true)} />
<svelte:window onmousemove={drag} onmouseup={() => (dragging = false)} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="app"
  bind:this={root}
  tabindex="-1"
  onkeydown={(e) => (typed++, keys(e))}
  onmousedown={keepFocus}
  onfocusin={() => (focused = true)}
  onfocusout={() => (focused = false)}
  style:--bg={pal.bg}
  style:--fg={pal.fg}
  style:--top={pal.top}
  style:--top-fg={pal.topFg}
  style:--back={pal.back}
  style:--back-fg={pal.backFg}
  style:--bell={pal.bell}
  style:--adw-popover-bg={pal.top}
  style:--adw-popover-fg={pal.topFg}
>
  <!-- The raised top bar, and in it the window handle that fades as one when the window is unfocused. -->
  <div class="top" class:ringing bind:this={top}>
    <div class="handle">
    <HeaderBar flat controls={!full}>
      {#snippet start()}
        <button class="adw-button flat image" aria-label="New Terminal" title="New Terminal" onclick={(e) => (e.ctrlKey ? launch('terminal') : addTab())}>
          <span class="sym" style:--icon={`url(${icon('tab-new-symbolic')})`}></span>
        </button>
      {/snippet}
      {#snippet title()}
        <span class="wtitle"><span class="title">{tab?.title ?? 'Terminal'}</span><span class="subtitle">{cwd}</span></span>
      {/snippet}
      {#snippet end()}
        <!-- ponytail: no tab overview yet, the button looks and sits as on Ubuntu -->
        <button class="adw-button flat image" aria-label="Show Open Tabs" title="Show Open Tabs" aria-pressed="false">
          <span class="sym" style:--icon={`url(${sym('view-grid-symbolic')})`}></span>
        </button>
        <button bind:this={mainButton} class="adw-button flat image" aria-label="Main Menu" title="Main Menu" aria-haspopup="menu" aria-expanded={menu?.anchor === mainButton} onclick={toggleMain}>
          <span class="sym" style:--icon={`url(${icon('open-menu-symbolic')})`}></span>
        </button>
        {#if full}
          <button class="adw-button flat image" aria-label="Leave Fullscreen" title="Leave Fullscreen" onclick={fullscreen}>
            <span class="sym" style:--icon={`url(${icon('view-restore-symbolic')})`}></span>
          </button>
        {/if}
      {/snippet}
    </HeaderBar>
    {#if tabs.length > 1}
      <TabBar
        tabs={tabs.map((t) => ({ id: t.id, title: t.title, tooltip: t.title }))}
        selected={current}
        onselect={(id) => (current = id)}
        onclose={closeTab}
        oncontext={(id, x, y, anchor) => ((current = id), (menu = { anchor, point: { x, y }, sections: tabMenu(id) }))}
      />
    {/if}
    </div>
  </div>

  <div class="view">
    <div
      class="term"
      data-takes-focus
      bind:this={term}
      bind:clientWidth={tw}
      bind:clientHeight={th}
      style:font-size={`${(44 / 3) * scale(tab?.zoom ?? 0)}px`}
      onmousedown={press}
      oncontextmenu={context}
      onwheel={wheel}
      role="log"
      aria-label="Terminal"
    >
      <span class="probe" bind:this={probe} aria-hidden="true">{`${'M'.repeat(100)}\n`.repeat(10).trimEnd()}</span>
      <!-- No whitespace inside a line: .line keeps every space it holds. -->
      {#each display as line, i}
        {@const s = picked && within(i, texts[i].length, picked)}
        {@const cur = i === display.length - 1 && tab ? texts[i].length - tab.input.length + tab.cursor : -1}
        <div class="line">{#key cur < 0 ? -1 : typed}{#each cut(line, s ? s.from : 0, s ? s.to : 0, cur) as seg}<span class:bold={seg.bold} class:sel={seg.sel} class:cursor={seg.cur} class:idle={seg.cur && !focused} style:--c={seg.fg === undefined ? null : pal.colors[seg.fg]}>{seg.text}</span>{/each}{#if s && s.tail}<span class="tail" style:width={`${tailCells(i) * cell.w}px`}></span>{/if}{/key}</div>
      {/each}
    </div>
    {#if term}<Scrollbar target={term} />{/if}
    {#if sized}<div class="size" style:background={pal.size}>{sized}</div>{/if}
    {#if toast}<Toast title={toast} timeout={1000} ondismiss={() => (toast = null)} />{/if}
  </div>
</div>

{#if menu}
  <Popover anchor={menu.anchor} point={menu.point} arrow={!menu.point} align={menu.point ? 'start' : 'center'} label="Menu" menu refocus={() => root?.focus()} onclose={() => (menu = null)}>
    <PopoverMenu sections={menu.sections} onclose={() => (menu = null)} />
  </Popover>
{/if}
{#await about then mod}
  {#if mod}
    <mod.default
      name="Terminal"
      {appIcon}
      developer="Christian Hergert"
      version="50.1"
      website="https://gitlab.gnome.org/chergert/ptyxis"
      issueUrl="https://gitlab.gnome.org/chergert/ptyxis/issues"
      credits={[
        { title: 'Code by', people: ['Christian Hergert'] },
        { title: 'Artwork by', people: ['Jakub Steiner'] },
      ]}
      copyright="© 2023-2024 Christian Hergert, et al."
      license={{ name: 'GNU General Public License, version 3 or later', url: 'https://www.gnu.org/licenses/gpl-3.0.html' }}
      onclose={() => (about = null)}
    />
  {/if}
{/await}

<style>
  .app { height: 100%; display: flex; flex-direction: column; color: var(--fg); background: var(--bg); outline: none; }
  /* toolbarview > .top-bar.raised, in the palette's titlebar colours (window-dressing.c:142-144). */
  .top {
    position: relative; z-index: 1; flex: none; background: var(--top); color: var(--top-fg);
    --raised-shade: color-mix(in srgb, var(--hb-shade) 50%, transparent); /* libadwaita's raised shadow */
    box-shadow: 0 1px var(--raised-shade), 0 2px 4px var(--raised-shade);
  }
  /* Unfocused: near the terminal colour (window-dressing.c:169-171), at half strength (libadwaita). */
  :global(.window.backdrop) .handle { background: var(--back); color: var(--back-fg); opacity: .5; }
  :global(.window.backdrop) .handle :global(.headerbar > *) { opacity: 1; } /* it fades as one, not twice */
  .top.ringing { animation: bell .3s ease-out; }
  @keyframes bell { 50% { background: var(--bell); } }
  /* AdwWindowTitle: the title, and the folder under it. */
  .wtitle { display: flex; flex-direction: column; align-items: center; min-width: 0; line-height: 1.2; }
  .wtitle > span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .title { font-weight: bold; }
  .subtitle { font-size: .8333em; opacity: .55; }
  .view { position: relative; flex: 1; min-height: 0; display: flex; }
  /* vte-terminal.padded: padding 7px 6px 3px 6px and a 1px margin under it (style.css:15-18). */
  .term {
    flex: 1; min-width: 0; margin-bottom: 1px; padding: 7px 6px 3px; overflow-y: auto; scrollbar-width: none; cursor: text;
    font-family: var(--font-ubuntu-mono); line-height: normal; user-select: none;
  }
  .probe { position: absolute; display: inline-block; visibility: hidden; white-space: pre; }
  /* VTE wraps at the last column, even in the middle of a word. */
  .line { min-height: 1lh; white-space: break-spaces; line-break: anywhere; }
  .line > span { color: var(--c); } /* unset: the default colour */
  .bold { font-weight: bold; } /* bold-is-bright is off: bold keeps its colour */
  /* Selected cells swap their colours (vte.cc, determine_colors): Ptyxis sets no highlight colours. */
  .line > .sel, .tail { background: var(--c, var(--fg)); color: var(--bg); }
  .tail { display: inline-block; height: 1lh; vertical-align: top; }
  /* A block cursor in the foreground colour, the text under it in the background's. */
  .line > .cursor {
    background: var(--fg); color: var(--bg);
    animation: blink 1.2s steps(1) 8; /* anew per key: the last line is redrawn */
  }
  /* Unfocused, VTE draws a 1px box just outside the cell (measured: 10x20 around 8x18). */
  .line > .cursor.idle { background: none; color: var(--c); outline: 1px solid var(--fg); animation: none; }
  @keyframes blink { 50% { background: none; color: var(--c); } }
  /* The size overlay: bottom right, padding 3px 12px, radius 8px, margin 4px (style.css:25-30). */
  .size {
    position: absolute; right: 4px; bottom: 4px; padding: 3px 12px; border-radius: 8px; pointer-events: none;
    color: var(--top-fg); font-family: 'Noto Sans Size'; font-variant-numeric: tabular-nums;
    text-rendering: geometricPrecision; /* GTK 4.22 keeps fractional glyph widths: Chromium rounds them otherwise */
  }
  /* The style selector: each button centred in a third of the row, 12px apart (ptyxis-theme-selector.ui). */
  .themes { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 12px; justify-items: center; margin: 9px; }
  /* A 44px fill inside a 1px @borders ring, 2px of accent when picked (style.css:49-75). */
  .theme {
    position: relative; width: 46px; height: 46px; padding: 1px; border-radius: 9999px; background-clip: content-box;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 15%, transparent);
  }
  .theme[aria-checked="true"] { box-shadow: inset 0 0 0 2px var(--accent); }
  .theme { outline: none; } /* GTK rings a check button only after the keyboard was used */
  :global(:root[data-focus-ring]) .theme:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: -2px; }
  .theme.follow { background-image: linear-gradient(to bottom right, #fff 49.99%, #202020 50.01%); }
  .theme.light { background-color: #fff; }
  .theme.dark { background-color: #202020; }
  /* The radio: 16px at the left middle, moved by translate(27px, 14px) (style.css:76-89). */
  .badge { position: absolute; left: 28px; top: 29px; display: grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; background: var(--accent); color: #fff; }
  .badge .sym { width: 14px; height: 14px; } /* popover.menu radio's -gtk-icon-size */
  /* The zoom row: 18px in from each side, 12px apart (ptyxis-window.c:1499-1546). */
  .zoom { display: flex; gap: 12px; margin: 0 18px; }
  .zoom .pill { flex: 1; min-height: 0; padding: 0; } /* no padding (style.css:44-47), it takes the rest */
</style>
