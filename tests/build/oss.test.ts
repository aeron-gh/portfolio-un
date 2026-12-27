import { describe, expect, test } from 'bun:test';
import { document } from './dom';
import snapshot from '../../src/data/github.snapshot.json';
import { profile } from '../../src/content/profile';
import { roundedTotal } from '../../src/lib/github';

describe('open source section', () => {
  test('the label shows the rounded total', () => {
    expect(document.querySelector('#oss .label')?.textContent).toContain(`${roundedTotal(snapshot.total)} merged`);
  });

  test('the graph has one cell per day, and filled cells match merge days', () => {
    const cells = [...document.querySelectorAll('#oss .g-grid i')];
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.length % 7).toBe(0);
    const filled = cells.filter((c) => /\bl[123]\b/.test(c.getAttribute('class') ?? ''));
    const start = new Date(Date.parse(snapshot.fetchedAt) - 25 * 7 * 864e5); // 26 weeks at most, from a Monday
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    expect(filled.length).toBe(Object.keys(snapshot.perDay).filter((d) => d >= start.toISOString().slice(0, 10)).length);
  });

  test('future days have no tooltip', () => {
    for (const c of document.querySelectorAll('.g-grid i.fut')) expect(c.hasAttribute('data-tip')).toBe(false);
  });

  test('every featured PR is linked with its real title', () => {
    for (const block of profile.oss) {
      for (const f of block.featured) {
        const pr = snapshot.prs.find((p) => p.repo === f.repo && p.number === f.number)!;
        const link = document.querySelector(`#oss .acc-inner > .prs a[href="${pr.url}"]`);
        expect(link?.textContent).toContain(pr.title);
      }
    }
  });

  test('the folded lists hold every merged PR once', () => {
    const urls = [...document.querySelectorAll('#oss .every a')].map((a) => a.getAttribute('href')!);
    expect(urls.toSorted()).toEqual(snapshot.prs.map((p) => p.url).toSorted());
  });

  test('only blocks marked open start open, and buttons say so', () => {
    for (const block of profile.oss) {
      const btn = document.querySelector(`#${block.id}-head`);
      expect(btn?.getAttribute('aria-expanded')).toBe(block.open ? 'true' : 'false');
      expect(btn?.getAttribute('aria-controls')).toBe(`${block.id}-body`);
    }
  });
});

describe('activity graph size limits', () => {
  const fig = document.querySelector('[data-graph]');
  const weeks = document.querySelectorAll('#oss .g-grid i').length / 7;

  test('shows at most 26 weeks', () => {
    expect(weeks).toBeLessThanOrEqual(26);
  });

  test('marks weeks older than 17 so narrow screens can hide them', () => {
    expect(document.querySelectorAll('.g-grid i.old').length).toBe(7 * Math.max(0, weeks - 17));
    expect(fig?.getAttribute('style')).toContain(`--recent:${Math.min(weeks, 17)}`);
  });
});
