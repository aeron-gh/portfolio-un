import { describe, expect, test } from 'bun:test';
import { dateTime, groups, paperSize } from '../../src/desktop/apps/document-viewer/properties';

describe('Properties, Document tab (properties_general.rs)', () => {
  test('a paper size names the nearest GTK paper and its inches, as on the real one', () => {
    expect(paperSize({ w: 595, h: 842 })).toBe('A4, Portrait (8.26 × 11.69 inch)');
    expect(paperSize({ w: 792, h: 612 })).toBe('US Letter, Landscape (11.00 × 8.50 inch)');
    expect(paperSize({ w: 500, h: 500 })).toBe('6.94 × 6.94 inch'); // no paper within the tolerance
  });
  test('a date reads as %c does in en_US', () => {
    expect(dateTime(new Date(Date.UTC(2026, 11, 5, 9, 4, 3)), 'UTC')).toBe('Sat 05 Dec 2026 09:04:03 AM UTC');
  });
  test('only the fields the file has, an empty one reading None', () => {
    const g = groups({ Title: 'Sample Document', Author: '', PDFFormatVersion: '1.4' }, 3, { w: 595, h: 842 }, false, null, null);
    expect(g.map((x) => x.title)).toEqual(['Content', 'Format']);
    expect(g[0].rows).toEqual([{ title: 'Title', value: 'Sample Document' }, { title: 'Author', value: 'None' }]);
    expect(g[1].rows.map((r) => r.value)).toEqual(['PDF-1.4', '3', 'No', 'No', 'A4, Portrait (8.26 × 11.69 inch)', 'No']);
  });
});
