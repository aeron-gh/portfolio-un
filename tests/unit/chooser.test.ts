import { describe, expect, test } from 'bun:test';
import { HOME, TRASH } from '../../src/desktop/fs/vfs';
import { accepted, canAccept, destinationStart, labels, passesFilter, saveName, singleSelection } from '../../src/desktop/apps/files/chooser';
import { ENCODINGS, LINE_ENDINGS, TEXT_FILTERS } from '../../src/desktop/apps/text-choices';
import { RECENT, STARRED } from '../../src/desktop/apps/files/places';

const file = (path: string) => ({ path, folder: false });
const folder = (path: string) => ({ path, folder: true });
const DOCS = `${HOME}/Documents`;

describe('the accept button (nautilus_file_chooser_can_accept)', () => {
  test('Open picks files only: one for a single file, any number when several are allowed', () => {
    expect(canAccept('open-file', [file('a')], DOCS, false, false)).toBe(true);
    expect(canAccept('open-file', [file('a'), file('b')], DOCS, false, false)).toBe(false);
    expect(canAccept('open-file', [folder('d')], DOCS, false, false)).toBe(false);
    expect(canAccept('open-file', [], DOCS, false, false)).toBe(false); // never the folder you are in
    expect(canAccept('open-files', [file('a'), file('b')], DOCS, false, false)).toBe(true);
    expect(canAccept('open-files', [file('a'), folder('d')], DOCS, false, false)).toBe(false);
  });

  test('Select Folder takes a selected folder, or else the folder you are in, if it is a real one', () => {
    expect(canAccept('open-folder', [folder('d')], DOCS, false, false)).toBe(true);
    expect(canAccept('open-folder', [], DOCS, false, false)).toBe(true);
    expect(canAccept('open-folder', [file('a')], DOCS, false, false)).toBe(true); // the current folder still counts
    for (const internal of [RECENT, STARRED, TRASH, `${TRASH}/old`]) expect(canAccept('open-folder', [], internal, false, false)).toBe(false);
    expect(canAccept('open-folder', [], DOCS, true, false)).toBe(false); // search results are not a folder
  });

  test('Save needs a name that passes, in a real folder', () => {
    expect(canAccept('save-file', [], DOCS, false, true)).toBe(true);
    expect(canAccept('save-file', [], DOCS, false, false)).toBe(false);
    expect(canAccept('save-file', [], RECENT, false, true)).toBe(false);
    expect(canAccept('save-file', [file('a')], DOCS, true, true)).toBe(false);
  });
});

describe('what is accepted (action_accept)', () => {
  test('the picked files, else the current folder; Save joins the folder and the name', () => {
    expect(accepted('open-files', [file('/a'), file('/b')], DOCS, '')).toEqual(['/a', '/b']);
    expect(accepted('open-folder', [folder(`${DOCS}/d`)], DOCS, '')).toEqual([`${DOCS}/d`]);
    expect(accepted('open-folder', [file(`${DOCS}/a`)], DOCS, '')).toEqual([DOCS]);
    expect(accepted('save-file', [], DOCS, '  notes.txt ')).toEqual([`${DOCS}/notes.txt`]);
    expect(accepted('save-file', [], '/', 'x')).toEqual(['/x']);
  });
});

describe('the file name when saving (the validator with allow-overwrite)', () => {
  const exists = (name: string) => name === 'taken.txt';
  test('a free valid name passes and saves; a taken one passes but will replace', () => {
    expect(saveName('new.txt', exists)).toMatchObject({ passed: true, replace: false, feedback: null });
    expect(saveName('taken.txt', exists)).toMatchObject({ passed: true, replace: true });
  });
  test('names that can never be used do not pass, with the reason', () => {
    expect(saveName('', exists)).toMatchObject({ passed: false });
    expect(saveName('a/b', exists)).toMatchObject({ passed: false, feedback: 'File names cannot contain “/”' });
    expect(saveName('..', exists)).toMatchObject({ passed: false, feedback: 'A file cannot be called “..”' });
    expect(saveName('.env', exists)).toMatchObject({ passed: true, feedback: 'Files with “.” at the beginning of their name are hidden' });
  });
});

