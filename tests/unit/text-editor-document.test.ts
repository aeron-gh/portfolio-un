import { describe, expect, test } from 'bun:test';
import { asEdited, asWritten, detectNewline, indentDefaults, statistics, draftTitle, isModified, subtitleOf, subtitleVisible, suggestedName, titleOf, windowTitle, type Doc } from '../../src/desktop/apps/text-editor/document';

const doc = (over: Partial<Doc> = {}): Doc => ({ id: 'd1', path: null, text: '', saved: '', readonly: false, newline: '\n', ...over });

describe('draft titles (editor_document_dup_title)', () => {
  test('an empty draft has no title of its own', () => {
    expect(draftTitle('')).toBeNull();
    expect(draftTitle('  \n\n')).toBeNull();
  });

  test('the title is the first words of the text, with punctuation turned into single spaces', () => {
    expect(draftTitle('Shopping list')).toBe('Shopping list');
    expect(draftTitle('# Notes: day-one')).toBe('Notes day one');
    expect(draftTitle('hello   world')).toBe('hello world');
  });

  test('a blank line ends the title', () => {
    expect(draftTitle('Title\n\nBody text')).toBe('Title');
    expect(draftTitle('one\ntwo')).toBe('one two');
  });

  test('after 20 characters the title stops at the next word break, and never passes 100', () => {
    expect(draftTitle("# Welcome to Abhishek's computer\n\nmore")).toBe('Welcome to Abhishek s');
    expect(draftTitle('a'.repeat(150))).toBe('a'.repeat(100));
  });
});

describe('titles and subtitles', () => {
  test('a file shows its name and its folder with ~ for home', () => {
    const d = doc({ path: '/home/ubuntu/Desktop/README.md', text: 'x', saved: 'x' });
    expect(titleOf(d)).toBe('README.md');
    expect(subtitleOf(d)).toBe('~/Desktop');
    expect(windowTitle(d)).toBe('README.md (~/Desktop) - Text Editor');
    expect(subtitleOf(doc({ path: '/etc/hostname' }))).toBe('/etc');
    expect(subtitleOf(doc({ path: '/home/ubuntu/.bashrc' }))).toBe('~');
  });

  test('a draft is "New Document" until it has text, with "Draft" underneath', () => {
    expect(titleOf(doc())).toBe('New Document');
    expect(subtitleOf(doc())).toBe('Draft');
    expect(titleOf(doc({ text: 'Shopping list\n\nmilk' }))).toBe('Shopping list');
    expect(windowTitle(doc())).toBe('New Document (Draft) - Text Editor');
  });

  test('a read-only file says so in its title', () => {
    expect(titleOf(doc({ path: '/etc/hostname', readonly: true }))).toBe('hostname [Read-Only]');
  });

  test('the subtitle shows for files and for drafts with changes, not for a fresh draft', () => {
    expect(subtitleVisible(doc())).toBe(false);
    expect(subtitleVisible(doc({ text: 'a' }))).toBe(true);
    expect(subtitleVisible(doc({ path: '/home/ubuntu/a.txt' }))).toBe(true);
  });

  test('modified means the text differs from what was saved', () => {
    expect(isModified(doc({ text: 'a', saved: 'a' }))).toBe(false);
    expect(isModified(doc({ text: 'ab', saved: 'a' }))).toBe(true);
  });

  test('a draft is saved as its title plus .txt', () => {
    expect(suggestedName(doc())).toBe('New Document.txt');
    expect(suggestedName(doc({ text: 'Shopping list' }))).toBe('Shopping list.txt');
    expect(suggestedName(doc({ text: 'notes.txt' }))).toBe('notes txt.txt');
  });

  test('a file is saved as its own name, with the suffix its language suggests', () => {
    expect(suggestedName(doc({ path: '/home/ubuntu/Desktop/README.md' }))).toBe('README.md'); // markdown.lang: .md
    expect(suggestedName(doc({ path: '/home/ubuntu/notes.txt' }))).toBe('notes.txt');
    expect(suggestedName(doc({ path: '/home/ubuntu/Makefile' }))).toBe('Makefile.txt'); // no language known here
    expect(suggestedName(doc({ path: '/home/ubuntu/README.md', readonly: true }))).toBe('README.md'); // not its tab title
  });
});

describe('line endings (GtkSourceFile newline-type)', () => {
  test('the first line decides; a text with no line end is Linux\'s', () => {
    expect(detectNewline('a\r\nb\nc')).toBe('\r\n');
    expect(detectNewline('a\rb\r\n')).toBe('\r');
    expect(detectNewline('a\nb\r\n')).toBe('\n');
    expect(detectNewline('one line')).toBe('\n');
  });

  test('edited with \\n only, and written back with the document\'s own ending', () => {
    expect(asEdited('a\r\nb\rc\nd')).toBe('a\nb\nc\nd');
    expect(asEdited('a\r\n\r\n')).toBe('a\n'); // only the last line break is hidden
    expect(asWritten(doc({ text: 'a\nb\n', newline: '\r\n' }))).toBe('a\r\nb\r\n\r\n');
    expect(asWritten(doc({ text: 'a\nb', newline: '\r' }))).toBe('a\rb\r');
    expect(asWritten(doc({ text: 'a\nb' }))).toBe('a\nb\n');
  });
});

describe('properties panel', () => {
  test('statistics count words as Pango does: dots and apostrophes split them', () => {
    expect(statistics("It's 26.04.1\nabout.md")).toEqual({ lines: 2, words: 7, printable: 19, chars: 21 });
    expect(statistics('')).toEqual({ lines: 1, words: 0, printable: 0, chars: 0 });
    // Measured in the real panel for the Desktop README with " edited" typed at the end.
    const readme = "# Welcome to Abhishek's computer\n\nThis is Ubuntu 26.04.1 LTS, running in your browser.\n\n- Documents/about.md: who I am\n- Projects: what I am building\n- Open-Source: my merged pull requests\n- Terminal: try `cat ~/Documents/contact.md` edited";
    expect(statistics(readme)).toEqual({ lines: 8, words: 40, printable: 202, chars: 240 });
  });

  test('Markdown indents with 4 spaces, anything else with 8-wide tabs', () => {
    expect(indentDefaults(true)).toEqual({ auto: true, spaces: true, tabWidth: 4, indentWidth: -1 });
    expect(indentDefaults(false)).toEqual({ auto: true, spaces: false, tabWidth: 8, indentWidth: -1 });
  });
});
