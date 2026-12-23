import { describe, expect, test } from 'bun:test';
import { bestTitle, copied, display, fixup, isSecure, labelFor, searchUrl, siteName } from '../../src/desktop/apps/firefox/url';
import { cleanUrl, colorFor, LINKS, pinned, shortHost, validUrl } from '../../src/desktop/apps/firefox/links';

const search = (q: string) => `https://www.google.com/search?client=ubuntu-sn&channel=fs&q=${q}`;

describe('what the address bar loads (URIFixup)', () => {
  test.each([
    ['github.com', 'https://github.com/'],
    ['  mraeron.tech/desktop/ ', 'https://mraeron.tech/desktop/'],
    ['www.intranet', 'https://www.intranet/'],
    ['http://example.com', 'http://example.com/'],
    ['localhost:8080', 'http://localhost:8080/'],
    ['192.168.1.1', 'http://192.168.1.1/'],
    ['0.0.0.0', 'http://127.0.0.1/'],
    ['nosuch.invalid', 'http://nosuch.invalid/'],
    ['foo/', 'https://foo/'],
    ['foo/bar', 'https://foo/bar'],
    ['github.con', 'https://github.com/'],
    ['about:blank', 'about:blank'],
    ['file:///home/ubuntu/page.html', 'file:///home/ubuntu/page.html'],
  ])('%p opens %p', (typed, url) => expect(fixup(typed)).toBe(url));

  test.each([
    ['ubuntu', search('ubuntu')],
    ['what is mozilla', search('what+is+mozilla')],
    ['?github.com', search('github.com')],
    ['christmas:humbug', search('christmas%3Ahumbug')],
    ['c++ & rust', search('c%2B%2B+%26+rust')],
  ])('%p searches Google', (typed, url) => expect(fixup(typed)).toBe(url));

  test('nothing typed loads nothing', () => expect(fixup('   ')).toBeNull());
  test('Ctrl+Enter adds www. and .com', () => expect(fixup('mozilla', true)).toBe('https://www.mozilla.com/'));
  test('searchUrl writes spaces as +', () => expect(searchUrl('a b')).toBe(search('a+b')));
});

describe('the address as shown', () => {
  test.each([
    ['https://example.com/', 'example.com'],
    ['https://en.wikipedia.org/wiki/Ubuntu', 'en.wikipedia.org/wiki/Ubuntu'],
    ['http://nonexistent.invalid/', 'http://nonexistent.invalid'],
    ['http://localhost:8001/embed.html', 'http://localhost:8001/embed.html'],
    ['about:newtab', ''],
    ['about:blank', ''],
  ])('%p reads %p', (url, shown) => expect(display(url)).toBe(shown));
});

describe('a tab with no title yet', () => {
  test.each([
    ['https://www.github.com/', 'github.com/'],
    ['http://localhost:8001/embed.html', 'localhost:8001/embed.html'],
    ['about:newtab', 'New Tab'],
    ['about:blank', 'New Tab'],
  ])('%p is labelled %p', (url, label) => expect(labelFor(url)).toBe(label));
});

describe('New Tab letter tiles', () => {
  test('each shortcut gets the colour real Firefox gave it', () => {
    // Read from the real New Tab with these six pinned: GitHub rgb(202,150,0), X rgb(201,106,0) and so on.
    expect(LINKS.map((l) => colorFor(l.title))).toEqual(['#CA9600', '#CA9600', '#C96A00', '#C96A00', '#009E97', '#004CA4']);
  });
});

describe('names in the panels', () => {
  test.each([
    ['http://plain.test/frame', 'plain.test/…/frame'],
    ['https://a.test/docs/guide.html?x=1', 'a.test/…/guide.html'],
    ['https://a.test/', 'a.test/'],
    ['http://localhost:8009/docs/?q=1', 'localhost/docs/?q=1'],
    ['file:///home/me/page.html', 'page.html'],
  ])('a page with no title: %s is %s', (url, name) => expect(bestTitle(url)).toBe(name));

  test.each([
    ['https://www.example.com/a', 'example.com'],
    ['https://shop.example.co.uk/', 'example.co.uk'],
    ['http://localhost:8009/', 'localhost:8009'],
    ['http://127.0.0.1/', '127.0.0.1'],
  ])('the site protection panel names %s %s', (url, name) => expect(siteName(url)).toBe(name));

  test('https and this computer are secure, plain http is not', () => {
    expect(['https://a.test/', 'http://localhost:1/', 'http://127.0.0.1/', 'http://a.test/'].map(isSecure)).toEqual([true, true, true, false]);
  });
});

describe('New Tab’s shortcuts (TopSiteForm, TopSitesFeed)', () => {
  test.each([
    ['example.com', true], ['http://example.com', true], ['https://example.com/a b', true], ['localhost:3000', false],
    ['', false], ['not a url', false], ['ftp://example.com', false], ['mailto:me@example.com', false], ['https://', false],
  ])('%s can be saved: %p', (url, ok) => expect(validUrl(url)).toBe(ok));

  test('an address without http gets https', () => {
    expect(cleanUrl('example.com')).toBe('https://example.com');
    expect(cleanUrl('http://example.com')).toBe('http://example.com');
  });

  test.each([
    ['https://www.example.com/a', 'example'], ['https://bbc.co.uk', 'bbc'], ['https://docs.github.com', 'docs.github'],
    ['http://localhost:3000', 'localhost'], ['http://127.0.0.1', '127.0.0.1'],
  ])('%s without a title is named %s', (url, name) => expect(shortHost(url)).toBe(name));

  const [a, b, c, n] = ['a', 'b', 'c', 'n'].map((title) => ({ title, url: `https://${title}.test` }));
  test('a new one goes to the front or the end, and an edited one keeps its place', () => {
    expect(pinned([a, b, c], n, 0, false)).toEqual([n, a, b, c]);
    expect(pinned([a, b, c], n, 3, false)).toEqual([a, b, c, n]);
    expect(pinned([a, b, c], n, 1, true)).toEqual([a, n, c]);
  });
  test('the same address moves, and is never there twice', () => {
    expect(pinned([a, b, c], { ...a, title: 'again' }, 3, false)).toEqual([b, c, { ...a, title: 'again' }]);
    expect(pinned([a, b, c], c, 0, true)).toEqual([c, b]);
  });
});

test('a copy from the start of an address has the https:// the bar hides', () => {
  const copy = (picked: string, shown: string, url: string) => {
    const from = shown.indexOf(picked);
    return copied(shown, from, from + picked.length, url);
  };
  expect(copy('two.test', 'two.test', 'https://two.test/')).toBe('https://two.test/');
  expect(copy('two.test/a', 'two.test/a', 'https://two.test/a')).toBe('https://two.test/a');
  expect(copy('two.test', 'two.test/a', 'https://two.test/a')).toBe('https://two.test');
  expect(copy('two.test/a', 'two.test/a/b', 'https://two.test/a/b')).toBe('https://two.test/a');
  expect(copy('two', 'two.test/a', 'https://two.test/a')).toBe('two'); // not the whole name
  expect(copy('test/a', 'two.test/a', 'https://two.test/a')).toBe('test/a'); // not from the start
  expect(copy('https://two.test', 'https://two.test/a', 'https://two.test/a')).toBe('https://two.test');
  expect(copy('http://two.test/a', 'http://two.test/a/b', 'http://two.test/a/b')).toBe('http://two.test/a');
});
