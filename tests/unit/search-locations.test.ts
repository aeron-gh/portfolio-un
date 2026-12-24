import { describe, expect, test } from 'bun:test';
import { HOME } from '../../src/desktop/fs/vfs';
import { DEFAULT_BOOKMARKS } from '../../src/desktop/apps/files/bookmarks';
import { locations, paths, put } from '../../src/desktop/apps/settings/search-locations';
import { PREFS } from '../../src/desktop/system/prefs';

const start = { deep: paths(PREFS.searchFolders), single: paths(PREFS.searchSingles) };
const names = (list: { name: string }[]) => list.map((l) => l.name);

describe('Search Locations', () => {
  test('Home first, the other places by name, and what is neither a place nor a bookmark is custom', () => {
    const lists = locations(start, DEFAULT_BOOKMARKS);
    expect(names(lists.defaults)).toEqual(['Home', 'Documents', 'Downloads', 'Music', 'Pictures', 'Videos']);
    expect(lists.defaults.every((l) => l.on)).toBe(true);
    expect(lists.defaults.filter((l) => l.single).map((l) => l.name)).toEqual(['Home', 'Downloads']);
    expect(names(lists.marked)).toEqual([]);
    expect(names(lists.custom)).toEqual(['Desktop']);
  });
  test('a bookmark moves its folder to the bookmarks, on only if it is searched', () => {
    const lists = locations(start, [...DEFAULT_BOOKMARKS, { path: `${HOME}/Desktop` }, { path: '/etc', name: 'Settings files' }]);
    expect(lists.marked.map((l) => [l.name, l.on])).toEqual([['Desktop', true], ['Settings files', false]]);
    expect(lists.custom).toEqual([]);
  });
  test('a folder is put in the list it belongs to, once, and taken out of it', () => {
    const [home, documents] = locations(start, []).defaults;
    expect(put(start, home, false)).toEqual({ deep: start.deep, single: [`${HOME}/Downloads`] });
    expect(put(put(start, home, false), home, true).single).toEqual([`${HOME}/Downloads`, HOME]);
    expect(put(start, documents, true)).toEqual(start);
    const added = put(start, { path: '/etc', single: false }, true);
    expect(names(locations(added, []).custom)).toEqual(['Desktop', 'etc']);
    expect(put(added, { path: '/etc', single: false }, false)).toEqual(start);
  });
});
