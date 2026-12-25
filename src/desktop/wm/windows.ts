// The window manager's model: where windows open, how they stack, maximise, tile, move, resize and use workspaces.
// Pure functions that change the Wm object in place (plain objects in tests, $state proxies at runtime).
import type { AppId } from '../apps/registry';
import type { Rect } from '../shell/layout';

/** Tiling Assistant targets: halves, top/bottom halves and the four quarters. */
export type Tile = 'left' | 'right' | 'top' | 'bottom' | 'tl' | 'tr' | 'bl' | 'br';
export type WinState = 'normal' | 'maximized' | `tiled-${Tile}`;
export type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export type Win = {
  id: string;
  app: AppId;
  title: string;
  /** The frame on screen (for maximised or tiled windows: the area they fill). */
  rect: Rect;
  state: WinState;
  /** The tiled windows it was tiled beside: they come to the front together. */
  group?: string[];
  minimized: boolean;
  /** The normal frame to go back to after maximise or tile. */
  restore: Rect | null;
  workspace: number;
  /** Stacking order; the highest is in front and was used most recently. */
  z: number;
  /** An app's own light or dark style (Text Editor's theme picker); unset follows the desktop. */
  style?: 'light' | 'dark';
  minW: number;
  minH: number;
  args?: unknown;
  /** An AdwAlertDialog shown as a window of its own (window.dialog-window.alert): not resizable, so Mutter offers no
   *  maximise or tiling either. */
  alert?: boolean;
  /** A modal dialog attached to this window (Ubuntu turns on attach-modal-dialogs). Mutter keeps it centred on that
   *  window and moves, hides and closes it with it; the dock and Alt+Tab count only that window. */
  parent?: string;
};

export type Wm = { wins: Win[]; focused: string | null; z: number; seq: number; workspace: number; area: Rect;
  /** How many workspaces there are when their number is fixed. */
  fixed?: number;
};

/** New windows cascade by this much while their centred spot is taken. */
export const CASCADE = 50;
/** A window this close to a spot counts as there (CASCADE_FUZZ). */
const FUZZ = 15;
/** Pixels of header bar that always stay inside the work area. */
export const HEADER_KEEP = 40;

export function createWm(area: Rect): Wm {
  return { wins: [], focused: null, z: 0, seq: 0, workspace: 0, area };
}

const find = (wm: Wm, id: string) => wm.wins.find((w) => w.id === id);
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function visibleWins(wm: Wm): Win[] {
  return wm.wins.filter((w) => w.workspace === wm.workspace && !w.minimized).sort((a, b) => a.z - b.z);
}

/** The last used first. A minimised window goes to the bottom of the stack. */
export const byUse = (wins: Win[]) => [...wins].sort((a, b) => +a.minimized - +b.minimized || b.z - a.z);

export function topmost(wm: Wm): Win | null {
  return visibleWins(wm).at(-1) ?? null;
}

function refocus(wm: Wm): void {
  wm.focused = topmost(wm)?.id ?? null;
}

/** Mutter's find_next_cascade: the centre, then down the diagonal, or 50px right of the centre when that leaves the screen. */
function freeSpot(wm: Wm, w: number, h: number, self?: string): { x: number; y: number } {
  const a = wm.area;
  const cx = a.x + Math.trunc(a.w / 2) - Math.trunc(w / 2); // each half is rounded by itself, as in C
  const cy = a.y + Math.trunc(a.h / 2) - Math.trunc(h / 2);
  const far = (r: Rect) => (r.x - cx) ** 2 + (r.y - cy) ** 2;
  const others = wm.wins
    .filter((o) => o.id !== self && o.workspace === wm.workspace && !o.minimized)
    .map((o) => o.rect)
    .sort((p, q) => far(p) - far(q));
  for (let start = cx; start === cx || start + w < a.x + a.w; start += CASCADE) {
    let [x, y] = [start, cy];
    const offScreen = others.some((o) => {
      if (Math.abs(o.x - x) >= FUZZ || Math.abs(o.y - y) >= FUZZ) return false;
      [x, y] = [o.x + CASCADE, o.y + CASCADE];
      return x + w > a.x + a.w || y + h > a.y + a.h;
    });
    if (!offScreen) return { x, y };
  }
  return { x: cx, y: cy };
}

