import { describe, expect, test } from 'bun:test';
import { PINNED_DEFAULT, type AppId } from '../../src/desktop/apps/registry';
import { TRASH } from '../../src/desktop/fs/vfs';
import { PINS_KEY, clickAction, dockItems, hotkeyApp, loadPins, owner, pinApp, savePins, unpinApp } from '../../src/desktop/shell/dock';
import { dockMenu } from '../../src/desktop/shell/dock-menu';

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
  test('an app with no windows', () => {
    expect(dockMenu('Test Window', false, [])).toEqual([
      { kind: 'separator', label: 'Test Window' },
      { kind: 'item', id: 'new-window', label: 'New Window' },
      { kind: 'separator' },
      { kind: 'item', id: 'pin', label: 'Pin to Dock' },
    ]);
  });

  test('a pinned app with two windows', () => {
    expect(dockMenu('Test Window', true, [{ id: 'w1', title: 'One' }, { id: 'w2', title: 'Two' }])).toEqual([
      { kind: 'separator', label: 'Test Window' },
      { kind: 'separator', label: 'Open Windows' },
      { kind: 'item', id: 'win:w1', label: 'One' },
      { kind: 'item', id: 'win:w2', label: 'Two' },
      { kind: 'separator' },
      { kind: 'item', id: 'new-window', label: 'New Window' },
      { kind: 'separator' },
      { kind: 'item', id: 'unpin', label: 'Unpin' },
      { kind: 'separator' },
      { kind: 'item', id: 'quit', label: 'Quit 2 Windows' },
    ]);
  });

  test('one window says just Quit', () => {
    expect(dockMenu('Test Window', false, [{ id: 'w1', title: 'One' }]).at(-1)).toEqual({ kind: 'item', id: 'quit', label: 'Quit' });
  });

  test('an app whose launcher has its own New Window lists it once, with its other actions', () => {
    const actions = [{ id: 'new-window', label: 'New Window' }, { id: 'new-private-window', label: 'New Private Window' }];
    expect(dockMenu('Firefox', true, [], actions)).toEqual([
      { kind: 'separator', label: 'Firefox' },
      { kind: 'item', id: 'new-window', label: 'New Window' },
      { kind: 'item', id: 'new-private-window', label: 'New Private Window' },
      { kind: 'separator' },
      { kind: 'item', id: 'unpin', label: 'Unpin' },
    ]);
  });

  test('the Trash cannot be pinned, and offers Empty Trash only when full', () => {
    expect(dockMenu('Trash', null, [])).toEqual([
      { kind: 'separator', label: 'Trash' },
      { kind: 'item', id: 'new-window', label: 'New Window' },
    ]);
    expect(dockMenu('Trash', null, [{ id: 'w1', title: 'Trash' }], [{ id: 'empty-trash', label: 'Empty Trash' }])).toEqual([
      { kind: 'separator', label: 'Trash' },
      { kind: 'separator', label: 'Open Windows' },
      { kind: 'item', id: 'win:w1', label: 'Trash' },
      { kind: 'separator' },
      { kind: 'item', id: 'new-window', label: 'New Window' },
      { kind: 'separator' },
      { kind: 'item', id: 'empty-trash', label: 'Empty Trash' },
      { kind: 'separator' },
      { kind: 'item', id: 'quit', label: 'Quit' },
    ]);
  });
});
