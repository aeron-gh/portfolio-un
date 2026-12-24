// The folders the search looks in: cc-search-locations-page.c over localsearch's settings. Pure (unit-tested).
import { basename, HOME } from '../../fs/vfs';
import type { Bookmark } from '../files/bookmarks';

export type Location = { path: string; name: string; on: boolean };

const DEFAULTS = [HOME, ...['Documents', 'Downloads', 'Music', 'Pictures', 'Videos'].map((n) => `${HOME}/${n}`)];

export const paths = (saved: string) => saved.split('\n').filter(Boolean);

/** get_places_list: a folder is a default place, else a bookmark, else a custom one. */
export function locations(folders: string[], bookmarks: Bookmark[]): Record<'defaults' | 'marked' | 'custom', Location[]> {
  const names = new Map(bookmarks.map((b) => [b.path, b.name]));
  const place = (path: string): Location => ({ path, name: names.get(path) ?? (path === HOME && !names.has(path) ? 'Home' : basename(path)), on: folders.includes(path) });
  const sort = (list: Iterable<string>) =>
    [...new Set(list)].map(place).sort((a, b) => Number(b.path === HOME) - Number(a.path === HOME) || a.name.localeCompare(b.name));
  return {
    defaults: sort(DEFAULTS),
    marked: sort(bookmarks.map((b) => b.path).filter((p) => !DEFAULTS.includes(p))),
    custom: sort(folders.filter((p) => !DEFAULTS.includes(p) && !names.has(p))),
  };
}

/** place_get_new_settings_values */
export const put = (folders: string[], path: string, on: boolean): string[] =>
  !on ? folders.filter((p) => p !== path) : folders.includes(path) ? folders : [...folders, path];
