// The projects in profile.ts as App Center's apps, built with the page so PR counts are fresh.
import type { Link, Profile } from '../../../content/profile';
import { findPr, type GithubData } from '../../../lib/github';
import { formatRich, toPlainText } from '../../../lib/rich';

export type CatalogPr = { number: number; title: string; url: string };
export type CatalogApp = {
  id: string;
  name: string;
  publisher: string;
  summary: string;
  description: string;
  tech: string;
  kind: 'oss' | 'building' | 'earlier';
  status?: string;
  links: Link[];
  categories: Category[];
  prs?: { total: number; featured: CatalogPr[]; last: string };
};

/** snap_category_enum.dart, in its order: the Categories grid on Explore. */
export const CATEGORIES = [
  'art-and-design', 'books-and-reference', 'development', 'devices-and-iot', 'education', 'entertainment', 'featured', 'finance',
  'games', 'health-and-fitness', 'music-and-audio', 'news-and-weather', 'personalisation', 'photo-and-video', 'productivity',
  'science', 'security', 'server-and-cloud', 'social', 'utilities',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Where each project would sit in the Snap Store. Featured is what Explore shows first. */
const PLACES: Record<string, Category[]> = {
  p4c: ['featured', 'development'],
  volcano: ['featured', 'development', 'server-and-cloud'],
  thanos: ['featured', 'development', 'server-and-cloud'],
  partlore: ['featured', 'development', 'devices-and-iot', 'education'],
  opentrail: ['featured', 'finance', 'social'],
  'gh-watch': ['featured', 'development', 'utilities'],
  collabcode: ['productivity', 'development'],
  tictactoe: ['games'],
};

const plain = (text: string) => toPlainText(formatRich(text));
const firstSentence = (text: string) => text.match(/^.*?\.(?=\s|$)/)?.[0] ?? text;
/** The GitHub account a link belongs to: github.com/<owner>/… or <owner>.github.io. */
const owner = (href: string | undefined) => href?.match(/github\.com\/([^/]+)/)?.[1] ?? href?.match(/\/\/([^.]+)\.github\.io/)?.[1];

/** Merged PRs to one repo ("p4lang/p4c") or to every repo of an account ("volcano-sh"). */
const prsTo = (g: GithubData, where: string) => g.prs.filter((pr) => pr.repo === where || pr.repo.startsWith(`${where}/`));

export function buildCatalog(p: Profile, g: GithubData): CatalogApp[] {
  const oss = p.oss.map((b): CatalogApp => {
    const [where, tech = ''] = b.meta.split(' · ');
    const description = plain(b.description);
    const featured = b.featured.flatMap((f) => findPr(g, f.repo, f.number) ?? []).map(({ number, title, url }) => ({ number, title, url }));
    const repo = where.includes('/') ? [{ label: 'Source Code', href: `https://github.com/${where}` }] : [];
    const merged = prsTo(g, where);
    return {
      id: b.id, name: b.title, publisher: where.split('/')[0], summary: firstSentence(description), description, tech, kind: 'oss',
      links: [...repo, b.all], categories: PLACES[b.id] ?? ['development'],
      prs: { total: merged.length, featured, last: merged.at(-1)?.mergedAt ?? '' }, // oldest first
    };
  });
  const building = p.building.map((b): CatalogApp => {
    const description = plain(b.description);
    const repo = b.links.find((l) => l.label === 'Repo')?.href;
    return {
      id: b.id, name: b.title, publisher: owner(repo) ?? p.github, summary: firstSentence(description), description, tech: b.meta,
      kind: 'building', status: b.status, links: b.links, categories: PLACES[b.id] ?? ['development'],
    };
  });
  const earlier = p.earlier.map((r): CatalogApp => ({
    id: r.title.toLowerCase(), name: r.title, publisher: owner(r.href) ?? p.github, summary: r.description, description: r.description,
    tech: '', kind: 'earlier', links: r.href ? [{ label: 'Website', href: r.href }] : [], categories: PLACES[r.title.toLowerCase()] ?? ['development'],
  }));
  return [...oss, ...building, ...earlier];
}
