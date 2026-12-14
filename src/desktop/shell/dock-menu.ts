// The dock's app menu, loaded with the popup menu on first right-click (not needed to draw the dock).
import { tidySeparators, type MenuItem } from './menu';

/** ubuntu-dock's app menu: name, open windows, New Window, the app's actions, Pin to Dock / Unpin, Quit.
 *  `pinned` null: a location such as the Trash, which cannot be pinned. */
export function dockMenu(name: string, pinned: boolean | null, windows: { id: string; title: string }[], actions: { id: string; label: string }[] = []): MenuItem[] {
  const items: MenuItem[] = [{ kind: 'separator', label: name }];
  if (windows.length) {
    items.push({ kind: 'separator', label: 'Open Windows' });
    for (const w of windows) items.push({ kind: 'item', id: `win:${w.id}`, label: w.title });
  }
  items.push({ kind: 'separator' });
  // appMenu.js: an app whose launcher has its own new-window action shows that instead
  if (!actions.some((a) => a.id === 'new-window')) items.push({ kind: 'item', id: 'new-window', label: 'New Window' }, { kind: 'separator' });
  for (const a of actions) items.push({ kind: 'item', ...a });
  if (pinned !== null) items.push({ kind: 'separator' }, pinned ? { kind: 'item', id: 'unpin', label: 'Unpin' } : { kind: 'item', id: 'pin', label: 'Pin to Dock' });
  if (windows.length) {
    items.push({ kind: 'separator' }, { kind: 'item', id: 'quit', label: windows.length === 1 ? 'Quit' : `Quit ${windows.length} Windows` });
  }
  return tidySeparators(items);
}
