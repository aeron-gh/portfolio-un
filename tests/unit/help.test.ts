import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { byIcon, completions, neighbours, pageOf, search, target, type Book } from '../../src/desktop/apps/help/book';

const book = JSON.parse(readFileSync('public/help/pages.json', 'utf8')) as Book;
const page = (title: string, more: Partial<Book['pages'][string]> = {}) => ({ title, html: `<main><article><p>${title}</p></article></main>`, ...more });

describe('links', () => {
  test('a link leads to a page and a section of it', () => {
    expect(target('xref:net#wifi')).toEqual({ id: 'net', hash: 'wifi' });
    expect(target('xref:')).toEqual({ id: 'index', hash: '' });
    expect(target('#more', 'net')).toEqual({ id: 'net', hash: 'more' });
    expect(target('help:gnome-help/files')).toEqual({ id: 'files', hash: '' });
    expect(target('help:gnome-help')).toEqual({ id: 'index', hash: '' });
  });

  test('other guides, packages and websites are not pages', () => {
    for (const href of ['help:cheese', 'help:gnome-helper', 'apt:synaptic', 'https://ubuntu.com/']) expect(target(href)).toBeNull();
  });

  test('Previous and Next come from the page’s own links', () => {
    const nav = (a: string, b: string) => `<p>x</p><nav class="prevnext pagewide"><div class="inner">${a}${b}</div></nav>`;
    expect(neighbours(nav('<a href="xref:one" title="One">Previous</a>', '<span>Next</span>'))).toEqual({ previous: 'xref:one', next: undefined });
    expect(neighbours(nav('<a href="xref:one" title="One">Previous</a>', '<a href="xref:two" title="Two">Next</a>'))).toEqual({ previous: 'xref:one', next: 'xref:two' });
    expect(neighbours('<p>no series</p>')).toEqual({});
  });
});

describe('search', () => {
  test('the list finds every word anywhere in the title, description or keywords', () => {
    const pages = { a: page('Connect to a network', { keywords: 'wifi, wireless' }), b: page('Wired', { desc: 'Use a network cable.' }), c: page('Sound') };
    expect(completions(pages, 'net', []).map((h) => h.id)).toEqual(['a', 'b']);
    expect(completions(pages, 'NETWORK wire', []).map((h) => h.id)).toEqual(['a', 'b']);
    expect(completions(pages, 'wifi network', []).map((h) => h.id)).toEqual(['a']);
    expect(completions(pages, 'wifi sound', [])).toEqual([]);
  });

  test('the list has six rows: tips before plain pages, then bookmarks, then by title', () => {
    const pages = Object.fromEntries(['G', 'F', 'E', 'D', 'C', 'B', 'A'].map((t) => [t, page(`Page ${t}`, t === 'F' ? { icon: 'tip' } : {})]));
    expect(completions(pages, 'page', ['E']).map((h) => h.id)).toEqual(['F', 'E', 'A', 'B', 'C', 'D']);
    expect([page('b'), page('c', { icon: 'task' }), page('a')].sort(byIcon).map((p) => p.title)).toEqual(['c', 'a', 'b']);
  });

  test('the results page looks for whole words in the text', () => {
    const pages = { a: page('One', { html: '<main><article><p>The <a href="xref:b">quick</a>est fox-hole</p></article></main>' }), b: page('Two', { html: '<main><article><p>quick</p></article></main>' }) };
    const ids = (text: string) => search(pages, text).map((h) => h.id);
    expect(ids('quick')).toEqual(['b']);
    expect(ids('quick*')).toEqual(['a', 'b']);
    expect(ids('hole fox')).toEqual(['a']);
    expect(ids('"hole fox"')).toEqual([]);
    expect(ids('"fox hole')).toEqual(['a']);
    expect(ids('  ')).toEqual([]);
  });

  test('words of the credits and of links to other pages do not count', () => {
    const html = '<main><article><p>text</p><section class="links"><a href="xref:b">banana</a></section></article><footer><p>Jane Doe</p></footer></main>';
    expect(search({ a: page('One', { html }) }, 'banana')).toEqual([]);
    expect(search({ a: page('One', { html }) }, 'jane')).toEqual([]);
  });

  test('what was typed is text on the results page, never HTML', () => {
    const { title, html } = pageOf(book.pages, 'search=<img src=x onerror=alert(1)>');
    expect(title).toBe('<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<img');
    expect(html).toContain('No matching help pages found.');
    for (const id of ['help:<b>x</b>', '<b>x</b>']) expect(pageOf(book.pages, id).html).not.toContain('<b>');
  });
});

describe('what a window shows', () => {
  test('a page that is not there says so', () => {
    expect(pageOf(book.pages, 'nothing').title).toBe('Page Not Found');
    expect(pageOf(book.pages, 'constructor').title).toBe('Page Not Found');
    expect(pageOf(book.pages, 'help:cheese').title).toBe('Document Not Found');
    expect(pageOf(book.pages, 'help-list:').html).toContain('Ubuntu Desktop Guide');
  });
});

describe('the guide', () => {
  const pages = Object.entries(book.pages);
  test('has all of Ubuntu’s pages, each with a title', () => {
    expect(pages.length).toBe(320);
    expect(book.pages.index.title).toBe('Ubuntu Desktop Guide');
    for (const [id, p] of pages) expect(p.title && p.html.startsWith('<main>'), id).toBe(true);
  });

  test('every link inside it leads somewhere', () => {
    const lost = pages.flatMap(([id, p]) =>
      [...p.html.matchAll(/href="((?:xref:|#|help:gnome-help)[^"]*)"/g)]
        .map((m) => target(m[1], id)!)
        .filter((t) => !book.pages[t.id] || (t.hash && !book.pages[t.id].html.includes(`id="${t.hash}"`)))
        .map((t) => `${id} -> ${t.id}#${t.hash}`),
    );
    expect(lost).toEqual(['net-mobile -> net-tethering#']); // Ubuntu's own mistake: gnome-user-docs 50.0 has no such page
  });

  test('has the Install buttons, which Yelp shows on Ubuntu', () => {
    const packages = { 'a11y-screen-reader': 'orca', 'gnome-classic': 'gnome-shell-extensions', 'power-closelid': 'gnome-tweaks', 'sharing-media': 'rygel', 'sharing-personal': 'gnome-user-share', 'sharing-secure-shell': 'openssh-server' };
    for (const [id, name] of Object.entries(packages)) expect(book.pages[id].html, id).toContain(`<span class="link-button link"><a href="apt:${name}"`);
  });

  test('names the ways to a page by title, as Yelp does', () => {
    const ways = book.pages['net-wireless-troubleshooting-hardware-check'].html;
    expect(ways.indexOf('>Hardware<')).toBeGreaterThan(0);
    expect(ways.indexOf('>Hardware<')).toBeLessThan(ways.indexOf('>Networking<'));
  });

  test('every figure is there, and no other', () => {
    const used = new Set(pages.flatMap(([, p]) => [...p.html.matchAll(/src="figures\/([^"]+)"/g)].map((m) => m[1])));
    expect([...used].filter((f) => !existsSync(`public/help/figures/${f}`))).toEqual([]);
    expect(readdirSync('public/help/figures').filter((f) => !used.has(f))).toEqual([]);
  });

  test('no page runs a script or loads anything from another site', () => {
    for (const [id, p] of pages) expect(p.html, id).not.toMatch(/<script|<iframe|\son\w+=|src="(?!figures\/)/);
    expect(book.style).not.toMatch(/url\(|@import/);
  });
});
