// The keyboard layout in use. ponytail: the visitor's own keyboard still decides what is typed.
import { LAYOUTS } from '../apps/settings/layouts';
import { prefs, updatePrefs } from '../system/prefs.svelte';
import { wm } from '../wm/wm.svelte';
import { byLastUse, shortNames } from './input-sources';
import { overview } from './overview.svelte';
import { panel } from './panel.svelte';
import { inputSwitch, startSwitch } from './switcher.svelte';

const ids = () => prefs.sources.split(',').filter((id) => LAYOUTS.has(id));
const order = () => byLastUse(ids(), prefs.lastSources.split(','));

/** In the order of Settings. */
export function sources(): { id: string; name: string; short: string }[] {
  const all = ids();
  const short = shortNames(all);
  return all.map((id, i) => ({ id, name: LAYOUTS.get(id)!, short: short[i] }));
}
export const current = () => order()[0];

// "Switch input sources individually for each window": the Overview counts as a window.
const perWindow = new Map<string, string>();
export const windowInUse = () => (overview.mode === 'hidden' ? wm.focused : 'overview');

export function use(id: string): void {
  const window = windowInUse();
  if (prefs.sourcePerWindow && window) perWindow.set(window, id);
  updatePrefs({ lastSources: byLastUse(ids(), [id, ...order()]).join(',') });
}

/** Call it when another window gets the focus. A window without a layout of its own starts with the first one. */
export function followWindow(): void {
  const window = windowInUse();
  if (!prefs.sourcePerWindow) perWindow.clear();
  else if (window) use(ids().find((id) => id === perWindow.get(window)) ?? ids()[0]);
}

inputSwitch.start = (back, held) => {
  const all = sources();
  if (all.length < 2) return;
  // With a menu open there is no list: the next one in Settings' order comes at once.
  if (panel.open) return use(all[(all.findIndex((s) => s.id === current()) + 1) % all.length].id);
  const items = order().map((id) => all.find((s) => s.id === id)!);
  startSwitch('input', back, held, false, items.map((s) => ({ id: s.id, symbol: s.short, label: s.name })), use);
};
