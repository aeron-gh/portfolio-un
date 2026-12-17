import { describe, expect, test } from 'bun:test';
import { cut, locate, resolve, selectedHtml, selectedText, within } from '../../src/desktop/apps/terminal/selection';

// The first lines of the rig's Terminal after `ls` in the home folder.
const texts = [
  'ubuntu@aeron:~$ ls',
  `${'Desktop'.padEnd(11)}${'Downloads'.padEnd(11)}${'Open-Source'.padEnd(13)}${'Projects'.padEnd(10)}${'Templates'.padEnd(11)}snap`,
  '',
];
const lens = texts.map((t) => t.length);

describe('selecting with the mouse, as VTE does', () => {
  test('a drag ends on the nearest character boundary, and a row it leaves is lit to its right edge', () => {
    // The rig's drag: 8,14 to 250,34 px inside the terminal (padding 6 left and 7 top, 8x18 cells).
    const a = locate(lens, 80, (8 - 6) / 8, Math.floor((14 - 7) / 18));
    const b = locate(lens, 80, (250 - 6) / 8, Math.floor((34 - 7) / 18));
    const range = resolve({ a, b, mode: 1 }, texts);
    expect(range).toEqual([{ line: 0, col: 0 }, { line: 1, col: 31 }]); // the r of Open-Source is in: past its middle
    expect(within(0, lens[0], range)).toEqual({ from: 0, to: 18, tail: true });
    expect(within(1, lens[1], range)).toEqual({ from: 0, to: 31, tail: false });
    expect(selectedText(texts, range)).toBe('ubuntu@aeron:~$ ls\nDesktop    Downloads  Open-Sour');
  });

  test('a drag backwards gives the same span', () => {
    const a = locate(lens, 80, 30.5, 1);
    const b = locate(lens, 80, 0.25, 0);
    expect(resolve({ a, b, mode: 1 }, texts)).toEqual([{ line: 0, col: 0 }, { line: 1, col: 31 }]);
  });

  test('a double-click takes the word, hyphens and dots included; a triple-click the line and its newline', () => {
    const h = locate(lens, 80, 24.5, 1);
    expect(resolve({ a: h, b: h, mode: 2 }, texts)).toEqual([{ line: 1, col: 22 }, { line: 1, col: 33 }]);
    const space = locate(lens, 80, 8.5, 1); // between Desktop and Downloads: the run of spaces
    expect(resolve({ a: space, b: space, mode: 2 }, texts)).toEqual([{ line: 1, col: 7 }, { line: 1, col: 11 }]);
    expect(resolve({ a: h, b: h, mode: 3 }, texts)).toEqual([{ line: 1, col: 0 }, { line: 2, col: 0 }]);
  });

  test('past the end of a line: a click selects its newline only, a drag end goes to the next line', () => {
    const past = locate(lens, 80, 40, 0);
    expect(resolve({ a: past, b: past, mode: 2 }, texts)).toEqual([{ line: 0, col: 18 }, { line: 1, col: 0 }]);
    expect(resolve({ a: locate(lens, 80, 2, 0), b: past, mode: 1 }, texts)).toEqual([{ line: 0, col: 2 }, { line: 1, col: 0 }]);
  });

  test('a long line wraps at the last column: rows count within it, and its right padding is not its end', () => {
    expect(locate([100, 3], 80, 10.2, 1)).toEqual({ line: 0, off: 90, right: false });
    expect(locate([100, 3], 80, 85, 0)).toEqual({ line: 0, off: 79, right: true });
    expect(locate([100, 3], 80, 85, 1)).toEqual({ line: 0, off: 100, right: true });
    expect(locate([100, 3], 80, 1, 2)).toEqual({ line: 1, off: 1, right: false });
    expect(locate([100, 3], 80, 1, 9)).toEqual({ line: 1, off: 3, right: false }); // below the text: its end
  });
});

describe('drawing and copying a selection', () => {
  const prompt = [{ text: 'ubuntu@aeron', fg: 2, bold: true }, { text: ':' }, { text: '~', fg: 4, bold: true }, { text: '$ ls' }];

  test('runs are cut where the selection and the cursor start and end', () => {
    const pieces = cut(prompt, 6, 14, 15); // the cursor on the space after $
    expect(pieces.map((p) => [p.text, p.sel, p.cur])).toEqual([
      ['ubuntu', false, false], ['@aeron', true, false], [':', true, false], ['~', true, false],
      ['$', false, false], [' ', false, true], ['ls', false, false],
    ]);
    expect(cut([{ text: 'ab' }], 0, 0, 2).at(-1)).toEqual({ text: ' ', sel: false, cur: true });
  });

  test('Copy as HTML: a <pre>, bold in <b>, a colour that is not the default in <font>', () => {
    const range = resolve({ a: locate([18], 80, 6, 0), b: locate([18], 80, 14.9, 0), mode: 1 }, [texts[0]]);
    expect(selectedHtml([prompt], [texts[0]], range, ['#000', '#c00', '#4e9a06', '#000', '#3667a6'])).toBe(
      '<pre><font color="#4E9A06"><b>@aeron</b></font>:<font color="#3667A6"><b>~</b></font>$</pre>',
    );
  });
});
