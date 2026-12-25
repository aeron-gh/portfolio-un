// Tiling Assistant's list: after tiling, it offers the other apps for the free space (tilingPopup.js).
import { appById } from '../apps/registry';
import { select, startSwitch, switcher } from '../shell/switcher.svelte';
import { freeTile, halfOf, windowsToTile } from './free-space';
import TilingShade from './TilingShade.svelte';
import { tileRect, type Tile } from './windows';
import { tile, tiling, wm } from './wm.svelte';

export function offerSpace(id: string): void {
  const group = wm.wins.find((w) => w.id === id)?.group;
  if (!group || switcher.kind) return;
  const free = freeTile(wm.wins.filter((w) => group.includes(w.id)).map((w) => w.state.slice(6) as Tile));
  const apps = windowsToTile(wm, group);
  if (!free || !apps.length) return;
  const rect = tileRect(wm.area, free);
  if (rect.w < 250 || rect.h < 250) return;
  const items = apps.map(([app, wins]) => ({ id: app, icon: appById(app).icon, label: appById(app).name, wins }));
  startSwitch('tile', false, undefined, false, items, (win) => {
    const { shiftKey, altKey } = window.event as MouseEvent | KeyboardEvent;
    tile(win, shiftKey || altKey ? halfOf(free, rect, !shiftKey) : free, false);
  });
  tiling.popup = { free: rect, tiled: [...group], Shade: TilingShade };
  select(0);
  switcher.visible = true; // no wait
}
