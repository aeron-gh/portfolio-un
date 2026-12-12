import { describe, expect, test } from 'bun:test';
import { Screen } from '../../src/desktop/apps/terminal/screen';

describe('screen', () => {
  test('colours, bold and resets become runs', () => {
    const s = new Screen();
    s.write('\x1b[0m\x1b[01;34mDocuments\x1b[0m  notes.txt\n');
    expect(s.lines[0]).toEqual([{ text: 'Documents', fg: 4, bold: true }, { text: '  notes.txt' }]);
    expect(s.lines).toHaveLength(2);
  });

  test('the title escape sets the title and prints nothing; 2J clears', () => {
    let title = '';
    const s = new Screen((t) => (title = t));
    s.write('\x1b]0;ubuntu@aeron: ~\x07\x1b[01;32mubuntu@aeron\x1b[00m:$ ');
    expect(title).toBe('ubuntu@aeron: ~');
    expect(s.text()).toBe('ubuntu@aeron:$ ');
    s.write('\x1b[H\x1b[2J');
    expect(s.text()).toBe('');
  });
});
