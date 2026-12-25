import { describe, expect, test } from 'bun:test';
import {
  CASCADE, HEADER_KEEP, appearsFocused, appWindows, closeWin, createWm, fitWin, focusWin, grabFromMaximized, groupTiles, minimizeWin, moveToWorkspace,
  moveWin, openWin, resizeRect, rootOf, runningApps, setArea, setRect, setWorkspaces, switchWorkspace, tileRect, tileWin, toggleMaximize, topmost, unmaximizeWin,
  visibleWins, workspaceCount, type Wm,
} from '../../src/desktop/wm/windows';

const AREA = { x: 66, y: 32, w: 1214, h: 768 };
const SIZE = { w: 600, h: 400, minW: 300, minH: 200 };
const fresh = (): Wm => createWm({ ...AREA });
const win = (wm: Wm, id: string) => wm.wins.find((w) => w.id === id)!;
const setRectOf = (wm: Wm, id: string, r: { x: number; y: number; w: number; h: number }) => setRect(wm, id, r);

describe('opening and focus', () => {
  test('new windows open centred in the work area, then cascade by 50px', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    expect(win(wm, a).rect).toEqual({ x: 66 + 307, y: 32 + 184, w: 600, h: 400 });
    const b = openWin(wm, 'test-window', SIZE, 'B');
    expect(win(wm, b).rect).toEqual({ x: 66 + 307 + CASCADE, y: 32 + 184 + CASCADE, w: 600, h: 400 });
    expect(wm.focused).toBe(b);
  });

  test('with no room down the diagonal, the next window opens 50px right of the centre, then back on it', () => {
    const wm = createWm({ x: 66, y: 32, w: 1854, h: 1048 });
    const big = { w: 1280, h: 972, minW: 300, minH: 200 };
    const at = () => win(wm, openWin(wm, 'firefox', big, '')).rect;
    expect([at(), at(), at()].map((r) => [r.x, r.y])).toEqual([[353, 70], [403, 70], [453, 70]]); // the first two measured on Ubuntu
    for (let i = 0; i < 2; i++) at();
    expect([at(), at()].map((r) => r.x)).toEqual([603, 353]); // a sixth step would leave the screen
  });

  test('a moved window within 15px of the centre still counts as there; one further away does not', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    moveWin(wm, a, 66 + 307 + 14, 32 + 184 - 14);
    expect(win(wm, openWin(wm, 'test-window', SIZE, 'B')).rect).toMatchObject({ x: 66 + 307 + 64, y: 32 + 184 + 36 });
    moveWin(wm, a, 66 + 307 + 15, 32 + 184);
    expect(win(wm, openWin(wm, 'test-window', SIZE, 'C')).rect).toMatchObject({ x: 66 + 307, y: 32 + 184 });
  });

  test('a window larger than the work area is shrunk to fit', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', { w: 5000, h: 5000, minW: 300, minH: 200 }, 'Big');
    expect(win(wm, a).rect).toEqual({ ...AREA });
  });

  test('focus raises, un-minimises and follows the window to its workspace', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const b = openWin(wm, 'test-window', SIZE, 'B');
    minimizeWin(wm, a);
    focusWin(wm, a);
    expect(win(wm, a).minimized).toBe(false);
    expect(topmost(wm)?.id).toBe(a);
    expect(visibleWins(wm).map((w) => w.id)).toEqual([b, a]);
  });

  test('closing the focused window focuses the next one in front', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const b = openWin(wm, 'test-utility', SIZE, 'B');
    closeWin(wm, b);
    expect(wm.focused).toBe(a);
    closeWin(wm, a);
    expect(wm.focused).toBeNull();
  });

  test('minimising moves focus; minimising an already minimised window does nothing', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const b = openWin(wm, 'test-window', SIZE, 'B');
    minimizeWin(wm, b);
    expect(wm.focused).toBe(a);
    const z = win(wm, b).z;
    minimizeWin(wm, b);
    expect(win(wm, b).z).toBe(z);
    expect(wm.focused).toBe(a);
  });

  test('app windows are listed most recent first; running apps in launch order', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    openWin(wm, 'test-utility', SIZE, 'U');
    const c = openWin(wm, 'test-window', SIZE, 'C');
    focusWin(wm, a);
    expect(appWindows(wm, 'test-window').map((w) => w.id)).toEqual([a, c]);
    expect(runningApps(wm)).toEqual(['test-window', 'test-utility']);
  });
});

