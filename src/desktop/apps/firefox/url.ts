// Firefox 162's address bar rules

/** search-config-v2.json: Google with Ubuntu's partner code (distribution canonical-002). */
export const searchUrl = (terms: string) =>
  `https://www.google.com/search?client=ubuntu-sn&channel=fs&q=${encodeURIComponent(terms).replace(/%20/g, '+')}`;

/** Whether an address is a search from the address bar. */
export const isSearch = (url: string) => url.startsWith('https://www.google.com/search?client=ubuntu-sn');

const TYPOS: Record<string, string> = {
  ocm: 'com', con: 'com', cmo: 'com', xom: 'com', vom: 'com', cpm: 'com', "com'": 'com',
  ent: 'net', ner: 'net', nte: 'net', met: 'net', rog: 'org', ogr: 'org', prg: 'org', orh: 'org',
};
const LOCAL = /(^|\.)(localhost|test|example|invalid|internal|local)$/i; // greprefs.js: hosts that never search
const IP = /^(\d{1,3}(\.\d{1,3}){3}|\[[\da-f:.]+\])$/i;

/** URIFixup.sys.mjs: the address to load for what was typed, or null for nothing. canonize: Ctrl+Enter. */
export function fixup(typed: string, canonize = false): string | null {
  const text = typed.replace(/[\r\n]/g, '').trim();
  if (!text) return null;
  if (text.startsWith('?')) return searchUrl(text.slice(1).trim());
  if (/^(https?|file|about):/i.test(text)) return parse(text) ?? searchUrl(text);
  if (/\s/.test(text)) return searchUrl(text);
  if (canonize && /^[\w-]+$/.test(text)) return `https://www.${text}.com/`;
  const [host, port] = text.split(/[/?#]/)[0].split(/:(?=\d+$)/);
  const path = text.slice(text.split(/[/?#]/)[0].length);
  if (/[:"*]/.test(host)) return searchUrl(text); // an unknown scheme, or a character no host has
  const tld = host.split('.').at(-1)!;
  const fixed = TYPOS[tld.toLowerCase()];
  const named = (host.includes('.') && /^[a-z]{2,63}$/i.test(fixed ?? tld)) || /^www\./i.test(host); // ponytail: any letters count as a suffix, the public suffix list if a typo matters
  if (!IP.test(host) && !LOCAL.test(host) && !named && !port && !path) return searchUrl(text);
  const name = fixed ? host.slice(0, -tld.length) + fixed : host === '0.0.0.0' ? '127.0.0.1' : host;
  // HTTPS-First tries https for a typed name. Local names and addresses stay on http, as it exempts them.
  const scheme = IP.test(name) || LOCAL.test(name) ? 'http' : 'https';
  return parse(`${scheme}://${name}${port ? `:${port}` : ''}${path}`) ?? searchUrl(text);
}

function parse(text: string): string | null {
  try {
    return text.toLowerCase().startsWith('about:') ? text.toLowerCase() : new URL(text).href;
  } catch {
    return null;
  }
}

const BLANK = new Set(['about:newtab', 'about:home', 'about:blank']);

/** BrowserUIUtils trimHttps (on through scotchBonnet), and trimURLs' lone slash after a host. */
export function display(url: string): string {
  if (BLANK.has(url)) return '';
  return url.replace(/^(https?:\/\/[^/?#]+)\/$/, '$1').replace(/^https:\/\//, '');
}

/** _getSelectedValueForClipboard: a copy from the start of a page's address gets back what the bar hides of it. */
export function copied(shown: string, from: number, to: number, url: string): string {
  const text = shown.slice(from, to);
  const rest = shown.slice(to);
  if (from || !text || (rest && rest[0] !== '/' && !text.includes('/'))) return text; // not the whole site name
  if (!rest) return url;
  return url.startsWith('https://') && !text.startsWith('https://') ? `https://${text}` : text;
}

/** tabbrowser: a page with no title is named by its address, less the scheme and www. */
export function labelFor(url: string): string {
  return BLANK.has(url) ? 'New Tab' : url.replace(/^[^:]+:\/\/(www\.)?/, '');
}

/** getBestTitleForUri: a list names a page with no title by its host and file name. */
export function bestTitle(url: string): string {
  const u = new URL(url);
  const file = u.pathname.split('/').at(-1);
  return u.host.replace(/:\d+$/, '') + (file ? `${u.host ? '/…/' : ''}${file}` : u.pathname + u.search + u.hash);
}

/** #isSecurePage: https, or this computer. */
export const isSecure = (url: string) => /^(https:|http:\/\/(localhost|127\.|\[::1\]))/.test(url);

/** The site protection panel's name for a page: its main domain, and a port if it has one. */
export function siteName(url: string): string {
  const { hostname, port } = new URL(url);
  const names = hostname.split('.');
  // ponytail: a short list of two-part endings, the public suffix list if a wrong name matters
  const ending = /\.(co|com|org|net|gov|edu|ac)\.[a-z]{2}$/.test(hostname) ? 3 : 2;
  return (IP.test(hostname) ? hostname : names.slice(-ending).join('.')) + (port ? `:${port}` : '');
}
