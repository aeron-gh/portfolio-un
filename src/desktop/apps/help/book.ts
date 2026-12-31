// The Ubuntu Desktop Guide as Yelp 49.0 reads it. scripts/help-pages.ts makes the file. Pure, but for load() (unit-tested).

/** style: the page's own style hint, which picks its icon (xml_node_get_icon). */
export type Page = { title: string; desc?: string; keywords?: string; icon?: string; html: string };
export type Book = { style: string; pages: Record<string, Page> };
export type Hit = { id: string; title: string; desc?: string; icon?: string; marked: boolean };

export const BASE = '/help/';
let book: Promise<Book> | undefined;
/** The whole guide in one file, fetched by the first window. */
export function load(): Promise<Book> {
  book ??= fetch(`${BASE}pages.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
  book.catch(() => (book = undefined)); // the next window tries again
  return book;
}

/** `xref:net#wifi` or `help:gnome-help/net#wifi`: a page of the guide. Null for anything else. */
export function target(href: string, here = 'index'): { id: string; hash: string } | null {
  const m = /^(?:xref:|help:gnome-help(?:\/|(?=#|$))|(?=#))([^#]*)(?:#(.*))?$/.exec(href);
  return m && { id: m[1] || (href.startsWith('#') ? here : 'index'), hash: m[2] ?? '' };
}

/** yelp_settings_cmp_icons: tasks first, then tips, problems, … and plain pages last. */
const ORDER = ['video', 'task', 'tip', 'problem', 'ui'];
/** g_utf8_collate: glibc's en_US passes over blanks and punctuation. */
const collate = new Intl.Collator('en', { ignorePunctuation: true }).compare;
const rank = (icon?: string) => (icon ? ORDER.indexOf(icon) : ORDER.length);
export const byIcon = (a: { title: string; icon?: string }, b: { title: string; icon?: string }) => rank(a.icon) - rank(b.icon) || collate(a.title, b.title);

/** The list under the search entry (entry_match_func): every word somewhere in the title, description or keywords. */
export function completions(pages: Book['pages'], text: string, marks: string[]): Hit[] {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}_]/u);
  return Object.entries(pages)
    .filter(([, p]) => {
      const parts = [p.title, p.desc ?? '', p.keywords ?? ''].map((s) => s.toLowerCase());
      return words.every((w) => parts.some((s) => s.includes(w)));
    })
    .map(([id, p]) => ({ id, title: p.title, desc: p.desc, icon: p.icon, marked: marks.includes(id) }))
    .sort((a, b) => rank(a.icon) - rank(b.icon) || Number(b.marked) - Number(a.marked) || collate(a.title, b.title))
    .slice(0, 6); // completions_slice_model
}

/** What Yelp puts into its search table: the page's own words, not those of its links or its credits. */
const words = new WeakMap<Page, string>();
function textOf(p: Page): string {
  let t = words.get(p);
  if (t === undefined) {
    const own = p.html
      .replace(/^[\s\S]*?<article>|<section class="links"[\s\S]*$|<footer>[\s\S]*$/g, '')
      .replace(/<li class="links[\s\S]*?<\/li>|<a class="(?:linkdiv|ex-gnome)[\s\S]*?<\/a>/g, '')
      .replace(/<\/?(?:span|a|img)\b[^>]*>/g, '')
      .replace(/<[^>]+>|&\w+;/g, ' ');
    t = ` ${tokens([p.title, p.desc, p.keywords, own].join(' ')).join(' ')} `;
    words.set(p, t);
  }
  return t;
}
/** SQLite's "simple" tokenizer: runs of letters and digits, and everything outside ASCII. */
const tokens = (s: string) => s.toLowerCase().match(/[a-z0-9\u0080-\uffff]+/g) ?? [];

/** The results page: whole words, all of them. `word*` is a beginning, "two words" stand side by side.
 *  ponytail: no OR, NOT and NEAR, which SQLite would take too. */
export function search(pages: Book['pages'], text: string): Hit[] {
  const asked = (text.match(/"[^"]*"?|[^\s"]+/g) ?? []).flatMap((part) => {
    const t = tokens(part);
    if (part.startsWith('"')) return t.length ? [` ${t.join(' ')} `] : [];
    return t.map((w, i) => ` ${w}${i === t.length - 1 && part.endsWith('*') ? '' : ' '}`);
  });
  if (!asked.length) return [];
  return Object.entries(pages)
    .filter(([, p]) => asked.every((w) => textOf(p).includes(w)))
    .map(([id, p]) => ({ id, title: p.title, desc: p.desc, icon: p.icon, marked: false }));
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const TRAIL = '<div class="trails" role="navigation"><div class="trail"><a class="trail" href="xref:">';
/** links2html.xsl: a page of links, for the search and All Help. */
function linksPage(title: string, links: { href: string; title: string; desc?: string }[], from = '', empty = ''): string {
  const rows = links.map(
    (l) => `<div class="linkdiv"><a class="linkdiv" href="${escape(l.href)}" title="${escape(l.title)}"><span style="display:flex;"><span><span class="title">${escape(l.title)}</span><span class="desc">${escape(l.desc ?? '')}</span></span></span></a></div>`,
  );
  const trail = from && `${TRAIL}${escape(from)}</a>\u00a0 » </div></div>`;
  return `<main><div class="page"><header><div class="inner pagewide">${trail}</div></header><article><div class="hgroup pagewide"><h1><span class="title">${escape(title)}</span></h1></div><div class="region"><div class="contents pagewide">${empty && `<p>${empty}</p>`}<div class="links-divs">${rows.join('')}</div></div></div><div class="clear"></div></article><footer><div class="inner pagewide"></div></footer></div></main>`;
}

/** error.html, with libadwaita's window colours. */
const errorPage = (icon: string, title: string, text: string, more = '') => `<style>
  .error { position: absolute; inset: 0; display: flex; align-items: center; color: rgb(0 0 0 / .8); background: #fafafa; }
  :host(.dark) .error { color: #fff; background: #242424; }
  .error > div { flex: 0 0 100%; box-sizing: border-box; max-width: 40em; margin: auto; padding: 12px; line-height: 1.5; text-align: center; font-size: 11pt; }
  .error i { display: block; width: 128px; height: 128px; margin: 0 auto 24px; opacity: .5; background: rgb(51 51 51); mask: var(--${icon}) center / contain; }
  :host(.dark) .error i { background: rgb(237 237 237); }
  .error h2 { margin: 0; font-size: 20pt; font-weight: 800; }
  .error p { margin: 10px 0; }
  .error a { display: block; width: fit-content; min-height: 24px; margin: 24px auto 0; padding: 10px 32px; border-radius: 9999px; font-weight: 700; color: #fff; background: #3584e4; text-decoration: none; }
</style><div class="error"><div><i></i><h2>${title}</h2><p>${text}</p>${more}</div></div>`;

/** Whatever a window can show: a page, `search=words`, All Help, or why there is nothing to show. */
export function pageOf(pages: Book['pages'], id: string): Page {
  if (Object.hasOwn(pages, id)) return pages[id];
  if (id.startsWith('search=')) {
    const text = id.slice(7);
    const hits = search(pages, text);
    return { title: text, html: linksPage(`Search results for “${text}”`, hits.map((h) => ({ ...h, href: `xref:${h.id}` })), pages.index.title, hits.length ? '' : 'No matching help pages found.') };
  }
  // ponytail: All Help lists this guide only, the other apps' own help is not here
  if (id === 'help-list:') return { title: 'All Help Documents', html: linksPage('All Help Documents', [{ href: 'help:gnome-help', title: pages.index.title, desc: pages.index.desc }]) };
  if (!id.includes(':')) return { title: 'Page Not Found', html: errorPage('computer-fail', 'Page Not Found', `The page ‘${escape(id)}’ was not found in the document ‘help:gnome-help’.`) };
  const find = /^help:/.test(id) ? '<p><a href="apt:">Find Packages Containing This Document</a></p>' : '';
  return { title: 'Document Not Found', html: errorPage('dialog-question', 'Document Not Found', `The URI ‘${escape(id)}’ does not point to a valid page.`, find) };
}

/** The guide's few series of pages: Previous Page and Next Page follow their links. */
export function neighbours(html: string): { previous?: string; next?: string } {
  const nav = /<nav class="prevnext[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
  const link = (word: string) => new RegExp(`<a [^>]*href="([^"]+)"[^>]*>(?:<[^>]+>)*\\s*${word}`).exec(nav)?.[1];
  return { previous: link('Previous'), next: link('Next') };
}
