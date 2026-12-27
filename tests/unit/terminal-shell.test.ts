import { describe, expect, test } from 'bun:test';
import { mimeFor, Vfs, type FsNode } from '../../src/desktop/fs/vfs';
import { grid, human, lsDate, matches, PROGRAMS } from '../../src/desktop/apps/terminal/commands';
import { Shell } from '../../src/desktop/apps/terminal/shell';

const T = '2026-10-07T10:00:00.000Z';
const file = (name: string, content: string, extra: Partial<FsNode> = {}): FsNode => ({ name, kind: 'file', mime: mimeFor(name), content, size: content.length, mtime: T, ...extra });
const dir = (name: string, kids: FsNode[], extra: Partial<FsNode> = {}): FsNode => ({ name, kind: 'dir', size: 4096, mtime: T, children: Object.fromEntries(kids.map((k) => [k.name, k])), ...extra });
const seed = (): FsNode =>
  dir('', [
    dir('etc', [file('hostname', 'aeron\n', { readonly: true })], { readonly: true }),
    dir('root', [], { readonly: true, denied: true }),
    dir('home', [
      dir('ubuntu', [
        dir('Desktop', [file('README.md', '# Hi\n')]),
        dir('Documents', [file('about.md', 'one\ntwo\nthree\n')]),
        dir('Pictures', [file('me.png', 'x')]),
        dir('snap', []),
        file('.bashrc', '# bash\n'),
      ]),
    ], { readonly: true }),
  ], { readonly: true });

/** Runs lines in a fresh shell, and returns everything written and the shell. */
function run(...lines: string[]) {
  const sh = new Shell(new Vfs(seed()), { columns: () => 80, exit: () => {}, open: () => {} }, PROGRAMS);
  let out = '';
  for (const l of lines) sh.run(l, (s) => (out += s));
  return { out, sh };
}

describe('bash', () => {
  test('the prompt sets the title, then prints user@host in bold green and the folder in bold blue', () => {
    const { sh } = run('cd Documents');
    expect(sh.prompt()).toBe('\x1b]0;ubuntu@aeron: ~/Documents\x07\x1b[01;32mubuntu@aeron\x1b[00m:\x1b[01;34m~/Documents\x1b[00m$ ');
  });

  test("cd's messages and status codes are bash's own", () => {
    expect(run('cd nodir').out).toBe('bash: cd: nodir: No such file or directory\n');
    expect(run('cd .bashrc').out).toBe('bash: cd: .bashrc: Not a directory\n');
    expect(run('cd a b; echo $?').out).toBe('bash: cd: too many arguments\n2\n');
    expect(run('cd -').out).toBe('bash: cd: OLDPWD not set\n');
    expect(run('cd /etc', 'cd -').out).toBe('/home/ubuntu\n');
  });

  test('pipes, redirections, && and || and globs', () => {
    const { out, sh } = run('echo hi > note.txt; echo there >> note.txt', 'cat note.txt | wc -l', 'false && echo no || echo yes', 'echo D*');
    expect(out).toBe('2\nyes\nDesktop Documents\n');
    expect(sh.fs.read('/home/ubuntu/note.txt')).toBe('hi\nthere\n');
  });

  test('unknown commands, syntax errors and an unfinished quote', () => {
    expect(run('neofetch; echo $?').out).toBe('neofetch: command not found\n127\n');
    expect(run('| ls').out).toBe("bash: syntax error near unexpected token `|'\n");
    const { sh } = run();
    expect(sh.run('echo "hi', () => {})).toBe('more');
  });

  test('type, alias and history follow ignoreboth', () => {
    expect(run('type ls cd cat').out).toBe("ls is aliased to `ls --color=auto'\ncd is a shell builtin\ncat is /usr/bin/cat\n");
    expect(run('alias ll').out).toBe("alias ll='ls -alF'\n");
    expect(run('pwd', 'pwd', ' true', 'history').out).toBe('/home/ubuntu\n/home/ubuntu\n    1  pwd\n    2  history\n');
  });
});

