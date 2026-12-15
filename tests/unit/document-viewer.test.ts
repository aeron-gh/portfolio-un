import { describe, expect, test } from 'bun:test';
import { currentPage, docTitle, fitScale, maxScale, MIN_SCALE, place, recentre, titles, turned, zoomIn, zoomOut } from '../../src/desktop/apps/document-viewer/view';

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

describe('where the pages go (pps_view_get_page_extents)', () => {
  const page = { w: 100, h: 200 };
  const three = [page, page, page];
  const L = { continuous: true, dual: false, oddLeft: false, rtl: false };
  const view = { w: 500, h: 300 };
  const at = (r: ReturnType<typeof place>) => r.boxes.map((b) => b && [b.x, b.y]);

  test('one column: 12px above and between, centred across', () => {
    const r = place(three, L, view, 0);
    expect(at(r)).toEqual([[200, 12], [200, 224], [200, 436]]);
    expect([r.w, r.h]).toEqual([500, 648]);
  });
  test('dual: the first page alone on the right, then pairs, like a book', () => {
    const r = place(three, { ...L, dual: true }, view, 0);
    expect(at(r)).toEqual([[256, 12], [144, 224], [256, 224]]); // two 100px columns and 3 gaps, centred in 500
  });
  test('odd pages left pairs the first two; right to left swaps the sides', () => {
    expect(at(place(three, { ...L, dual: true, oddLeft: true }, view, 0))).toEqual([[144, 12], [256, 12], [144, 224]]);
    expect(at(place(three, { ...L, dual: true, rtl: true }, view, 0))[0]).toEqual([144, 12]);
  });
  test('not continuous: only the current page, centred both ways', () => {
    const r = place(three, { ...L, continuous: false }, view, 1);
    expect(at(r)).toEqual([null, [200, 50], null]);
    expect([r.w, r.h]).toEqual([500, 300]);
  });
  test('the current page is the one that shows the most', () => {
    const { boxes } = place([{ w: 100, h: 400 }, { w: 100, h: 400 }, { w: 100, h: 400 }], L, view, 0);
    expect(currentPage(boxes, 0, 300)).toBe(0);
    expect(currentPage(boxes, 350, 300)).toBe(1); // 226px of page 2 against 62px of page 1
    expect(currentPage(boxes, 2000, 300)).toBe(2);
  });
  test('a quarter turn swaps the sides; dual fits two pages and three gaps', () => {
    expect(turned(page, 90)).toEqual({ w: 200, h: 100 });
    expect(turned(page, 180)).toEqual(page);
    expect(fitScale('fit-width', { w: 300, h: 300 }, { w: 636, h: 400 }, true)).toBeCloseTo(600 / 600 / (96 / 72));
  });
});

test('a zoom keeps the middle of the view where it was, inside the scroll range', () => {
  expect(recentre(0, 1000, 400, 2000)).toBe(200); // the middle (200) of 1000 is at 400 of 2000
  expect(recentre(0, 1000, 400, 500)).toBe(0);
  expect(recentre(600, 1000, 400, 1000)).toBe(600);
  expect(recentre(600, 1000, 400, 2000)).toBe(1400);
  expect(recentre(600, 1000, 400, 900)).toBe(500); // 520 is past the end of 900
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
