// The live window manager shared by the dock, overview, switcher and windows: one Wm, loaded app views,
// animation phases (GNOME Shell 50 timings) and the drag/snap state.
import type { Component } from 'svelte';
import { appById, isAvailable, type AppId, type AppProps } from '../apps/registry';
import type { Owner } from '../shell/dock';
import { workArea, type Rect } from '../shell/layout';
import { prefs } from '../system/prefs.svelte';
import { freeTile, popupCandidates, type Snap } from './tiling';
import * as W from './windows';

export type Phase = 'opening' | 'closing' | 'minimizing' | 'unminimizing';

const browser = typeof window !== 'undefined';

export const wm: W.Wm = $state(W.createWm(browser ? workArea(innerWidth, innerHeight, prefs) : { x: 0, y: 0, w: 0, h: 0 }));
export const phases: Record<string, Phase> = $state({});
/** Loaded app components (functions are stored as they are, not proxied). */
export const views: Record<string, Component<AppProps>> = $state({});
/** By window id: a window that shows something else of its app (a Files Properties window). */
export const ownViews: Record<string, Component<AppProps>> = $state({});
/** `parent`: open it as a modal dialog attached to that window. */
export type OwnWindow = {
  view: Component<AppProps>; size: { w: number; h: number; minW: number; minH: number }; title: string; alert?: boolean; parent?: string;
};
export const drag: { id: string | null; snap: Snap } = $state({ id: null, snap: null });
export const tiling: { popup: { tile: W.Tile; tiledId: string } | null } = $state({ popup: null });
/** Where each app's dock icon is on screen: minimise flies the window into it. Filled by the dock. */
export const dockIcons = new Map<Owner, DOMRect>();

/** windowManager.js: SHOW/DESTROY_WINDOW_ANIMATION_TIME, MINIMIZE_WINDOW_ANIMATION_TIME. */
export const TIMES = { open: 150, close: 150, minimize: 400, morph: 250 };

const reduced = () => browser && matchMedia('(prefers-reduced-motion: reduce)').matches;
function after(ms: number, fn: () => void): void {
  if (reduced()) fn();
  else setTimeout(fn, ms);
}
const find = (id: string) => wm.wins.find((w) => w.id === id);

const starting = new Set<AppId>();

/** `own`: open it with a view, size and title of its own instead of the app's main window. */
export async function launch(app: AppId, args?: unknown, own?: OwnWindow): Promise<string | null> {
  const entry = appById(app);
  if (!isAvailable(entry) || !entry.load) return null;
  const running = !own && entry.single && wm.wins.find((w) => w.app === app);
  if (running) {
    if (args !== undefined) running.args = args;
    focus(running.id);
    return running.id;
  }
  if (!views[app]) {
    if (starting.has(app)) return null; // a second click while the app's code downloads opens nothing more
    starting.add(app);
    try {
      views[app] = (await entry.load()).default;
    } finally {
      starting.delete(app);
    }
  }
  const id = W.openWin(wm, app, own?.size ?? { ...entry.window, ...(args === undefined && entry.empty) }, own?.title ?? entry.name, args, { alert: own?.alert, parent: own?.parent });
  if (own) ownViews[id] = own.view;
  phases[id] = 'opening';
  after(TIMES.open, () => {
    if (phases[id] === 'opening') delete phases[id];
  });
  return id;
}

/** Its natural size, for a window that knows it only once drawn (GTK sizes a window to its content). */
export const fitToContent = (id: string, h: number, w?: number, keep = false) => W.fitWin(wm, id, h, w, keep);

/** The desktop icons are a window of their own (DING): a click on them leaves every app window unfocused. */
export function focusDesktop(): void {
  wm.focused = null;
}

export function focus(id: string): void {
  const found = find(id);
  if (!found) return;
  const win = W.rootOf(wm, found); // a window comes back from the dock, not its dialog
  const wasMinimized = win.minimized;
  W.focusWin(wm, win.id);
  if (!wasMinimized) return;
  phases[win.id] = 'unminimizing';
  after(TIMES.minimize, () => {
    if (phases[win.id] === 'unminimizing') delete phases[win.id];
  });
}

