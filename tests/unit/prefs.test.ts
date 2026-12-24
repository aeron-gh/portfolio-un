import { describe, expect, test } from 'bun:test';
import { loadPrefs, PREFS, PREFS_KEY } from '../../src/desktop/system/prefs';

const store = (value: string | null) => ({ getItem: (k: string) => (k === PREFS_KEY ? value : null), setItem: () => {} });

describe('saved preferences', () => {
  test('nothing saved, or a damaged save, gives the defaults', () => {
    for (const value of [null, '{', '7', 'null', '[]']) expect(loadPrefs(store(value))).toEqual({ ...PREFS, apps: {}, users: [] });
    expect(loadPrefs(null)).toEqual({ ...PREFS, apps: {}, users: [] });
  });

  test('keeps the accounts that are whole', () => {
    const ada = { name: 'Ada', username: 'ada', admin: false, avatar: '', autoLogin: false, password: true, language: 'en_GB' };
    expect(loadPrefs(store(JSON.stringify({ users: [ada, null, { ...ada, admin: 'yes' }, { name: 'x' }] }))).users).toEqual([ada]);
    expect(loadPrefs(store('{"users":{}}')).users).toEqual([]);
  });

  test('keeps what fits and drops the rest', () => {
    const p = loadPrefs(store(JSON.stringify({ nightFrom: 21.5, blank: 'no', gone: 1, apps: { 'files/enable': false, 'files/sound': 3 } })));
    expect(p.nightFrom).toBe(21.5);
    expect(p.blank).toBe(true);
    expect('gone' in p).toBe(false);
    expect(p.apps).toEqual({ 'files/enable': false });
  });
});
