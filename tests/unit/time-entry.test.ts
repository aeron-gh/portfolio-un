import { describe, expect, test } from 'bun:test';
import { realHour, shownHour, step, typeDigit } from '../../src/desktop/apps/settings/time-entry';

const t = (hour: number, minute: number) => ({ hour, minute });

describe('the big digits (cc-timelike-entry.c)', () => {
  test.each([
    ['a digit replaces the one after the cursor', t(9, 45), 0, 1, true, t(19, 45)],
    ['an hour too big becomes the last one', t(9, 45), 0, 2, true, t(23, 45)],
    ['on a 12-hour clock the last one is 12', t(9, 45), 0, 1, false, t(12, 45)],
    ['and the first is 1', t(10, 45), 0, 0, false, t(1, 45)],
    ['minutes stop at 59', t(9, 45), 3, 9, true, t(9, 59)],
    ['the last place', t(9, 45), 4, 0, true, t(9, 40)],
    ['nothing on the sign between', t(9, 45), 2, 7, true, t(9, 45)],
  ])('%s', (_, from, place, digit, h24, to) => expect(typeDigit(from, place, digit, h24)).toEqual(to));

  test('each part goes round by itself', () => {
    expect(step(t(23, 59), 'minute', 1, true)).toEqual(t(23, 0));
    expect(step(t(23, 59), 'hour', 1, true)).toEqual(t(0, 59));
    expect(step(t(0, 0), 'hour', -1, true)).toEqual(t(23, 0));
    expect(step(t(12, 0), 'hour', 1, false)).toEqual(t(1, 0));
    expect(step(t(1, 0), 'hour', -1, false)).toEqual(t(12, 0));
  });
  test('every hour comes back from its 12-hour form', () => {
    for (let h = 0; h < 24; h++) for (const h24 of [true, false]) expect(realHour(shownHour(h, h24), h24, h >= 12)).toBe(h);
  });
});
