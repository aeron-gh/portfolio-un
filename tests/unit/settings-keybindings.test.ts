import { describe, expect, test } from 'bun:test';
import { addCustom, answers, assign, caps, clash, customs, isValid, keysOf, labelOf, reset, resetAll, sections } from '../../src/desktop/apps/settings/keybindings';
import { LANGUAGES, LAYOUTS } from '../../src/desktop/apps/settings/layouts';
import { START } from '../../src/desktop/system/shortcuts';

const row = (s: typeof START, title: string) => sections(s).flatMap((x) => x.items).find((x) => x.title === title)!;
const shown = (s: typeof START, title: string) => labelOf(row(s, title).key);
const modified = (s: typeof START) => Object.fromEntries(sections(s).map((x) => [x.title, x.items.filter((i) => i.changed).length]).filter(([, n]) => n));

describe('the shortcuts in Settings', () => {
  test('a new system shows 87 of them in 8 sections, by title, and Ubuntu\'s tiling has emptied four', () => {
    const all = sections(START);
    expect(all.map((s) => `${s.title} ${s.items.length}`)).toEqual([
      'Accessibility 8', 'Launchers 8', 'Navigation 26', 'Screenshots 4', 'Sound and Media 11', 'System 11', 'Typing 2', 'Windows 17',
    ]);
    expect(all[1].items.map((x) => x.title).slice(0, 5)).toEqual(['Home folder', 'Launch calculator', 'Launch email client', 'Launch help browser', 'Launch terminal']);
    expect(all.flatMap((s) => s.items).filter((x) => x.changed).map((x) => x.title)).toEqual(['Maximize window', 'Restore window', 'View split on left', 'View split on right']);
    expect(modified({ ...START, tiling: false })).toEqual({});
  });

  test('keys are named and ordered as GTK does', () => {
    expect([shown(START, 'Record a screencast interactively'), shown(START, 'Hide all normal windows'), shown(START, 'Move window one workspace to the left')]).toEqual([
      'Shift+Ctrl+Alt+R', 'Ctrl+Super+D', 'Shift+Super+Page Up',
    ]);
    expect([shown(START, 'Zoom in'), shown(START, 'Take a screenshot interactively'), shown(START, 'Switch windows of an application'), shown(START, 'Home folder')]).toEqual([
      'Alt+Super+=', 'Print', 'Super+`', 'Disabled',
    ]);
  });

  test('Replace leaves the other shortcut with no key, and Reset gives each its own back', () => {
    const first = assign(START, 'screensaver', 'CA KeyK');
    expect([shown(first, 'Lock screen'), modified(first)]).toEqual(['Ctrl+Alt+K', { System: 1, Windows: 4 }]);
    expect(clash(first, 'logout', 'CA KeyK')).toBe('screensaver');
    const second = assign(first, 'logout', 'CA KeyK');
    expect([shown(second, 'Lock screen'), shown(second, 'Log out')]).toEqual(['Disabled', 'Ctrl+Alt+K']);
    // Another one that took a start key gives it up when that one is reset.
    const stolen = assign(second, 'terminal', 'S KeyL');
    const back = reset(stolen, 'screensaver');
    expect([shown(back, 'Lock screen'), shown(back, 'Launch terminal')]).toEqual(['Super+L', 'Disabled']);
    expect(keysOf(back, 'terminal')).toEqual([]);
  });

  test('"Switch windows" takes its way back along, with Shift', () => {
    const s = assign(START, 'switch-windows', 'C Tab');
    expect(keysOf(s, 'switch-windows-backward')).toEqual(['Cs Tab']);
    expect(clash(s, 'home', 'Cs Tab')).toBe('switch-windows-backward');
    expect(keysOf(reset(s, 'switch-windows'), 'switch-windows-backward')).toEqual(['As Tab']);
  });

  test('Reset All also undoes the tiling\'s four, and leaves the custom ones', () => {
    const s = resetAll(addCustom(assign(START, 'home', 'S KeyE'), 'Notes', 'gnome-text-editor', 'CA KeyN'));
    expect([modified(s), shown(s, 'Maximize window'), shown(s, 'Home folder')]).toEqual([{}, 'Super+Up', 'Disabled']);
    expect(customs(s)).toEqual([{ id: 'custom0', title: 'Notes', key: 'CA KeyN', changed: false }]);
  });

  test('a custom shortcut takes a key from the others, and its name from the first free number', () => {
    let s = addCustom(START, 'One', 'firefox', 'S KeyL');
    expect(shown(s, 'Lock screen')).toBe('Disabled');
    s = addCustom(s, 'Two', 'nautilus', '');
    s = { ...s, customKeys: s.customKeys.filter((c) => c.name !== 'One') };
    expect(addCustom(s, 'Three', 'ls', '').customKeys.map((c) => c.id)).toEqual(['custom1', 'custom0']);
  });

  test('keys for typing and moving need more than Shift', () => {
    for (const bad of [' KeyA', 's KeyA', ' Digit5', ' Space', ' Tab', 's Tab', ' Enter', ' ArrowUp', 's Home', ' PageUp', ' ', 'C Unidentified']) expect([bad, isValid(bad)]).toEqual([bad, false]);
    for (const good of ['C KeyA', 's Space', 'A Tab', ' F5', ' PrintScreen', 'S ArrowUp', 'C Escape', ' AudioVolumeUp']) expect([good, isValid(good)]).toEqual([good, true]);
  });

  test('search takes words of the title and beginnings of keys, by their other names too', () => {
    const lock = row(START, 'Lock screen');
    for (const q of ['lock', 'LOCK scr', 'super', 'win', 'sup l', ' ']) expect([q, answers(lock, q)]).toEqual([q, true]);
    for (const q of ['ctrl', 'lock ctrl', 'uper']) expect([q, answers(lock, q)]).toEqual([q, false]);
  });
});

