import { describe, expect, test } from 'bun:test';
import { profile } from '../../src/content/profile';
import snapshot from '../../src/data/github.snapshot.json';
import { buildCatalog, CATEGORIES } from '../../src/desktop/apps/app-center/catalog';
import { layoutFor, loadInstalled, saveInstalled, search, shortDate, updatedAgo } from '../../src/desktop/apps/app-center/store';
import type { GithubData } from '../../src/lib/github';

const catalog = buildCatalog(profile, snapshot as GithubData);
const app = (id: string) => catalog.find((a) => a.id === id)!;

describe('the App Center catalog', () => {
  test('every project is an app: open source first, then what is being built, then earlier work', () => {
    expect(catalog.map((a) => a.id)).toEqual([
      'p4c', 'volcano', 'thanos', 'partlore', 'opentrail', 'gh-watch', 'portfolio', 'bolo', 'icpc-team-finder', 'ai component builder', 'collabcode', 'tictactoe',
    ]);
  });

  test('merged PRs count every repo of the account, and none is left out', () => {
    const { perRepo } = snapshot;
    expect(app('p4c').prs!.total).toBe(perRepo['p4lang/p4c'] + perRepo['p4lang/behavioral-model'] + perRepo['p4lang/open-p4studio']);
    expect(app('volcano').prs!.total).toBe(perRepo['volcano-sh/volcano'] + perRepo['volcano-sh/kthena']);
    const listed = catalog.flatMap((a) => a.prs?.repos ?? []).flatMap((r) => r.prs.map((p) => `${r.repo}#${p.number}`));
    expect(listed.toSorted()).toEqual(snapshot.prs.map((p) => `${p.repo}#${p.number}`).toSorted());
  });

  test('Last updated is the newest merged PR, and every app has a category', () => {
    const newest = (...repos: string[]) => snapshot.prs.filter((p) => repos.includes(p.repo)).map((p) => p.mergedAt).sort().at(-1)!;
    expect(app('p4c').prs!.last).toBe(newest('p4lang/p4c', 'p4lang/behavioral-model', 'p4lang/open-p4studio'));
    expect(app('volcano').prs!.last).toBe(newest('volcano-sh/volcano', 'volcano-sh/kthena'));
    expect(catalog.every((a) => a.categories.length > 0 && a.categories.every((c) => CATEGORIES.includes(c)))).toBe(true);
  });

  test('PRs are listed by repo, the busiest repo and the newest PR first', () => {
    const [p4c] = app('p4c').prs!.repos;
    expect(p4c.repo).toBe('p4lang/p4c');
    expect(p4c.prs[0].title).toBe(snapshot.prs.findLast((p) => p.repo === 'p4lang/p4c')!.title);
  });

  test('the publisher is the GitHub account, and the summary the first sentence', () => {
    expect([app('p4c').publisher, app('volcano').publisher, app('partlore').publisher, app('collabcode').publisher]).toEqual([
      'p4lang', 'volcano-sh', 'aeron-playground', 'aeron-gh',
    ]);
    expect(app('thanos').summary).toBe('Highly available Prometheus with long-term storage.');
    expect(app('p4c').description).not.toContain('**');
  });
});

describe('App Center rules', () => {
  test('the column: 1 card below 1080px of window, 2 up to 1679, 3 from 1680 (layout.dart)', () => {
    expect(layoutFor(1280 - 211)).toEqual({ small: false, cols: 2, total: 848, info: 4 });
    expect(layoutFor(1079 - 211)).toEqual({ small: true, cols: 1, total: 556, info: 3 });
    expect(layoutFor(1680 - 211)).toEqual({ small: false, cols: 3, total: 1272, info: 6 });
  });

  test('"Updated … ago" counts days, then weeks, months and years', () => {
    expect([0, 1, 6, 7, 34, 35, 364, 365, 800].map(updatedAgo)).toEqual([
      'Updated 0 days ago', 'Updated 1 day ago', 'Updated 6 days ago', 'Updated 1 week ago', 'Updated 4 weeks ago',
      'Updated 1 month ago', 'Updated 11 months ago', 'Updated 1 year ago', 'Updated 2 years ago',
    ]);
  });

  test('dates read like DateFormat.yMMMd', () => {
    expect(shortDate('2026-09-29T18:15:00Z')).toBe('Sep 29, 2026');
  });

  test('search needs every word, and ranks a name match first', () => {
    expect(search(catalog, 'kubernetes scheduler').map((a) => a.id)).toEqual(['volcano']);
    expect(search(catalog, 'compiler')[0].id).toBe('p4c');
    expect(search(catalog, '   ')).toEqual([]);
  });

  test('installs survive a reload, and a broken entry is dropped', () => {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    saveInstalled(store, { p4c: 5 });
    expect(loadInstalled(store)).toEqual({ p4c: 5 });
    mem.set('ubuntu.app-center.v1', '{"p4c": "x", "thanos": 7}');
    expect(loadInstalled(store)).toEqual({ thanos: 7 });
    mem.set('ubuntu.app-center.v1', 'not json');
    expect(loadInstalled(store)).toEqual({});
  });
});