export function openWin(
  wm: Wm, app: AppId, size: { w: number; h: number; minW: number; minH: number }, title: string, args?: unknown,
  opts: { alert?: boolean; parent?: string } = {},
): string {
  const a = wm.area;
  const w = Math.min(size.w, a.w);
  const h = Math.min(size.h, a.h);
  const id = `w${++wm.seq}`;
  const parent = opts.parent ? find(wm, opts.parent) : undefined;
  wm.wins.push({
    // shell-window-tracker: a dialog belongs to its window's app
    id, app: parent?.app ?? app, title, rect: { ...freeSpot(wm, w, h), w, h }, state: 'normal', minimized: false, restore: null,
    workspace: wm.workspace, z: ++wm.z, minW: size.minW, minH: size.minH, args,
    ...(opts.alert && { alert: true }), ...(parent && { parent: parent.id }),
  });
  wm.focused = id;
  if (parent) {
    settle(wm, parent);
    focusWin(wm, parent.id);
  }
  return id;
}

/** get_first_freefloating_window: the window an attached dialog belongs to, all the way up (a window is its own). */
export function rootOf(wm: Wm, win: Win): Win {
  const parent = win.parent ? find(wm, win.parent) : undefined;
  return parent ? rootOf(wm, parent) : win;
}

/** meta_window_appears_focused: the window with the focus, and every window its dialog is attached to. */
export function appearsFocused(wm: Wm, id: string): boolean {
  for (let w = find(wm, wm.focused ?? ''); w; w = find(wm, w.parent ?? '')) if (w.id === id) return true;
  return false;
}

const dialogsOf = (wm: Wm, id: string) => wm.wins.filter((w) => w.parent === id);

/** constrain_modal_dialog: a window's attached dialogs sit centred on it (Mutter's integer halves), kept on screen,
 *  on its workspace. Run after anything that changes a window's frame. */
function settle(wm: Wm, win: Win): void {
  const a = wm.area;
  const p = win.rect;
  for (const d of dialogsOf(wm, win.id)) {
    d.rect.x = clamp(p.x + Math.trunc(p.w / 2) - Math.trunc(d.rect.w / 2), a.x, a.x + a.w - d.rect.w);
    d.rect.y = clamp(p.y + Math.trunc(p.h / 2) - Math.trunc(d.rect.h / 2), a.y, a.y + a.h - d.rect.h);
    d.workspace = win.workspace;
    settle(wm, d);
  }
}

/** shell_app_activate_window: the app's first window gets the focus, its others on that workspace come up behind it. */
export function raiseBehind(wm: Wm, ids: string[]): void {
  const up = (w: Win) => {
    w.z = ++wm.z;
    dialogsOf(wm, w.id).sort((a, b) => a.z - b.z).forEach(up);
  };
  const first = find(wm, ids[0]);
  for (const w of ids.slice(1).reverse().map((id) => find(wm, id))) if (w && w.workspace === first?.workspace) up(w);
}

/** Raises the window and, above it, its attached dialogs. Focus lands on the last dialog (get_modal_transient). */
export function focusWin(wm: Wm, id: string): void {
  const found = find(wm, id);
  if (!found) return;
  const win = rootOf(wm, found);
  const raise = (w: Win) => {
    w.minimized = false;
    w.z = ++wm.z;
    wm.focused = w.id;
    for (const d of dialogsOf(wm, w.id).sort((a, b) => a.z - b.z)) raise(d);
  };
  for (const w of wm.wins) {
    if (w.id !== id && win.state.startsWith('tiled') && win.group?.includes(w.id) && w.state.startsWith('tiled') && !w.minimized && w.workspace === win.workspace) raise(w);
  }
  raise(win);
  if (win.workspace !== wm.workspace) {
    wm.workspace = win.workspace;
    normalizeWorkspaces(wm);
  }
}

/** Closes the window and its attached dialogs (Mutter unmanages them with it). Returns every id that went. */
export function closeWin(wm: Wm, id: string): string[] {
  const gone = [id];
  for (let i = 0; i < gone.length; i++) gone.push(...dialogsOf(wm, gone[i]).map((d) => d.id));
  wm.wins = wm.wins.filter((w) => !gone.includes(w.id));
  if (!find(wm, wm.focused ?? '')) refocus(wm);
  normalizeWorkspaces(wm);
  return gone;
}

/** A dialog can't be minimised itself (Mutter: only normal windows can); it hides with its window. */
export function minimizeWin(wm: Wm, id: string): void {
  const win = find(wm, id);
  if (!win || win.minimized || win.parent) return;
  const hide = (w: Win) => {
    w.minimized = true;
    for (const d of dialogsOf(wm, w.id)) hide(d);
  };
  hide(win);
  if (find(wm, wm.focused ?? '')?.minimized) refocus(wm);
}

