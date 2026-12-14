// The app grid as Ubuntu 26.04 shows it: tiles fitted like iconGrid.js, app folders, and an order the visitor can drag.
import type { AppEntry, AppId } from '../apps/registry';

export type GridTile = { kind: 'app'; id: AppId } | { kind: 'folder'; id: 'Utilities'; apps: AppId[] };

export const ORDER_KEY = 'ubuntu.app-grid.v1';
/** The app-picker-layout schema default, for our apps: Settings 7, Utilities 12, Help 16; the rest follow by name. */
export const DEFAULT_ORDER = ['settings', 'Utilities', 'help'];
export const FOLDER_NAME_KEY = 'ubuntu.app-folder-name.v1';

/** The Utilities folder's name; a blank rename keeps the old one (appDisplay.js _maybeUpdateFolderName). */
export function folderName(store: Store | null): string {
  try {
    return store?.getItem(FOLDER_NAME_KEY)?.trim() || 'Utilities';
  } catch {
    return 'Utilities';
  }
}
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export type GridLayout = { cols: number; rows: number; icon: number; tile: number; gapX: number; gapY: number; left: number; top: number };

/** iconGrid.js adaptToSize and _calculateSpacing for a w × h grid box, with the values read from the running shell. */
export function gridLayout(w: number, h: number): GridLayout {
  const padX = 18 + w * 0.1; // page-padding 18 + half of PAGE_PREVIEW_RATIO (0.2) for the page arrows
  const padY = 24;
  // Gap 32 grows to fill the row, up to 36; what is left over centres the tiles.
  const fit = (room: number, pad: number, tile: number, n: number) => {
    const empty = room - 2 * pad - n * tile - 32 * (n - 1);
    const gap = n > 1 ? 32 + empty / (n - 1) : 36;
    return gap > 36 ? { gap: 36, start: pad + Math.max((empty - 4 * (n - 1)) / 2, 0) } : { gap, start: pad };
  };
  let out!: GridLayout;
  for (const icon of [64, 48, 32, 22, 16]) {
    const tile = icon + 48; // 12px padding, a 6px gap and an 18px label
    const cols = Math.max(1, 1 + Math.floor((w - 2 * padX - tile) / (tile + 32)));
    const rows = Math.max(1, 1 + Math.floor((h - 2 * padY - tile) / (tile + 32)));
    const x = fit(w, padX, tile, cols);
    const y = fit(h, padY, tile, rows);
    out = { cols, rows, icon, tile, gapX: x.gap, gapY: y.gap, left: x.start, top: y.start };
    if (cols >= 2 && rows >= 2) break;
  }
  return out;
}

export function tiles(apps: AppEntry[], order: string[]): GridTile[] {
  const out: GridTile[] = apps.filter((a) => !a.folder).map((a) => ({ kind: 'app', id: a.id }));
  const inFolder = apps.filter((a) => a.folder === 'Utilities').sort((a, b) => a.name.localeCompare(b.name)).map((a) => a.id);
  if (inFolder.length) out.push({ kind: 'folder', id: 'Utilities', apps: inFolder });
  const name = (t: GridTile) => (t.kind === 'app' ? (apps.find((a) => a.id === t.id)?.name ?? t.id) : t.id);
  const rank = (t: GridTile) => {
    const i = order.indexOf(t.id);
    return i < 0 ? Number.POSITIVE_INFINITY : i;
  };
  return out.sort((a, b) => rank(a) - rank(b) || name(a).localeCompare(name(b)));
}

export function pages<T>(items: T[], perPage: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) out.push(items.slice(i, i + perPage));
  return out.length ? out : [[]];
}

export function moveTile(ids: string[], id: string, to: number): string[] {
  const rest = ids.filter((x) => x !== id);
  rest.splice(Math.max(0, Math.min(to, rest.length)), 0, id);
  return rest;
}

export function loadOrder(store: Store | null): string[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(ORDER_KEY) ?? 'null');
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v;
  } catch {
    /* corrupt: default order */
  }
  return [...DEFAULT_ORDER];
}

export function saveOrder(store: Store | null, order: string[]): boolean {
  if (!store) return false;
  try {
    store.setItem(ORDER_KEY, JSON.stringify(order));
    return true;
  } catch {
    return false;
  }
}