describe('attached modal dialogs (attach-modal-dialogs, on in Ubuntu)', () => {
  const DIALOG = { w: 400, h: 200, minW: 300, minH: 150 };
  const setup = () => {
    const wm = fresh();
    const parent = openWin(wm, 'text-editor', SIZE, 'Notes');
    const dialog = openWin(wm, 'files', DIALOG, 'Save a File', undefined, { parent });
    return { wm, parent, dialog };
  };

  test('its parent looks focused with it, and other windows do not', () => {
    const { wm, parent, dialog } = setup();
    expect([parent, dialog].map((id) => appearsFocused(wm, id))).toEqual([true, true]);
    const other = openWin(wm, 'files', SIZE, 'Home');
    expect([parent, dialog, other].map((id) => appearsFocused(wm, id))).toEqual([false, false, true]);
  });

  test('it opens centred on its parent both ways (constrain_modal_dialog), above it and focused', () => {
    const wm = fresh();
    const parent = openWin(wm, 'text-editor', SIZE, 'Notes');
    moveWin(wm, parent, AREA.x + 10, AREA.y + 20); // away from where a new window opens
    const dialog = openWin(wm, 'files', DIALOG, 'Save a File', undefined, { parent });
    expect(win(wm, dialog).rect).toEqual({ x: AREA.x + 10 + 300 - 200, y: AREA.y + 20 + 200 - 100, w: 400, h: 200 });
    expect(win(wm, dialog).z).toBeGreaterThan(win(wm, parent).z);
    expect(wm.focused).toBe(dialog);    expect(win(wm, dialog).app).toBe('text-editor'); // shell-window-tracker: a dialog is its window's app's
  });

  test('it stays on screen when its parent is near the edge', () => {
    const { wm, parent, dialog } = setup();
    setRectOf(wm, parent, { x: AREA.x, y: AREA.y, w: 300, h: 150 });
    expect(win(wm, dialog).rect).toMatchObject({ x: AREA.x, y: AREA.y });
  });

  test('it follows its parent: moved, maximised, or sent to another workspace', () => {
    const { wm, parent, dialog } = setup();
    moveWin(wm, parent, AREA.x + 10, AREA.y + 20);
    expect(win(wm, dialog).rect).toMatchObject({ x: AREA.x + 10 + 100, y: AREA.y + 20 + 100 });
    toggleMaximize(wm, parent);
    expect(win(wm, dialog).rect).toMatchObject({ x: AREA.x + 607 - 200, y: AREA.y + 384 - 100 });
    moveToWorkspace(wm, parent, 1);
    expect(win(wm, dialog).workspace).toBe(1);
  });

  test('a drag on it grabs the window it is attached to (get_first_freefloating_window); alone it never moves', () => {
    const { wm, parent, dialog } = setup();
    expect(rootOf(wm, win(wm, dialog)).id).toBe(parent);
    expect(rootOf(wm, win(wm, parent)).id).toBe(parent);
    const d = { ...win(wm, dialog).rect };
    moveWin(wm, dialog, d.x - 50, d.y + 30);
    expect(win(wm, dialog).rect).toEqual(d);
  });

  test('focusing the parent focuses the dialog (get_modal_transient), stacked just above it', () => {
    const { wm, parent, dialog } = setup();
    const other = openWin(wm, 'test-window', SIZE, 'Other');
    focusWin(wm, parent);
    expect(wm.focused).toBe(dialog);
    expect(win(wm, dialog).z).toBeGreaterThan(win(wm, parent).z);
    expect(win(wm, parent).z).toBeGreaterThan(win(wm, other).z);
  });

  test('it cannot be minimised, maximised or tiled itself; minimising the parent hides it', () => {
    const { wm, parent, dialog } = setup();
    minimizeWin(wm, dialog);
    toggleMaximize(wm, dialog);
    tileWin(wm, dialog, 'left');
    expect(win(wm, dialog)).toMatchObject({ minimized: false, state: 'normal' });
    minimizeWin(wm, parent);
    expect(visibleWins(wm).map((w) => w.id)).not.toContain(dialog);
  });

  test('closing the parent closes the dialog with it', () => {
    const { wm, parent, dialog } = setup();
    closeWin(wm, parent);
    expect(wm.wins.find((w) => w.id === dialog)).toBeUndefined();
  });

  test('a window sent to another workspace takes focus away only if it or its dialog had it', () => {
    const { wm, parent, dialog } = setup();
    const other = openWin(wm, 'test-window', SIZE, 'Other');
    const third = openWin(wm, 'test-window', SIZE, 'Third');
    focusWin(wm, parent);
    expect(wm.focused).toBe(dialog);
    moveToWorkspace(wm, parent, 1);
    expect(wm.focused).toBe(third);
    wm.focused = null;
    moveToWorkspace(wm, other, 1);
    expect(wm.focused).toBeNull();
  });

  test('closing the dialog gives focus back to the parent', () => {
    const { wm, parent, dialog } = setup();
    closeWin(wm, dialog);
    expect(wm.focused).toBe(parent);
  });
});

