export type CodeforcesData = { fetchedAt: string; solved: number; perDay: Record<string, number> };
export type Submission = {
  creationTimeSeconds: number;
  verdict?: string;
  problem: { contestId?: number; index: string; name: string };
};

type FetchOptions = { handle: string; timeoutMs?: number; fetchImpl?: typeof fetch; now?: () => Date };

/** Counts each problem once, on the day of its first accepted answer. */
export function shapeCodeforces(submissions: Submission[], fetchedAt: string): CodeforcesData {
  const first = new Map<string, number>();
  for (const { verdict, problem, creationTimeSeconds: at } of submissions) {
    if (verdict !== 'OK') continue;
    const key = `${problem.contestId}/${problem.index}/${problem.name}`;
    first.set(key, Math.min(first.get(key) ?? Infinity, at));
  }
  const perDay: Record<string, number> = {};
  for (const at of [...first.values()].sort((a, b) => a - b)) {
    const day = new Date(at * 1000).toISOString().slice(0, 10);
    perDay[day] = (perDay[day] ?? 0) + 1;
  }
  return { fetchedAt, solved: first.size, perDay };
}

export async function fetchCodeforces(opts: FetchOptions): Promise<CodeforcesData> {
  const url = `https://codeforces.com/api/user.status?handle=${encodeURIComponent(opts.handle)}`;
  const res = await (opts.fetchImpl ?? fetch)(url, { signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000) });
  if (!res.ok) throw new Error(`Codeforces failed: ${res.status}`);
  const body = (await res.json()) as { status: string; comment?: string; result?: Submission[] };
  if (body.status !== 'OK' || !body.result) throw new Error(`Codeforces failed: ${body.comment ?? body.status}`);
  return shapeCodeforces(body.result, (opts.now?.() ?? new Date()).toISOString());
}

/** Live data, or the snapshot when asked for, when Codeforces fails, or when it knows fewer problems. */
export async function getCodeforces(
  opts: FetchOptions & { mode: 'live' | 'snapshot'; snapshot: CodeforcesData },
): Promise<CodeforcesData> {
  if (opts.mode === 'snapshot') return opts.snapshot;
  try {
    const data = await fetchCodeforces(opts);
    if (data.solved >= opts.snapshot.solved) return data;
    console.warn(`[codeforces] only ${data.solved} solved; using snapshot from ${opts.snapshot.fetchedAt}`);
  } catch (err) {
    console.warn(`[codeforces] ${(err as Error).message}; using snapshot from ${opts.snapshot.fetchedAt}`);
  }
  return opts.snapshot;
}
