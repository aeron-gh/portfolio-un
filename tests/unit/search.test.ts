import { describe, expect, test } from 'bun:test';
import { APPS } from '../../src/desktop/apps/registry';
import { highlight, nearest, score, searchApps, terms } from '../../src/desktop/shell/search';

describe('overview search', () => {
  test('terms are lower-case words', () => {
    expect(terms('  Text  EDitor ')).toEqual(['text', 'editor']);
  });

  test('a name prefix beats a keyword, every term must match', () => {
    expect(score('Text Editor', ['notes'], ['te'])).toBeGreaterThan(score('Settings', ['preferences'], ['te']));
    expect(score('Text Editor', ['notes'], ['notes'])).toBeGreaterThan(0);
    expect(score('Text Editor', ['notes'], ['text', 'zzz'])).toBe(0);
  });

  test('app results are ranked and only include the apps given', () => {
    const test = APPS.filter((a) => a.testOnly);
    expect(searchApps(test, 'test').map((a) => a.id)).toEqual(['test-utility', 'test-window']);
    expect(searchApps(test, 'utility').map((a) => a.id)).toEqual(['test-utility']);
    expect(searchApps([], 'test')).toEqual([]);
  });

  test('the words searched for are bold wherever they stand, and signs in them mean nothing', () => {
    expect(highlight('Power saving, no power', ['power'])).toEqual([{ text: 'Power', bold: true }, { text: ' saving, no ', bold: false }, { text: 'power', bold: true }]);
    expect(highlight('a (b) c', ['(b)'])).toEqual([{ text: 'a ', bold: false }, { text: '(b)', bold: true }, { text: ' c', bold: false }]);
    expect(highlight('plain', [])).toEqual([{ text: 'plain', bold: false }]);
  });

  test('an arrow goes to the nearest row that way, and in it to the nearest box', () => {
    const box = (left: number, top: number, width = 100, height = 40) => ({ left, top, right: left + width, bottom: top + height });
    const boxes = [box(400, 0), box(0, 100), box(120, 100, 700), box(120, 146, 700)];
    expect(nearest(boxes[0], boxes, 'ArrowDown')).toBe(2);
    expect(nearest(boxes[2], boxes, 'ArrowLeft')).toBe(1);
    expect(nearest(boxes[3], boxes, 'ArrowUp')).toBe(2);
    expect(nearest(boxes[3], boxes, 'ArrowDown')).toBe(-1);
  });
});
