import { describe, expect, test } from 'bun:test';
import { freeTile, halfOf, windowsToTile } from '../../src/desktop/wm/free-space';
import { EDGE, edgeSnap, snapFor, snapRect } from '../../src/desktop/wm/tiling';
import { createWm, minimizeWin, moveToWorkspace, openWin, tileRect, type Tile } from '../../src/desktop/wm/windows';

const AREA = { x: 67, y: 32, w: 1213, h: 768 };
const MID = { x: 400, y: 300, w: 600, h: 400 };
const ATTOP = { ...MID, y: AREA.y };

describe('edge snapping (Tiling Assistant)', () => {
  test('the four edges', () => {
    expect(snapFor(640, AREA.y + EDGE, MID, AREA)).toBe('maximize');
    expect(snapFor(640, AREA.y + AREA.h - EDGE, MID, AREA)).toBe('bottom');
    expect(snapFor(AREA.x + EDGE, 400, MID, AREA)).toBe('left');
    expect(snapFor(AREA.x + AREA.w - EDGE, 400, MID, AREA)).toBe('right');
    expect(snapFor(640, 400, MID, AREA)).toBeNull();
  });

  test('the pointer over the dock or the top bar still counts as the edge', () => {
    expect(snapFor(5, 400, MID, AREA)).toBe('left');
    expect(snapFor(640, 3, MID, AREA)).toBe('maximize');
  });

  test('corners tile to quarters', () => {
    expect(snapFor(AREA.x, AREA.y, MID, AREA)).toBe('tl');
    expect(snapFor(AREA.x + AREA.w, AREA.y, MID, AREA)).toBe('tr');
    expect(snapFor(AREA.x, AREA.y + AREA.h, MID, AREA)).toBe('bl');
    expect(snapFor(AREA.x + AREA.w, AREA.y + AREA.h, MID, AREA)).toBe('br');
  });

  test('a window already touching the top makes a side edge mean the top quarter', () => {
    expect(snapFor(AREA.x + 2, 400, ATTOP, AREA)).toBe('tl');
    expect(snapFor(AREA.x + AREA.w - 2, 400, ATTOP, AREA)).toBe('tr');
  });

  test('preview rectangles', () => {
    expect(snapRect('maximize', AREA)).toEqual(AREA);
    expect(snapRect('left', AREA)).toEqual(tileRect(AREA, 'left'));
    expect(snapRect(null, AREA)).toBeNull();
  });
});

describe('without the extension (Mutter)', () => {
  const at = (x: number, y: number) => edgeSnap(x, y, MID, AREA);
  test('halves within 48px of the sides, full size at the top bar, nothing at the bottom', () => {
    expect([at(67 + 47, 400), at(67 + 48, 400)]).toEqual(['left', null]);
    expect([at(1280 - 48, 400), at(1280 - 49, 400)]).toEqual(['right', null]);
    expect([at(600, 32), at(600, 33), at(600, 799)]).toEqual(['maximize', null, null]);
  });
  test('a corner is a side, not a quarter', () => {
    expect([at(67, 32), at(1279, 799)]).toEqual(['left', 'right']);
  });
});

describe('the tiling list', () => {
  const size = { w: 400, h: 300, minW: 200, minH: 150 };

  test('the free space is a half or a quarter, or nothing when it is not one rectangle', () => {
    expect(freeTile(['left'])).toBe('right');
    expect(freeTile(['top'])).toBe('bottom');
    expect(freeTile(['tl', 'tr'])).toBe('bottom');
    expect(freeTile(['left', 'tr'])).toBe('br');
    expect(freeTile(['tl'])).toBeNull();
    expect(freeTile(['tl', 'br'])).toBeNull();
    expect(freeTile(['left', 'right'])).toBeNull();
  });

  test('Shift and Alt take the first and the second half of it, cut across its long side', () => {
    const half = (tile: Tile, second: boolean, area = AREA) => halfOf(tile, tileRect(area, tile), second);
    expect([half('right', false), half('right', true)]).toEqual(['tr', 'br']);
    expect([half('bottom', false), half('bottom', true)]).toEqual(['bl', 'br']);
    expect(half('br', true)).toBe('br'); // no smaller tile
    expect(half('left', false, { x: 0, y: 32, w: 5120, h: 1408 })).toBe('left');
  });

  test('offers the other windows by app, the last used first and the minimised ones last', () => {
    const wm = createWm({ ...AREA });
    const [a, b, c, d, e] = (['test-window', 'test-utility', 'test-window', 'files', 'test-window'] as const).map((app) => openWin(wm, app, size, app));
    openWin(wm, 'test-window', size, 'Save a File', undefined, { parent: c });
    openWin(wm, 'test-window', size, 'An alert', undefined, { alert: true });
    minimizeWin(wm, d);
    minimizeWin(wm, e);
    expect(windowsToTile(wm, [a])).toEqual([['test-window', [c, e]], ['test-utility', [b]], ['files', [d]]]);
    moveToWorkspace(wm, b, 1);
    expect(windowsToTile(wm, [a]).map(([app]) => app)).toEqual(['test-window', 'files']);
  });
});
