// Ubuntu 26.04's commands: uutils 0.10.0, except GNU 9.7's cp, mv and rm.
import { appFor } from '../open';
import { basename, dirname, HOME, resolvePath, type FsNode } from '../../fs/vfs';
import { inZone } from '../../system/clock';
import { zoneLetters } from '../../system/zones';
import { clockTime, hostName, KERNEL, timeZone } from '../host';
import { USER, why, type Ctx, type Program } from './shell';

// ---- shared ------------------------------------------------------------------

/** os_display: a name needs quotes for shell specials, a space, or a leading ~ # !. */
const needsQuote = (s: string) => /[|&;<>()$`\\"'*?[\]=^{} \t\n]/.test(s) || /^[~#!]/.test(s);
/** 'x', or "x" for a name with a ' in it (os_display unix.rs). */
export const quote = (s: string) => (s.includes("'") && !/["`$\\]/.test(s) ? `"${s}"` : `'${s.replace(/'/g, "'\\''")}'`);
export const maybeQuote = (s: string) => (needsQuote(s) || s === '' ? quote(s) : s);

/** Splits -abc and --long options from the words, up to a -- */
function options(args: string[]): { flags: Set<string>; long: Set<string>; files: string[] } {
  const flags = new Set<string>();
  const long = new Set<string>();
  const files: string[] = [];
  let done = false;
  for (const a of args.slice(1)) {
    if (done || a === '-' || !a.startsWith('-')) files.push(a);
    else if (a === '--') done = true;
    else if (a.startsWith('--')) long.add(a.slice(2));
    else for (const f of a.slice(1)) flags.add(f);
  }
  return { flags, long, files };
}

const path = (c: Ctx, p: string) => resolvePath(p, c.sh.cwd);
const owner = (p: string) => (p === HOME || p.startsWith(`${HOME}/`) ? USER : 'root');
/** 4 KiB blocks, counted in 512-byte units as st_blocks is. */
const blocks = (n: FsNode) => (n.kind === 'dir' ? 8 : Math.ceil(n.size / 4096) * 8);

/** The text a command reads: its files in turn, or its input. Errors go through `fail`. */
function inputs(c: Ctx, files: string[], fail: (name: string, e: unknown) => void): { name: string; text: string }[] {
  if (!files.length) return [{ name: '', text: c.stdin ?? '' }];
  const out: { name: string; text: string }[] = [];
  for (const f of files) {
    if (f === '-') out.push({ name: 'standard input', text: c.stdin ?? '' });
    else
      try {
        out.push({ name: f, text: c.sh.fs.read(path(c, f)) });
      } catch (e) {
        fail(f, e);
      }
  }
  return out;
}

// ---- ls (uutils ls.rs, display.rs, uutils_term_grid) -----------------------------

const EXT_COLOURS: Record<string, string> = {
  ...Object.fromEntries(['tar', 'zip', 'gz', 'xz', 'bz2', 'deb', '7z'].map((e) => [e, '01;31'])),
  ...Object.fromEntries(['avif', 'jpg', 'jpeg', 'gif', 'png', 'svg', 'mkv', 'webm', 'webp', 'mp4'].map((e) => [e, '01;35'])),
  ...Object.fromEntries(['flac', 'mp3', 'ogg'].map((e) => [e, '36'])), // 00;36: nu-ansi-term drops the 00
};
const colourOf = (n: FsNode) => (n.kind === 'dir' ? '01;34' : EXT_COLOURS[n.name.split('.').pop()!.toLowerCase()] ?? null);