describe('fitting a window to its content', () => {
  test('it takes the measured height, and width when given, and is centred again', () => {
    const wm = fresh();
    const id = openWin(wm, 'files', { w: 480, h: 294, minW: 300, minH: 100 }, '');
    fitWin(wm, id, 500.4);
    expect(win(wm, id).rect).toEqual({ x: 66 + 367, y: 32 + 134, w: 480, h: 500 });
    fitWin(wm, id, 162, 300);
    expect(win(wm, id).rect).toEqual({ x: 66 + 457, y: 32 + 303, w: 300, h: 162 });
  });

  test('it cascades at its new size too, and half of an odd height rounds down by itself', () => {
    const wm = createWm({ x: 66, y: 32, w: 1854, h: 1048 });
    const [a, b] = [openWin(wm, 'terminal', SIZE, ''), openWin(wm, 'terminal', SIZE, '')];
    for (const id of [a, b]) fitWin(wm, id, 489, 652);
    expect(win(wm, a).rect).toEqual({ x: 667, y: 312, w: 652, h: 489 }); // measured on Ubuntu
    expect(win(wm, b).rect).toMatchObject({ x: 717, y: 362 });
  });

  test('an app resizing itself later keeps its top-left corner: Mutter places a window once', () => {
    const wm = fresh();
    const id = openWin(wm, 'terminal', { w: 652, h: 489, minW: 360, minH: 294 }, '');
    const { x, y } = win(wm, id).rect;
    fitWin(wm, id, 585, 812, true);
    expect(win(wm, id).rect).toEqual({ x, y, w: 812, h: 585 });
  });

  test('never below its minimum, never beyond the work area', () => {
    const wm = fresh();
    const id = openWin(wm, 'files', { w: 480, h: 294, minW: 300, minH: 100 }, '');
    fitWin(wm, id, 50, 100);
    expect(win(wm, id).rect).toMatchObject({ w: 300, h: 100 });
    fitWin(wm, id, 5000, 5000);
    expect(win(wm, id).rect).toEqual({ ...AREA });
  });
});

