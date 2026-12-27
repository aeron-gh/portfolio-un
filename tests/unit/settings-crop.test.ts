import { describe, expect, test } from 'bun:test';
import { drag, firstCrop, fit, onScreen, zoneAt } from '../../src/desktop/apps/settings/crop';

const pic = { w: 1000, h: 500 };
const crop = { x: 300, y: 100, size: 201 }; // from 300 to 500, and from 100 to 300
const at = (zone: Parameters<typeof drag>[1], x: number, y: number) => drag(crop, zone, pic, 0.5, { x, y }, { x: 0, y: 0 });

describe('cutting a square out of a picture', () => {
  test('the picture fits the window, and the square starts at 80% of its shorter side', () => {
    expect(fit(pic, { w: 400, h: 253 })).toEqual({ scale: 0.4, x: 0, y: 26, w: 400, h: 200 });
    expect(firstCrop(pic, { w: 400, h: 253 })).toEqual({ x: 300, y: 50, size: 400 });
    expect(firstCrop({ w: 50, h: 50 }, { w: 50, h: 50 })).toEqual({ x: 1, y: 1, size: 48 }); // never under 48px
  });

  test('on the screen it stands on whole pixels, each side cut off by itself', () => {
    expect(onScreen({ x: 10, y: 11, size: 21 }, { scale: 0.5, x: 3, y: 0 })).toEqual({ x: 5, y: 5, w: 10, h: 11 });
  });

  test('a corner or a side is within 12px of its line', () => {
    const square = { x: 100, y: 100, w: 100, h: 100 };
    const zones = [[88, 88], [150, 112], [212, 100], [100, 150], [150, 150], [212, 150], [100, 212], [150, 200], [200, 200], [87, 150], [150, 213]];
    expect(zones.map(([x, y]) => zoneAt(square, x, y))).toEqual(['nw', 'n', 'ne', 'w', 'move', 'e', 'sw', 's', 'se', '', '']);
  });

  test('inside, the square moves and stops at the edges of the picture', () => {
    const move = (x: number, y: number) => drag(crop, 'move', pic, 0.5, { x: 0, y: 0 }, { x, y });
    expect(move(-50, 20)).toEqual({ x: 250, y: 120, size: 201 });
    expect(move(-900, 900)).toEqual({ x: 0, y: 299, size: 201 });
  });

  test('a corner keeps the one across from it, a side keeps the middle', () => {
    expect(at('se', 400, 340)).toEqual({ x: 300, y: 100, size: 241 }); // the further of the two counts
    expect(at('nw', 280, 90)).toEqual({ x: 280, y: 80, size: 221 });
    expect(at('e', 540, 0)).toEqual({ x: 300, y: 80, size: 241 });
    expect(at('n', 0, 60)).toEqual({ x: 280, y: 60, size: 241 });
  });

  test('it grows to the nearer edge, and shrinks to 48px on the screen', () => {
    expect(at('se', 990, 990)).toEqual({ x: 300, y: 100, size: 400 });
    expect(at('w', 0, 0)).toEqual({ x: 100, y: 0, size: 401 });
    expect(at('ne', 310, 295)).toEqual({ x: 300, y: 204, size: 97 });
  });
});
