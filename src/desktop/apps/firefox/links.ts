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

/** The address bar's short form of a shortcut: its host without www. */
export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

// newNewtabExperience.colors (firefox.js)
const COLORS = ['#004CA4', '#009E97', '#7550C2', '#B63B39', '#C96A00', '#CA9600', '#CC527F'];
/** The background of a shortcut's letter, for a site with no icon yet. */
export const colorFor = (title: string) =>
  COLORS[[...title].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length]; // TopSite generateColor: char codes summed, mod 7
