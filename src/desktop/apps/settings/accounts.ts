// The rules for user names and passwords: user-utils.c and pw-utils.c. Pure (unit-tested).
import { HOME } from '../../fs/vfs';

export const LOGIN_NAME = HOME.slice('/home/'.length);
/** Names a fresh Ubuntu already has, besides the people's. */
export const SYSTEM_USERS = ['root', 'daemon', 'bin', 'sys', 'sync', 'games', 'man', 'lp', 'mail', 'news', 'proxy', 'backup', 'list', 'irc', 'nobody', 'syslog', 'avahi', 'cups', 'geoclue', 'gdm', 'colord', 'pulse', 'saned', 'whoopsie'];

/** is_valid_name: something other than spaces, and no comma. */
export const isValidName = (name: string): boolean => name.trim() !== '' && !name.includes(',');

/** What usermod of Ubuntu 26.04 takes as a login name. */
const LOGIN = /^(?!\.{1,2}$|\d+$)[\w.][\w.-]*\$?$/;

/** is_valid_username_async: the tip under the names, which blames the last letter typed. */
export function usernameProblem(username: string, taken: string[]): string {
  if (!username) return '';
  if (username.length > 32) return 'Usernames must have fewer than 32 characters';
  if (!LOGIN.test(username)) return `Usernames cannot include “${[...username].at(-1)}”`;
  return taken.includes(username) ? 'Username is already in use — please choose another' : '';
}

// ponytail: cracklib's own list has 54,763 words, these are the ones people try first
const COMMON = ['password', 'qwerty', 'letmein', 'welcome', 'iloveyou', 'monkey', 'dragon', 'sunshine', 'princess', 'football', 'baseball', 'superman', 'computer', 'internet', 'mountain', 'whatever', 'trustno1', 'starwars', 'abcabc', 'asdfgh', 'zxcvbn', 'admin', 'ubuntu', 'secret', 'changeme'];

export type Strength = { /** 0 to 5, 2 and up is accepted. */ level: number; hint: string };

/** pw_strength over libpwquality 1.4.5: at least 8 letters, no run like 1234, then a score. */
export function passwordStrength(password: string, { old = '', username = '' } = {}): Strength {
  const wrong = problem(password, old, username);
  if (wrong) return { level: password ? 1 : 0, hint: wrong };
  const points = score(password);
  const level = points < 50 ? 2 : points < 75 ? 3 : points < 90 ? 4 : 5;
  return { level, hint: level === 5 ? 'Great password!' : 'Valid password. Try adding more letters, numbers and punctuation' };
}

const kinds = (p: string): number => [/\d/, /[A-Z]/, /[a-z]/, /[^\dA-Za-z]/].filter((k) => k.test(p)).length;

function problem(password: string, old: string, username: string): string {
  if (!password) return 'Mix uppercase and lowercase and try to use a number or two';
  if (password.length < 8) return 'Password needs to be longer';
  const lower = password.toLowerCase();
  if (old) {
    if (old === password) return 'The new password needs to be different from the old one';
    if (old.toLowerCase() === lower) return 'Try changing some letters and numbers';
    if ((old + old).toLowerCase().includes(lower)) return 'Try changing the password a bit more';
  }
  if (lower === [...lower].reverse().join('')) return 'Try to avoid reordering existing words';
  if (hasRun(password)) return 'Try to avoid sequences like 1234 or abcd';
  if (username.length > 3 && [username, [...username].reverse().join('')].some((u) => lower.includes(u))) return 'A password without your user name would be stronger';
  const letters = lower.replace(/[^a-z]/g, '');
  if (COMMON.some((w) => letters === w) || new Set(lower).size < 5) return 'Avoid common words';
  return '';
}

/** sequence(): more than four letters in a row that count up or down by one. */
function hasRun(p: string): boolean {
  let run = 1;
  let last = 0;
  for (let i = 1; i < p.length; i++) {
    const by = p.charCodeAt(i) - p.charCodeAt(i - 1);
    run = Math.abs(by) !== 1 ? 1 : by === last ? run + 1 : 2;
    last = by;
    if (run > 4) return true;
  }
  return false;
}

/** password_score(): its length, how many different letters, and how many different steps between them. */
function score(password: string): number {
  const bytes = [...new TextEncoder().encode(password)];
  let points = (bytes.length - 8) * 2 + kinds(password) * 2;
  for (let row = bytes, j = 0; j < 3; j++) {
    points += new Set(row).size;
    row = row.slice(1).map((b, i) => Math.abs(row[i] - b));
  }
  return Math.min(100, Math.max(0, Math.trunc((points * 100) / 32) - 50));
}

/** g_str_hash, which picks one of an avatar's 14 colours (adw-avatar.c). */
export const avatarColor = (name: string): number => new TextEncoder().encode(name).reduce((h, b) => (Math.imul(h, 33) + (b > 127 ? b - 256 : b)) >>> 0, 5381) % 14;

/** extract_initials_from_text: the first letter, and the first one after the last space. */
export function initials(name: string): string {
  const text = name.trim().toUpperCase().normalize('NFC');
  const at = text.lastIndexOf(' ');
  return ([...text][0] ?? '') + (at < 0 ? '' : ([...text.slice(at + 1)][0] ?? ''));
}