export function tileRect(area: Rect, tile: Tile): Rect {
  const lw = Math.floor(area.w / 2);
  const th = Math.floor(area.h / 2);
  const cols = { L: { x: area.x, w: lw }, R: { x: area.x + lw, w: area.w - lw }, F: { x: area.x, w: area.w } };
  const rows = { T: { y: area.y, h: th }, B: { y: area.y + th, h: area.h - th }, F: { y: area.y, h: area.h } };
  const parts = { left: ['L', 'F'], right: ['R', 'F'], top: ['F', 'T'], bottom: ['F', 'B'], tl: ['L', 'T'], tr: ['R', 'T'], bl: ['L', 'B'], br: ['R', 'B'] } as const;
  const [c, r] = parts[tile];
  return { ...cols[c], ...rows[r] };
}

function rememberNormal(win: Win): void {
  if (win.state === 'normal') win.restore = { ...win.rect };
}

export function toggleMaximize(wm: Wm, id: string): void {
  const win = find(wm, id);
  if (!win || win.alert || win.parent) return;
  if (win.state === 'maximized') {
    unmaximizeWin(wm, id);
    return;
  }
  rememberNormal(win);
  win.state = 'maximized';
  win.rect = { ...wm.area };
  settle(wm, win);
  focusWin(wm, id);
}

/** toggle: a window that already fills this tile leaves it. */
export function tileWin(wm: Wm, id: string, tile: Tile, toggle = true): void {
  const win = find(wm, id);
  if (!win || win.alert || win.parent) return;
  for (const w of wm.wins) w.group = w === win ? undefined : w.group?.filter((g) => g !== id);
  if (toggle && win.state === `tiled-${tile}`) {
    unmaximizeWin(wm, id);
    return;
  }
  rememberNormal(win);
  win.state = `tiled-${tile}`;
  win.rect = tileRect(wm.area, tile);
  settle(wm, win);
  focusWin(wm, id);
}

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Tiling Assistant's tile group: the tiled windows in view, down to the first maximised one. */
export function groupTiles(wm: Wm): void {
  const group: Win[] = [];
  const seen: Win[] = [];
  const all = byUse(wm.wins.filter((w) => w.workspace === wm.workspace && !w.parent));
  for (const w of all) {
    if (w.state === 'maximized') break;
    if (seen.includes(w)) continue;
    const tiled = w.state !== 'normal';
    // An older group joins whole, or not at all when something covers a part of it.
    const mates = all.filter((m) => m === w || (tiled && w.group?.includes(m.id) && m.state.startsWith('tiled')));
    const free = !mates.some((m) => seen.some((s) => overlap(s.rect, m.rect)));
    if (free && tiled) group.push(...mates);
    seen.push(...mates);
  }
  for (const w of group) w.group = group.map((g) => g.id);
}

/** Back to the normal frame (Super+Down, double-click a maximised header, untile). Normal windows stay as they are. */
export function unmaximizeWin(wm: Wm, id: string): void {
  const win = find(wm, id);
  if (!win || win.state === 'normal') return;
  win.state = 'normal';
  if (win.restore) win.rect = { ...win.restore };
  win.restore = null;
  moveWin(wm, id, win.rect.x, win.rect.y);
}

/** A window just opened takes the size its content wants (the height, and the width if given), and is placed again
 *  as openWin would place it. */
export function fitWin(wm: Wm, id: string, h: number, w?: number, keep = false): void {
  const win = find(wm, id);
  if (!win) return;
  const a = wm.area;
  win.rect.h = Math.min(Math.max(Math.round(h), win.minH), a.h);
  if (w !== undefined) win.rect.w = Math.min(Math.max(Math.round(w), win.minW), a.w);
  if (!keep) Object.assign(win.rect, freeSpot(wm, win.rect.w, win.rect.h, id)); // keep: a later resize grows from the top-left
  settle(wm, rootOf(wm, win)); // a dialog is centred on its window, not on the screen
}

/** An attached dialog never moves alone: a drag on it grabs its window (Window.svelte uses rootOf). */
export function moveWin(wm: Wm, id: string, x: number, y: number): void {
  const win = find(wm, id);
  if (!win || win.state !== 'normal' || win.parent) return;
  const a = wm.area;
  win.rect.x = Math.round(clamp(x, a.x - win.rect.w + HEADER_KEEP, a.x + a.w - HEADER_KEEP));
  win.rect.y = Math.round(clamp(y, a.y, a.y + a.h - HEADER_KEEP));
  settle(wm, win);
}

