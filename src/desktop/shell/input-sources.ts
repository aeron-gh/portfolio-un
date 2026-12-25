// The names and the order of the keyboard layouts to switch between (status/keyboard.js, InputSourceManager).
import { SHORT_NAMES } from '../apps/settings/short-names';

const shortName = (id: string) => SHORT_NAMES.get(id) ?? SHORT_NAMES.get(id.split('+')[0]) ?? id;

/** Layouts with the same short name get a small number each: en₁, en₂. */
export function shortNames(ids: string[]): string[] {
  const names = ids.map(shortName);
  return names.map((name, i) => {
    const before = names.slice(0, i).filter((n) => n === name).length;
    return names.lastIndexOf(name) === i && !before ? name : name + String.fromCharCode(0x2081 + before);
  });
}

/** The last used one first, which is the one in use, then those never used in their own order. */
export function byLastUse(ids: string[], used: string[]): string[] {
  return [...new Set([...used.filter((id) => ids.includes(id)), ...ids])];
}
