// The Ubuntu Dock's rules (ubuntu-dock 26.04 defaults): which items show, what a click does, pins.
// The app menu is in dock-menu.ts, loaded on first right-click.
import { APPS, PINNED_DEFAULT, type AppId } from '../apps/registry';
import { TRASH } from '../fs/vfs';

export type DockItem =
  | { kind: 'app'; app: AppId; pinned: boolean; windows: number; focused: boolean }
  | { kind: 'separator' }
  | { kind: 'trash'; full: boolean; windows: number; focused: boolean };

export type DockInput = {
  pins: AppId[];
  running: AppId[];
  focusedApp: Owner | null;
  windows: (owner: Owner) => number;
  available: (app: AppId) => boolean;
  trash: { show: boolean; full: boolean };
};

/** A dock icon that windows belong to: an app, or the Trash. */
export type Owner = AppId | 'trash';

/** isolate-locations (on in 26.04): a Files window with any tab in the Trash belongs to the Trash icon
 *  (fileManager1API.js getWindows, over every tab's location). */
export const owner = (win: { id: string; app: AppId }, places: Record<string, string[]>): Owner =>
  win.app === 'files' && places[win.id]?.some((p) => p === TRASH || p.startsWith(`${TRASH}/`)) ? 'trash' : win.app;

export function dockItems(i: DockInput): DockItem[] {
  const app = (id: AppId, pinned: boolean): DockItem => ({ kind: 'app', app: id, pinned, windows: i.windows(id), focused: id === i.focusedApp });
  const items = i.pins.filter(i.available).map((a) => app(a, true));
  const rest = i.running.filter((a) => !i.pins.includes(a) && i.available(a)).map((a) => app(a, false));
  if (i.trash.show) rest.push({ kind: 'trash', full: i.trash.full, windows: i.windows('trash'), focused: i.focusedApp === 'trash' });
  // dash.js: the line comes after the pinned apps, when anything follows them.
  if (items.length && rest.length) items.push({ kind: 'separator' });
  items.push(...rest);
  return items;
}

export type DockClick = 'launch' | 'focus' | 'spread';

/** click-action 'focus-or-appspread' (appIcons.js): spread only when the app is focused and has 2+ windows. */
export function clickAction(windows: number, focused: boolean): DockClick {
  if (windows === 0) return 'launch';
  return focused && windows > 1 ? 'spread' : 'focus';
}

export const PINS_KEY = 'ubuntu.dock.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const IDS = new Set<string>(APPS.map((a) => a.id));

export function loadPins(store: Store | null): AppId[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(PINS_KEY) ?? 'null');
    if (Array.isArray(v) && v.every((x) => typeof x === 'string' && IDS.has(x))) return [...new Set(v as AppId[])];
  } catch {
    /* corrupt: defaults */
  }
  return [...PINNED_DEFAULT];
}

export function savePins(store: Store | null, pins: AppId[]): boolean {
  if (!store) return false;
  try {
    store.setItem(PINS_KEY, JSON.stringify([...new Set(pins)]));
    return true;
  } catch {
    return false;
  }
}

export const pinApp = (pins: AppId[], app: AppId): AppId[] => (pins.includes(app) ? pins : [...pins, app]);
export const unpinApp = (pins: AppId[], app: AppId): AppId[] => pins.filter((a) => a !== app);

/** Super+1…9 (dock hot-keys). */
export function hotkeyApp(items: DockItem[], n: number): AppId | null {
  const apps = items.filter((i): i is Extract<DockItem, { kind: 'app' }> => i.kind === 'app');
  return apps[n - 1]?.app ?? null;
}
