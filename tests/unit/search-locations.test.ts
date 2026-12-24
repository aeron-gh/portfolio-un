import { describe, expect, test } from 'bun:test';
import { HOME } from '../../src/desktop/fs/vfs';
import { DEFAULT_BOOKMARKS } from '../../src/desktop/apps/files/bookmarks';
import { locations, paths, put } from '../../src/desktop/apps/settings/search-locations';
import { PREFS } from '../../src/desktop/system/prefs';

const start = paths(PREFS.searchFolders);
const names = (list: { name: string }[]) => list.map((l) => l.name);

describe('Search Locations', () => {
  test('Home alone is searched at first, and the other places come after it by name', () => {
    const lists = locations(start, DEFAULT_BOOKMARKS);
    expect(names(lists.defaults)).toEqual(['Home', 'Documents', 'Downloads', 'Music', 'Pictures', 'Videos']);
    expect(names(lists.defaults.filter((l) => l.on))).toEqual(['Home']);
    expect([lists.marked, lists.custom]).toEqual([[], []]);
  });
  test('a folder is a custom one, until it is a bookmark; a bookmark is on only if it is searched', () => {
    const added = put(start, `${HOME}/Desktop`, true);
    expect(names(locations(added, []).custom)).toEqual(['Desktop']);
    const lists = locations(added, [{ path: `${HOME}/Desktop` }, { path: '/etc', name: 'Settings files' }]);
    expect(lists.marked.map((l) => [l.name, l.on])).toEqual([['Desktop', true], ['Settings files', false]]);
    expect(lists.custom).toEqual([]);
  });
  test('a folder is put in the list once, and taken out of it', () => {
    expect(put(start, HOME, true)).toEqual(start);
    expect(put(start, HOME, false)).toEqual([]);
    expect(put(put(start, '/etc', true), '/etc', false)).toEqual(start);
  });
});