describe('maximise, tile, restore', () => {
  test('an alert shown as its own window cannot be resized, so it cannot be maximised or tiled either', () => {
    const wm = fresh();
    const id = openWin(wm, 'files', { w: 300, h: 160, minW: 300, minH: 160 }, '', undefined, { alert: true });
    expect(win(wm, id).alert).toBe(true);
    toggleMaximize(wm, id);
    expect(win(wm, id).state).toBe('normal');
    tileWin(wm, id, 'left');
    expect(win(wm, id).state).toBe('normal');
  });

  test('maximise fills the work area and restores the previous frame', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const before = { ...win(wm, a).rect };
    toggleMaximize(wm, a);
    expect(win(wm, a).state).toBe('maximized');
    expect(win(wm, a).rect).toEqual(AREA);
    toggleMaximize(wm, a);
    expect(win(wm, a).state).toBe('normal');
    expect(win(wm, a).rect).toEqual(before);
  });

  test('tiling takes half the work area; tiling the same side again restores', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const before = { ...win(wm, a).rect };
    tileWin(wm, a, 'left');
    expect(win(wm, a).rect).toEqual(tileRect(AREA, 'left'));
    expect(tileRect(AREA, 'right')).toEqual({ x: 66 + 607, y: 32, w: 607, h: 768 });
    tileWin(wm, a, 'right');
    expect(win(wm, a).state).toBe('tiled-right');
    tileWin(wm, a, 'right');
    expect(win(wm, a).rect).toEqual(before);
  });

  test('quarters and top/bottom halves split the work area', () => {
    expect(tileRect(AREA, 'tl')).toEqual({ x: 66, y: 32, w: 607, h: 384 });
    expect(tileRect(AREA, 'br')).toEqual({ x: 673, y: 416, w: 607, h: 384 });
    expect(tileRect(AREA, 'top')).toEqual({ x: 66, y: 32, w: 1214, h: 384 });
    expect(tileRect(AREA, 'bottom')).toEqual({ x: 66, y: 416, w: 1214, h: 384 });
  });

  test('maximising a tiled window still restores the original normal frame', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const before = { ...win(wm, a).rect };
    tileWin(wm, a, 'left');
    toggleMaximize(wm, a);
    toggleMaximize(wm, a);
    expect(win(wm, a).rect).toEqual(before);
  });

  test('Super+Down restores a maximised or tiled window and leaves a normal one alone', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const before = { ...win(wm, a).rect };
    unmaximizeWin(wm, a);
    expect(win(wm, a).rect).toEqual(before);
    toggleMaximize(wm, a);
    unmaximizeWin(wm, a);
    expect(win(wm, a).state).toBe('normal');
    expect(win(wm, a).rect).toEqual(before);
  });

  test('grabbing a maximised window restores its size under the pointer', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    toggleMaximize(wm, a);
    // pointer at 25% across the maximised header bar
    const px = AREA.x + AREA.w * 0.25;
    grabFromMaximized(wm, a, px);
    const r = win(wm, a).rect;
    expect(win(wm, a).state).toBe('normal');
    expect(r.w).toBe(600);
    expect(r.x).toBe(Math.round(px - 600 * 0.25));
    expect(r.y).toBe(AREA.y);
  });
});

