// The shortcuts in Settings: cc-keyboard-manager.c, cc-keyboard-item.c and keyboard-shortcuts.c.
import { TILED, type Keys } from '../../system/shortcuts';
import { SECTIONS } from './keybinding-list';

/** In no list: the partners that go backwards, the numbered apps, the workspaces above and below. */
const HIDDEN = /^(?!switch-input-source).*-backward$|application-\d$|^(move|switch)-to-workspace-(up|down)$/;
const items = SECTIONS.flatMap((s) => s.items);
const START = new Map(items.map(([id, , ...keys]) => [id, keys]));
const TITLES = new Map(items.map(([id, title]) => [id, title]));

export type Shortcut = { id: string; title: string; key?: string; changed: boolean };

const split = (keys: string) => keys.split(',').filter(Boolean);
const customOf = (s: Keys, id: string) => s.customKeys.find((c) => c.id === id);
export const titleOf = (s: Keys, id: string) => customOf(s, id)?.name ?? TITLES.get(id)!;

export function keysOf(s: Keys, id: string): string[] {
  const set = customOf(s, id)?.key ?? s.keys[id] ?? (s.tiling && TILED.includes(id) ? '' : null);
  return set === null ? (START.get(id) ?? []) : split(set);
}
/** A custom shortcut has no start key, so it never counts as changed. */
const isChanged = (s: Keys, id: string) => !customOf(s, id) && keysOf(s, id).join() !== START.get(id)!.join();

/** The lists, by title. Only the first key shows. */
export const sections = (s: Keys): { title: string; items: Shortcut[] }[] =>
  SECTIONS.map(({ title, items }) => ({
    title,
    items: items
      .filter(([id]) => !HIDDEN.test(id))
      .map(([id, title]) => ({ id, title, key: keysOf(s, id)[0], changed: isChanged(s, id) }))
      .sort((a, b) => a.title.localeCompare(b.title, 'en')),
  }));
export const customs = (s: Keys): Shortcut[] => s.customKeys.map((c) => ({ id: c.id, title: c.name, key: c.key || undefined, changed: false }));

/** The same shortcut the other way round, with Shift: "Switch windows" has one. */
function partnerOf(id: string): string | undefined {
  const other = id.endsWith('-backward') ? id.slice(0, -9) : `${id}-backward`;
  return START.has(other) ? other : undefined;
}
const flip = (combo: string) => combo.replace(/s? /, (m) => (m === ' ' ? 's ' : ' '));

function put(s: Keys, id: string, keys: string[]): Keys {
  if (customOf(s, id)) return { ...s, customKeys: s.customKeys.map((c) => (c.id === id ? { ...c, key: keys.join() } : c)) };
  return { ...s, keys: { ...s.keys, [id]: keys.join() } };
}
function putBoth(s: Keys, id: string, combo: string): Keys {
  const partner = partnerOf(id);
  const next = put(s, id, combo ? [combo] : []);
  return partner ? put(next, partner, combo ? [flip(combo)] : []) : next;
}

/** The shortcut that has this key now, other than `id`. */
export function clash(s: Keys, id: string | null, combo: string): string | null {
  const has = (x: string) => x !== id && keysOf(s, x).includes(combo);
  for (const x of [...START.keys(), ...s.customKeys.map((c) => c.id)]) {
    const partner = partnerOf(x);
    if (x === id || (partner && HIDDEN.test(x))) continue;
    if (has(x)) return x;
    if (partner && has(partner)) return partner;
  }
  return null;
}

/** Set, or Replace: the shortcut that had the key is left with none. '' takes the key away. */
export function assign(s: Keys, id: string, combo: string): Keys {
  const other = combo ? clash(s, id, combo) : null;
  const next = putBoth(s, id, combo);
  return other ? putBoth(next, other, '') : next;
}

