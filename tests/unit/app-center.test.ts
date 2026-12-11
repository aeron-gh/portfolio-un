import { describe, expect, test } from 'bun:test';
import { profile } from '../../src/content/profile';
import snapshot from '../../src/data/github.snapshot.json';
import { buildCatalog, CATEGORIES } from '../../src/desktop/apps/app-center/catalog';
import type { GithubData } from '../../src/lib/github';

const catalog = buildCatalog(profile, snapshot as GithubData);
const app = (id: string) => catalog.find((a) => a.id === id)!;

describe('the App Center catalog', () => {
  test('every project is an app: open source first, then what is being built, then earlier work', () => {
    expect(catalog.map((a) => a.id)).toEqual(['p4c', 'volcano', 'thanos', 'partlore', 'opentrail', 'collabcode', 'tictactoe']);
  });

  test('merged PRs count one repo, or every repo of an account', () => {
    expect(app('p4c').prs!.total).toBe(33); // p4lang/p4c only, not open-p4studio
    expect(app('volcano').prs!.total).toBe(35); // volcano + kthena
  });

  test('Last updated is the newest merged PR, and every app has a category', () => {
    expect(app('p4c').prs!.last).toBe('2026-09-29T18:15:00Z');
    expect(app('volcano').prs!.last).toBe('2026-09-22T09:22:29Z'); // newest of volcano and kthena
    expect(catalog.every((a) => a.categories.length > 0 && a.categories.every((c) => CATEGORIES.includes(c)))).toBe(true);
  });

  test('featured PRs carry their real titles', () => {
    expect(app('p4c').prs!.featured.map((p) => p.number)).toEqual([5707, 5705, 5695]);
    expect(app('p4c').prs!.featured.every((p) => p.title.length > 0 && p.url.includes('/pull/'))).toBe(true);
  });

  test('the publisher is the GitHub account, and the summary the first sentence', () => {
    expect([app('p4c').publisher, app('volcano').publisher, app('partlore').publisher, app('collabcode').publisher]).toEqual([
      'p4lang', 'volcano-sh', 'aeron-playground', 'aeron-gh',
    ]);
    expect(app('thanos').summary).toBe('Highly available Prometheus with long-term storage.');
    expect(app('p4c').description).not.toContain('**');
  });
});
