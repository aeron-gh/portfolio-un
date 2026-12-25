// The sums of the tiling list: the space that tiled windows leave free, and who can fill it.
import type { AppId } from '../apps/registry';
import type { Rect } from '../shell/layout';
import { byUse, type Tile, type Win, type Wm } from './windows';

const PARTS: Record<Tile, Tile[]> = {
  left: ['tl', 'bl'], right: ['tr', 'br'], top: ['tl', 'tr'], bottom: ['bl', 'br'], tl: ['tl'], tr: ['tr'], bl: ['bl'], br: ['br'],
};

/** getFreeScreen: the space beside these tiles, if it is one rectangle. */
export function freeTile(tiles: Tile[]): Tile | null {
  const taken = tiles.flatMap((t) => PARTS[t]);
  const free = (['tl', 'tr', 'bl', 'br'] as Tile[]).filter((t) => !taken.includes(t)).join();
  return (Object.keys(PARTS) as Tile[]).find((t) => PARTS[t].join() === free) ?? null;
}

/** _tileWindow: Shift fills the first half of the space, Alt the second half. */
export function halfOf(tile: Tile, rect: Rect, second: boolean): Tile {
  const sideBySide = rect.w >= rect.h * 1.25;
  // ponytail: no tiles smaller than a quarter and no narrow columns, so those cases fill the whole space
  return PARTS[tile][1] && sideBySide === (tile === 'top' || tile === 'bottom') ? PARTS[tile][+second] : tile;
}

/** The other windows of this workspace by app, the front one first and the minimised ones last. */
export function windowsToTile(wm: Wm, tiled: string[]): [AppId, string[]][] {
  const apps = new Map<AppId, string[]>();
  const fits = (w: Win) => w.workspace === wm.workspace && !w.parent && !w.alert && !tiled.includes(w.id);
  for (const w of byUse(wm.wins.filter(fits))) apps.set(w.app, [...(apps.get(w.app) ?? []), w.id]);
  return [...apps];
}
