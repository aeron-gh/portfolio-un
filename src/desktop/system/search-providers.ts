// org.gnome.desktop.search-providers: which apps answer a search from the Overview, and in what order.
import type { AppId } from '../apps/registry';
import type { Prefs } from './prefs';

/** By name, the order of those with no place of their own. */
export const PROVIDERS: AppId[] = ['app-center', 'files', 'firefox', 'settings'];
/** These two answer through Ubuntu's Shell extensions, which come after the apps' own answers. */
const EXTENSIONS: AppId[] = ['app-center', 'firefox'];

/** list_sort_func in cc-search-panel.c. */
export function ordered(order: string): AppId[] {
  const chosen = order.split(',');
  const at = (id: AppId) => (chosen.includes(id) ? chosen.indexOf(id) : chosen.length);
  return PROVIDERS.toSorted((a, b) => at(a) - at(b));
}

/** An app takes the place another one has. */
export function moved(ids: AppId[], id: AppId, to: AppId): AppId[] {
  const at = ids.indexOf(to);
  return ids.filter((x) => x !== id).toSpliced(at, 0, id);
}

export const isOff = (off: string, id: AppId) => off.split(',').includes(id);
export const switched = (off: string, id: AppId, on: boolean) => [...off.split(',').filter((x) => x && x !== id), ...(on ? [] : [id])].join(',');

/** The ones the Shell asks. App Search does not reach the extensions. */
export function asked({ appSearch, searchOrder, searchOff }: Pick<Prefs, 'appSearch' | 'searchOrder' | 'searchOff'>): AppId[] {
  const own = appSearch ? ordered(searchOrder).filter((id) => !EXTENSIONS.includes(id)) : [];
  return [...own, ...EXTENSIONS].filter((id) => !isOff(searchOff, id));
}
