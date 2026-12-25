// Alt+Tab, Super+Tab, Alt+` and Super+Space: the popup shows after 150ms (switcherPopup.js POPUP_DELAY_TIMEOUT); releasing
// the modifier picks the selected entry, so a quick press-and-release switches without showing anything.
// The tiling list is one of them too, but it shows at once and stays.
import { appById } from '../apps/registry';
import { prefs } from '../system/prefs.svelte';
import { openLayer, type Layer } from '../system/layers.svelte';
import { appOrder, firstIndex, step, windowOrder } from '../wm/switcher';
import { raiseBehind } from '../wm/windows';
import { focus, tiling, wm } from '../wm/wm.svelte';
import type { SwitcherItem } from './SwitcherList.svelte';

export type SwitchKind = 'windows' | 'apps' | 'input' | 'tile';
/** The modifier whose release picks the entry: the strongest one of the shortcut (primaryModifier). */
export type Held = 'metaKey' | 'altKey' | 'ctrlKey' | 'shiftKey' | undefined;
export const heldIn = (e: KeyboardEvent) => (['metaKey', 'altKey', 'ctrlKey', 'shiftKey'] as const).find((k) => e[k]);
/** Set by the keyboard layouts' code, which loads when there are two. */
export const inputSwitch: { start?: (back: boolean, held: Held) => void } = {};

/** Keys that only the shown list knows, set by its code. */
export const listKeys: { press?: (e: KeyboardEvent) => void } = {};

/** win: the selected window of the selected app, or -1. below: the app's windows show under the list. */
export const switcher: { kind: SwitchKind | null; index: number; win: number; below: boolean; visible: boolean; items: SwitcherItem[] } = $state({
  kind: null, index: 0, win: -1, below: false, visible: false, items: [],
});
let more: ReturnType<typeof setTimeout> | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let layer: Layer | null = null;
let held: Held;
let pick: (id: string) => void;

function itemsFor(kind: SwitchKind): SwitcherItem[] {
  if (kind === 'windows') return windowOrder(wm).map((w) => ({ id: w.id, label: w.title }));
  return appOrder(wm, prefs.currentWorkspaceOnly).map(([id, wins]) => ({ id, icon: appById(id).icon, label: appById(id).name, wins }));
}

/** AppSwitcherPopup._select: an app with more windows shows them after 500ms (THUMBNAIL_POPUP_TIME). */
export function select(index: number, win = -1, wait = true): void {
  clearTimeout(more);
  switcher.below = win >= 0;
  switcher.index = index;
  switcher.win = win;
  if (win < 0 && wait && switcher.items[index].wins?.[1]) more = setTimeout(() => (switcher.below = true), 500);
}

/** group: Alt+`, the same list with the windows of the first app open. */
export function startSwitch(kind: SwitchKind, back: boolean, holding: Held, group = false, items = itemsFor(kind), onpick = focus): void {
  if (!items.length) return;
  switcher.kind = kind;
  held = holding;
  pick = onpick;
  released();
  layer = openLayer(); // already a layer before the popup shows: Esc cancels the switch, nothing else
  switcher.items = items;
  const first = (len: number) => (back ? len - 1 : firstIndex(len));
  if (group) select(0, first(items[0].wins!.length));
  else select(first(items.length));
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (switcher.kind) switcher.visible = true;
  }, 150);
}

/** group: from window to window of the selected app. */
export function stepSwitch(dir: 1 | -1, group = switcher.win >= 0): void {
  const { kind, index, win, items } = switcher;
  if (!kind) return;
  if (group) select(index, win < 0 ? 0 : step(win, items[index].wins!.length, dir));
  else select(step(index, items.length, dir));
  switcher.visible = true; // a second press does not wait
}

/** A key went up. A shortcut without a modifier picks 1.5s after the last one (NO_MODS_TIMEOUT). */
export function released(e?: KeyboardEvent): void {
  clearTimeout(idle);
  if (!switcher.kind || switcher.kind === 'tile') return;
  if (!held) idle = setTimeout(commitSwitch, 1500);
  else if (e && !e[held]) commitSwitch();
}

export function endSwitch(): void {
  clearTimeout(timer);
  clearTimeout(idle);
  clearTimeout(more);
  layer?.close();
  layer = null;
  switcher.kind = null;
  switcher.visible = false; // the items stay: the list fades out with them
  tiling.popup = null;
}

export function commitSwitch(): void {
  const { kind, index, win, items } = switcher;
  if (!kind) return;
  endSwitch();
  const { id, wins } = items[index];
  if (kind === 'apps' && win < 0) raiseBehind(wm, wins!); // an app brings all its windows, a picked window comes alone
  pick(wins ? wins[Math.max(0, win)] : id);
}
