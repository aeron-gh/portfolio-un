// bash 5.3 as Ubuntu 26.04's skel.bashrc sets it up: prompt, aliases, builtins, pipes, redirections.
import { hostName } from '../host';
import { FsError, HOME, resolvePath, type FsNode, type Vfs } from '../../fs/vfs';
import { parse, type Command, type Word } from './parse';

export const USER = 'ubuntu';

/** strerror's words for the file system's error codes (glibc). */
export const STRERROR: Record<string, string> = {
  ENOENT: 'No such file or directory',
  EEXIST: 'File exists',
  ENOTDIR: 'Not a directory',
  EISDIR: 'Is a directory',
  EACCES: 'Permission denied',
  EINVAL: 'Invalid argument',
};
export const why = (e: unknown) => STRERROR[(e as FsError).code] ?? String(e);

/** What a program gets: its words, input, output, and the shell it runs in. */
export type Ctx = { args: string[]; stdin: string | null; out: (s: string) => void; err: (s: string) => void; sh: Shell; tty: boolean };
export type Program = (c: Ctx) => number;
/** What the shell needs from its terminal window. */
export type Host = { columns: () => number; exit: () => void; open: (path: string | null, app?: string, args?: unknown) => void };

// skel.bashrc:78-93, in alias's own byte order
const ALIASES: Record<string, string> = {
  egrep: 'egrep --color=auto',
  fgrep: 'fgrep --color=auto',
  grep: 'grep --color=auto',
  l: 'ls -CF',
  la: 'ls -A',
  ll: 'ls -alF',
  ls: 'ls --color=auto',
};
const KEYWORDS = ['if', 'then', 'else', 'elif', 'fi', 'case', 'esac', 'for', 'while', 'until', 'do', 'done', 'function', 'in', 'time', '{', '}', '!', '[[', ']]'];

export const tilde = (path: string) => (path === HOME ? '~' : path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : path);

/** A copy without the names every object has built in: "constructor" is no command. */
const bare = <T>(list: Record<string, T>): Record<string, T> => Object.assign(Object.create(null), list);

export class Shell {
  cwd = HOME;
  status = 0;
  history: string[] = [];
  /** Read once, as bash does: a new name counts from the next shell on. */
  hostname = hostName();
  aliases = bare<string>(ALIASES);
  env = bare<string>({
    HOME, USER, LOGNAME: USER, SHELL: '/bin/bash', HOSTNAME: this.hostname, TERM: 'xterm-256color', COLORTERM: 'truecolor', LANG: 'en_US.UTF-8', PWD: HOME,
    // ponytail: Ubuntu's usual /etc/environment PATH, a file not in the sources read
    PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:/snap/bin',
  });
  builtins = bare<Program>({
    cd: (c) => this.cd(c),
    pwd: (c) => (c.out(`${this.cwd}\n`), 0),
    echo,
    exit: (c) => {
      c.err('exit\n'); // exit.def:59-62
      this.host.exit();
      return c.args[1] ? Number(c.args[1]) & 255 : this.status;
    },
    history: (c) => (this.history.forEach((line, i) => c.out(`${String(i + 1).padStart(5)}  ${line}\n`)), 0),
    alias: (c) => this.alias(c),
    unalias: (c) => (c.args.slice(1).forEach((n) => delete this.aliases[n]), 0),
    type: (c) => this.type(c),
    export: (c) => (c.args.slice(1).forEach((a) => this.assign(a)), 0),
    true: () => 0,
    false: () => 1,
    help: (c) => {
      // ponytail: help.def's header only, not its two-column list of builtins
      c.out("GNU bash, version 5.3.9(1)-release (x86_64-pc-linux-gnu)\nThese shell commands are defined internally.  Type `help' to see this list.\n");
      c.out("Type `help name' to find out more about the function `name'.\nUse `info bash' to find out more about the shell in general.\n");
      c.out("Use `man -k' or `info' to find out more about commands not in this list.\n\n");
      return 0;
    },
  });

  constructor(
    public fs: Vfs,
    public host: Host,
    public programs: Record<string, Program>,
  ) {
    this.programs = bare(programs);
  }