describe('moving and resizing', () => {
  test('moving clamps so the header bar stays reachable', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    moveWin(wm, a, -5000, -5000);
    expect(win(wm, a).rect.x).toBe(AREA.x - 600 + HEADER_KEEP);
    expect(win(wm, a).rect.y).toBe(AREA.y);
    moveWin(wm, a, 99999, 99999);
    expect(win(wm, a).rect.x).toBe(AREA.x + AREA.w - HEADER_KEEP);
    expect(win(wm, a).rect.y).toBe(AREA.y + AREA.h - HEADER_KEEP);
  });

  test('resizing keeps the minimum size from every edge', () => {
    const start = { x: 400, y: 300, w: 600, h: 400 };
    expect(resizeRect(start, 'se', 100, 50, 300, 200, AREA)).toEqual({ x: 400, y: 300, w: 700, h: 450 });
    expect(resizeRect(start, 'w', 500, 0, 300, 200, AREA)).toEqual({ x: 700, y: 300, w: 300, h: 400 });
    expect(resizeRect(start, 'n', 0, 300, 300, 200, AREA)).toEqual({ x: 400, y: 500, w: 600, h: 200 });
  });

  test('the top edge cannot be dragged above the work area', () => {
    const start = { x: 400, y: 100, w: 600, h: 400 };
    expect(resizeRect(start, 'n', 0, -500, 300, 200, AREA)).toEqual({ x: 400, y: 32, w: 600, h: 468 });
  });

  test('a smaller browser re-fits maximised and tiled windows and pulls normal ones back in', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const b = openWin(wm, 'test-window', SIZE, 'B');
    const c = openWin(wm, 'test-window', SIZE, 'C');
    toggleMaximize(wm, a);
    tileWin(wm, b, 'right');
    moveWin(wm, c, AREA.x + AREA.w - HEADER_KEEP, AREA.y + 500);
    const small = { x: 66, y: 32, w: 600, h: 400 };
    setArea(wm, small);
    expect(win(wm, a).rect).toEqual(small);
    expect(win(wm, b).rect).toEqual(tileRect(small, 'right'));
    const r = win(wm, c).rect;
    expect(r.w).toBeLessThanOrEqual(600);
    expect(r.x).toBeLessThanOrEqual(small.x + small.w - HEADER_KEEP);
    expect(r.y).toBeLessThanOrEqual(small.y + small.h - HEADER_KEEP);
  });
});

describe('tile groups', () => {
  const setup = () => {
    const wm = fresh();
    const [a, b, c] = ['A', 'B', 'C'].map((t) => openWin(wm, 'test-window', SIZE, t));
    tileWin(wm, a, 'left');
    groupTiles(wm);
    tileWin(wm, b, 'right');
    groupTiles(wm);
    focusWin(wm, c);
    return { wm, a, b, c };
  };
  const front = (wm: Wm) => [...wm.wins].sort((p, q) => q.z - p.z).map((w) => w.title);

  test('one of two windows tiled side by side brings the other along, itself on top', () => {
    const { wm, a } = setup();
    expect(front(wm)[0]).toBe('C');
    focusWin(wm, a);
    expect(front(wm)).toEqual(['A', 'B', 'C']);
  });

  test('a window that left its tile comes alone, and nobody brings it', () => {
    const { wm, a, b, c } = setup();
    grabFromMaximized(wm, a, 300);
    focusWin(wm, c);
    focusWin(wm, a);
    expect(front(wm)).toEqual(['A', 'C', 'B']);
    focusWin(wm, b);
    expect(front(wm)).toEqual(['B', 'A', 'C']);
  });

  test('a tile under another window is not in the group', () => {
    const wm = fresh();
    const [a, b, c] = ['A', 'B', 'C'].map((t) => openWin(wm, 'test-window', SIZE, t));
    tileWin(wm, a, 'left');
    tileWin(wm, b, 'left'); // over a
    tileWin(wm, c, 'right');
    groupTiles(wm);
    expect(win(wm, b).group?.sort()).toEqual([b, c].sort());
    expect(win(wm, a).group).toBeUndefined();
  });

  test('a tile over one half of a pair leaves the whole pair out, also when that half is minimised', () => {
    const { wm, a, b, c } = setup();
    tileWin(wm, c, 'tr');
    groupTiles(wm);
    expect(win(wm, c).group).toEqual([c]);
    expect(win(wm, a).group).toEqual([b, a]);
    minimizeWin(wm, b);
    tileWin(wm, c, 'tr', false);
    groupTiles(wm);
    expect(win(wm, c).group).toEqual([c]);
  });

  test('a window that left its tile does not keep its old partner out of a new group', () => {
    const { wm, a, b, c } = setup();
    grabFromMaximized(wm, a, 300);
    win(wm, a).rect = { x: 100, y: 100, w: 200, h: 150 }; // above b, but not over it
    focusWin(wm, a);
    tileWin(wm, c, 'left');
    groupTiles(wm);
    expect(win(wm, c).group).toEqual([c, b]);
  });

  test('a window that gets another tile leaves its old group, and tiling it again can keep the tile', () => {
    const { wm, a, b } = setup();
    tileWin(wm, b, 'left');
    groupTiles(wm);
    expect(win(wm, a).group).toEqual([a]);
    expect(win(wm, b).group).toEqual([b]);
    tileWin(wm, b, 'left', false);
    expect(win(wm, b).state).toBe('tiled-left');
    tileWin(wm, b, 'left');
    expect(win(wm, b).state).toBe('normal');
  });
});