/** Apps with unsaved work ask first (GtkWindow::close-request): the check returns false and the app asks itself. */
const closeChecks = new Map<string, (() => boolean)[]>();

export function guardClose(id: string, check: () => boolean): () => void {
  const checks = closeChecks.get(id) ?? [];
  closeChecks.set(id, [check, ...checks]); // an open dialog, the newest, is asked before the app
  return () => {
    const left = closeChecks.get(id)?.filter((c) => c !== check);
    if (left) closeChecks.set(id, left);
  };
}

/** `force`: the app has already asked. (Leaving the session skips the checks too: `quitAll` drops every window.) */
export function close(id: string, force = false): void {
  if (!find(id) || phases[id] === 'closing') return;
  if (!force && closeChecks.get(id)?.some((check) => !check())) return;
  phases[id] = 'closing';
  // Mutter unmanages a window's attached dialogs first, and the Shell cuts their own close short: they go at once.
  for (const d of wm.wins.filter((w) => w.parent === id)) forget(W.closeWin(wm, d.id));
  after(TIMES.close, () => forget(W.closeWin(wm, id)));
}

function forget(ids: string[]): void {
  for (const id of ids) {
    delete phases[id];
    delete ownViews[id];
    closeChecks.delete(id);
  }
}

export function minimize(id: string): void {
  const win = find(id);
  if (!win || win.minimized || phases[id] === 'closing') return;
  W.minimizeWin(wm, id);
  if (!win.minimized) return; // an attached dialog can't be
  phases[id] = 'minimizing';
  after(TIMES.minimize, () => {
    if (phases[id] === 'minimizing') delete phases[id];
  });
}

export const toggleMaximize = (id: string) => W.toggleMaximize(wm, id);
export const unmaximize = (id: string) => W.unmaximizeWin(wm, id);

/** Tile a window; when it fills a half, Tiling Assistant offers the other windows for the free half. */
export function tile(id: string, where: W.Tile, opts: { popup?: boolean } = {}): void {
  W.tileWin(wm, id, where);
  if (prefs.tiling && prefs.tileGroups) W.groupTiles(wm);
  const win = find(id);
  const free = opts.popup !== false && prefs.tiling && prefs.tilingPopup && win?.state === `tiled-${where}` ? freeTile(where) : null;
  tiling.popup = free && popupCandidates(wm, id).length > 0 ? { tile: free, tiledId: id } : null;
}

export function fitToViewport(): void {
  W.setArea(wm, workArea(innerWidth, innerHeight, prefs));
}

/** The room beside the dock, also when it hides: the Overview and the desktop icons keep it free. */
export function besideDock(): Rect {
  void wm.area; // read again after each new size
  return workArea(innerWidth, innerHeight, { ...prefs, dockAutohide: false });
}

/** panel.js: the clock, the calendar and the banners sit in the middle of the work area, not of the screen. */
export const middleShift = (): number => Math.floor((wm.area.x || wm.area.w - innerWidth) / 2);

/** Visible now: on the active workspace and not minimised (minimising ones stay while they animate). */
export function shown(win: W.Win): boolean {
  return win.workspace === wm.workspace && (!win.minimized || phases[win.id] === 'minimizing');
}

// Show desktop (Super+D): minimise every window on this workspace; pressing again brings them back.
let beforeDesktop: string[] = [];
export function showDesktop(): void {
  const visible = W.visibleWins(wm);
  if (visible.length) {
    beforeDesktop = visible.map((w) => w.id);
    for (const w of visible) minimize(w.id);
    return;
  }
  for (const id of beforeDesktop) focus(id);
  beforeDesktop = [];
}

/** The session ended (log out, restart, power off): every app quits. */
export function quitAll(): void {
  Object.assign(wm, W.createWm(wm.area), { seq: wm.seq }); // ids keep counting: a late timer never meets a new window
  beforeDesktop = [];
  for (const id of Object.keys(phases)) delete phases[id];
  for (const id of Object.keys(ownViews)) delete ownViews[id];
  drag.id = null;
  drag.snap = null;
  tiling.popup = null;
}
