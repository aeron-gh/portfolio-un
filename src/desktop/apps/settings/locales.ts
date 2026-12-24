// The languages of a fresh English Ubuntu, and how glibc 2.43 writes dates and numbers in each. Pure.
type Locale = { id: string; country: string; /** %x, %X and %c. */ date: string; time: string; both: string };

const T24 = '%H:%M:%S';
const T12 = '%I:%M:%S %p';
/** Country, then its formats when they are not "24/12/26", "09:54:36" and "Thu 24 Dec 2026 09:54:36". */
const TABLE: Record<string, [string, date?: string, time?: string, both?: string]> = {
  AG: ['Antigua and Barbuda', , , `%a %d %b %Y ${T24} %Z`],
  AU: ['Australia'],
  BW: ['Botswana', '%d/%m/%Y'],
  CA: ['Canada', '%Y-%m-%d', T12, `%a %d %b %Y ${T12}`],
  DK: ['Denmark', '%Y-%m-%d', T24, `%Y-%m-%dT${T24} %Z`],
  GB: ['United Kingdom', , , `%a %d %b %Y ${T24} %Z`],
  HK: ['Hong Kong', '%A, %B %d, %Y', `${T12} %Z`, '%A, %B %d, %Y %p%I:%M:%S'],
  IE: ['Ireland'],
  IL: ['Israel'],
  IN: ['India', , `${T12} %Z`, `%A %d %B %Y ${T12}`],
  NG: ['Nigeria', '%d/%m/%Y'],
  NZ: ['New Zealand'],
  PH: ['Philippines', '%A, %d %B, %Y', `${T12} %Z`, `%A, %d %B, %Y ${T12}`],
  SC: ['Seychelles', , , `%a %d %b %Y ${T24} %Z`],
  SG: ['Singapore', '%d/%m/%Y', T24, `%a %d %b %Y ${T12}`],
  US: ['United States', '%m/%d/%Y', T12, `%a %d %b %Y ${T12} %Z`],
  ZA: ['South Africa', '%d/%m/%Y'],
  ZM: ['Zambia', , , `%a %d %b %Y ${T24} %Z`],
  ZW: ['Zimbabwe', '%d/%m/%Y'],
};
export const LOCALES: Locale[] = Object.entries(TABLE)
  .map(([code, [country, date = '%d/%m/%y', time = T24, both = `%a %d %b %Y ${T24}`]]) => ({ id: `en_${code}`, country, date, time, both }))
  .sort((a, b) => (a.country < b.country ? -1 : 1));
/** The ones with a translation of their own in Ubuntu's English language pack (language-options). */
export const COMMON = ['en_AU', 'en_CA', 'en_GB', 'en_US'];

export const localeOf = (id: string): Locale => LOCALES.find((l) => l.id === id) ?? LOCALES.find((l) => l.id === 'en_US')!;
export const languageName = (id: string): string => `English (${localeOf(id).country})`;
/** The formats of someone who has not chosen any: their browser's country, when Ubuntu has it in English. */
export const ownFormats = (language: string): string => localeOf(`en_${/-([A-Z]{2})$/.exec(language)?.[1]}`).id;

/** date_endian_get_default: the parts of a date in the country's order. */
export const dateOrder = (l: Locale): ('year' | 'month' | 'day')[] =>
  (['year', 'month', 'day'] as const).toSorted((a, b) => l.date.search(PARTS[a]) - l.date.search(PARTS[b]));
const PARTS = { year: /%y/i, month: /%[mB]/, day: /%d/ };

/** match_all over the words of a search, on the names without accents or capitals. */
export function matchesLocale(l: Locale, query: string): boolean {
  const words = query.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim().split(/\s+/);
  return ['english', l.country.toLowerCase()].some((name) => words.every((w) => name.includes(w)));
}

/** The examples beside the list: cc-format-preview.c. `zone` is what %Z prints. */
export function examples(l: Locale, now: Date, zone: string): [string, string][] {
  const part = (o: Intl.DateTimeFormatOptions) => now.toLocaleDateString('en-US', o);
  const two = (n: number) => String(n).padStart(2, '0');
  const codes: Record<string, string> = {
    a: part({ weekday: 'short' }), A: part({ weekday: 'long' }), b: part({ month: 'short' }), B: part({ month: 'long' }), d: two(now.getDate()), m: two(now.getMonth() + 1), y: two(now.getFullYear() % 100),
    Y: String(now.getFullYear()), H: two(now.getHours()), I: two(now.getHours() % 12 || 12), M: two(now.getMinutes()), S: two(now.getSeconds()), p: now.getHours() < 12 ? 'AM' : 'PM', Z: zone,
  };
  const fill = (format: string) => format.replace(/%(\w)/g, (_, c: string) => codes[c]);
  return [
    ['Dates', fill(l.date)],
    ['Times', fill(l.time)],
    ['Dates & Times', fill(l.both)],
    ['Numbers', l.id === 'en_IN' ? '12,34,56,789.00' : l.id === 'en_DK' ? '123.456.789,00' : '123,456,789.00'],
    ['Measurement', l.id === 'en_US' ? 'US Customary' : 'Metric'],
    ['Paper', PAPER.has(l.id) ? 'US Letter' : 'A4'],
  ];
}
const PAPER = new Set(['en_US', 'en_CA', 'en_PH']);
