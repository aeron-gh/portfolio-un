// The items of the dock's app menu (ubuntu-dock's appIcons.js, DockAppIconMenu).
import { tidySeparators, type MenuItem } from './menu';

type Item = { id: string; label: string };
export type DockWindow = { id: string; title: string; here: boolean };

/** Name, All Windows, New Window, the launcher's actions, what the app adds, Pin or Unpin, App Details, Quit. */
export function dockMenu(
  name: string,
  pinned: boolean | null, // null: a location such as the Trash, which cannot be pinned
  windows: DockWindow[],
  { actions = [], added = [], snap = false, quit = windows.length }: {
    actions?: Item[];
    added?: Item[];
    snap?: boolean;
    quit?: number; // how many windows Quit names, also after the last one closed
  } = {},
): MenuItem[] {
  const items: MenuItem[] = [{ kind: 'separator', label: name }];
  if (quit) items.push({ kind: 'item', id: 'windows', label: 'All Windows', fold: true, disabled: !windows.length });
  windows.forEach((w, i) => {
    if (!w.here && windows[i - 1]?.here) items.push({ kind: 'separator', inside: true });
    items.push({ kind: 'item', id: `win:${w.id}`, label: w.title, inside: true });
  });
  items.push({ kind: 'separator' });
  // An app whose launcher has its own new-window action shows that instead.
  if (!actions.some((a) => a.id === 'new-window')) items.push({ kind: 'item', id: 'new-window', label: 'New Window' });
  if (actions.length) items.push({ kind: 'separator' }, ...actions.map((a) => ({ kind: 'item' as const, ...a })));
  for (const a of added) items.push({ kind: 'item', ornament: 'none', ...a });
  if (pinned !== null) items.push({ kind: 'separator' }, pinned ? { kind: 'item', id: 'unpin', label: 'Unpin' } : { kind: 'item', id: 'pin', label: 'Pin to Dock' });
  if (snap) items.push({ kind: 'separator' }, { kind: 'item', id: 'details', label: 'App Details' });
  if (quit) items.push({ kind: 'separator' }, { kind: 'item', id: 'quit', label: quit === 1 ? 'Quit' : `Quit ${quit} Windows` });
  return tidySeparators(items);
}

/** app.get_windows(): this workspace's windows first, then those not minimised, then the one used last. */
export const inOrder = <W extends { workspace: number; minimized: boolean; z: number }>(wins: W[], here: number): W[] =>
  [...wins].sort((a, b) => +(b.workspace === here) - +(a.workspace === here) || +a.minimized - +b.minimized || b.z - a.z);

/** unity-quicklist-handler.c: the bookmarks by name, capitals first. */
export const byName = (a: Item, b: Item) => (a.label < b.label ? -1 : 1);

const MAX = { w: 250, h: 150 };
/** The shadow around a window, part of its picture (get_buffer_rect): left and right, top, bottom. */
const SHADOW = { gtk4: [25, 25, 25], firefox: [26, 23, 29], none: [0, 0, 0] };

/** _getWindowPreviewSize: the window with its shadow, in 250 by 150 at most, never enlarged. */
export function previewSize(w: number, h: number, shadow: keyof typeof SHADOW): { w: number; h: number; scale: number; x: number; y: number } {
  const [x, y, below] = SHADOW[shadow];
  const [fw, fh] = [w + 2 * x, h + y + below];
  const scale = Math.min(1, MAX.w / fw, MAX.h / fh);
  return { w: fw * scale, h: fh * scale, scale, x, y };
}
