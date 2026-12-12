import { describe, expect, test } from 'bun:test';
import { parse, type Parsed } from '../../src/desktop/apps/terminal/parse';

/** Each command's words as text, with the parts that may still expand marked by «». */
function shape(p: Parsed) {
  if (!('steps' in p)) return p;
  return p.steps.map((s) => ({
    then: s.then,
    pipeline: s.pipeline.map((c) => c.words.map((w) => w.map((part) => (part.expand ? `«${part.text}»` : part.text)).join(''))),
  }));
}

describe('parse', () => {
  test('words, quotes and backslashes', () => {
    expect(shape(parse(`echo 'a b'  "c $HOME" d\\ e`))).toEqual([{ then: ';', pipeline: [['«echo»', 'a b', '«c $HOME»', '«d» «e»']] }]);
    expect(shape(parse(`echo "a\\"b" ""`))).toEqual([{ then: ';', pipeline: [['«echo»', '«a»"«b»', '«»']] }]);
    expect(shape(parse('ls # a comment'))).toEqual([{ then: ';', pipeline: [['«ls»']] }]);
  });

  test('pipes, lists and redirections', () => {
    expect(shape(parse('cat a | wc -l && echo ok || echo no; ls'))).toEqual([
      { then: '&&', pipeline: [['«cat»', '«a»'], ['«wc»', '«-l»']] },
      { then: '||', pipeline: [['«echo»', '«ok»']] },
      { then: ';', pipeline: [['«echo»', '«no»']] },
      { then: ';', pipeline: [['«ls»']] },
    ]);
    const p = parse('ls x 2>/dev/null >> out.txt') as { steps: { pipeline: { redirects: unknown[] }[] }[] };
    expect(p.steps[0].pipeline[0].redirects).toEqual([
      { fd: 2, append: false, target: [{ text: '/dev/null', expand: true, glob: true }] },
      { fd: 1, append: true, target: [{ text: 'out.txt', expand: true, glob: true }] },
    ]);
    expect(shape(parse('echo 2>x'))).toEqual([{ then: ';', pipeline: [['«echo»']] }]);
    expect(shape(parse('echo a2>x'))).toEqual([{ then: ';', pipeline: [['«echo»', '«a2»']] }]);
  });

  test('an open quote, a trailing pipe or backslash waits for more; a stray operator is an error', () => {
    for (const line of [`echo "abc`, `echo 'x`, 'ls |', 'ls &&', 'echo \\']) expect(parse(line)).toEqual({ incomplete: true });
    expect(parse('| ls')).toEqual({ error: '|' });
    expect(parse('ls ;; ls')).toEqual({ error: ';' });
    expect(parse('echo >')).toEqual({ error: 'newline' });
    expect(parse('')).toEqual({ steps: [] });
  });
});

test('a newline ends a command, but not after | or &&, and a comment ends with its line', () => {
  const r = parse('echo a # note\necho b |\nwc\n');
  expect('steps' in r && r.steps.map((s) => s.pipeline.length)).toEqual([1, 2]);
});
