// The owner's pinned New Tab shortcuts. They also fill the address bar's list before anything is typed.
export type Link = { title: string; url: string };

export const LINKS: Link[] = [
  { title: 'GitHub', url: 'https://github.com/aeron-gh' },
  { title: 'LinkedIn', url: 'https://linkedin.com/in/aeron-li' },
  { title: 'X', url: 'https://x.com/aeron_tw' },
  { title: 'mraeron.tech', url: 'https://mraeron.tech/' },
  { title: 'Docs', url: 'https://mraeron.tech/docs/' },
  { title: 'Résumé', url: 'https://mraeron.tech/resume.pdf' },
];

// newNewtabExperience.colors (firefox.js)
const COLORS = ['#004CA4', '#009E97', '#7550C2', '#B63B39', '#C96A00', '#CA9600', '#CC527F'];
/** The background of a shortcut's letter, for a site with no icon yet. */
export const colorFor = (title: string) =>
  COLORS[[...title].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length]; // TopSite generateColor: char codes summed, mod 7

// TopSiteForm: an address without http: or https: gets https://
export const cleanUrl = (url: string) => (/^https?:/.test(url) ? url : `https://${url}`);
const parse = (url: string) => { try { return new URL(url); } catch { return null; } };
export function validUrl(url: string): boolean {
  const to = parse(url) ?? parse(cleanUrl(url));
  return !!to && /^https?:$/.test(to.protocol) && !to.hostname.includes('%'); // Chromium lets a space into a host, as %20
}
/** NewTabUtils.shortURL: names a shortcut without a title by its host, less www. and the ending. */
export function shortHost(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  // ponytail: the common two-part endings only, Firefox has the whole public suffix list
  return /^[\d.]+$/.test(host) ? host : host.replace(/(\.(com?|org|net|ac|gov|edu))?\.[^.]+$/, '') || host;
}
/** TopSitesFeed.pin: the same address is never there twice. */
export function pinned(list: Link[], link: Link, at: number, edit: boolean): Link[] {
  const other = (l: Link) => l.url !== link.url;
  return [...list.slice(0, at).filter(other), link, ...list.slice(at + (edit ? 1 : 0)).filter(other)];
}
