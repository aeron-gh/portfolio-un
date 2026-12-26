import { describe, expect, test } from 'bun:test';
import { dayOf, DayUse } from '../../src/desktop/system/day-use';

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).getTime() / 1000;

describe('the use of a day', () => {
  test('a day begins at 3 at night', () => {
    expect(dayOf(at(26, 3))).toBe(at(26, 3));
    expect(dayOf(at(26, 23, 59))).toBe(at(26, 3));
    expect(dayOf(at(27, 2, 59))).toBe(at(26, 3));
    expect(dayOf(at(1, 1))).toBe(new Date(2026, 10, 30, 3).getTime() / 1000);
  });

  test('counts from when somebody is there until 5 minutes after the last touch', () => {
    const use = new DayUse(null, at(26, 9), at(26, 9, 1));
    expect(use.used(at(26, 9, 1))).toBe(60);
    use.touch(at(26, 9, 4));
    expect(use.used(at(26, 9, 9))).toBe(9 * 60);
    expect(use.used(at(26, 11))).toBe(9 * 60);
  });

  test('a pause of more than 5 minutes does not count, a shorter one does', () => {
    const use = new DayUse(null, at(26, 9), at(26, 9));
    use.touch(at(26, 9, 5));
    use.touch(at(26, 9, 9));
    expect(use.used(at(26, 9, 9))).toBe(9 * 60);
    use.touch(at(26, 12));
    expect(use.used(at(26, 12))).toBe(14 * 60);
    expect(use.used(at(26, 12, 2))).toBe(16 * 60);
  });

  test('goes on from what was saved the same day, and from nothing the next', () => {
    const saved = new DayUse(null, at(26, 9), at(26, 9)).saved(at(26, 9, 3));
    expect(saved).toEqual({ day: at(26, 3), used: 180 });
    expect(new DayUse(saved, at(26, 20), at(26, 20)).used(at(26, 20, 1))).toBe(240);
    expect(new DayUse(saved, at(27, 2), at(27, 2)).used(at(27, 2, 1))).toBe(240);
    expect(new DayUse(saved, at(27, 9), at(27, 9)).used(at(27, 9, 1))).toBe(60);
  });

  test('at 3 at night it starts from nothing, also for somebody who stays up', () => {
    const use = new DayUse(null, at(27, 2, 50), at(27, 2, 57));
    expect(use.used(at(27, 2, 59))).toBe(9 * 60);
    use.touch(at(27, 2, 59));
    expect(use.used(at(27, 3, 2))).toBe(120);
    expect(use.saved(at(27, 3, 2)).day).toBe(at(27, 3));
    expect(new DayUse(null, at(27, 1), at(27, 4)).used(at(27, 4))).toBe(3600); // a page opened the day before
  });
});