  /** PS1 from skel.bashrc:59-70: the title, then bold green user@host, then the bold blue folder. */
  prompt(): string {
    const w = tilde(this.cwd);
    const at = `${USER}@${this.hostname.split('.')[0]}`;
    return `\x1b]0;${at}: ${w}\x07\x1b[01;32m${at}\x1b[00m:\x1b[01;34m${w}\x1b[00m$ `;
  }

  /** Runs a line. 'more' means it is unfinished (an open quote, a trailing |), so bash shows PS2. */
  run(line: string, write: (s: string) => void): 'done' | 'more' {
    const parsed = parse(line);
    if ('incomplete' in parsed) return 'more';
    this.remember(line);
    if ('error' in parsed) {
      write(`bash: syntax error near unexpected token \`${parsed.error}'\n`);
      this.status = 2;
      return 'done';
    }
    for (let i = 0; i < parsed.steps.length; i++) {
      const prev = parsed.steps[i - 1]?.then;
      if ((prev === '&&' && this.status !== 0) || (prev === '||' && this.status === 0)) continue;
      this.pipeline(parsed.steps[i].pipeline, write);
    }
    return 'done';
  }

  /** HISTCONTROL=ignoreboth: no line that starts with a space, and no repeat of the last one. */
  private remember(line: string): void {
    const text = line.replace(/\n$/, '');
    if (!text.trim() || text.startsWith(' ') || this.history.at(-1) === text) return;
    this.history.push(text);
    if (this.history.length > 1000) this.history.shift(); // HISTSIZE
  }

  private pipeline(cmds: Command[], write: (s: string) => void): void {
    let stdin: string | null = null;
    cmds.forEach((cmd, i) => {
      let piped = '';
      const last = i === cmds.length - 1;
      this.status = this.exec(cmd, stdin, last ? write : (s) => (piped += s), write, last);
      stdin = piped;
    });
  }

  /** One simple command: expand its words, set up its redirections, then run it. */
  private exec(cmd: Command, stdin: string | null, toOut: (s: string) => void, toErr: (s: string) => void, tty: boolean): number {
    let words = this.aliased(cmd.words).flatMap((w) => this.expand(w));
    const first = words.findIndex((w) => !/^[A-Za-z_]\w*=/.test(w));
    if (first < 0) words.forEach((w) => this.assign(w)); // NAME=value alone sets a variable
    words = first < 0 ? [] : words.slice(first); // ponytail: NAME=value before a command is dropped, not passed on
    let [out, err, files] = [toOut, toErr, [] as { path: string; text: string; append: boolean }[]];
    for (const r of cmd.redirects) {
      if ('toOut' in r) {
        err = out;
        continue;
      }
      const target = this.expand(r.target).join(' ');
      const path = resolvePath(target, this.cwd);
      if (r.fd === 0) {
        try {
          stdin = this.fs.read(path);
        } catch (e) {
          toErr(`bash: ${target}: ${why(e)}\n`);
          return 1;
        }
        continue;
      }
      if (path === '/dev/null') {
        if (r.fd === 1) out = () => {};
        else err = () => {};
        continue;
      }
      const sink = { path, text: '', append: r.append };
      try {
        if (!r.append || !this.fs.exists(path)) this.fs.write(path, ''); // bash opens (and empties) the file first
      } catch (e) {
        toErr(`bash: ${target}: ${why(e)}\n`);
        return 1;
      }
      files.push(sink);
      if (r.fd === 1) out = (s) => (sink.text += s);
      else err = (s) => (sink.text += s);
      tty = r.fd === 1 ? false : tty;
    }
    if (!words.length) return 0;
    const code = this.call(words, stdin, out, err, tty && out === toOut);
    for (const f of files) this.fs.write(f.path, (f.append ? this.fs.read(f.path) : '') + f.text);
    return code;
  }

  private call(args: string[], stdin: string | null, out: (s: string) => void, err: (s: string) => void, tty: boolean): number {
    const name = args[0];
    const ctx: Ctx = { args, stdin, out, err, sh: this, tty };
    const program = this.builtins[name] ?? this.programs[name];
    if (program) return program(ctx);
    if (name.includes('/')) {
      const node = this.fs.stat(resolvePath(name, this.cwd));
      err(`bash: ${name}: ${!node ? STRERROR.ENOENT : node.kind === 'dir' ? STRERROR.EISDIR : STRERROR.EACCES}\n`);
      return node ? 126 : 127;
    }
    // ponytail: command-not-found without its package database, so never "can be installed with"
    err(`${name}: command not found\n`);
    return 127;
  }