describe('a fixed number of workspaces', () => {
  test('stays, empty or not', () => {
    const wm = fresh();
    setWorkspaces(wm, 4);
    expect(workspaceCount(wm)).toBe(4);
    const a = openWin(wm, 'test-window', SIZE, 'A');
    moveToWorkspace(wm, a, 3);
    closeWin(wm, a);
    expect(workspaceCount(wm)).toBe(4);
    setWorkspaces(wm, 1);
    expect(workspaceCount(wm)).toBe(1);
  });

  test('with fewer, windows and the view move to the last one; back to dynamic, the empty ones go', () => {
    const wm = fresh();
    setWorkspaces(wm, 4);
    const a = openWin(wm, 'test-window', SIZE, 'A');
    moveToWorkspace(wm, a, 3);
    switchWorkspace(wm, 3);
    setWorkspaces(wm, 2);
    expect([win(wm, a).workspace, wm.workspace, wm.focused]).toEqual([1, 1, a]);
    setWorkspaces(wm, 0);
    expect([win(wm, a).workspace, wm.workspace, workspaceCount(wm)]).toEqual([0, 0, 2]);
  });
});

describe('dynamic workspaces', () => {
  test('there is always exactly one empty workspace at the end', () => {
    const wm = fresh();
    expect(workspaceCount(wm)).toBe(2); // windowManager.js MIN_NUM_WORKSPACES, even with no windows
    const a = openWin(wm, 'test-window', SIZE, 'A');
    expect(workspaceCount(wm)).toBe(2);
    moveToWorkspace(wm, a, 1); // the active workspace is empty now, but it stays until we leave it
    expect(win(wm, a).workspace).toBe(1);
    expect(workspaceCount(wm)).toBe(3);
    expect(wm.focused).toBeNull();
  });

  test('moving a window to the trailing workspace adds a new empty one', () => {
    const wm = fresh();
    openWin(wm, 'test-window', SIZE, 'A');
    const b = openWin(wm, 'test-window', SIZE, 'B');
    moveToWorkspace(wm, b, 1);
    expect(win(wm, b).workspace).toBe(1);
    expect(workspaceCount(wm)).toBe(3);
    expect(wm.focused).not.toBe(b);
  });

  test('a workspace left empty disappears once it is not the active one', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    const b = openWin(wm, 'test-window', SIZE, 'B');
    moveToWorkspace(wm, b, 1); // [A] [B] [empty]
    switchWorkspace(wm, 1);
    closeWin(wm, a); // workspace 0 is empty and not active: it goes away
    expect(win(wm, b).workspace).toBe(0);
    expect(wm.workspace).toBe(0);
    expect(workspaceCount(wm)).toBe(2);
  });

  test('switching is clamped to existing workspaces', () => {
    const wm = fresh();
    switchWorkspace(wm, 7);
    expect(wm.workspace).toBe(0);
  });
});

describe('a smaller screen', () => {
  test('also shrinks the size a maximised window restores to', () => {
    const wm = fresh();
    const a = openWin(wm, 'test-window', SIZE, 'A');
    toggleMaximize(wm, a);
    setArea(wm, { x: 66, y: 32, w: 500, h: 300 });
    unmaximizeWin(wm, a);
    expect(win(wm, a).rect.w).toBeLessThanOrEqual(500);
    expect(win(wm, a).rect.h).toBeLessThanOrEqual(300);
  });
});
