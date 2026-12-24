// Overview search (GNOME 50): app results first, then one section per provider, each at most 5 rows.
import type { AppEntry } from '../apps/registry';

/** search.js: MAX_LIST_SEARCH_RESULTS_ROWS. */
export const MAX_ROWS = 5;

export type FileHit = { path: string; name: string; parent: string };

export function terms(q: string): string[] {
  return q.toLowerCase().split(/\s+/).filter(Boolean);
}

/** Every term must match: a name prefix counts most, then a word start in the name or keywords, then a substring. */
export function score(name: string, keywords: string[], ts: string[]): number {
  if (!ts.length) return 0;
  const lower = name.toLowerCase();
  const words = [...lower.split(/[\s&-]+/), ...keywords.flatMap((k) => k.toLowerCase().split(/\s+/))];
  let total = 0;
  for (const t of ts) {
    if (lower.startsWith(t)) total += 3;
    else if (words.some((w) => w.startsWith(t))) total += 2;
    else if (lower.includes(t)) total += 1;
    else return 0;
  }
  return total;
}

export function searchApps(apps: AppEntry[], q: string): AppEntry[] {
  const ts = terms(q);
  return apps
    .map((a) => ({ a, s: score(a.name, a.keywords ?? [], ts) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s || x.a.name.localeCompare(y.a.name))
    .map((x) => x.a);
}

export function fileHits(paths: string[]): FileHit[] {
  return paths.slice(0, MAX_ROWS).map((path) => {
    const cut = path.lastIndexOf('/');
    const parent = path.slice(0, cut) || '/';
    return { path, name: path.slice(cut + 1), parent: parent.replace(/^\/home\/ubuntu(?=\/|$)/, '~') };
  });
}
