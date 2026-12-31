import { describe, expect, test } from 'bun:test';
import { APPS } from '../../src/desktop/apps/registry';
import { highlight, nearest, searchActions, searchApps } from '../../src/desktop/shell/search';

describe('overview search', () => {
  // What GLib 2.88 answers for Ubuntu's launchers (Gio.DesktopAppInfo.search).
  const found = (q: string) => searchApps(APPS.filter((a) => a.load && a.id !== 'test-window' && a.id !== 'test-utility'), q).map((a) => a.id);

  test('the start of a word comes before its middle, then the name before the program and the keywords', () => {
    expect(found('d')).toEqual(['document-viewer', 'files', 'terminal', 'text-editor']);
    expect(found('te')).toEqual(['terminal', 'text-editor', 'app-center', 'settings', 'firefox', 'files']);
    expect(found('p')).toEqual(['terminal', 'document-viewer', 'settings', 'image-viewer', 'app-center', 'help', 'text-editor', 'files', 'firefox']);
  });

  test('every word must match, and signs between words mean nothing', () => {
    expect(found('ed te')).toEqual(['text-editor']);
    expect(found('text zzz')).toEqual([]);
    expect(found(' - ')).toEqual([]);
    expect(found('nautilus')).toEqual(['files']);
    expect(found('edit images')).toEqual([]); // the Comment does not count
  });

  test('the system\'s own actions are found by the start of their keywords, not by their middle', () => {
    const names = (q: string) => searchActions(q).map((a) => a.name);
    expect(names('power')).toEqual(['Power Off']);
    expect(names('s')).toEqual(['Power Off', 'Lock Screen', 'Log Out', 'Suspend', 'Take a Screenshot']);
    expect(names('lock scr')).toEqual(['Lock Screen']);
    expect(names('ower')).toEqual([]);
    expect(names('')).toEqual([]);
  });

  test('the words searched for are bold wherever they stand, and signs in them mean nothing', () => {
    expect(highlight('Power saving, no power', ['power'])).toEqual([{ text: 'Power', bold: true }, { text: ' saving, no ', bold: false }, { text: 'power', bold: true }]);
    expect(highlight('a (b) c', ['(b)'])).toEqual([{ text: 'a ', bold: false }, { text: '(b)', bold: true }, { text: ' c', bold: false }]);
    expect(highlight('plain', [])).toEqual([{ text: 'plain', bold: false }]);
  });

  test('an arrow goes to the nearest row that way, and in it to the nearest box', () => {
    const box = (left: number, top: number, width = 100, height = 40) => ({ left, top, right: left + width, bottom: top + height });
    const boxes = [box(400, 0), box(0, 100), box(120, 100, 700), box(120, 146, 700)];
    expect(nearest(boxes[0], boxes, 'ArrowDown')).toBe(2);
    expect(nearest(boxes[2], boxes, 'ArrowLeft')).toBe(1);
    expect(nearest(boxes[3], boxes, 'ArrowUp')).toBe(2);
    expect(nearest(boxes[3], boxes, 'ArrowDown')).toBe(-1);
  });
});
