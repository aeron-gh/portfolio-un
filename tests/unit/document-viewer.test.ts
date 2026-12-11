import { describe, expect, test } from 'bun:test';
import { currentPage, docTitle, fitScale, maxScale, MIN_SCALE, pageTops, titles, zoomIn, zoomOut } from '../../src/desktop/apps/document-viewer/view';

const A4 = { w: 595, h: 842 };
const LANDSCAPE = { w: 842, h: 595 };

describe('sizing (pps-view.c)', () => {
  test('automatic fits a portrait page to the width, less 12px each side', () => {
    expect(fitScale('automatic', A4, { w: 824, h: 600 })).toBeCloseTo(800 / A4.w / (96 / 72));
  });
  test('automatic fits a landscape page to the width or the height, whichever is smaller', () => {
    const view = { w: 1224, h: 424 };
    expect(fitScale('automatic', LANDSCAPE, view)).toBeCloseTo(400 / LANDSCAPE.h / (96 / 72));
    expect(fitScale('fit-width', LANDSCAPE, view)).toBeCloseTo(1200 / LANDSCAPE.w / (96 / 72));
  });
  test('fit page takes the smaller of the two fits', () => {
    expect(fitScale('fit-page', A4, { w: 824, h: 424 })).toBeCloseTo(400 / A4.h / (96 / 72));
  });
  test('a step is 1.2 times, inside the smallest and largest scale', () => {
    expect(zoomIn(1, 5)).toBeCloseTo(1.2);
    expect(zoomOut(1.2)).toBeCloseTo(1);
    expect(zoomIn(4.5, 5)).toBe(5);
    expect(zoomOut(MIN_SCALE * 1.1)).toBe(MIN_SCALE);
  });
  test('the largest scale keeps a page inside the 200 MiB page cache', () => {
    const px = { w: A4.w * (96 / 72), h: A4.h * (96 / 72) };
    expect(maxScale(A4)).toBeCloseTo(Math.sqrt((200 * 1024 * 1024) / (4 * px.w * px.h)));
  });
});

describe('pages in a continuous column', () => {
  test('12px above the first page and between pages', () => {
    expect(pageTops([100, 200, 50])).toEqual([12, 124, 336]);
  });
  test('the current page is the one that shows the most', () => {
    const tops = pageTops([400, 400, 400]);
    expect(currentPage(tops, [400, 400, 400], 0, 300)).toBe(0);
    expect(currentPage(tops, [400, 400, 400], 350, 300)).toBe(1); // 226px of page 2 against 62px of page 1
    expect(currentPage(tops, [400, 400, 400], 2000, 300)).toBe(2);
  });
});

describe('titles (io.rs)', () => {
  test('a PDF title drops Word and PowerPoint leftovers, every time they repeat', () => {
    expect(docTitle('Microsoft Word - CV.doc')).toBe('CV');
    expect(docTitle('Notes.doc.doc')).toBe('Notes');
    expect(docTitle('Microsoft PowerPoint - Microsoft PowerPoint - Deck')).toBe('Deck');
    expect(docTitle('   ')).toBeNull();
    expect(docTitle(undefined)).toBeNull();
  });
  test('the title with the file name under it, or the file name alone', () => {
    expect(titles('Sample Document', 'Resume.pdf')).toEqual({ window: 'Sample Document – Resume.pdf', title: 'Sample Document', subtitle: 'Resume.pdf' });
    expect(titles('Two\nlines', 'a.pdf').window).toBe('Two lines – a.pdf');
    expect(titles(null, 'Resume.pdf')).toEqual({ window: 'Resume.pdf', title: 'Resume.pdf', subtitle: '' });
    expect(titles(docTitle('Microsoft Word - .doc'), 'a.pdf')).toEqual({ window: 'a.pdf', title: 'a.pdf', subtitle: '' });
  });
});
