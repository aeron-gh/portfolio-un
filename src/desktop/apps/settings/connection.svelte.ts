// The saved network, "Home", as Network Options left it.
// ponytail: kept for this visit, a reload brings the first one back.
import { prefs, updatePrefs } from '../../system/prefs.svelte';
import { settings } from '../../system/settings.svelte';
import { newIp, type IpSettings } from './network';
import { paths, put } from './search-locations';
import type { Security } from './security';

export type Connection = {
  autoconnect: boolean;
  allUsers: boolean;
  metered: boolean;
  ssid: string;
  bssid: string;
  mac: string;
  cloned: string;
  ip4: IpSettings;
  ip6: IpSettings;
  security: Security;
};

export const PASSWORD = 'welcome-to-ubuntu';
const fresh = (): Connection => ({
  autoconnect: true, allUsers: true, metered: false, ssid: 'Home', bssid: '', mac: '', cloned: '',
  ip4: newIp(), ip6: newIp(), security: { kind: 'wpa', values: { 'wpa/password': PASSWORD } },
});

/** Null once it is forgotten: the network is still there, but the computer is not connected to it. */
export const saved: { home: Connection | null } = $state({ home: fresh() });
export const connect = () => (saved.home = fresh());

/** cc-sharing-networks.c: the networks media sharing is on for, and what the page says about the one in use. */
export function sharing(): { current: string | null; networks: string[]; status: 'Off' | 'Enabled' | 'Active' } {
  const current = settings.wifi && saved.home ? 'Home' : null;
  const networks = saved.home ? paths(prefs.mediaNetworks) : []; // a network that is gone does not count
  return { current, networks, status: !networks.length ? 'Off' : current && networks.includes(current) ? 'Active' : 'Enabled' };
}
export const share = (name: string, on: boolean) => updatePrefs({ mediaNetworks: put(paths(prefs.mediaNetworks), name, on).join('\n') });
