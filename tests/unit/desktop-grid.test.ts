import { describe, expect, test } from 'bun:test';
import { cellAt, cellIn, cellToXY, gridSize, layout, nearestFree, neighbor } from '../../src/desktop/shell/desktop-grid';
import { iconFor, noAppDialog, typeLabel } from '../../src/desktop/shell/file-icons';

describe('desktop icon grid', () => {
  test('grid size: DING fits 128×114 slots, then shares the area out evenly', () => {
    expect(gridSize(1853, 1048)).toEqual({ cols: 14, rows: 9, cw: 132, ch: 116 }); // 1920×1080 less the dock and top bar
    expect(gridSize(1213, 768)).toEqual({ cols: 9, rows: 6, cw: 134, ch: 128 });
  });

  test('icons fill from the bottom-right corner upwards, then leftwards', () => {
    const l = layout(['home', 'a', 'b'], {}, 3, 2);
    expect(l).toEqual({ home: { col: 0, row: 0 }, a: { col: 0, row: 1 }, b: { col: 1, row: 0 } });
  });

  test('saved positions win; the second icon of a cell goes to the nearest free one', () => {
    const l = layout(['home', 'a', 'b'], { a: { col: 2, row: 1 }, b: { col: 2, row: 1 } }, 3, 2);
    expect(l.a).toEqual({ col: 2, row: 1 });
    expect(l.home).toEqual({ col: 0, row: 0 });
    expect(l.b).toEqual({ col: 2, row: 0 });
  });

  test('saved cells outside the grid are re-placed', () => {
    const l = layout(['home', 'a'], { a: { col: 12, row: 9 } }, 4, 3);
    expect(l.a).toEqual({ col: 0, row: 1 });
  });

  test('cell ↔ pixel position, as measured on Ubuntu (Home at 1789,965 on screen)', () => {
    expect(cellToXY({ col: 0, row: 0 }, 1853, 1048)).toEqual({ x: 1789 - 67, y: 965 - 32 });
    expect(cellToXY({ col: 0, row: 1 }, 1853, 1048)).toEqual({ x: 1722, y: 817 }); // README.md, one row up
    expect(cellAt(1722 + 64, 933 + 56, 1853, 1048)).toEqual({ col: 0, row: 0 });
    expect(cellAt(0, 0, 1853, 1048)).toEqual({ col: 13, row: 8 });
  });

  test('the four icon sizes make the grids measured on Ubuntu', () => {
    expect(['tiny', 'small', 'standard', 'large'].map((s) => { const g = gridSize(1853, 1048, s); return [g.cols, g.rows]; })).toEqual([[23, 11], [18, 10], [14, 9], [13, 7]]);
  });

  test('another start corner fills from there', () => {
    const at = (corner: string) => Object.values(layout(['a', 'b'], {}, 3, 2, corner)).map((c) => [c.col, c.row]);
    expect(at('top-left')).toEqual([[2, 1], [2, 0]]);
    expect(at('top-right')).toEqual([[0, 1], [0, 0]]);
    expect(at('bottom-left')).toEqual([[2, 0], [2, 1]]);
  });

  test('a new icon size keeps the place on the screen, as measured on Ubuntu: one cell from the corner at tiny', () => {
    const tiny = (c: { col: number; row: number }) => cellIn(c, 1853, 1048, 'tiny');
    expect(tiny({ col: 0, row: 0 })).toEqual({ col: 1, row: 1 });
    expect(tiny({ col: 0, row: 1 })).toEqual({ col: 1, row: 2 });
    expect(cellIn({ col: 0, row: 0 }, 1853, 1048, 'large')).toEqual({ col: 0, row: 0 });
    expect(cellIn({ col: 4, row: 3, at: 'tiny' }, 1853, 1048, 'tiny')).toEqual({ col: 4, row: 3 });
  });

  test('nearest free cell: above or below before beside', () => {
    expect(nearestFree({ col: 1, row: 1 }, new Set(['1,1']), 3, 3)).toEqual({ col: 1, row: 0 });
    expect(nearestFree({ col: 0, row: 0 }, new Set(['0,0', '0,1']), 3, 3)).toEqual({ col: 1, row: 0 });
  });
});

describe('file icons', () => {
  const T = '2026-10-07T00:00:00Z';
  test('folders, home, markdown, PDF, images, other', () => {
    expect(iconFor('/home/ubuntu', { name: 'ubuntu', kind: 'dir', size: 0, mtime: T })).toBe('user-home');
    expect(iconFor('/home/ubuntu/Desktop', { name: 'Desktop', kind: 'dir', size: 0, mtime: T })).toBe('user-desktop');
    expect(iconFor('/x/a.md', { name: 'a.md', kind: 'file', mime: 'text/markdown', size: 0, mtime: T })).toBe('text-markdown');
    expect(iconFor('/x/r.pdf', { name: 'r.pdf', kind: 'file', mime: 'application/pdf', size: 0, mtime: T })).toBe('application-pdf');
    expect(iconFor('/x/p.avif', { name: 'p.avif', kind: 'file', mime: 'image/avif', size: 0, mtime: T })).toBe('image-x-generic');
    expect(iconFor('/x/f', { name: 'f', kind: 'dir', size: 0, mtime: T })).toBe('folder');
    expect(typeLabel({ name: 'a.md', kind: 'file', mime: 'text/markdown', size: 0, mtime: T })).toBe('Markdown document');
    expect(typeLabel({ name: 'p.webp', kind: 'file', mime: 'image/webp', size: 0, mtime: T })).toBe('WebP image');
    expect(typeLabel({ name: 'f', kind: 'dir', size: 0, mtime: T })).toBe('Folder');
  });

  test('the no-app dialog uses the Nautilus wording', () => {
    expect(noAppDialog('README.md', { name: 'README.md', kind: 'file', mime: 'text/markdown', size: 0, mtime: T })).toEqual({
      title: 'Could Not Display “README.md”',
      body: 'There is no app installed for “Markdown document” files',
    });
    expect(noAppDialog('blob', { name: 'blob', kind: 'file', mime: 'application/octet-stream', size: 0, mtime: T }).body).toBe('The file is of an unknown type');
  });
  test('arrow keys move to the next icon in that direction', () => {
    // col 0 is the rightmost column, row 0 the bottom row
    const cells = { home: { col: 0, row: 0 }, readme: { col: 0, row: 1 }, notes: { col: 1, row: 1 } };
    expect(neighbor(cells, 'readme', 'ArrowDown')).toBe('home');
    expect(neighbor(cells, 'home', 'ArrowUp')).toBe('readme');
    expect(neighbor(cells, 'readme', 'ArrowLeft')).toBe('notes');
    expect(neighbor(cells, 'notes', 'ArrowRight')).toBe('readme');
    expect(neighbor(cells, 'home', 'ArrowRight')).toBeNull();
  });
});
