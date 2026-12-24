import { describe, expect, test } from 'bun:test';
import { PREVIEW_MAX, cardGap, cardRect, pickerSlots, showThumbnails, thumbRect } from '../../src/desktop/shell/overview';

const AREA_1080 = { x: 67, y: 32, w: 1853, h: 1048 };
const AREA = { x: 67, y: 32, w: 1213, h: 768 };

describe('overview geometry', () => {
  // x, y, width and height of the card on Ubuntu at 1920×1080, for each side of the dock
  test.each([
    ['left', AREA_1080, false, [197, 111, 1592, 900]],
    ['left, with thumbnails', AREA_1080, true, [250, 171, 1486, 840]],
    ['right', { x: 0, y: 32, w: 1853, h: 1048 }, false, [130, 111, 1592, 900]],
    ['bottom', { x: 0, y: 32, w: 1920, h: 981 }, false, [142, 110, 1635, 835]],
  ] as const)('the workspace card with the dock at the %s', (_, area, thumbs, want) => {
    const c = cardRect({ ...area }, thumbs);
    expect([c.x, c.y, c.w, c.h]).toEqual([...want]);
  });

  test('the gap between two cards, and the small workspaces of the strip', () => {
    expect(cardGap(AREA_1080)).toBe(66);
    expect(cardGap({ x: 0, y: 32, w: 1920, h: 981 })).toBe(71);
    expect(thumbRect(AREA_1080)).toMatchObject({ top: 73, w: 71, h: 40 });
  });

  test('thumbnails show only with more than two workspaces', () => {
    expect(showThumbnails(2)).toBe(false);
    expect(showThumbnails(3)).toBe(true);
    expect([1, 2].map((n) => showThumbnails(n, true))).toEqual([false, true]); // a fixed number
  });
});

describe('window picker slots', () => {
  const card = cardRect(AREA, false);
  const scaleOfCard = card.w / AREA.w;

  test('one window is centred and never larger than its workspace-scaled size', () => {
    const s = pickerSlots([{ id: 'a', rect: { x: 300, y: 200, w: 640, h: 420 } }], card, AREA).a;
    expect(s.scale).toBeCloseTo(scaleOfCard * PREVIEW_MAX, 5);
    expect(Math.abs(s.x + (640 * s.scale) / 2 - (card.x + card.w / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs(s.y + (420 * s.scale) / 2 - (card.y + card.h / 2))).toBeLessThanOrEqual(1);
  });

  test('several windows fit inside the card without overlapping', () => {
    const wins = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, rect: { x: 100 + i * 50, y: 100 + i * 40, w: 800, h: 500 } }));
    const slots = pickerSlots(wins, card, AREA);
    const boxes = wins.map((w) => ({ ...slots[w.id], w: w.rect.w * slots[w.id].scale, h: w.rect.h * slots[w.id].scale }));
    for (const b of boxes) {
      expect(b.x).toBeGreaterThanOrEqual(card.x);
      expect(b.y).toBeGreaterThanOrEqual(card.y);
      expect(b.x + b.w).toBeLessThanOrEqual(card.x + card.w + 1);
      expect(b.y + b.h).toBeLessThanOrEqual(card.y + card.h + 1);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [p, q] = [boxes[i], boxes[j]];
        const overlap = p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
        expect(overlap).toBe(false);
      }
  });

  test('no windows, no slots', () => {
    expect(pickerSlots([], card, AREA)).toEqual({});
  });
});
