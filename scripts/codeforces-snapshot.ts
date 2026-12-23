// Refreshes src/data/codeforces.snapshot.json from Codeforces.
import { writeFileSync } from 'node:fs';
import { profile } from '../src/content/profile';
import { fetchCodeforces } from '../src/lib/codeforces';

const data = await fetchCodeforces({ handle: profile.codeforces });
writeFileSync(new URL('../src/data/codeforces.snapshot.json', import.meta.url), `${JSON.stringify(data, null, 2)}\n`);
console.log(`snapshot: ${data.solved} solved on ${Object.keys(data.perDay).length} days`);
