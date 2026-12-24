// Time zones as the Date & Time settings and `date` name them. Pure (unit-tested).
import { zoneOffset } from './clock';
import table from './zones.txt?raw';

export type Zone = { id: string; country: string; letters: string[] };

/** iso-codes' names of countries, where the browser's own differ. */
const NAMES: Record<string, string> = {
  AG: 'Antigua and Barbuda', BA: 'Bosnia and Herzegovina', BL: 'Saint Barthélemy', BN: 'Brunei Darussalam', BQ: 'Bonaire, Sint Eustatius and Saba',
  CD: 'Congo, The Democratic Republic of the', CG: 'Congo', CI: "Côte d'Ivoire", CV: 'Cabo Verde', FK: 'Falkland Islands (Malvinas)',
  FM: 'Micronesia, Federated States of', GS: 'South Georgia and the South Sandwich Islands', HK: 'Hong Kong', HM: 'Heard Island and McDonald Islands',
  KN: 'Saint Kitts and Nevis', LC: 'Saint Lucia', MF: 'Saint Martin (French part)', MM: 'Myanmar', MO: 'Macao', PM: 'Saint Pierre and Miquelon',
  PN: 'Pitcairn', PS: 'Palestine, State of', RU: 'Russian Federation', SH: 'Saint Helena, Ascension and Tristan da Cunha', SJ: 'Svalbard and Jan Mayen',
  ST: 'Sao Tome and Principe', SX: 'Sint Maarten (Dutch part)', TC: 'Turks and Caicos Islands', TT: 'Trinidad and Tobago',
  UM: 'United States Minor Outlying Islands', VA: 'Holy See (Vatican City State)', VC: 'Saint Vincent and the Grenadines', VG: 'Virgin Islands, British',
  VI: 'Virgin Islands, U.S.', WF: 'Wallis and Futuna',
};
const regions = new Intl.DisplayNames('en', { type: 'region' });
export const countryName = (code: string): string => NAMES[code] ?? regions.of(code)!;

export const ZONES: Zone[] = table.trim().split('\n').flatMap((line) => {
  const [code, ...zones] = line.split(' ');
  return zones.map((zone) => {
    const [id, letters] = zone.split('=');
    return { id, country: countryName(code), letters: letters?.split('/') ?? [] };
  });
});

/** The city: the last part of the zone's name. */
export const cityOf = (id: string): string => id.slice(id.lastIndexOf('/') + 1).replace(/_/g, ' ');

/** Chromium calls these zones by their old names. */
const RENAMED: Record<string, string> = {
  'Africa/Asmera': 'Africa/Asmara', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'America/Catamarca': 'America/Argentina/Catamarca',
  'America/Coral_Harbour': 'America/Atikokan', 'America/Cordoba': 'America/Argentina/Cordoba', 'America/Godthab': 'America/Nuuk',
  'America/Indianapolis': 'America/Indiana/Indianapolis', 'America/Jujuy': 'America/Argentina/Jujuy', 'America/Louisville': 'America/Kentucky/Louisville',
  'America/Mendoza': 'America/Argentina/Mendoza', 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Atlantic/Faeroe': 'Atlantic/Faroe', 'Europe/Kiev': 'Europe/Kyiv', 'Pacific/Enderbury': 'Pacific/Kanton',
  'Pacific/Ponape': 'Pacific/Pohnpei', 'Pacific/Truk': 'Pacific/Chuuk',
};
export const findZone = (id: string): Zone | undefined => ZONES.find((z) => z.id === (RENAMED[id] ?? id));

/** The letters tzdata prints for a zone at a moment: IST, CET or CEST, and "+04" where it has none. */
export function zoneLetters(id: string, at: number): string {
  const { letters } = findZone(id) ?? { letters: id === 'UTC' ? ['UTC'] : [] };
  const now = zoneOffset(id, at);
  if (letters.length) {
    const year = new Date(at).getUTCFullYear();
    const winter = Math.min(zoneOffset(id, Date.UTC(year, 0, 15)), zoneOffset(id, Date.UTC(year, 6, 15)));
    return letters[now > winter ? letters.length - 1 : 0];
  }
  const minutes = Math.abs(now) / 60_000;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now < 0 ? '-' : '+'}${two(Math.floor(minutes / 60))}${minutes % 60 ? two(minutes % 60) : ''}`;
}

/** cc-tz-item.c: "UTC+0530", and "UTC" alone without a difference. */
export function offsetText(id: string, at: number): string {
  const now = zoneOffset(id, at) / 60_000;
  const two = (n: number) => String(n).padStart(2, '0');
  return now ? `UTC${now < 0 ? '-' : '+'}${two(Math.floor(Math.abs(now) / 60))}${two(Math.abs(now) % 60)}` : 'UTC';
}

/** match_tz_item: each word stands in the city, the zone's name or the country. */
export function matchesZone(z: Zone, query: string): boolean {
  const texts = [z.id.replace(/_/g, ' '), z.country].map((t) => t.toLowerCase());
  return query.toLowerCase().split(' ').every((word) => texts.some((t) => t.includes(word)));
}