/** The frame after dragging one edge by (dx, dy), respecting the minimum size and the top of the work area. */
export function resizeRect(start: Rect, edge: Edge, dx: number, dy: number, minW: number, minH: number, area: Rect): Rect {
  let { x, y, w, h } = start;
  if (edge.includes('e')) w = Math.max(minW, start.w + dx);
  if (edge.includes('s')) h = Math.max(minH, start.h + dy);
  if (edge.includes('w')) {
    w = Math.max(minW, start.w - dx);
    x = start.x + start.w - w;
  }
  if (edge.includes('n')) {
    const top = Math.max(area.y, start.y + dy);
    h = Math.max(minH, start.y + start.h - top);
    y = start.y + start.h - h;
  }
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

export function setRect(wm: Wm, id: string, rect: Rect): void {
  const win = find(wm, id);
  if (!win || win.state !== 'normal') return;
  win.rect = { ...rect };
  settle(wm, rootOf(wm, win)); // a dialog resized from one side stays centred on its window
}

/** Dragging a maximised or tiled window: give back its normal size, keeping the pointer at the same spot across the header. */
export function grabFromMaximized(wm: Wm, id: string, px: number): void {
  const win = find(wm, id);
  if (!win || win.state === 'normal') return;
  const back = win.restore ?? { ...win.rect, w: Math.round(win.rect.w * 0.6), h: Math.round(win.rect.h * 0.6) };
  const ratio = win.rect.w > 0 ? (px - win.rect.x) / win.rect.w : 0.5;
  win.rect = { x: Math.round(px - back.w * ratio), y: win.rect.y, w: back.w, h: back.h };
  win.state = 'normal';
  win.restore = null;
  settle(wm, win);
}

/** The browser size changed: re-fit maximised and tiled windows, pull normal ones back inside. */
export function setArea(wm: Wm, area: Rect): void {
  wm.area = { ...area };
  for (const win of wm.wins) {
    // The size a maximised or tiled window goes back to must fit the new screen as well.
    if (win.restore) {
      win.restore.w = Math.max(Math.min(win.restore.w, area.w), Math.min(win.minW, area.w));
      win.restore.h = Math.max(Math.min(win.restore.h, area.h), Math.min(win.minH, area.h));
    }
    if (win.state === 'maximized') win.rect = { ...area };
    else if (win.state !== 'normal') win.rect = tileRect(area, win.state.slice(6) as Tile);
    else {
      win.rect.w = Math.max(Math.min(win.rect.w, area.w), Math.min(win.minW, area.w));
      win.rect.h = Math.max(Math.min(win.rect.h, area.h), Math.min(win.minH, area.h));
      moveWin(wm, win.id, win.rect.x, win.rect.y);
    }
  }
  for (const win of wm.wins) if (!win.parent) settle(wm, win);
}

export function appWindows(wm: Wm, app: AppId): Win[] {
  return wm.wins.filter((w) => w.app === app).sort((a, b) => b.z - a.z);
}

export function runningApps(wm: Wm): AppId[] {
  return [...new Set(wm.wins.map((w) => w.app))];
}

/** Dynamic workspaces: every workspace in use, plus exactly one empty one at the end. */
export function workspaceCount(wm: Wm): number {
  if (wm.fixed) return wm.fixed;
  const lastUsed = Math.max(-1, ...wm.wins.map((w) => w.workspace));
  return Math.max(2, lastUsed + 2, wm.workspace + 1); // 2: windowManager.js MIN_NUM_WORKSPACES
}

/** Drop empty workspaces other than the active one, renumbering the rest. */
export function normalizeWorkspaces(wm: Wm): void {
  if (wm.fixed) return;
  const used = new Set(wm.wins.map((w) => w.workspace));
  const last = Math.max(wm.workspace, -1, ...used);
  const map: number[] = [];
  let n = 0;
  for (let i = 0; i <= last; i++) if (used.has(i) || i === wm.workspace) map[i] = n++;
  for (const w of wm.wins) w.workspace = map[w.workspace];
  wm.workspace = map[wm.workspace];
}

/** A fixed number of workspaces, or 0 for dynamic ones. Windows of a removed workspace move to the last one. */
export function setWorkspaces(wm: Wm, fixed: number): void {
  const before = wm.workspace;
  wm.fixed = fixed;
  if (fixed) {
    for (const w of wm.wins) w.workspace = Math.min(w.workspace, fixed - 1);
    wm.workspace = Math.min(before, fixed - 1);
  }
  normalizeWorkspaces(wm);
  if (wm.workspace !== before) refocus(wm);
}

export function switchWorkspace(wm: Wm, n: number): void {
  wm.workspace = clamp(Math.round(n), 0, workspaceCount(wm) - 1);
  normalizeWorkspaces(wm);
  refocus(wm);
}

/** A window takes its attached dialogs along (a dialog sent alone takes its window). */
export function moveToWorkspace(wm: Wm, id: string, n: number): void {
  const found = find(wm, id);
  if (!found) return;
  const win = rootOf(wm, found);
  win.workspace = clamp(Math.round(n), 0, workspaceCount(wm) - 1);
  settle(wm, win);
  normalizeWorkspaces(wm);
  const focused = find(wm, wm.focused ?? '');
  if (focused && focused.workspace !== wm.workspace) refocus(wm);
}
