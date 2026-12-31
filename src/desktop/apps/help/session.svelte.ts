// The open Help windows, and what org.gnome.yelp keeps: the bookmarks and the text size.
import { safeStorage } from '../../system/settings';
import { focus, launch, wm } from '../../wm/wm.svelte';

const KEY = 'ubuntu.help.v1';
const store = safeStorage();
type Prefs = { marks: string[]; zoom: number };

function read(): Prefs {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? 'null') as { marks?: unknown; zoom?: unknown } | null;
    const zoom = typeof raw?.zoom === 'number' && raw.zoom >= 0.5 && raw.zoom <= 4 ? raw.zoom : 1;
    return { marks: Array.isArray(raw?.marks) ? raw.marks.filter((m) => typeof m === 'string') : [], zoom };
  } catch {
    return { marks: [], zoom: 1 };
  }
}
export const prefs: Prefs = $state(read());

function save(patch: Partial<Prefs>): void {
  Object.assign(prefs, patch);
  try {
    store?.setItem(KEY, JSON.stringify($state.snapshot(prefs)));
  } catch {
    /* storage blocked: kept for this visit */
  }
}
export const addMark = (id: string) => prefs.marks.includes(id) || save({ marks: [...prefs.marks, id] });
export const removeMark = (id: string) => save({ marks: prefs.marks.filter((m) => m !== id) });
/** Steps of 10 % from 50 % to 400 %, for every window at once. */
export const setZoom = (zoom: number) => save({ zoom: Math.round(Math.min(4, Math.max(0.5, zoom)) * 10) / 10 });

/** yelp_application_uri_resolved: a window that shows the guide goes to the page, else a new one opens on it. */
export function open(page: string): void {
  const win = wm.wins.filter((w) => w.app === 'help').sort((a, b) => b.z - a.z)[0];
  if (!win) return void launch('help', { page });
  win.args = { page };
  focus(win.id);
}
