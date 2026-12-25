import { describe, expect, test } from 'bun:test';
import { iconSize, pictureHeight, scrollTo, TILING_SIZES, windowsAt } from '../../src/desktop/shell/switcher-list';
import { appOrder, firstIndex, step, windowOrder } from '../../src/desktop/wm/switcher';
import { createWm, focusWin, minimizeWin, moveToWorkspace, openWin, raiseBehind } from '../../src/desktop/wm/windows';

const size = { w: 400, h: 300, minW: 200, minH: 150 };

describe('switcher order', () => {
  test('Alt+Tab lists this workspace\'s windows, minimised ones too, most recent first', () => {
    const wm = createWm({ x: 67, y: 32, w: 1213, h: 768 });
    const a = openWin(wm, 'test-window', size, 'A');
    const b = openWin(wm, 'test-utility', size, 'B');
    const c = openWin(wm, 'test-window', size, 'C');
    const d = openWin(wm, 'test-window', size, 'D');
    moveToWorkspace(wm, d, 1);
    minimizeWin(wm, b);
    focusWin(wm, a);
    expect(windowOrder(wm).map((w) => w.id)).toEqual([a, c, b]);
  });

  test('Alt+Tab shows an attached dialog as the window it belongs to (altTab.js), once', () => {
    const wm = createWm({ x: 67, y: 32, w: 1213, h: 768 });
    const a = openWin(wm, 'test-window', size, 'A');
    const b = openWin(wm, 'test-window', size, 'B');
    openWin(wm, 'test-window', size, 'Save a File', undefined, { parent: b });
    expect(windowOrder(wm).map((w) => w.id)).toEqual([b, a]);
  });

  test('Super+Tab lists apps from every workspace, most recent first', () => {
    const wm = createWm({ x: 67, y: 32, w: 1213, h: 768 });
    const a = openWin(wm, 'test-window', size, 'A');
    const u = openWin(wm, 'test-utility', size, 'U');
    moveToWorkspace(wm, u, 1);
    focusWin(wm, a);
    expect(appOrder(wm).map(([app]) => app)).toEqual(['test-window', 'test-utility']);
  });

  test('Super+Tab leaves out the apps of other workspaces when told to', () => {
    const wm = createWm({ x: 0, y: 0, w: 1000, h: 800 });
    const a = openWin(wm, 'test-window', { w: 300, h: 200, minW: 100, minH: 100 }, 'A');
    openWin(wm, 'test-utility', { w: 300, h: 200, minW: 100, minH: 100 }, 'B');
    moveToWorkspace(wm, a, 1);
    expect(appOrder(wm)).toHaveLength(2);
    expect(appOrder(wm, true).map(([app]) => app)).toEqual(['test-utility']);
  });

  test('each app of Super+Tab brings its windows, most recent first', () => {
    const wm = createWm({ x: 67, y: 32, w: 1213, h: 768 });
    const a = openWin(wm, 'test-window', size, 'A');
    const u = openWin(wm, 'test-utility', size, 'U');
    const c = openWin(wm, 'test-window', size, 'C');
    expect(appOrder(wm)).toEqual([['test-window', [c, a]], ['test-utility', [u]]]);
  });

  test('minimised windows come last, and so does an app with only minimised ones', () => {
    const wm = createWm({ x: 67, y: 32, w: 1213, h: 768 });
    const a = openWin(wm, 'test-window', size, 'A');
    const b = openWin(wm, 'test-window', size, 'B');
    const u = openWin(wm, 'test-utility', size, 'U');
    minimizeWin(wm, u);
    expect(windowOrder(wm).map((w) => w.id)).toEqual([b, a, u]);
    expect(appOrder(wm).map(([app]) => app)).toEqual(['test-window', 'test-utility']);
  });

  test('an app comes to the front with all its windows on that workspace, in their order', () => {
    const wm = createWm({ x: 67, y: 32, w: 1213, h: 768 });
    const [a, b, c, u] = [openWin(wm, 'test-window', size, 'A'), openWin(wm, 'test-window', size, 'B'), openWin(wm, 'test-window', size, 'C'), openWin(wm, 'test-utility', size, 'U')];
    const dialog = openWin(wm, 'test-window', size, 'Save', undefined, { parent: a });
    focusWin(wm, u);
    moveToWorkspace(wm, b, 1);
    raiseBehind(wm, [c, a, b]);
    focusWin(wm, c);
    const stack = [...wm.wins].sort((x, y) => y.z - x.z).map((w) => w.id);
    expect(stack).toEqual([c, dialog, a, u, b]);
    expect(wm.focused).toBe(c);
  });

  test('the first press picks the previous entry; stepping wraps both ways', () => {
    expect(firstIndex(3)).toBe(1);
    expect(firstIndex(1)).toBe(0);
    expect(step(2, 3, 1)).toBe(0);
    expect(step(0, 3, -1)).toBe(2);
    expect(step(0, 0, 1)).toBe(0);
  });
});

describe('the size and the place of a switcher', () => {
  test('the app icons shrink until all fit on the screen; one app always has 64px', () => {
    expect(iconSize(2, 1920)).toBe(64);
    expect(iconSize(8, 860)).toBe(64); // 8 entries of 94px, 7 gaps, 24px of padding
    expect(iconSize(8, 859)).toBe(48);
    expect(iconSize(30, 1280)).toBe(16);
    expect(iconSize(1, 100)).toBe(64);
    expect(iconSize(2, 288, TILING_SIZES)).toBe(96); // 2 entries of 126px
    expect(iconSize(2, 287, TILING_SIZES)).toBe(64);
    expect(iconSize(30, 927, TILING_SIZES)).toBe(22);
  });

  test('the row scrolls only as far as the selected entry needs', () => {
    expect(scrollTo(0, 304, 140, 500)).toBe(0);
    expect(scrollTo(0, 456, 140, 500)).toBe(96);
    expect(scrollTo(0, 372, 140, 500)).toBe(0); // up to 13px may hide, as the Shell measures the whole list
    expect(scrollTo(300, 152, 140, 500)).toBe(152);
  });

  test('an app\'s windows sit under its entry, but never off the screen', () => {
    expect(windowsAt(960, 1, 1920)).toBe(811); // 298px wide
    expect(windowsAt(100, 2, 1920)).toBe(0);
    expect(windowsAt(1900, 2, 1920)).toBe(1338);
    expect(windowsAt(640, 9, 1280)).toBe(0);
  });

  test('their pictures get lower on a low screen', () => {
    expect(pictureHeight(456)).toBe(256);
    expect(pictureHeight(316)).toBe(250);
  });
});
