import { describe, expect, test } from 'bun:test';
import { FOUND, GROUPS, matches, PAGES, searchPages, sorted } from '../../src/desktop/apps/settings/pages';

const names = (query: string) => {
  let order = sorted(FOUND, '');
  // The list sorts again after every key, starting from the order it has.
  for (let i = 1; i <= query.length; i++) order = sorted(order, query.slice(0, i));
  return order.filter((p) => matches(p, query)).map((p) => p.name);
};

describe('settings pages', () => {
  test('the list has the order and the groups of gnome-control-center 50.3 on Ubuntu', () => {
    expect(GROUPS.map((g) => g.length)).toEqual([3, 6, 6, 4, 3]);
    expect(PAGES.map((p) => p.name).slice(0, 9)).toEqual(['Wi-Fi', 'Network', 'Bluetooth', 'Displays', 'Sound', 'Power', 'Multitasking', 'Appearance', 'Ubuntu Desktop']);
    expect(new Set(FOUND.map((p) => p.id)).size).toBe(FOUND.length);
  });

  // Both lists were read off the real app.
  test('typing "dark" leaves two pages, the one with a d in its name first', () => {
    expect(names('dark')).toEqual(['Ubuntu Desktop', 'Appearance']);
  });
  test('typing "d" sorts by where the letter stands in the name', () => {
    expect(names('d').slice(0, 6)).toEqual(['Date & Time', 'Displays', 'Sound', 'Keyboard', 'Ubuntu Desktop', 'Mouse & Touchpad']);
  });

  test('every word must match: a keyword from its start, the name or the description anywhere', () => {
    expect(names('night')).toEqual(['Displays']);
    expect(names('ight')).toEqual(names('ight').filter((n) => n !== 'Appearance')); // a keyword only counts from its start
    expect(names('screen zzz')).toEqual([]);
    expect(names('WI-FI')).toContain('Wi-Fi');
    expect(names('résolution')).toEqual(['Displays']);
  });

  test('pages of System are found but not listed', () => {
    expect(names('timezone')).toEqual(['Date & Time', 'System']); // System has the word too
    expect(FOUND.find((p) => p.id === 'datetime')?.parent).toBe('system');
    expect(PAGES.some((p) => p.id === 'datetime')).toBe(false);
  });

  test('the Overview puts names first, then the most keywords', () => {
    expect(searchPages('wallpaper').map((p) => p.name)).toEqual(['Appearance']);
    expect(searchPages('sound')[0].name).toBe('Sound');
    expect(searchPages('power').map((p) => p.name)[0]).toBe('Power');
    expect(searchPages('  ')).toEqual([]);
  });
});
