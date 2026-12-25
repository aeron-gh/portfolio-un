import { describe, expect, test } from 'bun:test';
import { loadPrefs, PREFS, PREFS_KEY } from '../../src/desktop/system/prefs';

const store = (value: string | null) => ({ getItem: (k: string) => (k === PREFS_KEY ? value : null), setItem: () => {} });

describe('saved preferences', () => {
  test('nothing saved, or a damaged save, gives the defaults', () => {
    for (const value of [null, '{', '7', 'null', '[]']) expect(loadPrefs(store(value))).toEqual({ ...PREFS, apps: {}, keys: {}, users: [], customKeys: [] });
    expect(loadPrefs(null)).toEqual({ ...PREFS, apps: {}, keys: {}, users: [], customKeys: [] });
  });

  test('keeps the accounts that are whole', () => {
    const ada = { name: 'Ada', username: 'ada', admin: false, avatar: '', autoLogin: false, password: true, language: 'en_GB' };
    expect(loadPrefs(store(JSON.stringify({ users: [ada, null, { ...ada, admin: 'yes' }, { name: 'x' }] }))).users).toEqual([ada]);
    expect(loadPrefs(store('{"users":{}}')).users).toEqual([]);
  });

  test('keeps changed shortcuts, and the custom ones that are whole', () => {
    const notes = { id: 'custom0', name: 'Notes', command: 'gnome-text-editor', key: 'CA KeyN' };
    const p = loadPrefs(store(JSON.stringify({ keys: { home: 'S KeyE', terminal: '', logout: 7 }, customKeys: [notes, { id: 'custom1' }] })));
    expect(p.keys).toEqual({ home: 'S KeyE', terminal: '' });
    expect(p.customKeys).toEqual([notes]);
  });

  test('keeps what fits and drops the rest', () => {
    const p = loadPrefs(store(JSON.stringify({ nightFrom: 21.5, blank: 'no', gone: 1, apps: { 'files/enable': false, 'files/sound': 3 } })));
    expect(p.nightFrom).toBe(21.5);
    expect(p.blank).toBe(true);
    expect('gone' in p).toBe(false);
    expect(p.apps).toEqual({ 'files/enable': false });
  });
});
