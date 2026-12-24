// The saved network, "Home", as Network Options left it.
// ponytail: kept for this visit, a reload brings the first one back.
import { newIp, type IpSettings } from './network';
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
