// A command line as bash reads it: words, quotes, pipes, redirections and ; && || between them.

/** A piece of a word: quotes and backslashes turn off $ expansion and globbing for their text. */
export type Part = { text: string; expand: boolean; glob: boolean };
export type Word = Part[];
export type Redirect = { fd: 0 | 1 | 2; append: boolean; target: Word } | { fd: 2; toOut: true };
export type Command = { words: Word[]; redirects: Redirect[] };
/** Commands joined by |, and when the next pipeline runs: always, after success, or after failure. */
export type Step = { pipeline: Command[]; then: ';' | '&&' | '||' };
export type Parsed = { steps: Step[] } | { incomplete: true } | { error: string };

type Token = { word: Word } | { op: string };
const OPS = ['&&', '||', '>>', '2>>', '2>&1', '&>', '2>', '|', ';', '>', '<', '&'];

function tokenize(line: string): Token[] | 'incomplete' {
  const out: Token[] = [];
  let word: Word | null = null;
  const add = (text: string, expand: boolean, glob: boolean) => (word ??= []).push({ text, expand, glob });
  const end = () => word && (out.push({ word }), (word = null));
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === ' ' || c === '\t') end();
    else if (c === '\n') end(), out.at(-1) && 'word' in out.at(-1)! && out.push({ op: ';' }); // after | or && it is a space
    else if (c === '#' && !word) i = (line.indexOf('\n', i) + 1 || line.length + 1) - 2; // a comment ends with its line
    else if (c === '\\') {
      if (i === line.length - 1) return 'incomplete';
      if (line[i + 1] !== '\n') add(line[i + 1], false, false);
      i++;
    } else if (c === "'") {
      const close = line.indexOf("'", i + 1);
      if (close < 0) return 'incomplete';
      add(line.slice(i + 1, close), false, false);
      i = close;
    } else if (c === '"') {
      let j = i + 1;
      let run = '';
      for (; j < line.length && line[j] !== '"'; j++) {
        if (line[j] === '\\' && '$`"\\\n'.includes(line[j + 1])) {
          if (run) add(run, true, false), (run = '');
          if (line[j + 1] !== '\n') add(line[j + 1], false, false);
          j++;
        } else run += line[j];
      }
      if (j >= line.length) return 'incomplete';
      add(run, true, false); // "" is still a word, so an empty run is kept
      i = j;
    } else {
      const op = OPS.find((o) => line.startsWith(o, i) && (o[0] !== '2' || !word));
      if (op) end(), out.push({ op }), (i += op.length - 1);
      else add(c, true, true);
    }
  }
  end();
  return out;
}

/** Joins the one-letter pieces a plain run of text was read as. */
const tidy = (w: Word): Word =>
  w.reduce<Word>((acc, p) => {
    const last = acc.at(-1);
    if (last && last.expand === p.expand && last.glob === p.glob) last.text += p.text;
    else acc.push({ ...p });
    return acc;
  }, []);

export function parse(line: string): Parsed {
  const tokens = tokenize(line);
  if (tokens === 'incomplete') return { incomplete: true };
  const steps: Step[] = [];
  let pipeline: Command[] = [];
  let cmd: Command = { words: [], redirects: [] };
  const empty = () => !cmd.words.length && !cmd.redirects.length;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if ('word' in t) cmd.words.push(tidy(t.word));
    else if (t.op === '2>&1') cmd.redirects.push({ fd: 2, toOut: true });
    else if (['>', '>>', '<', '2>', '2>>', '&>'].includes(t.op)) {
      const next = tokens[i + 1];
      if (!next || !('word' in next)) return { error: next ? (next as { op: string }).op : 'newline' };
      const target = tidy(next.word);
      if (t.op === '&>') cmd.redirects.push({ fd: 1, append: false, target }, { fd: 2, toOut: true });
      else cmd.redirects.push({ fd: t.op === '<' ? 0 : t.op.startsWith('2') ? 2 : 1, append: t.op.endsWith('>>'), target });
      i++;
    } else {
      if (empty()) return { error: t.op };
      pipeline.push(cmd);
      cmd = { words: [], redirects: [] };
      if (t.op === '|') continue;
      steps.push({ pipeline, then: t.op === '&' ? ';' : (t.op as Step['then']) });
      pipeline = [];
    }
  }
  if (empty()) {
    if (pipeline.length) return { incomplete: true }; // a line ending in | waits for more
    const last = steps.at(-1);
    if (last && last.then !== ';') return { incomplete: true }; // so does one ending in && or ||
    return { steps };
  }
  pipeline.push(cmd);
  steps.push({ pipeline, then: ';' });
  return { steps };
}
