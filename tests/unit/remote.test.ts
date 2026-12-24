import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { columns, newFingerprint, wordPassword } from '../../src/desktop/apps/settings/remote';

const list = readFileSync('src/desktop/apps/settings/words.txt', 'utf8');

test('a new password is five words of the list, each with a capital', () => {
  const words = list.trim().split('\n');
  expect(words).toHaveLength(1296);
  const picks = [0, 1295, 2, 3, 0];
  expect(wordPassword(list, () => picks.shift()!)).toBe([words[0], words[1295], words[2], words[3], words[0]].map((w) => w[0].toUpperCase() + w.slice(1)).join(''));
  expect(wordPassword(list)).toMatch(/^([A-Z][a-z-]+){5}$/);
  expect(wordPassword(list)).not.toBe(wordPassword(list));
});
test('a fingerprint is 32 bytes, shown in two columns read across', () => {
  expect(newFingerprint()).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  const bytes = Array.from({ length: 32 }, (_, i) => String(i).padStart(2, '0')).join(':');
  expect(columns(bytes)).toEqual(['00:01:02:03\n08:09:10:11\n16:17:18:19\n24:25:26:27', '04:05:06:07\n12:13:14:15\n20:21:22:23\n28:29:30:31']);
});
