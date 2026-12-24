// The two RDP servers of gnome-remote-desktop, as far as Settings sees them.
import { prefs, updatePrefs } from '../../system/prefs.svelte';
import { newFingerprint, wordPassword } from './remote';
import words from './words.txt?raw';

export type Kind = 'sharing' | 'login';
const SWITCH = { sharing: 'desktopSharing', login: 'remoteLogin' } as const;
const CERTIFICATE = { sharing: 'sharingCertificate', login: 'loginCertificate' } as const;

/** Typed names and passwords last until the page is reloaded. */
export const remote = $state({
  sharing: { username: 'ubuntu', password: '', port: 0, busy: false },
  login: { username: '', password: '', port: 0, busy: false },
});
export const isOn = (kind: Kind): boolean => prefs[SWITCH[kind]];
export const certificate = (kind: Kind): string => prefs[CERTIFICATE[kind]];

export function generate(kind: Kind): void {
  const password = wordPassword(words);
  remote[kind].password = password;
  if (kind === 'sharing') updatePrefs({ sharingPassword: password });
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
export async function turn(kind: Kind, on: boolean): Promise<void> {
  updatePrefs({ [SWITCH[kind]]: on });
  const server = remote[kind];
  if (!on) return void (server.port = 0);
  server.busy = true;
  if (!certificate(kind)) {
    await wait(900); // a new key takes about a second
    updatePrefs({ [CERTIFICATE[kind]]: newFingerprint() });
  }
  await wait(200);
  server.busy = false;
  // negotiate-port: the second one to start takes the next number
  if (isOn(kind)) server.port = remote[kind === 'login' ? 'sharing' : 'login'].port === 3389 ? 3390 : 3389;
}

/** What runs since the computer started, and the password Settings makes up when there is none. */
export function load(): void {
  if (!remote.sharing.password) {
    if (prefs.sharingPassword) remote.sharing.password = prefs.sharingPassword;
    else generate('sharing');
  }
  if (prefs.remoteLogin && !remote.login.port) remote.login.port = remote.sharing.port === 3389 ? 3390 : 3389;
  if (prefs.desktopSharing && !remote.sharing.port) remote.sharing.port = remote.login.port === 3389 ? 3390 : 3389;
}
