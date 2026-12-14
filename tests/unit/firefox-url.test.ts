import { describe, expect, test } from 'bun:test';
import { display, fixup, labelFor, searchUrl } from '../../src/desktop/apps/firefox/url';
import { colorFor, LINKS } from '../../src/desktop/apps/firefox/links';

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
