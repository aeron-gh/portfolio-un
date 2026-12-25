// Alt+Tab (windows of this workspace) and Super+Tab (apps, of every workspace or only this one), most recently used first.
import type { AppId } from '../apps/registry';
import { byUse, rootOf, type Win, type Wm } from './windows';

/** altTab.js: an attached dialog stands for the window it belongs to. */
export function windowOrder(wm: Wm, onlyHere = true): Win[] {
  return [...new Set(byUse(wm.wins.filter((w) => !onlyHere || w.workspace === wm.workspace)).map((w) => rootOf(wm, w)))];
}

/** Each app with its windows: an app with only minimised ones comes last (shell_app_compare). */
export function appOrder(wm: Wm, onlyHere = false): [AppId, string[]][] {
  const apps = new Map<AppId, string[]>();
  for (const w of windowOrder(wm, onlyHere)) apps.set(w.app, [...(apps.get(w.app) ?? []), w.id]);
  return [...apps];
}

/** The first press selects the second entry (the previous window or app), as GNOME does. */
export function firstIndex(len: number): number {
  return len > 1 ? 1 : 0;
}

export function step(i: number, len: number, dir: 1 | -1): number {
  return len === 0 ? 0 : (i + dir + len) % len;
}
