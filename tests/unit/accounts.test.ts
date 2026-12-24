import { describe, expect, test } from 'bun:test';
import { avatarColor, initials, isValidName, passwordStrength, usernameProblem } from '../../src/desktop/apps/settings/accounts';

describe('passwords, against what libpwquality 1.4.5 of Ubuntu 26.04 answers', () => {
  // its score for each: under 50 is level 2, under 75 level 3, under 90 level 4
  const SCORES: Record<string, number> = {
    'defG7-kiwi42': 87, correcthorse: 56, 'Kiwi-42-Tree': 87, 'xK9#mP2$': 40, 'xK9#mP2$vL7': 87, 'hello-world-99': 96, 'zebra-lamp-cloud': 100,
    'T7v!q0Zp3&wLx9': 100, portfolio2026: 78, 'aeronrocks!': 56, untubu12: 15, QWERasdf1234: 78, 'plane-tree-river-9': 100,
  };
  for (const [password, score] of Object.entries(SCORES)) {
    test(`${password} is accepted`, () => {
      const { level, hint } = passwordStrength(password, { username: 'ubuntu' });
      expect(level).toBe(score < 50 ? 2 : score < 75 ? 3 : score < 90 ? 4 : 5);
      expect(hint).toBe(level === 5 ? 'Great password!' : 'Valid password. Try adding more letters, numbers and punctuation');
    });
  }
  const REFUSED: Record<string, string> = {
    abc: 'Password needs to be longer', longer: 'Password needs to be longer', abcdefgh: 'Try to avoid sequences like 1234 or abcd', '12345678': 'Try to avoid sequences like 1234 or abcd',
    '87654321': 'Try to avoid sequences like 1234 or abcd', ubuntu12: 'A password without your user name would be stronger', racecarracecar: 'Try to avoid reordering existing words',
    aaaaaaaa: 'Try to avoid reordering existing words', password: 'Avoid common words', Password1: 'Avoid common words', Mountain7: 'Avoid common words', abcabcabc: 'Avoid common words', A1b2C3d4: '',
  };
  for (const [password, hint] of Object.entries(REFUSED)) {
    if (hint) test(`${password} is refused`, () => expect(passwordStrength(password, { username: 'ubuntu' })).toEqual({ level: 1, hint }));
  }
  test('nothing typed has no bar', () => expect(passwordStrength('')).toEqual({ level: 0, hint: 'Mix uppercase and lowercase and try to use a number or two' }));
  test('the new one must differ from the old one', () => {
    expect(passwordStrength('Kiwi-42-Tree', { old: 'Kiwi-42-Tree' }).hint).toBe('The new password needs to be different from the old one');
    expect(passwordStrength('kiwi-42-tree', { old: 'Kiwi-42-Tree' }).hint).toBe('Try changing some letters and numbers');
    expect(passwordStrength('TreeKiwi-42-', { old: 'Kiwi-42-Tree' }).hint).toBe('Try changing the password a bit more');
  });
});

describe('names', () => {
  test('a full name needs a letter and no comma', () => {
    expect(['Ada', ' Ada ', '', '   ', 'Ada, Lady'].map(isValidName)).toEqual([true, true, false, false, false]);
  });
  test('login names, as usermod takes them', () => {
    for (const ok of ['ada', 'Ada', 'ada1', '1ada', 'ada.b', 'ada_b', 'ada-b', '_ada', 'ada$']) expect(usernameProblem(ok, ['root'])).toBe('');
    for (const bad of ['123', 'ada@', 'ada b', '-ada', 'ada,', 'ada:', 'ada/', 'adaé', 'ada#', '~ada', '.', '..']) expect(usernameProblem(bad, [])).toBe(`Usernames cannot include “${[...bad].at(-1)}”`);
    expect(usernameProblem('root', ['root'])).toBe('Username is already in use — please choose another');
    expect(usernameProblem('a'.repeat(33), [])).toBe('Usernames must have fewer than 32 characters');
    expect(usernameProblem('a'.repeat(32), [])).toBe('');
  });
  test('an avatar without a picture', () => {
    expect(avatarColor('Guest')).toBe(1); // cyan, as the real page draws it
    expect(['Guest', 'Ada Lovelace', 'ada king lovelace', ' x ', ''].map(initials)).toEqual(['G', 'AL', 'AL', 'X', '']);
  });
});
