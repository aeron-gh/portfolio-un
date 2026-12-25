import { describe, expect, test } from 'bun:test';
import { PINNED_DEFAULT, type AppId } from '../../src/desktop/apps/registry';
import { TRASH } from '../../src/desktop/fs/vfs';
import { PINS_KEY, clickAction, dockItems, hotkeyApp, loadPins, owner, pinApp, savePins, unpinApp } from '../../src/desktop/shell/dock';
import { dockMenu, inOrder } from '../../src/desktop/shell/dock-menu';
import { previewSize } from '../../src/desktop/shell/window-copy';

const memory = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; }, data };
};
const input = (over: Partial<Parameters<typeof dockItems>[0]> = {}) => ({
  pins: [...PINNED_DEFAULT] as AppId[],
  running: [] as AppId[],
  focusedApp: null,
  windows: () => 0,
  available: () => false,
  trash: { show: false, full: false },
  ...over,
});

describe('dock items', () => {
  test('a visitor sees no app tiles while no real app is built', () => {
    expect(dockItems(input())).toEqual([]);
  });

  test('pinned apps first, a divider, then running unpinned apps and the trash', () => {
    const items = dockItems(input({
      pins: ['test-utility'],
      running: ['test-window', 'test-utility'],
      focusedApp: 'test-window',
      windows: (a) => (a === 'test-window' ? 2 : 0),
      available: () => true,
      trash: { show: true, full: false },
    }));
    expect(items).toEqual([
      { kind: 'app', app: 'test-utility', pinned: true, windows: 0, focused: false },
      { kind: 'separator' },
      { kind: 'app', app: 'test-window', pinned: false, windows: 2, focused: true },
      { kind: 'trash', full: false, windows: 0, focused: false },
    ]);
  });

  test('no divider without pinned apps, or with nothing after them', () => {
    const kinds = (over: Parameters<typeof input>[0]) => dockItems(input({ available: () => true, ...over })).map((i) => i.kind);
    expect(kinds({ pins: [], running: ['test-window'], trash: { show: true, full: false } })).toEqual(['app', 'trash']);
    expect(kinds({ pins: ['test-window'] })).toEqual(['app']);
  });

  test('the trash shows its own windows and focus', () => {
    const items = dockItems(input({ focusedApp: 'trash', windows: (o) => (o === 'trash' ? 2 : 0), trash: { show: true, full: true } }));
    expect(items.at(-1)).toEqual({ kind: 'trash', full: true, windows: 2, focused: true });
  });

  test('focus-or-appspread: launch, focus, or spread', () => {
    expect(clickAction(0, false)).toBe('launch');
    expect(clickAction(1, false)).toBe('focus');
    expect(clickAction(1, true)).toBe('focus');
    expect(clickAction(3, false)).toBe('focus');
    expect(clickAction(2, true)).toBe('spread');
  });

  test('Super+number picks the nth app tile', () => {
    const items = dockItems(input({ pins: ['test-window', 'test-utility'], available: () => true, trash: { show: true, full: true } }));
    expect(hotkeyApp(items, 2)).toBe('test-utility');
    expect(hotkeyApp(items, 3)).toBeNull();
  });
});

describe('window owner (isolate-locations)', () => {
  const places = { a: ['/home/ubuntu', `${TRASH}/old`], b: ['/home/ubuntu/Documents'], c: [TRASH] };
  test('a Files window with any tab in the Trash belongs to the Trash icon', () => {
    expect(owner({ id: 'a', app: 'files' }, places)).toBe('trash');
    expect(owner({ id: 'c', app: 'files' }, places)).toBe('trash');
  });
  test('other Files windows, and windows with no tabs, stay with Files', () => {
    expect(owner({ id: 'b', app: 'files' }, places)).toBe('files');
    expect(owner({ id: 'dialog', app: 'files' }, places)).toBe('files');
  });
  test('a folder whose name only starts like the Trash is not in it', () => {
    expect(owner({ id: 'x', app: 'files' }, { x: [`${TRASH}-not`] })).toBe('files');
  });
  test('other apps keep their own', () => {
    expect(owner({ id: 'a', app: 'text-editor' }, places)).toBe('text-editor');
  });
});

describe('pins', () => {
  test('saved pins round-trip, without duplicates', () => {
    const m = memory();
    expect(savePins(m, ['help', 'help', 'files'])).toBe(true);
    expect(loadPins(m)).toEqual(['help', 'files']);
  });

  test('bad saved pins fall back to the defaults', () => {
    expect(loadPins(null)).toEqual(PINNED_DEFAULT);
    expect(loadPins(memory({ [PINS_KEY]: '{oops' }))).toEqual(PINNED_DEFAULT);
    expect(loadPins(memory({ [PINS_KEY]: '["files", "nope"]' }))).toEqual(PINNED_DEFAULT);
    expect(loadPins(memory({ [PINS_KEY]: '"files"' }))).toEqual(PINNED_DEFAULT);
    expect(savePins({ getItem: () => null, setItem: () => { throw new Error('quota'); } }, ['files'])).toBe(false);
  });

  test('pin and unpin', () => {
    expect(pinApp(['files'], 'help')).toEqual(['files', 'help']);
    expect(pinApp(['files'], 'files')).toEqual(['files']);
    expect(unpinApp(['files', 'help'], 'files')).toEqual(['help']);
  });
});