/** uutils_term_grid lib.rs:167-239: the most columns that fit, names running down each column. */
export function grid(names: string[], width: number): string {
  const n = names.length;
  if (!n) return '';
  const w = names.map((s) => s.replace(/\x1b\[[0-9;]*m/g, '').length);
  const widest = Math.max(...w);
  const dims = (cols: number) => {
    const rows = Math.ceil(n / cols);
    return { rows, widths: Array.from({ length: cols }, (_, x) => Math.max(0, ...w.slice(x * rows, x * rows + rows))) };
  };
  let best = { rows: n, widths: [widest] }; // one name per line when even one column is too wide
  if (n === 1) best = { rows: 1, widths: w };
  else if (widest + 2 <= width) {
    const min = Math.min(n, Math.floor((width + 2) / (widest + 2)));
    best = dims(min);
    for (let c = min + 1; best.rows > 1 && c <= n && width >= (c - 1) * 2; c++) {
      const d = dims(c);
      if (d.widths.reduce((a, b) => a + b, 0) <= width - (c - 1) * 2) best = d; // not the first that fails: the last that fits
    }
  }
  let out = '';
  for (let y = 0; y < best.rows; y++) {
    const row = best.widths.map((_, x) => y + best.rows * x).filter((i) => i < n);
    out += `${row.map((i, k) => (k < row.length - 1 ? names[i] + ' '.repeat(best.widths[Math.floor(i / best.rows)] - w[i]) : names[i])).join('  ')}\n`;
  }
  return out;
}

/** Readline's completion list (complete.c, rl_display_match_list): one width for every column. */
export function matches(found: { name: string; dir: boolean }[], width: number): string {
  const max = Math.max(...found.map((f) => f.name.length)) + 2; // the slash is not counted (display_matches)
  let limit = Math.floor(width / max);
  if (limit !== 1 && limit * max === width) limit--;
  limit = Math.max(1, limit);
  const rows = Math.ceil(found.length / limit);
  let out = '';
  for (let i = 0; i < rows; i++) {
    for (let j = 0, l = i; j < limit && l < found.length; j++, l += rows) {
      const shown = found[l].name + (found[l].dir ? '/' : ''); // mark-directories
      out += shown + (j + 1 < limit ? ' '.repeat(Math.max(1, max - shown.length)) : ''); // even the row's last name
    }
    out += '\n';
  }
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** display.rs: %b %e %H:%M within half a year, else %b %e  %Y. */
export function lsDate(iso: string, now = clockTime(), zone = timeZone()): string {
  const at = Date.parse(iso);
  const d = inZone(at, zone);
  const age = (now - at) / 1000;
  const day = `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)}`;
  return age >= 0 && age < 15_778_476 ? `${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : `${day}  ${d.getFullYear()}`;
}
/** human.rs: under 1024 as is, else one decimal under 10, rounded up, with K M G. */
export function human(n: number): string {
  if (n < 1024) return String(n);
  let v = n;
  let unit = -1;
  while (v >= 1024 && unit < 3) (v /= 1024), unit++;
  const shown = v < 10 ? (Math.ceil(v * 10) / 10).toFixed(1) : String(Math.ceil(v));
  return `${shown}${'KMGT'[unit]}`;
}

type Entry = { name: string; node: FsNode; path: string };

function ls(c: Ctx): number {
  const { flags, long, files } = options(c.args);
  const color = long.has('color=always') || (long.has('color=auto') && c.tty) || long.has('color');
  const all = flags.has('a');
  const almost = flags.has('A') && !all;
  const isLong = flags.has('l');
  const oneLine = flags.has('1') || (!c.tty && !flags.has('C'));
  let code = 0;
  let resetDone = false;

  const show = (e: Entry) => {
    const name = maybeQuote(e.name);
    const code = color ? colourOf(e.node) : null;
    const mark = flags.has('F') && e.node.kind === 'dir' ? '/' : '';
    if (!code) return name + mark;
    const lead = resetDone ? '' : '\x1b[0m';
    resetDone = true;
    return `${lead}\x1b[${code}m${name}\x1b[0m${mark}`;
  };
  const listing = (entries: Entry[]): string => {
    const quoted = entries.some((e) => needsQuote(e.name));
    const pad = (s: string, e: Entry) => (quoted && c.tty && !needsQuote(e.name) ? ` ${s}` : s);
    if (!isLong) {
      const names = entries.map((e) => pad(show(e), e));
      return oneLine ? names.map((n) => `${n}\n`).join('') : grid(names, c.sh.host.columns());
    }
    const rows = entries.map((e) => {
      const dir = e.node.kind === 'dir';
      const kids = dir ? Object.values(e.node.children ?? {}).filter((k) => k.kind === 'dir').length : 0;
      return {
        mode: dir ? (e.node.denied ? 'drwx------' : 'drwxr-xr-x') : '-rw-r--r--',
        links: String(dir ? 2 + kids : 1),
        user: owner(e.path),
        size: flags.has('h') ? human(e.node.size) : String(e.node.size),
        date: lsDate(e.node.mtime),
        name: pad(show(e), e),
      };
    });
    const width = (k: 'links' | 'user' | 'size') => Math.max(...rows.map((r) => r[k].length));
    const [lw, uw, sw] = [width('links'), width('user'), width('size')];
    return rows.map((r) => `${r.mode} ${r.links.padStart(lw)} ${r.user.padEnd(uw)} ${r.user.padEnd(uw)} ${r.size.padStart(sw)} ${r.date} ${r.name}\n`).join('');
  };
  const sorted = (entries: Entry[]) => entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); // bytes, not locale
  const total = (entries: Entry[]) => {
    const sum = entries.reduce((s, e) => s + blocks(e.node), 0) * 512;
    return `total ${flags.has('h') ? human(sum) : sum / 1024}\n`;
  };

  const targets = files.length ? files : ['.'];
  const plain: Entry[] = [];
  const dirs: Entry[] = [];
  for (const t of targets) {
    const p = path(c, t);
    const node = c.sh.fs.stat(p);
    if (!node) {
      c.err(`ls: cannot access ${quote(t)}: No such file or directory\n`);
      code = 2;
    } else (node.kind === 'dir' && !flags.has('d') ? dirs : plain).push({ name: t, node, path: p });
  }
  let printed = false;
  if (plain.length) (c.out(listing(sorted(plain))), (printed = true));
  for (const d of dirs) {
    if (printed || targets.length > 1) c.out(`${printed ? '\n' : ''}${maybeQuote(d.name)}:\n`);
    printed = true;
    if (d.node.denied) {
      c.err(`ls: cannot open directory ${quote(d.name)}: Permission denied\n`);
      code = 2;
      continue;
    }
    const kids: Entry[] = c.sh.fs
      .list(d.path, { hidden: true })
      .filter((n) => all || almost || !n.name.startsWith('.'))
      .map((n) => ({ name: n.name, node: n, path: `${d.path === '/' ? '' : d.path}/${n.name}` }));
    if (all) {
      const up = c.sh.fs.stat(dirname(d.path))!;
      kids.push({ name: '.', node: d.node, path: d.path }, { name: '..', node: up, path: dirname(d.path) });
    }
    const entries = sorted(kids);
    if (isLong) c.out(total(entries));
    c.out(listing(entries));
  }
  return code;
}

// ---- reading -----------------------------------------------------------------------

/** cat.rs: errors wait until all output is written, and the exit code counts them. */
function cat(c: Ctx): number {
  const { flags, files } = options(c.args);
  const errors: string[] = [];
  let n = 0;
  for (const { text } of inputs(c, files, (f, e) => errors.push(`cat: ${maybeQuote(f)}: ${why(e)}\n`))) {
    if (!flags.has('n')) c.out(text);
    else c.out(text.replace(/[^\n]*\n|[^\n]+$/g, (line) => `${String(++n).padStart(6)}\t${line}`));
  }
  errors.forEach((e) => c.err(e));
  return errors.length;
}

function headTail(c: Ctx, tail: boolean): number {
  const name = tail ? 'tail' : 'head';
  const args = c.args.flatMap((a) => (/^-\d+$/.test(a) ? ['-n', a.slice(1)] : [a]));
  const at = args.indexOf('-n');
  const count = at > 0 ? Number(args.splice(at, 2)[1]) : 10;
  const { files } = options(args);
  let code = 0;
  let first = true;
  const read = inputs(c, files, (f, e) => {
    c.err(`${name}: cannot open ${quote(f)} for reading: ${why(e)}\n`);
    code = 1;
  });
  for (const { name: file, text } of read) {
    if (files.length > 1) c.out(`${first ? '' : '\n'}==> ${file} <==\n`);
    first = false;
    const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
    c.out((tail ? lines.slice(Math.max(0, lines.length - count)) : lines.slice(0, count)).join(''));
  }
  return code;
}

/** wc.rs: lines, words, bytes, each right-aligned to one shared width. */
function wc(c: Ctx): number {
  const { flags, files } = options(c.args);
  const pick = ['l', 'w', 'c', 'm'].filter((f) => flags.has(f));
  const shown = pick.length ? pick : ['l', 'w', 'c'];
  let code = 0;
  const read = inputs(c, files, (f, e) => {
    c.err(`wc: ${maybeQuote(f)}: ${why(e)}\n`);
    code = 1;
  });
  const count = (t: string) => ({ l: (t.match(/\n/g) ?? []).length, w: (t.match(/\S+/g) ?? []).length, c: new TextEncoder().encode(t).length, m: [...t].length });
  const rows = read.map((r) => ({ name: r.name, n: count(r.text) }));
  if (rows.length > 1) rows.push({ name: 'total', n: rows.reduce((s, r) => ({ l: s.l + r.n.l, w: s.w + r.n.w, c: s.c + r.n.c, m: s.m + r.n.m }), { l: 0, w: 0, c: 0, m: 0 }) });
  const one = shown.length === 1;
  const bytes = read.reduce((s, r) => s + (r.name === 'standard input' ? 0 : count(r.text).c), 0);
  const floor = files.includes('-') ? 7 : 1;
  const width = !files.length ? (one ? 1 : 7) : one && files.length === 1 ? 1 : Math.max(floor, bytes ? String(bytes).length : 1); // wc.rs:725-761
  for (const r of rows) {
    const nums = shown.map((k) => String(r.n[k as 'l']).padStart(width)).join(' ');
    c.out(`${nums}${r.name ? ` ${r.name}` : ''}\n`);
  }
  return code;
}

/** sort.rs: the locale's collation in a UTF-8 locale, reversed by -r. */
function sort(c: Ctx): number {
  const { flags, files } = options(c.args);
  const collator = new Intl.Collator('en-US', { numeric: flags.has('n') });
  const lines = inputs(c, files, (f, e) => c.err(`sort: cannot read: ${f}: ${why(e)}\n`))
    .flatMap((r) => r.text.split('\n').filter((l, i, a) => i < a.length - 1 || l))
    .sort(collator.compare);
  if (flags.has('r')) lines.reverse();
  c.out(lines.map((l) => `${l}\n`).join(''));
  return 0;
}

// ---- changing files ----------------------------------------------------------------

/** mkdir.rs: "name: File exists" with no "cannot create directory", and some errors lose the name. */
function mkdir(c: Ctx): number {
  const { flags, files } = options(c.args);
  let code = 0;
  for (const f of files) {
    const p = path(c, f);
    try {
      if (c.sh.fs.exists(p)) {
        if (!flags.has('p')) throw Object.assign(new Error(), { mine: `${maybeQuote(f)}: File exists` });
        if (c.sh.fs.stat(p)!.kind !== 'dir') throw Object.assign(new Error(), { mine: 'Already exists' });
        continue;
      }
      if (flags.has('p')) {
        let at = '';
        for (const seg of p.split('/').filter(Boolean)) if (!c.sh.fs.exists((at += `/${seg}`))) c.sh.fs.mkdir(at);
      } else c.sh.fs.mkdir(p);
    } catch (e) {
      c.err(`mkdir: ${(e as { mine?: string }).mine ?? why(e)}\n`);
      code = 1;
    }
  }
  return code;
}

function rmdir(c: Ctx): number {
  let code = 0;
  for (const f of options(c.args).files) {
    const node = c.sh.fs.stat(path(c, f));
    const reason = !node ? why({ code: 'ENOENT' }) : node.kind !== 'dir' ? 'Not a directory' : Object.keys(node.children ?? {}).length ? 'Directory not empty' : null;
    try {
      if (reason) throw new Error(reason);
      c.sh.fs.remove(path(c, f));
    } catch (e) {
      c.err(`rmdir: failed to remove ${quote(f)}: ${reason ?? why(e)}\n`);
      code = 1;
    }
  }
  return code;
}

function touch(c: Ctx): number {
  let code = 0;
  for (const f of options(c.args).files) {
    const p = path(c, f);
    try {
      c.sh.fs.write(p, c.sh.fs.exists(p) ? c.sh.fs.read(p) : '');
    } catch (e) {
      if (c.sh.fs.stat(p)?.kind === 'dir') continue; // ponytail: a folder's time stays as it was
      c.err(`touch: cannot touch ${quote(f)}: ${why(e)}\n`);
      code = 1;
    }
  }
  return code;
}

/** GNU 9.7 rm.c and remove.c: -r for folders, -f keeps quiet about what is missing. */
function rm(c: Ctx): number {
  const { flags, files } = options(c.args);
  const force = flags.has('f');
  if (!files.length) return force ? 0 : (c.err("rm: missing operand\nTry 'rm --help' for more information.\n"), 1);
  let code = 0;
  for (const f of files) {
    const node = c.sh.fs.stat(path(c, f));
    try {
      if (!node) {
        if (force) continue;
        throw { code: 'ENOENT' };
      }
      if (node.kind === 'dir' && !flags.has('r') && !flags.has('R')) throw { code: 'EISDIR' };
      c.sh.fs.remove(path(c, f));
    } catch (e) {
      c.err(`rm: cannot remove ${quote(f)}: ${why(e)}\n`);
      code = 1;
    }
  }
  return code;
}

/** GNU copy.c: cp and mv into a folder or onto a name, with GNU's own words for each failure. */
function copyMove(c: Ctx, move: boolean): number {
  const name = move ? 'mv' : 'cp';
  const { flags, files } = options(c.args);
  if (files.length < 2) {
    c.err(files.length ? `${name}: missing destination file operand after ${quote(files[0])}\n` : `${name}: missing file operand\n`);
    c.err(`Try '${name} --help' for more information.\n`);
    return 1;
  }
  const target = files.pop()!;
  const tp = path(c, target);
  const intoDir = c.sh.fs.stat(tp)?.kind === 'dir';
  if (files.length > 1 && !intoDir) return c.err(`${name}: target ${quote(target)}: ${c.sh.fs.exists(tp) ? 'Not a directory' : 'No such file or directory'}\n`), 1;
  let code = 0;
  for (const f of files) {
    const sp = path(c, f);
    const node = c.sh.fs.stat(sp);
    const dest = intoDir ? `${tp}/${basename(sp)}` : tp;
    const shown = intoDir ? `${target.replace(/\/$/, '')}/${basename(sp)}` : target;
    try {
      if (!node) throw { msg: `cannot stat ${quote(f)}: No such file or directory` };
      if (!move && node.kind === 'dir' && !flags.has('r') && !flags.has('R')) throw { msg: `-r not specified; omitting directory ${quote(f)}` };
      if (sp === dest) throw { msg: `${quote(f)} and ${quote(shown)} are the same file` };
      try {
        if (c.sh.fs.exists(dest) && c.sh.fs.stat(dest)!.kind !== 'dir') c.sh.fs.remove(dest);
        if (move) c.sh.fs.move(sp, dest);
        else c.sh.fs.copy(sp, dest);
      } catch (e) {
        throw { msg: move ? `cannot move ${quote(f)} to ${quote(shown)}: ${why(e)}` : `cannot create regular file ${quote(shown)}: ${why(e)}` };
      }
    } catch (e) {
      c.err(`${name}: ${(e as { msg: string }).msg}\n`);
      code = 1;
    }
  }
  return code;
}

// ---- about the system ------------------------------------------------------------------

/** uname.rs: -s alone by default, and -a is every field but -p and -i. */
function uname(c: Ctx): number {
  const { flags } = options(c.args);
  // ponytail: the kernel's build date is not in any source read, so -v stops after PREEMPT_DYNAMIC
  const fields: [string, string][] = [['s', 'Linux'], ['n', hostName()], ['r', KERNEL], ['v', '#48-Ubuntu SMP PREEMPT_DYNAMIC'], ['m', 'x86_64'], ['p', 'unknown'], ['i', 'unknown'], ['o', 'GNU/Linux']];
  const all = flags.has('a');
  const picked = fields.filter(([f]) => (all ? !'pi'.includes(f) : flags.has(f)));
  c.out(`${(picked.length ? picked : fields.slice(0, 1)).map(([, v]) => v).join(' ')}\n`);
  return 0;
}

/** date.rs with en_US's date_fmt, "%a %b %e %r %Z %Y": Sat Dec 12 03:06:11 PM IST 2026. */
export function dateText(at = clockTime(), zone = timeZone()): string {
  const d = inZone(at, zone);
  const day = d.toLocaleDateString('en-US', { weekday: 'short' });
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  return `${day} ${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${time} ${zoneLetters(zone, at)} ${d.getFullYear()}`;
}

// ---- apps -------------------------------------------------------------------------------

/** xdg-open and the apps' own commands open a window, a folder in Files, a web address in Firefox. */
function opener(app?: string): Program {
  return (c) => {
    const target = options(c.args).files[0];
    if (!target) return c.sh.host.open(null, app), 0;
    if (/^https?:\/\//i.test(target)) return c.sh.host.open(target, 'firefox'), 0; // x-scheme-handler/https
    const p = path(c, target);
    const node = c.sh.fs.stat(p);
    if (!node && !app) return c.err(`xdg-open: file '${target}' does not exist\n`), 2;
    if (node && !app && !appFor(node)) return c.err(`xdg-open: no method available for opening '${target}'\n`), 3;
    c.sh.host.open(p, app);
    return 0;
  };
}

// default_panels in cc-panel-loader.c.
const PANELS = 'applications background bluetooth color display keyboard mouse multitasking network wifi notifications online-accounts power printers privacy search sharing sound system ubuntu universal-access wacom wellbeing wwan';
/** ponytail: its warnings about an unknown page and about the old names are left out. */
const controlCenter: Program = (c) => {
  const { flags, long, files } = options(c.args);
  if (long.has('version')) return c.out('Local options gnome-control-center 50.3\n'), 0;
  if (flags.has('l') || long.has('list')) return c.out(`Available panels:\n${PANELS.replace(/\S+ ?/g, (p) => `\t${p.trim()}\n`)}`), 0;
  const [panel, inner] = files;
  const page = (['privacy', 'search', 'system'].includes(panel) && inner) || panel;
  c.sh.host.open(null, 'settings', flags.has('s') ? { search: files.join(' ') } : page && { page });
  return 0;
};

/** Installed on Ubuntu, but they need a real system or a full-screen terminal. */
const NOT_HERE = ['nano', 'vi', 'less', 'more', 'man', 'top', 'sudo', 'apt', 'snap', 'python3', 'ssh', 'ping'];

export const PROGRAMS: Record<string, Program> = {
  ls,
  dir: ls,
  cat,
  head: (c) => headTail(c, false),
  tail: (c) => headTail(c, true),
  wc,
  sort,
  mkdir,
  rmdir,
  touch,
  rm,
  cp: (c) => copyMove(c, false),
  mv: (c) => copyMove(c, true),
  whoami: (c) => (c.out(`${USER}\n`), 0),
  hostname: (c) => (c.out(`${hostName()}\n`), 0),
  uname,
  date: (c) => (c.out(`${dateText()}\n`), 0),
  clear: (c) => (c.out('\x1b[H\x1b[2J\x1b[3J'), 0),
  'xdg-open': opener(),
  firefox: opener('firefox'),
  nautilus: opener('files'),
  'gnome-text-editor': opener('text-editor'),
  loupe: opener('image-viewer'),
  papers: opener('document-viewer'),
  ptyxis: (c) => (c.sh.host.open(null, 'terminal'), 0),
  'gnome-control-center': controlCenter,
  'snap-store': (c) => (c.sh.host.open(null, 'app-center'), 0),
  ...Object.fromEntries(NOT_HERE.map((n) => [n, (c: Ctx) => (c.err(`${n}: not available in this terminal\n`), 1)])),
};