  /** Alias expansion of the first word (an unquoted one), then of the alias's own first word. */
  private aliased(words: Word[]): Word[] {
    const seen = new Set<string>();
    let out = words;
    for (;;) {
      const first = out[0];
      const name = first?.length === 1 && first[0].glob ? first[0].text : null;
      if (!name || !(name in this.aliases) || seen.has(name)) return out;
      seen.add(name);
      const parsed = parse(this.aliases[name]);
      const head = 'steps' in parsed ? (parsed.steps[0]?.pipeline[0]?.words ?? []) : [];
      out = [...head, ...out.slice(1)];
    }
  }

  /** A word's ~, $VAR and * expansions: one word, none (an unquoted empty one), or the glob's matches. */
  expand(word: Word): string[] {
    let text = '';
    let pattern = '';
    let quoted = false;
    word.forEach((p, i) => {
      let t = p.text;
      if (i === 0 && p.glob && (t === '~' || t.startsWith('~/'))) t = HOME + t.slice(1);
      if (p.expand) t = t.replace(/\$(\?|\$|\{[A-Za-z_]\w*\}|[A-Za-z_]\w*)/g, (_, v: string) => this.variable(v.replace(/[{}]/g, '')));
      if (!p.glob) quoted = true;
      text += t;
      pattern += p.glob ? t.replace(/\*/g, STAR).replace(/\?/g, ONE) : t; // quoted * and ? stay plain
    });
    if (pattern.includes(STAR) || pattern.includes(ONE)) {
      const matches = this.glob(pattern);
      if (matches.length) return matches;
    }
    return text || quoted ? [text] : [];
  }

  private variable(name: string): string {
    if (name === '?') return String(this.status);
    if (name === '$') return '4242';
    return this.env[name] ?? '';
  }

  /** Matches each path segment in its folder, dotfiles only for a segment that starts with a dot. */
  private glob(pattern: string): string[] {
    const segs = pattern.split('/').filter(Boolean);
    let found = [pattern.startsWith('/') ? '' : '.'];
    segs.forEach((seg, i) => {
      const wild = seg.includes(STAR) || seg.includes(ONE);
      const re = new RegExp(`^${seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll(STAR, '.*').replaceAll(ONE, '.')}$`, 's');
      found = found.flatMap((base) => {
        const dir = resolvePath(base || '/', this.cwd);
        if (!wild) return this.fs.exists(resolvePath(seg, dir)) ? [join(base, seg)] : [];
        let names: FsNode[] = [];
        try {
          names = this.fs.list(dir, { hidden: true });
        } catch {
          return [];
        }
        const fit = names.filter((n) => re.test(n.name) && (seg.startsWith('.') || !n.name.startsWith('.')) && (i === segs.length - 1 || n.kind === 'dir'));
        return fit.map((n) => join(base, n.name));
      });
    });
    return found.sort(new Intl.Collator('en-US').compare); // ponytail: no [abc] classes, bash would match them
  }

