import { describe, expect, test } from 'bun:test';
import { SECTIONS } from '../../src/desktop/apps/settings/keybinding-list';
import { actionFor, BINDINGS, createOverlayKey, START } from '../../src/desktop/system/shortcuts';

const key = (code: string, mods: { meta?: boolean; ctrl?: boolean; alt?: boolean; shift?: boolean } = {}) => ({
  code, metaKey: !!mods.meta, ctrlKey: !!mods.ctrl, altKey: !!mods.alt, shiftKey: !!mods.shift,
});

describe('Ubuntu 26.04 shortcuts', () => {
  test('Shell keys: app grid, Quick Settings, date menu, lock, log out', () => {
    expect(actionFor(key('KeyA', { meta: true }))).toBe('apps');
    expect(actionFor(key('KeyS', { meta: true }))).toBe('quick-settings');
    expect(actionFor(key('KeyV', { meta: true }))).toBe('date-menu');
    expect(actionFor(key('KeyM', { meta: true }))).toBe('date-menu');
    expect(actionFor(key('KeyL', { meta: true }))).toBe('lock');
    expect(actionFor(key('Delete', { ctrl: true, alt: true }))).toBe('logout');
    expect(actionFor(key('KeyT', { ctrl: true, alt: true }))).toBe('terminal');
  });

  test('window keys', () => {
    expect(actionFor(key('ArrowUp', { meta: true }))).toBe('maximize');
    expect(actionFor(key('ArrowDown', { meta: true }))).toBe('unmaximize');
    expect(actionFor(key('F10', { alt: true }))).toBe('toggle-maximize');
    expect(actionFor(key('KeyH', { meta: true }))).toBe('minimize');
    expect(actionFor(key('F4', { alt: true }))).toBe('close');
    expect(actionFor(key('ArrowLeft', { meta: true }))).toBe('tile-left');
    expect(actionFor(key('ArrowRight', { meta: true }))).toBe('tile-right');
  });

  test('Ubuntu: Alt+Tab switches windows, Super+Tab apps, Alt+` the app\'s windows', () => {
    expect(actionFor(key('Tab', { alt: true }))).toBe('switch-windows');
    expect(actionFor(key('Tab', { alt: true, shift: true }))).toBe('switch-windows-back');
    expect(actionFor(key('Tab', { meta: true }))).toBe('switch-apps');
    expect(actionFor(key('Backquote', { alt: true }))).toBe('switch-group');
    expect(actionFor(key('Backquote', { meta: true }))).toBe('switch-group');
  });

  test('show desktop, workspaces, dock numbers', () => {
    for (const m of [{ meta: true }, { meta: true, ctrl: true }, { ctrl: true, alt: true }]) expect(actionFor(key('KeyD', m))).toBe('show-desktop');
    expect(actionFor(key('PageDown', { meta: true }))).toBe('workspace-next');
    expect(actionFor(key('ArrowLeft', { ctrl: true, alt: true }))).toBe('workspace-prev');
    expect(actionFor(key('PageDown', { meta: true, shift: true }))).toBe('move-next');
    expect(actionFor(key('Digit3', { meta: true }))).toEqual({ dock: 3, newWindow: false });
    expect(actionFor(key('Digit3', { meta: true, ctrl: true }))).toEqual({ dock: 3, newWindow: true });
  });

  test('Ubuntu\'s tiling takes Super and the arrows, and Alt+F5 is only back without it', () => {
    expect(actionFor(key('F5', { alt: true }))).toBeNull();
    expect(actionFor(key('F5', { alt: true }), { ...START, tiling: false })).toBe('unmaximize');
    expect(actionFor(key('ArrowUp', { meta: true }), { ...START, tiling: false })).toBe('maximize');
    // Set in Settings, it works next to the tiling's own key.
    const set = { ...START, keys: { maximize: 'CA KeyM' } };
    expect(actionFor(key('KeyM', { ctrl: true, alt: true }), set)).toBe('maximize');
    expect(actionFor(key('ArrowUp', { meta: true }), set)).toBe('maximize');
  });

  test('a key set in Settings works at once, and the old one no longer', () => {
    const keys = { ...START, keys: { screensaver: 'CA KeyK', terminal: '', home: 'S KeyE' }, customKeys: [{ id: 'custom0', name: 'Notes', command: 'gnome-text-editor', key: 'CA KeyN' }] };
    expect(actionFor(key('KeyK', { ctrl: true, alt: true }), keys)).toBe('lock');
    expect(actionFor(key('KeyL', { meta: true }), keys)).toBeNull();
    expect(actionFor(key('KeyT', { ctrl: true, alt: true }), keys)).toBeNull();
    expect(actionFor(key('KeyE', { meta: true }), keys)).toEqual({ binding: 'home' });
    expect(actionFor(key('KeyN', { ctrl: true, alt: true }), keys)).toEqual({ command: 'gnome-text-editor' });
  });

  test('the Shell starts with the keys that Settings shows', () => {
    const shown = new Map(SECTIONS.flatMap((s) => s.items).map(([id, , ...keys]) => [id, keys]));
    for (const [id, [, ...keys]] of Object.entries(BINDINGS)) expect([id, keys]).toEqual([id, shown.get(id)!]);
  });

  test('plain typing is never a shortcut', () => {
    expect(actionFor(key('KeyA'))).toBeNull();
    expect(actionFor(key('KeyA', { shift: true }))).toBeNull();
    expect(actionFor(key('Tab'))).toBeNull();
  });

  test('Super pressed and released alone toggles the Overview; Super+key does not', () => {
    const k = createOverlayKey();
    k.down({ key: 'Meta' });
    expect(k.up({ key: 'Meta' })).toBe(true);
    k.down({ key: 'Meta' });
    k.down({ key: 'a' });
    expect(k.up({ key: 'Meta' })).toBe(false);
  });
});
