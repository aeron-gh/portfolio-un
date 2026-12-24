// The folders the search looks in: cc-search-locations-page.c over localsearch's settings. Pure (unit-tested).
import { basename, HOME } from '../../fs/vfs';
import type { Bookmark } from '../files/bookmarks';

export type Location = { path: string; name: string; /** Only what is straight in it. */ single: boolean; on: boolean };
export type Folders = { /** with all below them */ deep: string[]; /** without */ single: string[] };

const DEFAULTS = [HOME, ...['Documents', 'Downloads', 'Music', 'Pictures', 'Videos'].map((n) => `${HOME}/${n}`)];
/** index-single-directories as it comes: these places stay in that list. */
const SINGLE = [HOME, `${HOME}/Downloads`];

export const paths = (saved: string) => saved.split('\n').filter(Boolean);

/** get_places_list: a folder is a default place, else a bookmark, else a custom one. */
export function locations({ deep, single }: Folders, bookmarks: Bookmark[]): Record<'defaults' | 'marked' | 'custom', Location[]> {
  const names = new Map(bookmarks.map((b) => [b.path, b.name]));
  const place = (path: string): Location => {
    const alone = SINGLE.includes(path) || single.includes(path);
    return { path, name: names.get(path) ?? (path === HOME && !names.has(path) ? 'Home' : basename(path)), single: alone, on: (alone ? single : deep).includes(path) };
  };
  const sort = (list: Iterable<string>) =>
    [...new Set(list)].map(place).sort((a, b) => Number(b.path === HOME) - Number(a.path === HOME) || a.name.localeCompare(b.name));
  return {
    defaults: sort(DEFAULTS),
    marked: sort(bookmarks.map((b) => b.path).filter((p) => !DEFAULTS.includes(p))),
    custom: sort([...deep, ...single].filter((p) => !DEFAULTS.includes(p) && !names.has(p))),
  };
}

const without = (list: string[], path: string) => list.filter((p) => p !== path);
/** place_get_new_settings_values */
export function put({ deep, single }: Folders, { path, single: alone }: Pick<Location, 'path' | 'single'>, on: boolean): Folders {
  const change = (list: string[]) => (!on ? without(list, path) : list.includes(path) ? list : [...list, path]);
  return alone ? { deep, single: change(single) } : { deep: change(deep), single };
}
