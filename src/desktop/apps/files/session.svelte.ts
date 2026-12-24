// What every Files window shares: the settings, and where each window is, so opening a folder from outside can reuse a
// window already showing it (NAUTILUS_OPEN_FLAG_REUSE_EXISTING).
import { dirname, HOME, TRASH } from '../../fs/vfs';
import { openLocations as locations } from '../../shell/file-manager.svelte';
import { prefs as system } from '../../system/prefs.svelte';
import { safeStorage } from '../../system/settings';
import { focus, launch, wm } from '../../wm/wm.svelte';
import { daysAgo } from './housekeeping';
import { parsePrefs, type Prefs, type Recent } from './prefs';

const KEY = 'ubuntu.files.v1';
const store = safeStorage();

function load(): Prefs {
  try {
    return parsePrefs(JSON.parse(store?.getItem(KEY) ?? 'null'));
  } catch {
    return parsePrefs(null);
  }
}

export const prefs: Prefs = $state(load());

export function savePrefs(): void {
  try {
    store?.setItem(KEY, JSON.stringify($state.snapshot(prefs)));
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
}

/** GtkRecentManager: what Settings no longer allows stays until the list is next written. */
export function writeRecents(list: Recent[]): void {
  const { fileHistory, fileHistoryDays: days } = system;
  prefs.recents = !fileHistory ? [] : days < 0 ? list : list.filter((r) => Date.parse(r.at) >= daysAgo(days));
  savePrefs();
}

/** The folders localsearch looks in, from Settings. */
export const searched = () => ({ folders: system.searchFolders.split('\n').filter(Boolean), singles: system.searchSingles.split('\n').filter(Boolean) });

/** The starred items, in the form setStarred changes. */
export const starredList = {
  get paths() {
    return prefs.starred;
  },
  set paths(next: string[]) {
    prefs.starred = next;
    savePrefs();
  },
};
/** nautilus_tag_manager_can_star_contents: inside Home, and not in the Trash. */
export const canHoldStars = (path: string) => (path === HOME || path.startsWith(`${HOME}/`)) && path !== TRASH && !path.startsWith(`${TRASH}/`);

/** By window id: where each of its tabs is, and how to bring one to the front. */
export { locations };
/** Nautilus runs on for a while after its last window (inactivity-timeout). */
export const awake = { until: 0 };
export const INACTIVITY = 12_000;
export const showTab: Record<string, (path: string, select?: string[]) => void> = {};

/** NAUTILUS_OPEN_FLAG_REUSE_EXISTING, get_window_with_location: the window in front first. `select`: what to select. */
export async function openLocation(path: string, select?: string[]): Promise<void> {
  const open = Object.entries(locations)
    .filter(([, places]) => places.includes(path))
    .sort(([a], [b]) => Number(b === wm.focused) - Number(a === wm.focused))[0];
  if (open) {
    focus(open[0]);
    showTab[open[0]]?.(path, select);
  } else await launch('files', { path, select });
}

/** org.freedesktop.FileManager1.ShowItems: each item's folder, with it selected (skeleton_handle_show_items_cb). */
export async function showItems(paths: string[]): Promise<void> {
  for (const path of paths) await openLocation(dirname(path), [path]);
}

/** org.freedesktop.FileManager1.ShowItemProperties: a Properties window of its own (nautilus_properties_present_window). */
export async function showItemProperties(paths: string[]): Promise<void> {
  const { default: view } = await import('./PropertiesWindow.svelte');
  await launch('files', { paths, recent: false }, { view, size: { w: 480, h: 294, minW: 360, minH: 294 }, title: '' });
}
