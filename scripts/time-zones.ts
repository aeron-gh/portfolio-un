// Writes src/desktop/system/zones.txt from the tz database (public domain) of the computer it runs on: bun scripts/time-zones.ts
// One line per country: its code, then each zone of zone.tab with the letters of its winter and summer time.
import { $ } from 'bun';
import { readFileSync } from 'node:fs';

const DIR = '/usr/share/zoneinfo';
const ask = async (zone: string, day: string) => (await $`date -d ${day} ${'+%z %Z'}`.env({ ...process.env, TZ: zone, LC_ALL: 'C' }).text()).trim().split(' ');
const rows = readFileSync(`${DIR}/zone.tab`, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'));
const countries = new Map<string, string[]>();
for (const [country, , zone] of rows) {
  const times = [await ask(zone, '2026-01-15 12:00Z'), await ask(zone, '2026-07-15 12:00Z')].sort(([a], [b]) => Number(a) - Number(b));
  const letters = [...new Set(times.map(([, name]) => name))];
  const names = /^[+-]/.test(letters[0]) ? '' : `=${letters.join('/')}`; // "+04" is told by the offset
  countries.set(country, [...(countries.get(country) ?? []), zone + names]);
}
await Bun.write('src/desktop/system/zones.txt', [...countries].map(([c, zones]) => `${c} ${zones.join(' ')}`).join('\n') + '\n');
