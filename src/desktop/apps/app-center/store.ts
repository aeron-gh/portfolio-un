// App Center's rules that need no window: widths, wording, search and saved installs.
import type { CatalogApp, Category } from './catalog';

/** layout.dart: the page's width plus the 210px pane and its line picks small, medium or large. */
export function layoutFor(pageWidth: number) {
  const window = pageWidth + 211;
  const [cols, card, info] = window < 1080 ? [1, 548, 3] : window < 1680 ? [2, 416, 4] : [3, 416, 6];
  return { small: cols === 1, cols, total: cols * card + (cols - 1) * 8 + 8, info };
}

/** managePageUpdateSinceDateTimeAgo: days, then weeks, months (30.42 days) and years. */
export function updatedAgo(days: number): string {
  const [n, unit] = days < 7 ? [days, 'day'] : days < 35 ? [Math.floor(days / 7), 'week'] : days < 365 ? [Math.floor(days / 30.42), 'month'] : [Math.floor(days / 365), 'year'];
  return `Updated ${n} ${unit}${n === 1 ? '' : 's'} ago`;
}

/** DateFormat.yMMMd in English: "Sep 29, 2026". */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Every word must appear somewhere in the app; a match in the name ranks first. */
export function search(apps: CatalogApp[], query: string): CatalogApp[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = (a: CatalogApp) => [a.name, a.publisher, a.summary, a.description, a.tech].join(' ').toLowerCase();
  const hits = apps.filter((a) => words.length > 0 && words.every((w) => text(a).includes(w)));
  const inName = (a: CatalogApp) => (words.some((w) => a.name.toLowerCase().includes(w)) ? 0 : 1);
  return hits.toSorted((a, b) => inName(a) - inName(b));
}

export const INSTALLED_KEY = 'ubuntu.app-center.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** App id → when it was installed (ms). Anything unreadable counts as nothing installed. */
export function loadInstalled(store: Store | null): Record<string, number> {
  try {
    const raw: unknown = JSON.parse(store?.getItem(INSTALLED_KEY) ?? '{}');
    if (!raw || typeof raw !== 'object') return {};
    return Object.fromEntries(Object.entries(raw).filter(([, at]) => typeof at === 'number' && Number.isFinite(at)));
  } catch {
    return {};
  }
}

export function saveInstalled(store: Store | null, installed: Record<string, number>): void {
  try {
    store?.setItem(INSTALLED_KEY, JSON.stringify(installed));
  } catch {
    // storage full or blocked: the installs last until the page closes
  }
}

/** snap_category_enum.dart: each category's name, and its icon unselected and selected. */
export const CATEGORY_INFO: Record<Category, { name: string; icon: string; filled: string }> = {
  'art-and-design': { name: 'Art and Design', icon: 'rule-and-pen', filled: 'rule-and-pen-filled' },
  'books-and-reference': { name: 'Books and Reference', icon: 'book', filled: 'book-filled' },
  development: { name: 'Development', icon: 'wrench', filled: 'wrench-filled' },
  'devices-and-iot': { name: 'Devices and IoT', icon: 'chip', filled: 'chip-filled' },
  education: { name: 'Education', icon: 'education', filled: 'education-filled' },
  entertainment: { name: 'Entertainment', icon: 'television', filled: 'television-filled' },
  featured: { name: 'Featured', icon: 'star', filled: 'star-filled' },
  finance: { name: 'Finance', icon: 'calculator', filled: 'calculator' },
  games: { name: 'Games', icon: 'games', filled: 'games-filled' },
  'health-and-fitness': { name: 'Health and Fitness', icon: 'health', filled: 'health-filled' },
  'music-and-audio': { name: 'Music and Audio', icon: 'headphones', filled: 'headphones' },
  'news-and-weather': { name: 'News and Weather', icon: 'storm', filled: 'storm-filled' },
  personalisation: { name: 'Personalisation', icon: 'desktop-appearance', filled: 'desktop-appearance-filled' },
  'photo-and-video': { name: 'Photo and Video', icon: 'camera-photo', filled: 'camera-photo-filled' },
  productivity: { name: 'Productivity', icon: 'clock', filled: 'clock-filled' },
  science: { name: 'Science', icon: 'beaker', filled: 'beaker-filled' },
  security: { name: 'Security', icon: 'shield', filled: 'shield-filled' },
  'server-and-cloud': { name: 'Server and Cloud', icon: 'cloud', filled: 'cloud-filled' },
  social: { name: 'Social', icon: 'chat-text', filled: 'chat-text-filled' },
  utilities: { name: 'Utilities', icon: 'swiss-knife', filled: 'swiss-knife-filled' },
};

/** The category banners on Explore: slogan, button and the two colours of the gradient. */
export const BANNERS: Partial<Record<Category, { slogan: string; button: string; colors: [string, string] }>> = {
  featured: { slogan: 'Featured Snaps', button: 'Discover more', colors: ['#271658', '#3BE173'] },
  development: { slogan: 'Must-have snaps for developers', button: 'Discover more', colors: ['#B41601', '#FEAC0C'] },
  productivity: { slogan: 'Cross one thing off your to-do list', button: 'Discover the productivity collection', colors: ['#12224B', '#D27ED9'] },
};
