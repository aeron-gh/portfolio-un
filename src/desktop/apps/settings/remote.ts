// What the Remote Desktop page makes up. Pure (unit-tested).
const random = (below: number) => crypto.getRandomValues(new Uint32Array(1))[0] % below;

/** cc_generate_password: five words of EFF's short list, each with a capital. */
export function wordPassword(list: string, pick = random): string {
  const words = list.trim().split('\n');
  return Array.from({ length: 5 }, () => words[pick(words.length)]).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
}

/** The SHA-256 of a new certificate: 32 bytes. */
export const newFingerprint = (): string => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':');

/** Two columns of four lines, read across. */
export function columns(fingerprint: string): [string, string] {
  const fours = fingerprint.match(/(\w\w:){3}\w\w/g) ?? [];
  const side = (odd: number) => fours.filter((_, i) => i % 2 === odd).join('\n');
  return [side(0), side(1)];
}