describe('dock right-click menu (ubuntu-dock)', () => {
  const win = (id: string, title: string, here = true) => ({ id, title, here });
  /** One line per item: | a line, > the fold, . inside it, ~ indented. */
  const lines = (...a: Parameters<typeof dockMenu>) =>
    dockMenu(...a).map((i) => (i.inside ? '.' : '') + (i.kind === 'separator' ? `|${i.label ?? ''}` : `${i.fold ? '>' : ''}${i.ornament ? '~' : ''}${i.label}${i.disabled ? ' (off)' : ''}`));

  test('an app with no windows', () => {
    expect(lines('Test Window', false, [])).toEqual(['|Test Window', 'New Window', '|', 'Pin to Dock']);
  });

  test('a pinned app with two windows: they are inside All Windows', () => {
    const wins = [win('w1', 'One'), win('w2', 'Two')];
    expect(lines('Test Window', true, wins)).toEqual(['|Test Window', '>All Windows', '.One', '.Two', '|', 'New Window', '|', 'Unpin', '|', 'Quit 2 Windows']);
    expect(dockMenu('Test Window', true, wins)[2]).toEqual({ kind: 'item', id: 'win:w1', label: 'One', inside: true });
  });

  test('a line before the windows of other workspaces, unless there are only those', () => {
    expect(lines('A', true, [win('w1', 'One'), win('w2', 'Two', false), win('w3', 'Three', false)]).slice(1, 6)).toEqual(['>All Windows', '.One', '.|', '.Two', '.Three']);
    expect(lines('A', true, [win('w2', 'Two', false)]).slice(1, 4)).toEqual(['>All Windows', '.Two', '|']);
  });

  test('one window says just Quit; after the last one closed the menu keeps both rows', () => {
    expect(lines('Test Window', false, [win('w1', 'One')]).at(-1)).toBe('Quit');
    expect(lines('Test Window', true, [], { quit: 1 })).toEqual(['|Test Window', 'All Windows (off)', '|', 'New Window', '|', 'Unpin', '|', 'Quit'].map((l) => l.replace(/^All/, '>All')));
  });

  test('an app whose launcher has its own New Window lists it once, with its other actions; a snap has App Details', () => {
    const actions = [{ id: 'new-window', label: 'New Window' }, { id: 'new-private-window', label: 'New Private Window' }];
    expect(lines('Firefox', true, [], { actions, snap: true })).toEqual(['|Firefox', 'New Window', 'New Private Window', '|', 'Unpin', '|', 'App Details']);
  });

  test('what the app adds comes under New Window, indented, with no line between', () => {
    expect(lines('Files', true, [], { added: [{ id: 'folder:/d', label: 'Documents' }] })).toEqual(['|Files', 'New Window', '~Documents', '|', 'Unpin']);
  });

  test('the Trash cannot be pinned, and offers Empty Trash only when full', () => {
    expect(lines('Trash', null, [])).toEqual(['|Trash', 'New Window']);
    expect(lines('Trash', null, [win('w1', 'Trash')], { actions: [{ id: 'empty-trash', label: 'Empty Trash' }] })).toEqual(['|Trash', '>All Windows', '.Trash', '|', 'New Window', '|', 'Empty Trash', '|', 'Quit']);
  });

  test('its windows: this workspace first, minimised ones after the others, then the one used last', () => {
    const w = (id: string, workspace: number, z: number, minimized = false) => ({ id, workspace, z, minimized });
    expect(inOrder([w('far', 1, 9), w('old', 0, 1), w('small', 0, 8, true), w('new', 0, 5)], 0).map((x) => x.id)).toEqual(['new', 'old', 'small', 'far']);
  });

  test('a picture is 250 by 150 at most, with the shadow of a window that is not maximised', () => {
    expect(previewSize(890, 550, 'gtk4')).toEqual({ w: 235, h: 150, scale: 0.25, x: 25, y: 25 }); // measured
    const full = previewSize(1853, 1048, 'none');
    expect([full.w.toFixed(2), full.h.toFixed(2), full.x, full.y]).toEqual(['250.00', '141.39', 0, 0]); // measured
    expect(previewSize(50, 40, 'gtk4')).toEqual({ w: 100, h: 90, scale: 1, x: 25, y: 25 });
    expect(previewSize(48, 48, 'firefox')).toEqual({ w: 100, h: 100, scale: 1, x: 26, y: 23 });
  });
});
