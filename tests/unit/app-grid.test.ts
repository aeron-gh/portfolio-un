import { describe, expect, test } from 'bun:test';
import { APPS } from '../../src/desktop/apps/registry';
import { DEFAULT_ORDER, FOLDER_NAME_KEY, ORDER_KEY, folderName, gridLayout, loadOrder, moveTile, pages, saveOrder, tiles } from '../../src/desktop/shell/app-grid';

const memory = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; }, data };
};
const test2 = APPS.filter((a) => a.id.startsWith('test-'));

describe('app grid', () => {
  test('the grid fits tiles the way iconGrid.js does: 10 × 5 at 1920×1080', () => {
    // Read from GNOME Shell 50.1 at 1920×1080: the grid box is 1853×774.
    const big = gridLayout(1853, 774);
    expect({ ...big, left: 0, top: 0 }).toEqual({ cols: 10, rows: 5, tile: 112, icon: 64, gapX: 36, gapY: 36, left: 0, top: 0 });
    expect([big.left, big.top]).toEqual([expect.closeTo(204.5, 5), expect.closeTo(35, 5)]);
    // 1280×800: the same rules give 6 × 3.
    const small = gridLayout(1213, 536);
    expect([small.cols, small.rows, small.icon]).toEqual([6, 3, 64]);
    expect([small.left, small.top]).toEqual([expect.closeTo(180.5, 5), expect.closeTo(64, 5)]);
  });

  test('apps in a folder are grouped; tiles sort by name until reordered', () => {
    const viewers = APPS.filter((x) => x.id === 'image-viewer' || x.id === 'document-viewer');
    expect(tiles(viewers, [])).toEqual([{ kind: 'folder', id: 'Utilities', apps: ['document-viewer', 'image-viewer'] }]); // by name
    expect(tiles(test2, [])).toEqual([
      { kind: 'app', id: 'test-window' },
      { kind: 'folder', id: 'Utilities', apps: ['test-utility'] },
    ]);
  });

  test('a saved order wins; unknown ids are ignored', () => {
    expect(tiles(test2, ['Utilities', 'gone', 'test-window']).map((t) => t.id)).toEqual(['Utilities', 'test-window']);
  });

  test('moving a tile', () => {
    expect(moveTile(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveTile(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a']);
  });

  test('pages split the tiles', () => {
    expect(pages([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(pages([], 30)).toEqual([[]]);
  });

  test('bad saved grid order falls back to none', () => {
    expect(loadOrder(null)).toEqual(DEFAULT_ORDER); // the app-picker-layout schema default
    expect(loadOrder(memory({ [ORDER_KEY]: '{bad' }))).toEqual(DEFAULT_ORDER);
    expect(loadOrder(memory({ [ORDER_KEY]: '[1, 2]' }))).toEqual(DEFAULT_ORDER);
    const m = memory();
    expect(saveOrder(m, ['test-window'])).toBe(true);
    expect(loadOrder(m)).toEqual(['test-window']);
  });

  test('the folder keeps a rename; a blank name keeps the old one', () => {
    expect(folderName(null)).toBe('Utilities');
    expect(folderName(memory({ [FOLDER_NAME_KEY]: '  Tools ' }))).toBe('Tools');
    expect(folderName(memory({ [FOLDER_NAME_KEY]: '   ' }))).toBe('Utilities');
  });
});