test('keys are named as GTK names them, in text and on key caps', () => {
  const names: [string, string, string][] = [
    ['A ArrowUp', 'Alt+Up', '↑'], ['C Space', 'Ctrl+Space', '␣'], ['CA Enter', 'Ctrl+Alt+Return', '⏎'], ['Ss PageUp', 'Shift+Super+Page Up', 'Page_Up'],
    ['C ScrollLock', 'Ctrl+Scroll Lock', 'Scroll_Lock'], ['C Backslash', 'Ctrl+Backslash', '\\'], ['C Backspace', 'Ctrl+BackSpace', 'BackSpace'],
    ['C NumpadAdd', 'Ctrl+KP +', '+'], ['C Numpad1', 'Ctrl+KP 1', '1'], ['C NumpadEnter', 'Ctrl+KP Enter', 'KP_Enter'], [' MediaPlayPause', 'AudioPlay', 'AudioPlay'],
    ['C Digit5', 'Ctrl+5', '5'], ['S F5', 'Super+F5', 'F5'], ['C Equal', 'Ctrl+=', '='],
  ];
  for (const [combo, label, cap] of names) expect([combo, labelOf(combo), caps(combo).at(-1)]).toEqual([combo, label, cap]);
  expect(caps('Ss PageUp')).toEqual(['Shift', 'Super', 'Page_Up']);
});

test('every layout of an installed language is one of the 595', () => {
  expect(LAYOUTS.size).toBe(595);
  expect([LAYOUTS.get('us'), LAYOUTS.get('de'), LAYOUTS.get('gb+dvorakukp')]).toEqual(['English (US)', 'German', 'English (UK, Dvorak, with UK punctuation)']);
  expect(LANGUAGES.flatMap((l) => l.ids).filter((id) => !LAYOUTS.has(id))).toEqual([]);
  expect(LANGUAGES.filter((l) => !l.more).map((l) => l.name)).toEqual(['English (Australia)', 'English (Canada)', 'English (United Kingdom)', 'English (United States)']);
});
