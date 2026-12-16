import { describe, expect, test } from 'bun:test';
import { ENCODINGS, LANGUAGES, guessLanguage, languageName, recentLanguages } from '../../src/desktop/apps/text-editor/languages';

describe('GtkSourceView 5.18 lists', () => {
  test('162 shown languages, with ids that are not the name lowercased', () => {
    expect(LANGUAGES).toHaveLength(162);
    expect(languageName('cpp')).toBe('C++');
    expect(languageName('python3')).toBe('Python');
    expect(languageName(null)).toBe('Plain Text');
  });
  test('62 encodings sorted by name alone, so equal names keep the table order', () => {
    expect(ENCODINGS).toHaveLength(62);
    const names = ENCODINGS.map((e) => e.replace(/ \(.*\)$/, ''));
    expect(names).toEqual([...names].sort());
    expect(ENCODINGS.indexOf('Unicode (UTF-8)')).toBeLessThan(ENCODINGS.indexOf('Unicode (UTF-7)'));
  });
});

describe('document types', () => {
  test('a name is guessed from markdown.lang globs', () => {
    expect(guessLanguage('/home/ubuntu/notes.MD')).toBe('markdown');
    expect(guessLanguage('/home/ubuntu/notes.txt')).toBeNull();
    expect(guessLanguage(null)).toBeNull();
  });
  test('recent types: open documents and recent files not open, least used first', () => {
    expect(recentLanguages(['markdown', 'python3', 'markdown'], ['/a/b.md'])).toEqual(['python3', 'markdown']);
    expect(recentLanguages([null], ['/x.txt'])).toEqual([]); // Plain Text is never a recent type
  });
});
