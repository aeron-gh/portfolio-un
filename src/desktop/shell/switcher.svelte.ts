// Alt+Tab, Super+Tab, Alt+` and Super+Space: the popup shows after 150ms (switcherPopup.js POPUP_DELAY_TIMEOUT); releasing
// the modifier picks the selected entry, so a quick press-and-release switches without showing anything.
import { appById, type AppId } from '../apps/registry';
import { prefs } from '../system/prefs.svelte';
import { openLayer, type Layer } from '../system/layers.svelte';
import { appOrder, firstIndex, groupOrder, step, windowOrder } from '../wm/switcher';
import { appWindows } from '../wm/windows';
import { focus, wm } from '../wm/wm.svelte';
import type { SwitcherItem } from './SwitcherList.svelte';

export type SwitchKind = 'windows' | 'apps' | 'group' | 'input';
/** The modifier whose release picks the entry: the strongest one of the shortcut (primaryModifier). */
export type Held = 'metaKey' | 'altKey' | 'ctrlKey' | 'shiftKey' | undefined;
export const heldIn = (e: KeyboardEvent) => (['metaKey', 'altKey', 'ctrlKey', 'shiftKey'] as const).find((k) => e[k]);
/** Set by the keyboard layouts' code, which loads when there are two. */
export const inputSwitch: { start?: (back: boolean, held: Held) => void } = {};

export const switcher: { kind: SwitchKind | null; index: number; visible: boolean; items: SwitcherItem[] } = $state({
  kind: null, index: 0, visible: false, items: [],
});
let timer: ReturnType<typeof setTimeout> | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let layer: Layer | null = null;
let held: Held;
let pick: (id: string) => void;

function itemsFor(kind: SwitchKind): SwitcherItem[] {
  if (kind === 'apps') return appOrder(wm, prefs.currentWorkspaceOnly).map((a) => ({ id: a, icon: appById(a).icon, label: appById(a).name }));
  const wins = kind === 'group' ? groupOrder(wm) : windowOrder(wm);
  return wins.map((w) => ({ id: w.id, icon: appById(w.app).icon, label: w.title }));
}

export function startSwitch(kind: SwitchKind, back: boolean, holding: Held, items = itemsFor(kind), onpick = kind === 'apps' ? pickApp : focus): void {
  if (!items.length) return;
  switcher.kind = kind;
  held = holding;
  pick = onpick;
  released();
  layer = openLayer(); // already a layer before the popup shows: Esc cancels the switch, nothing else
  switcher.items = items;
  switcher.index = back ? items.length - 1 : firstIndex(items.length);
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (switcher.kind) switcher.visible = true;
  }, 150);
}

export function stepSwitch(dir: 1 | -1): void {
  if (!switcher.kind) return;
  switcher.index = step(switcher.index, switcher.items.length, dir);
  switcher.visible = true; // a second press does not wait
}

/** A key went up. A shortcut without a modifier picks 1.5s after the last one (NO_MODS_TIMEOUT). */
export function released(e?: KeyboardEvent): void {
  clearTimeout(idle);
  if (!switcher.kind) return;
  if (!held) idle = setTimeout(commitSwitch, 1500);
  else if (e && !e[held]) commitSwitch();
}

export function endSwitch(): void {
  clearTimeout(timer);
  clearTimeout(idle);
  layer?.close();
  layer = null;
  switcher.kind = null;
  switcher.visible = false; // the items stay: the list fades out with them
}

export function commitSwitch(): void {
  const item = switcher.items[switcher.index];
  if (!switcher.kind) return;
  endSwitch();
  pick(item.id);
}

function pickApp(id: string): void {
  const win = appWindows(wm, id as AppId)[0];
  if (win) focus(win.id);
}
