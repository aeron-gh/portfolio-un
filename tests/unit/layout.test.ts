import { describe, expect, test } from 'bun:test';
import { TOP_BAR, dockWidth, workArea, type DockPlace } from '../../src/desktop/shell/layout';

const place = (over: Partial<DockPlace> = {}): DockPlace => ({ dockSide: 'left', dockSize: 48, dockPanel: true, dockAutohide: false, ...over });

describe('shell layout', () => {
  test('the work area sits right of the dock and below the top bar', () => {
    expect(TOP_BAR).toBe(32);
    expect(workArea(1280, 800, place())).toEqual({ x: 67, y: 32, w: 1213, h: 768 });
  });

  test('a tiny window never gives a negative area', () => {
    expect(workArea(40, 20, place())).toEqual({ x: 67, y: 32, w: 0, h: 0 });
  });

  test('the dock is 19px wider than its icons, and 23px as a box (measured at 16, 32, 48 and 64)', () => {
    expect([16, 32, 48, 64].map((dockSize) => dockWidth(place({ dockSize })))).toEqual([35, 51, 67, 83]);
    expect(dockWidth(place({ dockPanel: false }))).toBe(71);
  });

  test('a dock on the right or at the bottom takes its room there', () => {
    expect(workArea(1920, 1080, place({ dockSide: 'right' }))).toEqual({ x: 0, y: 32, w: 1853, h: 1048 });
    expect(workArea(1920, 1080, place({ dockSide: 'bottom' }))).toEqual({ x: 0, y: 32, w: 1920, h: 981 });
  });

  test('a dock that hides takes no room', () => {
    expect(workArea(1920, 1080, place({ dockAutohide: true }))).toEqual({ x: 0, y: 32, w: 1920, h: 1048 });
  });
});
