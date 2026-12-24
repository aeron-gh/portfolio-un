import { describe, expect, test } from 'bun:test';
import { batteryDetails, days, duration, resolution, scales } from '../../src/desktop/apps/settings/texts';

describe('texts of the Settings pages', () => {
  test('durations', () => {
    expect([1, 7].map(days)).toEqual(['1 day', '7 days']);
    expect([30, 60, 300, 3600, 4800, 7200].map(duration)).toEqual(['30 seconds', '1 minute', '5 minutes', '1 hour', '1 hour 20 minutes', '2 hours']);
  });

  test('the battery row', () => {
    const b = (level: number, charging: boolean, seconds?: number) => batteryDetails({ level, charging }, seconds);
    expect(batteryDetails(null)).toBe('Fully charged');
    expect(b(1, true, 0)).toBe('Fully charged');
    expect(b(1, false)).toBe('Discharging');
    expect(b(0.5, true)).toBe('Charging');
    expect(b(0.5, true, 3900)).toBe('1 hour 5 minutes until fully charged');
    expect(b(0.5, false, 7200)).toBe('2 hours remaining');
    expect(b(0.19, false, 60)).toBe('Caution: 1 minute remaining');
    expect(b(0.5, false, 20)).toBe('Unknown time remaining');
  });

  test('resolutions and scales', () => {
    expect(resolution(1920, 1080)).toBe('1920\u2005×\u20051080 (16∶9)');
    expect(resolution(2880, 1800)).toBe('2880\u2005×\u20051800 (16∶10)');
    expect(resolution(1366, 768)).toBe('1366\u2005×\u2005768 (16∶9)');
    expect(resolution(1000, 700)).toBe('1000\u2005×\u2005700');
    expect(scales(1920, 1080)).toEqual([1, 1.25, 1.5, 1.75, 2, 2.25]);
    expect(scales(1366, 768)).toEqual([1, 1.25, 1.5]);
    expect(scales(400, 800)).toEqual([1]);
  });
});