describe('coreutils', () => {
  test('ls on a terminal: byte order, colours, and the first coloured name gets a reset first', () => {
    expect(run('ls').out).toBe('\x1b[0m\x1b[01;34mDesktop\x1b[0m  \x1b[01;34mDocuments\x1b[0m  \x1b[01;34mPictures\x1b[0m  \x1b[01;34msnap\x1b[0m\n');
    expect(run('ls Pictures | cat').out).toBe('me.png\n');
    expect(run('ls nope').out).toBe("ls: cannot access 'nope': No such file or directory\n");
    expect(run('ls /root').out).toBe("ls: cannot open directory '/root': Permission denied\n");
  });

  test('the grid fills columns top to bottom with the most columns that fit', () => {
    const names = ['alpha', 'b', 'charlie', 'd', 'echo-echo-echo', 'f'];
    expect(grid(names, 30)).toBe('alpha  charlie  echo-echo-echo\nb      d        f\n');
    expect(grid(names, 29)).toBe('alpha    d\nb        echo-echo-echo\ncharlie  f\n');
    expect(grid(['a', 'b', 'c'], 80)).toBe('a  b  c\n');
  });

  test('completions share one column width, the longest name without its slash plus two', () => {
    const dirs = ['Desktop', 'Documents', 'Downloads'].map((name) => ({ name, dir: true }));
    expect(matches(dirs, 80)).toBe('Desktop/   Documents/ Downloads/ \n'); // the last one is padded too
    const files = ['alpha', 'bravo', 'charlie', 'delta'].map((name) => ({ name, dir: false }));
    expect(matches(files, 20)).toBe('alpha    charlie\nbravo    delta\n');
    expect(matches(files, 18)).toBe('alpha\nbravo\ncharlie\ndelta\n'); // columns that fill the line exactly lose one
  });

  test('ls -l dates and -h sizes', () => {
    const now = Date.parse('2026-12-12T12:00:00');
    expect(lsDate('2026-12-01T09:05:00', now)).toBe('Dec  1 09:05');
    expect(lsDate('2025-01-01T09:05:00', now)).toBe('Jan  1  2025');
    expect([human(220), human(4096), human(8500), human(12 * 1024 * 1024)]).toEqual(['220', '4.0K', '8.4K', '12M']);
  });

  test("uutils' and GNU's own error words", () => {
    expect(run('mkdir Desktop').out).toBe('mkdir: Desktop: File exists\n');
    expect(run('rm Desktop').out).toBe("rm: cannot remove 'Desktop': Is a directory\n");
    expect(run('cp Desktop x').out).toBe("cp: -r not specified; omitting directory 'Desktop'\n");
    expect(run('cp nope x').out).toBe("cp: cannot stat 'nope': No such file or directory\n");
    expect(run('rmdir Desktop').out).toBe("rmdir: failed to remove 'Desktop': Directory not empty\n");
    expect(run('touch /etc/x').out).toBe("touch: cannot touch '/etc/x': Permission denied\n");
    expect(run('cat nope Documents/about.md').out).toBe('one\ntwo\nthree\ncat: nope: No such file or directory\n');
  });

  test('head, tail and wc', () => {
    expect(run('head -n 2 Documents/about.md').out).toBe('one\ntwo\n');
    expect(run('tail -1 Documents/about.md').out).toBe('three\n');
    expect(run('wc Documents/about.md').out).toBe(' 3  3 14 Documents/about.md\n');
    expect(run('echo hello | wc').out).toBe('      1       1       6\n');
  });
});

describe('Tab completion', () => {
  test('commands first, then names in the folder, folders marked and spaces escaped', () => {
    const { sh } = run('mkdir "Documents/My Notes"');
    expect(sh.complete('whoa', true).map((c) => c.word)).toEqual(['whoami']);
    expect(sh.complete('Do', false)).toEqual([{ word: 'Documents', shown: 'Documents', dir: true }]);
    expect(sh.complete('~/Documents/M', false).map((c) => c.word)).toEqual(['~/Documents/My\\ Notes']);
    expect(sh.complete('', false).map((c) => c.shown)).toEqual(['.bashrc', 'Desktop', 'Documents', 'Pictures', 'snap']);
  });
});

describe('opening apps', () => {
  test('xdg-open and firefox hand a web address to Firefox, as xdg-open does with the default browser', () => {
    const opened: [string | null, string | undefined][] = [];
    const sh = new Shell(new Vfs(seed()), { columns: () => 80, exit: () => {}, open: (p, a) => void opened.push([p, a]) }, PROGRAMS);
    for (const l of ['xdg-open https://example.com/', 'firefox https://ubuntu.com', 'firefox', 'firefox ~/Desktop', 'snap-store']) sh.run(l, () => {});
    expect(opened).toEqual([['https://example.com/', 'firefox'], ['https://ubuntu.com', 'firefox'], [null, 'firefox'], ['/home/ubuntu/Desktop', 'firefox'], [null, 'app-center']]);
  });

  test('gnome-control-center opens a page of Settings, one inside another, or a search', () => {
    const asked: unknown[] = [];
    const sh = new Shell(new Vfs(seed()), { columns: () => 80, exit: () => {}, open: (_, app, args) => void asked.push([app, args]) }, PROGRAMS);
    for (const l of ['', ' wifi', ' privacy usage', ' system about', ' -s blue']) sh.run(`gnome-control-center${l}`, () => {});
    expect(asked).toEqual([undefined, { page: 'wifi' }, { page: 'usage' }, { page: 'about' }, { search: 'blue' }].map((args) => ['settings', args]));
    expect(run('gnome-control-center -l').out).toStartWith('Available panels:\n\tapplications\n\tbackground\n');
    expect(run('gnome-control-center -l').out).toEndWith('\twwan\n');
  });
});

test('a name that every JavaScript object has built in is no command, alias or variable', () => {
  expect(run('constructor').out).toBe('constructor: command not found\n');
  expect(run('type toString').out).toBe('bash: type: toString: not found\n');
  expect(run('alias valueOf').out).toBe('bash: alias: valueOf: not found\n');
  expect(run('echo [$constructor]').out).toBe('[]\n');
});
