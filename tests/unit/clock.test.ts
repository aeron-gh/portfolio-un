import { describe, expect, test } from 'bun:test';
import { formatClock, inZone, isZone, zoneOffset } from '../../src/desktop/system/clock';
import { weekNumber } from '../../src/desktop/system/calendar';
import { loadSettings, SETTINGS_KEY } from '../../src/desktop/system/settings';
import { cityOf, findZone, matchesZone, offsetText, ZONES, zoneLetters } from '../../src/desktop/system/zones';

const EN = '\u2002';
const t = new Date(2026, 11, 4, 9, 5, 7);

describe('the top bar clock (gnome-wall-clock.c, gnome_wall_clock_string_for_datetime)', () => {
  const bar = (clock24: boolean, show = {}) => formatClock(t, clock24, 'en-US', show).bar;
  test.each([
    [{}, `Dec 4${EN}09:05`, `Dec 4${EN} 9:05 AM`],
    [{ seconds: true }, `Dec 4${EN}09:05:07`, `Dec 4${EN} 9:05:07 AM`],
    [{ weekday: true }, `Fri Dec 4${EN}09:05`, `Fri Dec 4${EN} 9:05 AM`],
    [{ weekday: true, date: false }, 'Fri 09:05', 'Fri  9:05 AM'],
    [{ date: false }, '09:05', ' 9:05 AM'],
    [{ weekday: true, seconds: true }, `Fri Dec 4${EN}09:05:07`, `Fri Dec 4${EN} 9:05:07 AM`],
  ])('%p', (show, h24, h12) => {
    expect(bar(true, show)).toBe(h24);
    expect(bar(false, show).replace(/\u202f/g, ' ')).toBe(h12);
  });
});

describe('time zones', () => {
  const winter = Date.UTC(2026, 0, 15, 12);
  const summer = Date.UTC(2026, 6, 15, 12);
  test('a moment moved to a zone tells its time with the plain getters', () => {
    const at = inZone(winter, 'Asia/Kolkata');
    expect([at.getHours(), at.getMinutes()]).toEqual([17, 30]);
    expect(inZone(summer, 'America/New_York').getHours()).toBe(8);
    expect(inZone(winter, null).getTime()).toBe(winter);
  });
  test('the difference from UTC, also without one and below zero', () => {
    expect(zoneOffset('UTC', winter)).toBe(0);
    expect(zoneOffset('America/St_Johns', winter)).toBe(-3.5 * 3_600_000);
  });
  test.each([
    ['Asia/Kolkata', 'IST', 'IST', 'UTC+0530'],
    ['Asia/Calcutta', 'IST', 'IST', 'UTC+0530'], // the browser's old name for it
    ['Europe/Berlin', 'CET', 'CEST', 'UTC+0100'],
    ['Australia/Sydney', 'AEDT', 'AEST', 'UTC+1100'], // summer is in January there
    ['Asia/Dubai', '+04', '+04', 'UTC+0400'],
    ['Asia/Kathmandu', '+0545', '+0545', 'UTC+0545'],
    ['UTC', 'UTC', 'UTC', 'UTC'],
  ])('%s is %s in January and %s in July', (id, january, july, offset) => {
    expect([zoneLetters(id, winter), zoneLetters(id, summer), offsetText(id, winter)]).toEqual([january, july, offset]);
  });
  test('the list has every zone of the browser, with its city and country', () => {
    expect(ZONES.length).toBeGreaterThan(400);
    expect(ZONES.every((z) => isZone(z.id) && z.country)).toBe(true);
    const old = ['Africa/Asmera', 'America/Coral_Harbour', 'Europe/Kiev', 'Pacific/Truk']; // as Chromium lists them
    expect(old.map((id) => findZone(id)?.id)).toEqual(['Africa/Asmara', 'America/Atikokan', 'Europe/Kyiv', 'Pacific/Chuuk']);
    expect(cityOf('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
  });
  test('a search finds a zone when each word stands in its name or its country', () => {
    const found = (q: string) => ZONES.filter((z) => matchesZone(z, q)).map((z) => z.id);
    expect(found('as kol')).toContain('Asia/Kolkata'); // cc-tz-dialog.c's own example
    expect(found('as kol')).not.toContain('Asia/Karachi');
    expect(found('INDIA kol')).toEqual(['Asia/Kolkata']);
    expect(found('new york')).toEqual(['America/New_York']);
    expect(found('zzz')).toEqual([]);
  });
});

test('a damaged save has no time zone, and keeps the date in the top bar', () => {
  const load = (saved: object) => loadSettings({ getItem: (k: string) => (k === SETTINGS_KEY ? JSON.stringify(saved) : null), setItem: () => {} });
  expect(load({ timeZone: 'Mars/Base', timeShift: 1e20, clockDate: 'x' })).toMatchObject({ timeZone: null, timeShift: 0, clockDate: true });
  expect(load({ timeZone: 'Asia/Tokyo', timeShift: -5, clockDate: false })).toMatchObject({ timeZone: 'Asia/Tokyo', timeShift: -5, clockDate: false });
});

test.each([[2026, 0, 1, 1], [2026, 11, 28, 53], [2027, 0, 3, 53], [2027, 0, 4, 1], [2025, 11, 29, 1], [2026, 6, 15, 29]])('%i-%i-%i is in ISO week %i', (y, m, d, week) => {
  expect(weekNumber(new Date(y, m, d))).toBe(week);
});