describe('GtkFileDialog defaults and the text-file choices', () => {
  test('titles and accept labels', () => {
    expect(labels('open-files')).toEqual({ title: 'Pick Files', accept: 'Open' });
    expect(labels('open-file')).toEqual({ title: 'Pick a File', accept: 'Open' });
    expect(labels('save-file')).toEqual({ title: 'Save a File', accept: 'Save' });
    expect(labels('open-folder')).toEqual({ title: 'Select a Folder', accept: 'Select' });
  });

  test('Encoding (gtktextencoding.c) and Line Ending, with their defaults first', () => {
    expect(ENCODINGS[0]).toEqual({ id: 'automatic', label: 'Automatically Detected' });
    expect(ENCODINGS.find((e) => e.id === 'UTF-8')?.label).toBe('Unicode (UTF-8)');
    expect(ENCODINGS.find((e) => e.id === 'WINDOWS-1252')?.label).toBe('Western (WINDOWS-1252)');
    expect(ENCODINGS.at(-1)?.id).toBe('WINDOWS-1258');
    expect(LINE_ENDINGS.map((l) => l.label)).toEqual(['Unchanged', 'Unix/Linux', 'Windows', 'Mac OS Classic']);
  });

  test('Text Editor\'s filters: All Files, and Text Files (text/plain and every type under it)', () => {
    expect(TEXT_FILTERS.map((f) => f.name)).toEqual(['All Files', 'Text Files']);
    const [all, text] = TEXT_FILTERS;
    expect(passesFilter(all, 'image/png')).toBe(true);
    for (const m of ['text/plain', 'text/markdown', 'application/json', 'application/x-shellscript']) expect(passesFilter(text, m)).toBe(true);
    for (const m of ['image/png', 'application/pdf']) expect(passesFilter(text, m)).toBe(false);
  });

  test('a type wildcard: Set Custom Icon\'s Image filter takes every image', () => {
    const image = { name: 'Image', mime: 'image/*' };
    for (const m of ['image/avif', 'image/png', 'image/svg+xml']) expect(passesFilter(image, m)).toBe(true);
    for (const m of ['text/plain', 'application/pdf']) expect(passesFilter(image, m)).toBe(false);
  });
});

describe('the view inside a chooser', () => {
  test('one item at a time when opening or saving one thing (nautilus_files_view_constructed)', () => {
    expect(['open-file', 'open-files', 'open-folder', 'open-folders', 'save-file'].map((m) => singleSelection(m as never))).toEqual([true, false, true, false, true]);
  });
});

describe('where Move to… and Copy to… start (get_dialog_initial_location)', () => {
  const about = { path: `${HOME}/Documents/about.md` };
  test('the folder shown, or the folder searched in', () => {
    expect(destinationStart(`${HOME}/Music`, null, about)).toBe(`${HOME}/Music`);
    expect(destinationStart(`${HOME}/Music`, 'here', about)).toBe(`${HOME}/Music`);
  });
  test('Recent and Starred: the first item\'s own folder', () => {
    expect(destinationStart(RECENT, null, about)).toBe(`${HOME}/Documents`);
    expect(destinationStart(STARRED, null, about)).toBe(`${HOME}/Documents`);
  });
  test('the Trash: where the first item came from', () => {
    expect(destinationStart(TRASH, null, { path: `${TRASH}/about.md`, origin: `${HOME}/Documents/about.md` })).toBe(`${HOME}/Documents`);
  });
  test('Home when there is no folder: a search everywhere, inside a trashed folder, a place with no path', () => {
    expect(destinationStart(`${HOME}/Music`, 'everywhere', about)).toBeUndefined();
    expect(destinationStart(`${TRASH}/old`, null, { path: `${TRASH}/old/a.txt` })).toBeUndefined();
    expect(destinationStart('network:///', null, about)).toBeUndefined();
  });
});
