// The computer's name and kernel, for the Terminal, Bluetooth and Settings.
import { loadPrefs } from '../system/prefs';
import { safeStorage } from '../system/settings';

export const KERNEL = '7.0.0-48-generic'; // linux 7.0.0-48.48, resolute-updates (Launchpad)

/** The name as typed in Settings (the pretty hostname). */
export const deviceName = (): string => loadPrefs(safeStorage()).deviceName;

const label = /^(?!-)[a-z\d-]+(?<!-)$/i;
/** pretty_hostname_to_static: the name on the network, and in the Terminal's prompt. */
export function staticName(pretty: string): string {
  if (pretty.split('.').every((l) => label.test(l))) return pretty;
  const ascii = pretty.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\x00-\x7f]/gu, '?');
  return ascii.replace(/'/g, '').replace(/[^a-z\d-]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'localhost';
}
export const hostName = (): string => staticName(deviceName());
