import { expect, test } from 'bun:test';
import { COMMON, dateOrder, examples, languageName, localeOf, LOCALES, matchesLocale, ownFormats } from '../../src/desktop/apps/settings/locales';

// strftime's %x, %X and %c for this moment in glibc 2.43, zone UTC
const at = new Date(2026, 11, 24, 9, 54, 36);
const REAL: Record<string, [string, string, string]> = {
  AG: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36 UTC'], AU: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36'], BW: ['24/12/2026', '09:54:36', 'Thu 24 Dec 2026 09:54:36'],
  CA: ['2026-12-24', '09:54:36 AM', 'Thu 24 Dec 2026 09:54:36 AM'], DK: ['2026-12-24', '09:54:36', '2026-12-24T09:54:36 UTC'], GB: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36 UTC'],
  HK: ['Thursday, December 24, 2026', '09:54:36 AM UTC', 'Thursday, December 24, 2026 AM09:54:36'], IE: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36'], IL: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36'],
  IN: ['24/12/26', '09:54:36 AM UTC', 'Thursday 24 December 2026 09:54:36 AM'], NG: ['24/12/2026', '09:54:36', 'Thu 24 Dec 2026 09:54:36'], NZ: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36'],
  PH: ['Thursday, 24 December, 2026', '09:54:36 AM UTC', 'Thursday, 24 December, 2026 09:54:36 AM'], SC: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36 UTC'], SG: ['24/12/2026', '09:54:36', 'Thu 24 Dec 2026 09:54:36 AM'],
  US: ['12/24/2026', '09:54:36 AM', 'Thu 24 Dec 2026 09:54:36 AM UTC'], ZA: ['24/12/2026', '09:54:36', 'Thu 24 Dec 2026 09:54:36'], ZM: ['24/12/26', '09:54:36', 'Thu 24 Dec 2026 09:54:36 UTC'],
  ZW: ['24/12/2026', '09:54:36', 'Thu 24 Dec 2026 09:54:36'],
};

test('every country writes dates and times as glibc does', () => {
  expect(LOCALES.map((l) => l.id.slice(3)).sort()).toEqual(Object.keys(REAL));
  for (const l of LOCALES) expect([l.id, ...examples(l, at, 'UTC').slice(0, 3).map(([, text]) => text)]).toEqual([l.id, ...REAL[l.id.slice(3)]]);
});
test('the afternoon in twelve hours', () => {
  expect(examples(localeOf('en_US'), new Date(2026, 0, 5, 0, 5, 9), 'IST')[2][1]).toBe('Mon 05 Jan 2026 12:05:09 AM IST');
  expect(examples(localeOf('en_US'), new Date(2026, 0, 5, 15, 5, 9), 'IST')[1][1]).toBe('03:05:09 PM');
});
test('numbers, measures and paper', () => {
  const rest = (id: string) => examples(localeOf(id), at, 'UTC').slice(3).map(([, text]) => text);
  expect(rest('en_US')).toEqual(['123,456,789.00', 'US Customary', 'US Letter']);
  expect(rest('en_IN')).toEqual(['12,34,56,789.00', 'Metric', 'A4']);
  expect(rest('en_DK')).toEqual(['123.456.789,00', 'Metric', 'A4']);
});
test('the lists are sorted by country, four are common', () => {
  expect(LOCALES.slice(0, 3).map((l) => l.country)).toEqual(['Antigua and Barbuda', 'Australia', 'Botswana']);
  expect(LOCALES.at(-1)!.country).toBe('Zimbabwe');
  expect(COMMON.map(languageName)).toEqual(['English (Australia)', 'English (Canada)', 'English (United Kingdom)', 'English (United States)']);
});
test('a search takes each word anywhere in the country', () => {
  const found = (q: string) => LOCALES.filter((l) => matchesLocale(l, q)).map((l) => l.country);
  expect(found('ind')).toEqual(['India']);
  expect(found('king UNI')).toEqual(['United Kingdom']);
  expect(found('english')).toHaveLength(19);
  expect(found('english india')).toEqual([]); // the real one looks at one name at a time
});
test("without a choice, the visitor's own country", () => {
  expect(['en-IN', 'en-GB', 'hi-IN', 'de-DE', 'en', 'zh-Hans-SG'].map(ownFormats)).toEqual(['en_IN', 'en_GB', 'en_IN', 'en_US', 'en_US', 'en_SG']);
});
test("the parts of a date in the country's order", () => {
  expect(['en_US', 'en_HK', 'en_IN', 'en_GB', 'en_CA', 'en_DK'].map((id) => dateOrder(localeOf(id)).join(' '))).toEqual([
    'month day year', 'month day year', 'day month year', 'day month year', 'year month day', 'year month day',
  ]);
});
