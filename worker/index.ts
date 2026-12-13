// The Cloudflare Worker. Only /api/* reaches it (run_worker_first), every other path is a file in dist/.
import { pageResponse } from './page';

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
}
interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}
interface EdgeCache {
  match(key: Request): Promise<Response | undefined>;
  put(key: Request, res: Response): Promise<void>;
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname !== '/api/page') return env.ASSETS.fetch(req);
    const cache = (globalThis as unknown as { caches: { default: EdgeCache } }).caches.default;
    const key = new Request(`${url.origin}/api/page?url=${encodeURIComponent(url.searchParams.get('url') ?? '')}`);
    const hit = req.headers.get('sec-fetch-site') === 'same-origin' ? await cache.match(key) : undefined;
    if (hit) return hit;
    const res = await pageResponse(req);
    if (res.ok) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  },
};
