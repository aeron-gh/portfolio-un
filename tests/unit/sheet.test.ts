import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { sheet, spring, springTime } from '../../src/desktop/apps/adw/sheet';

describe('the spring of a dialog (adw-spring-animation.c)', () => {
  test('it starts at 0, goes 8% too far and settles at 1', () => {
    const at = Array.from({ length: 1000 }, (_, ms) => spring(ms / 1000, 0.62, 500));
    expect(at[0]).toBe(0);
    expect(Math.max(...at)).toBeCloseTo(1.0835, 4);
    expect(at.indexOf(Math.max(...at))).toBe(179);
    expect(at[999]).toBeCloseTo(1, 4);
  });
  test('without a swing it never goes too far', () => {
    for (let ms = 0; ms < 1000; ms++) expect(spring(ms / 1000, 1, 500)).toBeLessThan(1);
  });
  test('opening waits for the swing to end, closing stops at the first arrival', () => {
    expect(springTime(false, 0.62, 500, 0.01)).toBeCloseTo(332.2, 1);
    expect(springTime(true, 0.62, 500, 0.01)).toBe(126);
    expect(springTime(false, 1, 500, 0.01)).toBeCloseTo(205.9, 1);
    expect(springTime(true, 1, 500, 0.01)).toBe(297);
  });
});

describe('the motion of a dialog', () => {
  let fade = false;
  const had = globalThis.document;
  beforeAll(() => void (globalThis.document = { documentElement: { hasAttribute: () => fade } } as unknown as Document));
  afterAll(() => void (globalThis.document = had));
  const css = (width: number, height: number, direction: 'in' | 'out', options = {}) => {
    const move = sheet({ parentElement: { clientWidth: width, clientHeight: height } } as unknown as Element, options, { direction });
    return (t: number) => move.css!(t, 1 - t);
  };

  test('it grows from 80% and fades in, and the dark layer only fades', () => {
    expect(css(900, 600, 'in')(0)).toBe('opacity: 0; transform: scale(0.8)');
    expect(css(900, 600, 'in', { dim: true })(0)).toBe('opacity: 0');
    expect(css(900, 600, 'out')(1)).toBe('opacity: 1; transform: scale(1)');
  });
  test('in a window at most 450px wide or 360px high it comes from below', () => {
    for (const [w, h] of [[450, 600], [900, 360]]) expect(css(w, h, 'in')(0)).toBe('transform: translateY(100%)');
    expect(css(451, 361, 'in')(0)).toContain('scale');
    expect(css(400, 300, 'in', { floating: true })(0)).toContain('scale'); // an alert
  });
  test('with Reduced Motion it only fades', () => {
    fade = true;
    expect(css(900, 600, 'in')(0)).toBe('opacity: 0');
    expect(css(400, 600, 'in')(0)).toBe('opacity: 0');
    fade = false;
  });
  test('a dialog that is a window of its own does not move', () => {
    expect(sheet({} as Element, { still: true }, { direction: 'in' })).toEqual({ duration: 0 });
  });
});
