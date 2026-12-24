// Overview search (GNOME 50): app results first, then one section per provider, each at most 5 rows. Pure (unit-tested).
import type { AppEntry } from '../apps/registry';

/** search.js: MAX_LIST_SEARCH_RESULTS_ROWS. */
export const MAX_ROWS = 5;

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

export type Part = { text: string; bold: boolean };
/** Highlighter (misc/util.js): the words searched for, in bold wherever they stand. */
export function highlight(text: string, words: string[]): Part[] {
  const any = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  if (!any) return [{ text, bold: false }];
  return text.split(new RegExp(`(${any})`, 'gi')).flatMap((part, i) => (part ? [{ text: part, bold: i % 2 === 1 }] : []));
}

export type Box = { left: number; right: number; top: number; bottom: number };
/** st_widget_navigate_focus: of what lies wholly that way, the nearest row, and in it the nearest box. -1: nothing. */
export function nearest(from: Box, boxes: Box[], key: string): number {
  const gap = (b: Box) => ({ ArrowDown: b.top - from.bottom, ArrowUp: from.top - b.bottom, ArrowRight: b.left - from.right, ArrowLeft: from.left - b.right })[key] ?? -1;
  const upright = key === 'ArrowDown' || key === 'ArrowUp';
  const aside = (b: Box) => Math.abs(upright ? b.left + b.right - from.left - from.right : b.top + b.bottom - from.top - from.bottom);
  return boxes.map((b, i) => ({ i, gap: gap(b), aside: aside(b) })).filter((x) => x.gap >= 0).sort((a, b) => a.gap - b.gap || a.aside - b.aside)[0]?.i ?? -1;
}