/** Back to the start keys, which every other shortcut gives up. */
export function reset(s: Keys, id: string): Keys {
  let next = s;
  for (const combo of START.get(id) ?? []) {
    const other = clash(next, id, combo);
    if (!other) continue;
    next = put(next, other, keysOf(next, other).filter((k) => k !== combo));
    const partner = partnerOf(other);
    if (partner) next = put(next, partner, keysOf(next, partner).filter((k) => k !== flip(combo)));
  }
  const keys = { ...next.keys };
  for (const x of [id, partnerOf(id)]) {
    if (!x) continue;
    if (next.tiling && TILED.includes(x)) keys[x] = START.get(x)!.join(); // or they would be empty again
    else delete keys[x];
  }
  return { ...next, keys };
}
/** Reset All leaves the custom ones as they are, but for a key one of the others wants back. */
export const resetAll = (s: Keys): Keys => sections(s).flatMap((x) => x.items).filter((x) => x.changed).reduce((next, x) => reset(next, x.id), s);

/** A new custom shortcut takes the first free name, as custom0, custom1… */
export function addCustom(s: Keys, name: string, command: string, combo: string): Keys {
  let n = 0;
  while (customOf(s, `custom${n}`)) n++;
  return assign({ ...s, customKeys: [...s.customKeys, { id: `custom${n}`, name, command, key: '' }] }, `custom${n}`, combo);
}

const NAMES: Record<string, string> = {
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', PageUp: 'Page Up', PageDown: 'Page Down', PrintScreen: 'Print',
  Enter: 'Return', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', IntlBackslash: '<', Semicolon: ';',
  Quote: "'", Comma: ',', Period: '.', Slash: '/', ContextMenu: 'Menu', ScrollLock: 'Scroll Lock', NumLock: 'Num Lock',
  Backspace: 'BackSpace', NumpadAdd: 'KP +', NumpadSubtract: 'KP -', NumpadMultiply: 'KP *', NumpadDivide: 'KP /', NumpadDecimal: 'KP .',
  AudioVolumeUp: 'AudioRaiseVolume', AudioVolumeDown: 'AudioLowerVolume', AudioVolumeMute: 'AudioMute',
  MediaPlayPause: 'AudioPlay', MediaStop: 'AudioStop', MediaTrackNext: 'AudioNext', MediaTrackPrevious: 'AudioPrev',
};
/** The parts of a key, in GTK's order. A US keyboard's names. */
export function parts(combo: string): string[] {
  const [mods, code] = combo.split(' ');
  const held = [['s', 'Shift'], ['C', 'Ctrl'], ['A', 'Alt'], ['S', 'Super']].filter(([m]) => mods.includes(m)).map(([, name]) => name);
  return [...held, NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'KP ')];
}

const SIGNS: Record<string, string> = { Up: '↑', Down: '↓', Left: '←', Right: '→', Space: '␣', Return: '⏎', Backslash: '\\' };
/** The same on key caps (gtkshortcutlabel.c): signs for some keys, and GDK's plain names for the rest. */
export function caps(combo: string): string[] {
  const names = parts(combo);
  const key = names.pop()!;
  return [...names, SIGNS[key] ?? key.replace(/^KP (?=.$)/, '').replaceAll(' ', '_')];
}

export const labelOf = (combo?: string) => (combo ? parts(combo).join('+') : 'Disabled');

/** is_valid_binding: with nothing held but Shift, these keys are for typing and moving. */
export const isValid = (combo: string) => !/^s? ((Key|Digit).|Home|End|Page.*|Arrow.*|Tab|Enter|NumpadEnter)$|^ Space$/.test(combo) && !/ (Unidentified)?$/.test(combo);

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const OTHER_NAMES: Record<string, string[]> = { super: ['win', 'command', 'apple'], alt: ['option'] };
/** Every word is in the title, or begins the name of one of its keys. */
export function answers(x: Shortcut, query: string): boolean {
  const names = (x.key ? parts(x.key) : []).map(plain).flatMap((n) => [n, ...(OTHER_NAMES[n] ?? [])]);
  return plain(query).trim().split(/\s+/).every((word) => plain(x.title).includes(word) || names.some((n) => n.startsWith(word)));
}
