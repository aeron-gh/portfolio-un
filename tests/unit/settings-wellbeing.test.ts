import { describe, expect, test } from 'bun:test';
import { step } from '../../src/desktop/apps/settings/time-entry';
import { clampLimit, durationText, schedules } from '../../src/desktop/apps/settings/wellbeing';

describe('Wellbeing', () => {
  test('a length of time in words, one part left out when it is zero', () => {
    expect([480, 60, 75, 61, 1, 30].map(durationText)).toEqual(['8 hours', '1 hour', '1 hour 15 minutes', '1 hour 1 minute', '1 minute', '30 minutes']);
  });
  test('the minutes of a limit go 15 at a time, and past an end start over without the hour', () => {
    const go = (minute: number, by: 1 | -1) => step({ hour: 8, minute }, 'minute', by, true, 15);
    expect([go(0, 1), go(45, 1), go(50, 1), go(0, -1), go(5, -1), go(20, -1)].map((t) => t.minute)).toEqual([15, 0, 0, 45, 45, 5]);
    expect(go(45, 1).hour).toBe(8);
    expect(step({ hour: 8, minute: 59 }, 'minute', 1, true).minute).toBe(0); // the clock still goes by one
    expect(step({ hour: 8, minute: 0 }, 'minute', -1, true).minute).toBe(59);
  });
  test('a limit is at least a minute, also from a damaged save', () => {
    expect([0, 1, 480, 1439, 9999, -5, NaN].map(clampLimit)).toEqual([1, 1, 480, 1439, 1439, 1, 1]);
  });
  test('a schedule of its own gets its place in the list, one from the list does not come twice', () => {
    expect(schedules({ length: 5, every: 30 })).toHaveLength(4);
    expect(schedules({ length: 2, every: 45 }).map((s) => `${s.length}/${s.every}`)).toEqual(['1/20', '2/20', '2/45', '3/30', '5/30']);
  });
});
