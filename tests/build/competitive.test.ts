import { expect, test } from 'bun:test';
import { document } from './dom';
import snapshot from '../../src/data/codeforces.snapshot.json';
import { profile } from '../../src/content/profile';
import { roundedTotal } from '../../src/lib/github';

const section = document.querySelector('#competitive')!;

test('the total, the profile link and the awards are shown', () => {
  expect(section.querySelector('.label')?.textContent).toContain(`${roundedTotal(snapshot.solved)} problems solved`);
  expect(section.querySelector(`a[href="https://codeforces.com/profile/${profile.codeforces}"]`)).not.toBeNull();
  for (const a of profile.awards) expect(section.textContent).toContain(a.detail);
});

test('the graph covers a full year, with one filled cell per day that has a solved problem', () => {
  const cells = [...section.querySelectorAll('.g-grid i')];
  expect(cells.length).toBe(53 * 7);
  const start = new Date(Date.parse(snapshot.fetchedAt) - 52 * 7 * 864e5);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const days = Object.keys(snapshot.perDay).filter((d) => d >= start.toISOString().slice(0, 10));
  expect(cells.filter((c) => /\bl[123]\b/.test(c.getAttribute('class') ?? '')).length).toBe(days.length);
});
