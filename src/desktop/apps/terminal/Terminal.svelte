<!-- Its CSS comes with its code, so the start-up page does not carry it. -->
<svelte:options css="injected" />

<script lang="ts" module>
  /** interface-style (gschema:181-185): dark even on a light desktop, shared by every Terminal window. */
  const prefs = $state<{ style: 'follow' | 'light' | 'dark' }>({ style: 'dark' }); // ponytail: not kept across reloads
</script>

<script lang="ts">
  // Terminal: Ptyxis 50.1 as Ubuntu builds it (ptyxis-window.ui, ptyxis-terminal.ui, Ubuntu palette).
  import { tick } from 'svelte';
  import { fs } from '../../fs/fs.svelte';
  import { icon } from '../../icons';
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
  import { grid, PROGRAMS } from './commands';
  import appIcon from './icons/org.gnome.Ptyxis.png?url';
  import { Screen } from './screen';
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
  type Tab = { id: string; title: string; input: string; cursor: number; pending: string | null; histAt: number; draft: string; zoom: number; readOnly: boolean };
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
    open: (path: string | null, app?: string) => {
      const entry = app ? appById(app as AppId) : null;
      if (!path) void launch(app as AppId);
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
    tabs.push({ id, title: 'Terminal', input: '', cursor: 0, pending: null, histAt: 0, draft: '', zoom: from?.zoom ?? 0, readOnly: false });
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
    s.write(text);
    if (s.lines.length > 10000) s.lines.splice(0, s.lines.length - 10000); // scrollback-lines (gschema:276-287)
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
    write(t.id, `${t.input}\n${grid(found.map((f) => f.shown + (f.dir ? '/' : '')), cols)}${shell.prompt()}`);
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
    const [c, r] = [cols, lines];
    tab.zoom = by === null ? 0 : Math.max(-14, Math.min(14, tab.zoom + by));
    await tick();
    measure();
    if (refit) fit(c, r); // only a shortcut keeps the grid and resizes the window (ptyxis-window.c:745-753)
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
  const lines = $derived(cell.h ? Math.max(1, Math.floor((th - 11) / cell.h)) : 24);
  // offsetWidth of 100 × 10 cells: the opening scale animation does not change it, and rounding stays small
  const measure = () => probe && (cell = { w: probe.offsetWidth / 100, h: probe.offsetHeight / 10 });
  const fit = (c: number, r: number) => top && fitToContent(winId, top.offsetHeight + r * cell.h + 11, c * cell.w + 12);

  addTab();
  $effect(() => root?.focus({ preventScroll: true })); // the window frame takes focus first (Window.svelte)
  $effect(() => {
    if (!probe) return;
    const family = getComputedStyle(probe).fontFamily.split(',')[0]; // only the font: its failed local() fallback rejects at once
    void document.fonts.load(`16px ${family}`).catch(() => {}).then(() => (measure(), fit(80, 24)));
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

  // ---- clipboard
  let toast = $state<string | null>(null);
  const selection = () => {
    const s = getSelection();
    return s && !s.isCollapsed && term?.contains(s.anchorNode) ? s : null;
  };
  async function copy(html = false) {
    const s = selection();
    if (!s) return;
    const text = s.toString();
    if (html) {
      const box = document.createElement('div');
      box.append(s.getRangeAt(0).cloneContents());
      const blob = (t: string, type: string) => new Blob([t], { type });
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': blob(box.innerHTML, 'text/html'), 'text/plain': blob(text, 'text/plain') })]);
    } else await navigator.clipboard.writeText(text);
    toast = 'Copied to clipboard';
  }
  async function paste() {
    const text = await navigator.clipboard.readText().catch(() => '');
    if (tab && text && !tab.readOnly) insert(tab, text); // bracketed paste: it waits for Enter (rltty.c:703-711)
  }
  const selectAll = () => term && getSelection()?.selectAllChildren(term);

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
    [{ label: 'Show Open Tabs', accel: 'Shift+Ctrl+O', disabled: true }], // ponytail: no tab overview yet
    [{ label: full ? 'Leave Fullscreen' : 'Fullscreen', accel: 'F11', onactivate: shut(fullscreen) }],
    [
      { label: 'Preferences', accel: 'Ctrl+,', disabled: true },
      { label: 'Keyboard Shortcuts', accel: 'Ctrl+?', disabled: true },
      { label: 'About', onactivate: shut(() => (about = import('../adw/AboutDialog.svelte'))) },
    ],
  ];
  // ponytail: Search, Set Title and Inspect Terminal are shown but not built
  const termMenu = (t: Tab): MenuSection[] => {
    const sel = !!selection();
    return [
      [{ label: 'Search…', accel: 'Shift+Ctrl+F', disabled: true }],
      [
        { label: 'Copy', accel: 'Shift+Ctrl+C', disabled: !sel, onactivate: shut(() => copy()) },
        ...(sel ? [{ label: 'Copy as HTML', onactivate: shut(() => copy(true)) }] : []),
        { label: 'Paste', accel: 'Shift+Ctrl+V', onactivate: shut(paste) },
      ],
      [
        { label: 'Select All', accel: 'Shift+Ctrl+A', onactivate: shut(selectAll) },
        { label: 'Select None', onactivate: shut(() => getSelection()?.removeAllRanges()) },
      ],
      [{ label: 'Read-Only', checked: t.readOnly, onactivate: shut(() => (t.readOnly = !t.readOnly)) }],
      [
        { label: 'Reset', onactivate: shut(() => {}) }, // VTE's modes only: nothing here changes on screen
        { label: 'Reset and Clear', onactivate: shut(() => (shells.get(t.id)!.screen.lines = [[]], ver++)) },
      ],
      [{ label: 'Set Title', disabled: true }],
      [...(full ? [{ label: 'Leave Fullscreen', accel: 'F11', onactivate: shut(fullscreen) }] : []), { label: 'Inspect Terminal', disabled: true }],
    ];
  };
  const tabMenu = (id: string): MenuSection[] => {
    const at = tabs.findIndex((t) => t.id === id);
    return [
      [
        { label: 'Move Left', accel: 'Shift+Ctrl+Page Up', disabled: at === 0, onactivate: shut(() => moveTab(-1)) },
        { label: 'Move Right', accel: 'Shift+Ctrl+Page Down', disabled: at === tabs.length - 1, onactivate: shut(() => moveTab(1)) },
        { label: 'Move to New Window', disabled: true },
      ],
      [{ label: 'Pin Tab', disabled: true }],
      [{ label: 'Set Title', disabled: true }],
      [
        { label: 'Close Other Tabs', onactivate: shut(() => tabs.filter((t) => t.id !== id).forEach((t) => closeTab(t.id))) },
        { label: 'Close Tab', accel: 'Shift+Ctrl+W', onactivate: shut(() => closeTab(id)) },
      ],
    ];
  };
  const toggleMain = () => (menu = menu?.anchor === mainButton || !mainButton ? null : { anchor: mainButton, sections: mainMenu() });
  function context(e: MouseEvent) {
    e.preventDefault();
    if (tab && term) menu = { anchor: term, point: { x: e.clientX, y: e.clientY }, sections: termMenu(tab) };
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
    if (ctrl && k === 'L') return go(() => ((shells.get(t.id)!.screen.lines = [[]]), write(t.id, t.pending === null ? shells.get(t.id)!.shell.prompt() : '> ')));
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
  <div class="themes">
    {#each [['follow', 'Follow System Style'], ['light', 'Light Style'], ['dark', 'Dark Style']] as [id, label] (id)}
      <button class="theme {id}" aria-label={label} title={label} aria-pressed={prefs.style === id} onclick={() => (prefs.style = id as typeof prefs.style)}>
        {#if prefs.style === id}<span class="sym badge" style:--icon={`url(${icon('object-select-symbolic')})`}></span>{/if}
      </button>
    {/each}
  </div>
{/snippet}

{#snippet zoomRow()}
  <div class="zoom">
    <button class="adw-button flat circular" aria-label="Zoom Out" title="Zoom Out" disabled={tab?.zoom === -14} onclick={() => zoom(-1)}>
      <span class="sym" style:--icon={`url(${icon('zoom-out-symbolic')})`}></span>
    </button>
    <button class="adw-button flat pill" title="Reset Zoom" disabled={!tab?.zoom} onclick={() => zoom(null)}>{zoomLabel}</button>
    <button class="adw-button flat circular" aria-label="Zoom In" title="Zoom In" disabled={tab?.zoom === 14} onclick={() => zoom(1)}>
      <span class="sym" style:--icon={`url(${icon('zoom-in-symbolic')})`}></span>
    </button>
  </div>
{/snippet}

<svelte:document onfullscreenchange={() => (full = !!root && document.fullscreenElement === root)} />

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
  <div class="top" class:ringing class:tabbed={tabs.length > 1} bind:this={top}>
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
        <button class="adw-button flat image" aria-label="Show Open Tabs" title="Show Open Tabs" disabled>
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

  <div class="view">
    <div
      class="term"
      data-takes-focus
      bind:this={term}
      bind:clientWidth={tw}
      bind:clientHeight={th}
      style:font-size={`${(44 / 3) * scale(tab?.zoom ?? 0)}px`}
      oncontextmenu={context}
      onwheel={wheel}
      role="log"
      aria-label="Terminal"
    >
      <span class="probe" bind:this={probe} aria-hidden="true">{`${'M'.repeat(100)}\n`.repeat(10).trimEnd()}</span>
      <!-- No whitespace inside a line: .line keeps every space it holds. -->
      {#each rows as line, i}
        <div class="line">{#each line as run}<span class:bold={run.bold} style:color={run.fg === undefined ? null : pal.colors[run.fg]}>{run.text}</span>{/each}{#if i === rows.length - 1 && tab}{tab.input.slice(0, tab.cursor)}{#key typed}<span class="cursor" class:idle={!focused}>{tab.input[tab.cursor] ?? ' '}</span>{/key}{tab.input.slice(tab.cursor + 1)}{/if}</div>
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
  /* Top bar in the titlebar colours, near the terminal's own when unfocused (window-dressing.c:142-171). */
  .top { flex: none; background: var(--top); color: var(--top-fg); }
  :global(.window.backdrop) .top { background: var(--back); color: var(--back-fg); }
  .top.tabbed { padding-bottom: 3px; } /* .has-tab-bar .visual-bell-area (style.css:174-177) */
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
    font-family: var(--font-ubuntu-mono); line-height: normal; user-select: text;
  }
  .probe { position: absolute; display: inline-block; visibility: hidden; white-space: pre; }
  .line { min-height: 1lh; white-space: pre-wrap; overflow-wrap: anywhere; }
  .bold { font-weight: bold; } /* bold-is-bright is off: bold keeps its colour */
  /* A block cursor in the foreground colour, the text under it in the background's. */
  .cursor { background: var(--fg); color: var(--bg); animation: blink 1.2s steps(1) 8; }
  .cursor.idle { /* hollow when unfocused */ background: none; color: inherit; outline: 1px solid var(--fg); outline-offset: -1px; animation: none; }
  @keyframes blink { 50% { background: none; color: inherit; } }
  /* The size overlay: bottom right, padding 3px 12px, radius 8px, margin 4px (style.css:25-30). */
  .size { position: absolute; right: 4px; bottom: 4px; padding: 3px 12px; border-radius: 8px; color: var(--top-fg); font-family: sans-serif; font-variant-numeric: tabular-nums; pointer-events: none; }
  /* The theme selector: three 44px circles 12px apart (ptyxis-theme-selector.ui, style.css:49-89). */
  .themes { display: flex; justify-content: center; gap: 12px; margin: 9px; }
  .theme { position: relative; width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgb(0 0 0 / 15%); padding: 0; }
  .theme.follow { background: linear-gradient(135deg, #fff 50%, #202020 50%); }
  .theme.light { background: #fff; }
  .theme.dark { background: #202020; }
  .theme[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--accent); }
  .badge { position: absolute; right: -2px; bottom: -2px; width: 14px; height: 14px; padding: 1px; border-radius: 50%; background: var(--accent); color: #fff; }
  .zoom { display: flex; align-items: center; justify-content: center; gap: 12px; margin: 0 18px; padding: 3px 0; }
  .zoom .pill { min-width: 64px; }
</style>
