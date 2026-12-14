// Whether a page may be shown in a frame on our desktop, by the HTML and CSP Level 3 rules.

const list = (v: string | null) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const schemeOf = (u: URL) => u.protocol.slice(0, -1);
const DEFAULT_PORT: Record<string, string> = { http: '80', https: '443', ws: '80', wss: '443' };

// CSP3 "scheme-part matching": http also allows https, ws also allows wss.
const schemeMatch = (a: string, b: string) =>
  a === b || (a === 'http' && b === 'https') || (a === 'ws' && ['wss', 'http', 'https'].includes(b)) || (a === 'wss' && b === 'https');

const HOST_SOURCE = /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*|(?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*)(?::(\d+|\*))?(\/[^?#]*)?$/;

// CSP3 "Does url match expression in origin with redirect count", for one source expression.
function matches(expression: string, url: URL, self: URL): boolean {
  const e = expression.toLowerCase();
  const scheme = schemeOf(url);
  if (e === '*') return scheme === 'http' || scheme === 'https' || scheme === schemeOf(self);
  if (e === "'self'") {
    if (url.origin === self.origin) return true;
    const upgraded = scheme === 'https' || scheme === 'wss' || (schemeOf(self) === 'http' && (scheme === 'http' || scheme === 'ws'));
    return url.hostname === self.hostname && url.port === self.port && upgraded;
  }
  if (/^[a-z][a-z0-9+.-]*:$/.test(e)) return schemeMatch(e.slice(0, -1), scheme);
  const m = HOST_SOURCE.exec(e);
  if (!m || !url.hostname) return false;
  const [, s, host, port, path] = m;
  if (!schemeMatch(s ?? schemeOf(self), scheme)) return false;
  if (host.startsWith('*') ? !url.hostname.endsWith(host.slice(1)) : url.hostname !== host) return false;
  const portOk = port === '*' || url.port === (port ?? '') || (url.port === '' && port === DEFAULT_PORT[scheme]);
  if (!portOk) return false;
  return !path || (path.endsWith('/') ? url.pathname.startsWith(path) : url.pathname === path);
}

// A source list allows the URL when any expression matches. A lone 'none' or an empty list never does.
function allows(sources: string[], url: URL, self: URL): boolean {
  if (sources.length === 1 && sources[0].toLowerCase() === "'none'") return false;
  return sources.some((e) => matches(e, url, self));
}

// The first frame-ancestors directive of each enforced policy. Report-only headers are never read.
function ancestorRules(headers: Headers): string[][] {
  const rules: string[][] = [];
  for (const policy of list(headers.get('content-security-policy'))) {
    const directive = policy.split(';').map((d) => d.trim().split(/[\t\n\f\r ]+/)).find(([name]) => name.toLowerCase() === 'frame-ancestors');
    if (directive) rules.push(directive.slice(1).filter(Boolean));
  }
  return rules;
}

// HTML "check a navigation response's adherence to X-Frame-Options", for a frame on a top-level page.
function xfoAllows(headers: Headers, embedder: URL, site: URL): boolean {
  const values = new Set(list(headers.get('x-frame-options')).map((v) => v.toLowerCase()));
  if (values.size > 1) return !['deny', 'allowall', 'sameorigin'].some((v) => values.has(v));
  if (values.has('deny')) return false;
  return !values.has('sameorigin') || embedder.origin === site.origin;
}

/** Whether `site`'s response, with these headers, may be framed by a page on `embedder`'s origin. */
export function mayFrame(headers: Headers, embedder: string, site: string): boolean {
  const ancestor = new URL(new URL(embedder).origin);
  const self = new URL(site);
  const rules = ancestorRules(headers);
  if (!rules.every((r) => allows(r, ancestor, self))) return false;
  return rules.length > 0 || xfoAllows(headers, ancestor, self); // frame-ancestors present: X-Frame-Options is ignored
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? all;
    const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : all;
  });

const attrs = (tag: string) => {
  const out: Record<string, string> = {};
  for (const [, k, a, b, c] of tag.matchAll(/([^\s=/<>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) out[k.toLowerCase()] ??= decode(a ?? b ?? c ?? '');
  return out;
};

/** The page's title (as document.title gives it) and the icon to try first. */
export function readHead(html: string, url: string): { title: string; icon: string } {
  const body = html.search(/<body[\s>]/i);
  const head = body < 0 ? html : html.slice(0, body); // a <title> in body SVG is not the page title
  const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? '').replace(/[\t\n\f\r ]+/g, ' ').trim();
  const base = /<base\b[^>]*>/i.exec(head);
  const root = new URL(attrs(base?.[0] ?? '').href ?? '', url).href;
  const link = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0])).find((a) => a.rel?.toLowerCase().split(/\s+/).includes('icon') && a.href);
  return { title, icon: link ? new URL(link.href, root).href : new URL('/favicon.ico', url).href };
}
