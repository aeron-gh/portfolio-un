import { describe, expect, test } from 'bun:test';
import { asked, isOff, moved, ordered, switched } from '../../src/desktop/system/search-providers';
import { PREFS } from '../../src/desktop/system/prefs';

describe('the apps that answer a search', () => {
  test('come in the chosen order, and the rest by name', () => {
    expect(ordered(PREFS.searchOrder)).toEqual(['settings', 'files', 'app-center', 'firefox']);
    expect(ordered('firefox')).toEqual(['firefox', 'app-center', 'files', 'settings']);
    expect(ordered('')).toEqual(['app-center', 'files', 'firefox', 'settings']);
  });
  test('one takes the place another has, up or down', () => {
    expect(moved(['settings', 'files', 'app-center', 'firefox'], 'settings', 'app-center')).toEqual(['files', 'app-center', 'settings', 'firefox']);
    expect(moved(['settings', 'files', 'app-center', 'firefox'], 'firefox', 'settings')).toEqual(['firefox', 'settings', 'files', 'app-center']);
    expect(moved(['settings', 'files', 'app-center', 'firefox'], 'files', 'files')).toEqual(['settings', 'files', 'app-center', 'firefox']);
  });
  test('are switched one at a time', () => {
    const off = switched(switched('', 'files', false), 'firefox', false);
    expect([isOff(off, 'files'), isOff(off, 'firefox'), isOff(off, 'settings')]).toEqual([true, true, false]);
    expect(switched(off, 'files', true)).toBe('firefox');
  });
  test('App Center and Firefox are Shell extensions: always last, and App Search leaves them on', () => {
    expect(asked({ appSearch: true, searchOrder: 'firefox,files,settings,app-center', searchOff: '' })).toEqual(['files', 'settings', 'app-center', 'firefox']);
    expect(asked({ appSearch: false, searchOrder: 'settings,files', searchOff: '' })).toEqual(['app-center', 'firefox']);
    expect(asked({ appSearch: true, searchOrder: 'settings,files', searchOff: 'files,app-center' })).toEqual(['settings', 'firefox']);
  });
});
