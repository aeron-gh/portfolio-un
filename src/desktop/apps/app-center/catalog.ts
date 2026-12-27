// The projects in profile.ts as App Center's apps, built with the page so PR counts are fresh.
import type { Link, Profile } from '../../../content/profile';
import { accountOf, mergedByRepo, type GithubData } from '../../../lib/github';
import { formatRich, toPlainText } from '../../../lib/rich';

export type CatalogPr = { number: number; title: string };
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
  prs?: { total: number; repos: { repo: string; prs: CatalogPr[] }[]; last: string };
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
  portfolio: ['featured', 'development', 'personalisation'],
  bolo: ['featured', 'finance', 'productivity'],
  'icpc-team-finder': ['featured', 'education'],
  collabcode: ['productivity', 'development'],
  tictactoe: ['games'],
};

const plain = (text: string) => toPlainText(formatRich(text));
const firstSentence = (text: string) => text.match(/^.*?\.(?=\s|$)/)?.[0] ?? text;
/** The GitHub account a link belongs to: github.com/<owner>/… or <owner>.github.io. */
const owner = (href: string | undefined) => href?.match(/github\.com\/([^/]+)/)?.[1] ?? href?.match(/\/\/([^.]+)\.github\.io/)?.[1];

export function buildCatalog(p: Profile, g: GithubData): CatalogApp[] {
  const oss = p.oss.map((b): CatalogApp => {
    const [where, tech = ''] = b.meta.split(' · ');
    const description = plain(b.description);
    const repo = where.includes('/') ? [{ label: 'Source Code', href: `https://github.com/${where}` }] : [];
    const merged = mergedByRepo(g, accountOf(b.meta));
    const all = merged.flatMap((r) => r.prs);
    return {
      id: b.id, name: b.title, publisher: accountOf(b.meta), summary: firstSentence(description), description, tech, kind: 'oss',
      links: [...repo, b.all], categories: PLACES[b.id] ?? ['development'],
      prs: {
        total: all.length,
        repos: merged.map((r) => ({ repo: r.repo, prs: r.prs.map(({ number, title }) => ({ number, title })) })),
        last: all.map((pr) => pr.mergedAt).sort().at(-1) ?? '',
      },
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
