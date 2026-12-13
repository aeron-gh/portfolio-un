import { describe, expect, test } from 'bun:test';
import { lookUp, pageResponse, type Get } from '../../worker/page';

const ME = 'https://mraeron.tech';
const dns = (status: number, answers: number) => Response.json({ Status: status, Answer: Array.from({ length: answers }, () => ({ data: '1.2.3.4' })) });

// A fake network: DNS answers come from `names`, pages from `pages`.
function net(names: Record<string, number>, pages: Record<string, () => Response>): Get {
  return async (url) => {
    const u = new URL(url);
    if (u.hostname === 'cloudflare-dns.com') return dns(names[u.searchParams.get('name')!] ?? 3, 1);
    const page = pages[url];
    if (!page) throw new TypeError('connect failed');
    return page();
  };
}

const html = (body: string, headers: Record<string, string> = {}, url?: string) => () => {
  const r = new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });
  if (url) Object.defineProperty(r, 'url', { value: url });
  return r;
};

describe('lookUp', () => {
  test('a name that does not exist is a DNS error', async () => {
    expect(await lookUp('https://nosuchsite.invalid/', ME, 'UA', net({}, {}))).toEqual({ url: 'https://nosuchsite.invalid/', error: 'dnsNotFound' });
  });

  test('a name with no addresses is a DNS error too', async () => {
    const get: Get = async (url) => (url.includes('cloudflare-dns') ? dns(0, 0) : html('')());
    expect(await lookUp('https://empty.example/', ME, 'UA', get)).toMatchObject({ error: 'dnsNotFound' });
  });

  test('a server that does not answer is a connection failure, a slow one a timeout', async () => {
    expect(await lookUp('https://down.example/', ME, 'UA', net({ 'down.example': 0 }, {}))).toMatchObject({ error: 'connectionFailure' });
    const slow = net({ 'slow.example': 0 }, { 'https://slow.example/': () => { throw new DOMException('late', 'TimeoutError'); } });
    expect(await lookUp('https://slow.example/', ME, 'UA', slow)).toMatchObject({ error: 'netTimeout' });
  });

  test('it reports where the page ended up, whether it may be framed, its title and icon', async () => {
    const get = net({ 'a.example': 0 }, {
      'https://a.example/': html('<title>Hello</title><link rel=icon href=/i.svg>', { 'x-frame-options': 'DENY' }, 'https://a.example/home'),
    });
    expect(await lookUp('https://a.example/', ME, 'UA', get)).toEqual({ url: 'https://a.example/home', frame: false, title: 'Hello', icon: 'https://a.example/i.svg' });
  });

  test('it sends the visitor\'s user agent and a browser Accept header', async () => {
    let seen: Headers | undefined;
    const get: Get = async (url, init) => {
      if (url.includes('cloudflare-dns')) return dns(0, 1);
      seen = new Headers(init?.headers);
      return html('')();
    };
    await lookUp('https://b.example/', ME, 'Mozilla/5.0 test', get);
    expect(seen?.get('user-agent')).toBe('Mozilla/5.0 test');
    expect(seen?.get('accept')).toContain('text/html');
  });

  test('a page that is not HTML has no title and uses the site favicon', async () => {
    const get = net({ 'c.example': 0 }, { 'https://c.example/f.png': () => new Response('x', { headers: { 'content-type': 'image/png' } }) });
    expect(await lookUp('https://c.example/f.png', ME, 'UA', get)).toEqual({ url: 'https://c.example/f.png', frame: true, title: '', icon: 'https://c.example/favicon.ico' });
  });
});

describe('pageResponse', () => {
  const ask = (q: string, site = 'same-origin') => new Request(`${ME}/api/page?url=${encodeURIComponent(q)}`, { headers: { 'sec-fetch-site': site } });
  const get = net({ 'a.example': 0 }, { 'https://a.example/': html('<title>A</title>') });

  test('it answers only our own pages', async () => {
    expect((await pageResponse(ask('https://a.example/', 'cross-site'), get)).status).toBe(403);
  });

  test('it takes only plain http and https addresses', async () => {
    for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'https://user:pw@a.example/', 'not a url', `https://a.example/${'x'.repeat(2100)}`])
      expect((await pageResponse(ask(bad), get)).status).toBe(400);
  });

  test('it returns the lookup as JSON', async () => {
    const res = await pageResponse(ask('https://a.example/'), get);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(await res.json()).toMatchObject({ url: 'https://a.example/', frame: true, title: 'A' });
  });
});
