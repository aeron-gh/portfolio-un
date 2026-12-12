// The text a shell writes, with its escape codes, as lines of styled runs: what a terminal shows.

/** A run of text in one style: fg is a palette index (0-15), or none for the default colour. */
export type Run = { text: string; fg?: number; bold?: boolean };
export type Line = Run[];

const ESC = '\x1b';

export class Screen {
  lines: Line[] = [[]];
  private fg: number | undefined;
  private bold = false;

  constructor(private onTitle: (title: string) => void = () => {}) {}

  write(text: string): void {
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === ESC && text[i + 1] === '[') i = this.csi(text, i + 2);
      else if (c === ESC && text[i + 1] === ']') {
        const end = text.slice(i).search(/\x07|\x1b\\/); // OSC ends with BEL or ESC \
        if (end < 0) return;
        const [code, ...rest] = text.slice(i + 2, i + end).split(';');
        if (code === '0' || code === '2') this.onTitle(rest.join(';'));
        i += end + (text[i + end] === ESC ? 1 : 0);
      } else if (c === '\n') this.lines.push([]);
      else if (c === '\r' || c === '\x07' || c === ESC) continue;
      else this.put(c);
    }
  }

  /** A CSI sequence from `at`: colours (m), and clear screen (2J) or home (H). Returns where it ends. */
  private csi(text: string, at: number): number {
    let end = at;
    while (end < text.length && !/[@-~]/.test(text[end])) end++;
    const params = text.slice(at, end).split(';').map((p) => (p === '' ? 0 : Number(p)));
    if (text[end] === 'm') this.sgr(params);
    else if (text[end] === 'J' && params[0] >= 2) this.lines = [[]];
    return end;
  }

  private sgr(params: number[]): void {
    for (let i = 0; i < params.length; i++) {
      const p = params[i];
      if (p === 0) [this.fg, this.bold] = [undefined, false];
      else if (p === 1) this.bold = true;
      else if (p === 22) this.bold = false;
      else if (p >= 30 && p <= 37) this.fg = p - 30;
      else if (p >= 90 && p <= 97) this.fg = p - 90 + 8;
      else if (p === 39) this.fg = undefined;
      else if (p === 38 || p === 48) i += params[i + 1] === 5 ? 2 : 4; // ponytail: 256 and true colours are skipped
    }
  }

  private put(c: string): void {
    const line = this.lines[this.lines.length - 1];
    const last = line.at(-1);
    if (last && last.fg === this.fg && !!last.bold === this.bold) last.text += c;
    else line.push({ text: c, ...(this.fg !== undefined && { fg: this.fg }), ...(this.bold && { bold: true }) });
  }

  /** The plain text, for tests and for Select All. */
  text(): string {
    return this.lines.map((l) => l.map((r) => r.text).join('')).join('\n');
  }
}
