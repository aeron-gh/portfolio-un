import { describe, expect, test } from 'bun:test';
import { getCodeforces, shapeCodeforces, type CodeforcesData, type Submission } from '../../src/lib/codeforces';

const at = (iso: string) => Date.parse(iso) / 1000;
const sent = (index: string, iso: string, verdict = 'OK'): Submission => ({ creationTimeSeconds: at(iso), verdict, problem: { contestId: 1, index, name: index } });
const NOW = '2026-12-23T00:00:00.000Z';

test('a problem counts once, on the day of its first accepted answer', () => {
  const data = shapeCodeforces(
    [sent('A', '2026-06-03T10:00:00Z'), sent('A', '2026-06-02T10:00:00Z'), sent('A', '2026-06-01T10:00:00Z', 'WRONG_ANSWER'), sent('B', '2026-06-02T11:00:00Z')],
    NOW,
  );
  expect(data).toEqual({ fetchedAt: NOW, solved: 2, perDay: { '2026-06-02': 2 } });
});

describe('live or saved data', () => {
  const snapshot: CodeforcesData = { fetchedAt: 'saved', solved: 1, perDay: { '2026-06-01': 1 } };
  const load = (fetchImpl: () => Promise<Response>, mode: 'live' | 'snapshot' = 'live') =>
    getCodeforces({ handle: 'me', mode, snapshot, fetchImpl: fetchImpl as unknown as typeof fetch, now: () => new Date(NOW) });
  const answer = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });

  test('live data is used when it has at least as many problems', async () => {
    expect((await load(answer({ status: 'OK', result: [sent('A', '2026-06-02T10:00:00Z')] }))).fetchedAt).toBe(NOW);
  });

  test('the saved copy is used on an error, a refusal, fewer problems, or when asked for', async () => {
    expect(await load(answer({}, 503))).toBe(snapshot);
    expect(await load(answer({ status: 'FAILED', comment: 'handle not found' }))).toBe(snapshot);
    expect(await load(answer({ status: 'OK', result: [] }))).toBe(snapshot);
    expect(await load(async () => { throw new Error('offline'); })).toBe(snapshot);
    expect(await load(async () => { throw new Error('must not be asked'); }, 'snapshot')).toBe(snapshot);
  });
});