  /** Tab's matches for the word at the cursor: commands for a first word, else names in its folder. */
  complete(word: string, first: boolean): { word: string; shown: string; dir: boolean }[] {
    const raw = word.replace(/\\(.)/g, '$1');
    if (first && !raw.includes('/')) {
      const names = new Set([...Object.keys(this.aliases), ...Object.keys(this.builtins), ...Object.keys(this.programs)]);
      return [...names].filter((n) => n.startsWith(raw)).sort().map((n) => ({ word: n, shown: n, dir: false }));
    }
    const cut = raw.lastIndexOf('/') + 1;
    const [head, prefix] = [raw.slice(0, cut), raw.slice(cut)];
    let names: FsNode[] = [];
    try {
      names = this.fs.list(resolvePath(head.startsWith('~') ? HOME + head.slice(1) : head || '.', this.cwd), { hidden: true });
    } catch {
      return [];
    }
    const escape = (s: string) => s.replace(/([ '"()&;|<>$`\\!*?[\]{}#~])/g, '\\$1');
    return names
      .filter((n) => n.name.startsWith(prefix)) // match-hidden-files is on: dotfiles match an empty prefix too
      .map((n) => ({ word: word.slice(0, word.lastIndexOf('/') + 1) + escape(n.name), shown: n.name, dir: n.kind === 'dir' }))
      .sort((a, b) => (a.shown < b.shown ? -1 : 1));
  }

  private assign(word: string): void {
    const at = word.indexOf('=');
    if (at > 0) this.env[word.slice(0, at)] = word.slice(at + 1);
  }

  // ---- builtins that need the shell ------------------------------------------

  /** cd.def: no word goes home, - goes back and prints where, and the errors are the C library's. */
  private cd(c: Ctx): number {
    const [, ...rest] = c.args;
    if (rest.length > 1) return c.err('bash: cd: too many arguments\n'), 2;
    let target = rest[0] ?? this.env.HOME;
    if (target === '') return c.err('bash: cd: null directory\n'), 1;
    if (target === '-') {
      if (!this.env.OLDPWD) return c.err('bash: cd: OLDPWD not set\n'), 1;
      target = this.env.OLDPWD;
    }
    const path = resolvePath(target, this.cwd);
    const node = this.fs.stat(path);
    const problem = !node ? 'ENOENT' : node.kind !== 'dir' ? 'ENOTDIR' : node.denied ? 'EACCES' : null;
    if (problem) return c.err(`bash: cd: ${target}: ${STRERROR[problem]}\n`), 1;
    [this.env.OLDPWD, this.cwd, this.env.PWD] = [this.cwd, path, path];
    if (rest[0] === '-') c.out(`${path}\n`);
    return 0;
  }

  private alias(c: Ctx): number {
    const quote = (v: string) => `'${v.replace(/'/g, "'\\''")}'`;
    if (c.args.length === 1) {
      for (const n of Object.keys(this.aliases).sort()) c.out(`alias ${n}=${quote(this.aliases[n])}\n`);
      return 0;
    }
    let code = 0;
    for (const a of c.args.slice(1)) {
      const at = a.indexOf('=');
      if (at > 0) this.aliases[a.slice(0, at)] = a.slice(at + 1);
      else if (a in this.aliases) c.out(`alias ${a}=${quote(this.aliases[a])}\n`);
      else (c.err(`bash: alias: ${a}: not found\n`), (code = 1));
    }
    return code;
  }

  private type(c: Ctx): number {
    let code = 0;
    for (const n of c.args.slice(1)) {
      if (n in this.aliases) c.out(`${n} is aliased to \`${this.aliases[n]}'\n`);
      else if (KEYWORDS.includes(n)) c.out(`${n} is a shell keyword\n`);
      else if (n in this.builtins) c.out(`${n} is a shell builtin\n`);
      else if (n in this.programs) c.out(`${n} is /usr/bin/${n}\n`);
      else (c.err(`bash: type: ${n}: not found\n`), (code = 1));
    }
    return code;
  }
}

const [STAR, ONE] = ['\uE000', '\uE001']; // unquoted * and ?, kept apart from literal ones
const join = (base: string, name: string) => (base === '' ? `/${name}` : base === '.' ? name : `${base}/${name}`);

/** echo.def: only -n, -e and -E are options, and -e's escapes come from strtrans.c. */
function echo(c: Ctx): number {
  const args = c.args.slice(1);
  let [newline, escapes] = [true, false];
  while (args.length && /^-[neE]+$/.test(args[0])) {
    for (const f of args.shift()!.slice(1)) [newline, escapes] = f === 'n' ? [false, escapes] : [newline, f === 'e'];
  }
  let text = args.join(' ');
  if (escapes) {
    const cut = text.indexOf('\\c');
    if (cut >= 0) [text, newline] = [text.slice(0, cut), false];
    const map: Record<string, string> = { a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', '\\': '\\' };
    text = text.replace(/\\(0[0-7]{0,3}|x[0-9a-fA-F]{1,2}|[abeEfnrtv\\])/g, (_, s: string) =>
      s[0] === '0' ? String.fromCharCode(parseInt(s.slice(1) || '0', 8)) : s[0] === 'x' ? String.fromCharCode(parseInt(s.slice(1), 16)) : map[s],
    );
  }
  c.out(newline ? `${text}\n` : text);
  return 0;
}
