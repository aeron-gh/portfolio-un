import { describe, expect, test } from 'bun:test';
import { DAYLIGHT, temperatureAt, tint } from '../../src/desktop/system/night-light';

const at = (hour: number) => temperatureAt(hour, 20, 6, 2700);

describe('Night Light', () => {
  test('is on from 20:00 to 6:00, warming up in the hour before and cooling down in the last one', () => {
    expect(at(12)).toBe(DAYLIGHT);
    expect(at(18.99)).toBe(DAYLIGHT);
    expect(at(19.5)).toBeCloseTo(4600);
    expect(at(20)).toBe(2700);
    expect(at(0)).toBe(2700);
    expect(at(4.9)).toBe(2700);
    expect(at(5.5)).toBeCloseTo(4600);
    expect(at(6)).toBe(DAYLIGHT);
  });

  test('a schedule inside one day, a short one, and one with equal ends', () => {
    expect(temperatureAt(14, 13, 15, 3000)).toBe(3000);
    expect(temperatureAt(16, 13, 15, 3000)).toBe(DAYLIGHT);
    expect(temperatureAt(12.75, 13, 13.5, 3000)).toBeCloseTo(4750); // the fades are as long as the schedule
    expect(temperatureAt(9, 8, 8, 3000)).toBe(3000);
  });

  test("the tints are colord's, as in Settings' gradient", () => {
    expect(tint(1700)).toBe('rgb(255 122 0)');
    expect(tint(4700)).toBe('rgb(255 225 196)');
    expect(tint(2700)).toBe('rgb(255 172 89)');
    expect(tint(DAYLIGHT)).toBe('rgb(255 255 255)');
    expect(tint(9000)).toBe('rgb(255 255 255)');
  });
});
