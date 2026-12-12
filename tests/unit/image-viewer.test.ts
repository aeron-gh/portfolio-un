import { describe, expect, test } from 'bun:test';
import type { FsNode } from '../../src/desktop/fs/vfs';
import { bestFit, firstSize, imagesIn, percent, sizeText, stamp, turned, zoomBy } from '../../src/desktop/apps/image-viewer/view';

const file = (name: string, mime?: string): FsNode => ({ name, kind: 'file', mime, size: 1, mtime: '2026-01-01T00:00:00Z' });

describe('image viewer', () => {
  test('a folder lists its visible images, numbers in order', () => {
    const nodes = [file('shot10.png', 'image/png'), file('notes.txt', 'text/plain'), file('shot2.png', 'image/png'), file('.hidden.png', 'image/png'), file('a.avif', 'image/avif')];
    expect(imagesIn(nodes)).toEqual(['a.avif', 'shot2.png', 'shot10.png']);
  });

  test('the first window takes a share of the screen and never enlarges', () => {
    expect(firstSize({ w: 100, h: 80 }, { w: 1920, h: 1080 })).toEqual({ w: 100, h: 80 }); // small: 100 %
    expect(firstSize({ w: 3840, h: 2160 }, { w: 1920, h: 1080 })).toEqual({ w: 1214, h: 683 }); // 40 % of the area
    expect(firstSize({ w: 3840, h: 2160 }, { w: 1280, h: 800 })).toEqual({ w: 1207, h: 679 }); // a small screen: 80 %
    expect(firstSize({ w: 400, h: 4000 }, { w: 1920, h: 1080 })).toEqual({ w: 98, h: 975 }); // tall: screen height less 105
  });

  test('zoom steps snap back to best fit near it and stop at 2000 %', () => {
    expect(bestFit({ w: 4000, h: 2000 }, { w: 1000, h: 800 })).toBe(0.25);
    expect(bestFit({ w: 100, h: 100 }, { w: 1000, h: 800 })).toBe(1);
    expect(zoomBy(0.25, 1.5, 0.25)).toBe(0.375);
    expect(zoomBy(0.375, 1 / 1.5, 0.25)).toBeNull();
    expect(zoomBy(18, 1.5, 0.25)).toBe(20);
    expect(turned({ w: 4, h: 3 }, -90)).toEqual({ w: 3, h: 4 });
    expect([percent(1), percent(2 / 3), percent(0.375)]).toEqual(['100 %', '66.67 %', '37.5 %']);
  });

  test('Properties words sizes and dates as Loupe does', () => {
    expect(sizeText({ w: 1920, h: 1080 })).toBe('1920\u202F×\u202F1080'); // narrow no-break spaces
    expect(stamp('2026-12-12T15:06:11')).toBe('12/12/2026 03:06:11 PM');
  });
});
