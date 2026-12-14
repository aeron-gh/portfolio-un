import { mayFrame, readHead } from './frame';

/** The Firefox error page to show, named by the code Firefox puts in about:neterror?e=… */
export type NetError = 'dnsNotFound' | 'connectionFailure' | 'netTimeout';
export type Page = { url: string; frame: boolean; title: string; icon: string } | { url: string; error: NetError };
export type Get = (url: string, init?: RequestInit) => Promise<Response>;

const ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
const HEAD_BYTES = 65536; // enough for the <head> of nearly every page

// Asks Cloudflare's public DNS, so "no such site" is a clear answer and not a guess from a fetch error.
async function resolves(host: string, get: Get): Promise<boolean> {
  if (/^[\d.]+$|:/.test(host)) return true;
  const ask = async (type: string) => {
    const res = await get(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, { headers: { accept: 'application/dns-json' } });
    const { Status, Answer } = (await res.json()) as { Status: number; Answer?: unknown[] };
    return Status === 0 && !!Answer?.length;
  };
  try {
    const [a, aaaa] = await Promise.all([ask('A'), ask('AAAA')]);
    return a || aaaa;
  } catch {
    return true; // DNS service unreachable: let the real fetch decide
  }
}

async function head(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const charset = /charset=["']?([^;"'\s]+)/i.exec(res.headers.get('content-type') ?? '')?.[1];
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset ?? 'utf-8');
  } catch {
    decoder = new TextDecoder();
  }
  let text = '';
  while (text.length < HEAD_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  void reader.cancel().catch(() => {});
  return text;
}

/** Visits `target` the way the visitor's browser would, and reports what Firefox needs to show it. */
export async function lookUp(target: string, embedder: string, ua: string, get: Get = fetch): Promise<Page> {
  if (!(await resolves(new URL(target).hostname, get))) return { url: target, error: 'dnsNotFound' };
  let res: Response;
  try {
    res = await get(target, { headers: { accept: ACCEPT, 'user-agent': ua }, redirect: 'follow', signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    return { url: target, error: (e as Error).name === 'TimeoutError' ? 'netTimeout' : 'connectionFailure' };
  }
  const url = res.url || target;
  const isHtml = /html/i.test(res.headers.get('content-type') ?? '');
  const text = isHtml ? await head(res) : '';
  if (!isHtml) void res.body?.cancel().catch(() => {});
  return { url, frame: mayFrame(res.headers, embedder, url), ...readHead(text, url) };
}

function valid(raw: string | null): string | null {
  if (!raw || raw.length > 2048) return null;
  try {
    const u = new URL(raw);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

/** Answers GET /api/page?url=… for our own pages only. */
export async function pageResponse(req: Request, get: Get = fetch): Promise<Response> {
  if (req.headers.get('sec-fetch-site') !== 'same-origin') return new Response('Forbidden', { status: 403 });
  const me = new URL(req.url);
  const target = valid(me.searchParams.get('url'));
  if (!target) return new Response('Bad address', { status: 400 });
  const page = await lookUp(target, me.origin, req.headers.get('user-agent') ?? '', get);
  return Response.json(page, { headers: { 'cache-control': 'public, max-age=3600' } });
}
