// VTE 0.84's mouse selection (vte.cc, resolve_selection_endpoint), on logical lines.
import type { Run } from './screen';

/** A boundary before `col` of `line`. The newline after a line is in once (line + 1, 0) is. */
export type Pos = { line: number; col: number };
/** The cell under the pointer: an offset in a logical line, and whether it is the right half. */
export type Hit = { line: number; off: number; right: boolean };
/** Where the button went down, where the pointer is now, and the click count: characters, words or lines. */
export type Sel = { a: Hit; b: Hit; mode: 1 | 2 | 3 };

// Letters and digits, and WORD_CHAR_EXCEPTIONS_DEFAULT (vte.cc:108): Ptyxis sets no exceptions of its own.
const WORD = /[\p{L}\p{N}\-#%&+,./=?@\\_~·]/u;
const cmp = (p: Pos, q: Pos) => p.line - q.line || p.col - q.col;
export const empty = ([s, e]: [Pos, Pos]) => cmp(s, e) >= 0;

/** The cell at `cx` cells across visual row `vrow`: soft-wrapped rows count within their line. */
export function locate(lens: number[], cols: number, cx: number, vrow: number): Hit {
  if (vrow < 0) return { line: 0, off: 0, right: false };
  let first = 0;
  for (let line = 0; line < lens.length; line++) {
    const rows = Math.max(1, Math.ceil(lens[line] / cols)); // lens: on-screen lengths, the cursor's cell too
    if (vrow < first + rows) {
      const row = vrow - first;
      // Over the right padding: the row's end, which for the last row is past the text.
      if (cx >= cols) return { line, off: row === rows - 1 ? lens[line] : (row + 1) * cols - 1, right: true };
      const c = Math.floor(Math.max(0, cx));
      return { line, off: row * cols + c, right: cx - c >= 0.5 };
    }
    first += rows;
  }
  const last = lens.length - 1;
  return { line: last, off: lens[last], right: false }; // below the text: its end
}

/** The selected span, in order. `texts` are the lines as they read, without the cursor's cell. */
export function resolve(s: Sel, texts: string[]): [Pos, Pos] {
  const [lo, hi] = (s.a.line - s.b.line || s.a.off - s.b.off || +s.a.right - +s.b.right) <= 0 ? [s.a, s.b] : [s.b, s.a];
  if (s.mode === 3) return [{ line: lo.line, col: 0 }, { line: hi.line + 1, col: 0 }];
  if (s.mode === 2) return [wordStart(lo, texts[lo.line] ?? ''), wordEnd(hi, texts[hi.line] ?? '')];
  return [charPos(lo, texts[lo.line] ?? ''), charPos(hi, texts[hi.line] ?? '')];
}

/** The nearest character boundary, or past the text the start of the next line. */
function charPos(h: Hit, text: string): Pos {
  const b = h.off + (h.right ? 1 : 0);
  return b > text.length ? { line: h.line + 1, col: 0 } : { line: h.line, col: b };
}

/** Back over characters of the same class (word or not), or past the text the newline only. */
function wordStart(h: Hit, text: string): Pos {
  if (h.off >= text.length) return { line: h.line, col: text.length };
  let c = h.off;
  while (c > 0 && WORD.test(text[c - 1]) === WORD.test(text[h.off])) c--;
  return { line: h.line, col: c };
}

function wordEnd(h: Hit, text: string): Pos {
  if (h.off >= text.length) return { line: h.line + 1, col: 0 };
  let c = h.off;
  while (c < text.length - 1 && WORD.test(text[c + 1]) === WORD.test(text[h.off])) c++;
  return { line: h.line, col: c + 1 };
}

/** What of line `i` is selected, and whether its newline is (VTE then paints the row to its right edge). */
export function within(i: number, len: number, [s, e]: [Pos, Pos]): { from: number; to: number; tail: boolean } | null {
  if (i < s.line || i > e.line) return null;
  const from = i === s.line ? Math.min(s.col, len) : 0;
  const to = i === e.line ? Math.min(e.col, len) : len;
  const tail = e.line > i;
  return from < to || tail ? { from, to, tail } : null;
}

/** The selection as text: VTE keeps written spaces, a selected newline is a newline. */
export function selectedText(texts: string[], [s, e]: [Pos, Pos]): string {
  let out = '';
  for (let i = s.line; i < texts.length && i <= e.line; i++) {
    const from = i === s.line ? s.col : 0;
    out += i === e.line ? texts[i].slice(from, e.col) : `${texts[i].slice(from)}\n`;
  }
  return out;
}

/** A line's runs cut where the selection and the cursor (one cell) start and end. */
export function cut(runs: Run[], from: number, to: number, cursor = -1): (Run & { sel: boolean; cur: boolean })[] {
  const out: (Run & { sel: boolean; cur: boolean })[] = [];
  const edges = [from, to, cursor, cursor + 1];
  let at = 0;
  for (const r of runs) {
    const end = at + r.text.length;
    let i = at;
    for (const c of [...new Set(edges.filter((c) => c > at && c < end)), end].sort((x, y) => x - y)) {
      out.push({ ...r, text: r.text.slice(i - at, c - at), sel: i >= from && i < to, cur: i === cursor });
      i = c;
    }
    at = end;
  }
  if (cursor === at) out.push({ text: ' ', sel: false, cur: true }); // the cursor after the text: an empty cell
  return out;
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Copy as HTML (vte.cc, attributes_to_html): a <pre> with <b> for bold and <font color> for colours. */
export function selectedHtml(lines: Run[][], texts: string[], range: [Pos, Pos], colors: string[]): string {
  let out = '<pre>';
  for (let i = range[0].line; i < texts.length && i <= range[1].line; i++) {
    const w = within(i, texts[i].length, range);
    if (!w) continue;
    for (const r of cut(lines[i], w.from, w.to)) {
      if (!r.sel || !r.text) continue;
      const b = r.bold ? `<b>${esc(r.text)}</b>` : esc(r.text);
      out += r.fg === undefined ? b : `<font color="${colors[r.fg].toUpperCase()}">${b}</font>`; // not for the default
    }
    if (w.tail) out += '\n';
  }
  return `${out}</pre>`;
}
