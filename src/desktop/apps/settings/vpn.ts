// What NetworkManager and its plugins take for a VPN, and the window's own rules. Pure (unit-tested).
import { isAddress, isValidIp, newIp, type IpSettings } from './network';
import { areGateways } from './openvpn';
import type { Values } from './security';

export type Peer = { endpoint: string; publicKey: string; sharedKey: string; allowed: string; keepalive: number };
export type VpnKind = 'openvpn' | 'pptp' | 'wireguard';
export type Vpn = {
  id: string;
  kind: VpnKind;
  name: string;
  on: boolean;
  /** It was on once. */
  used: boolean;
  allUsers: boolean;
  /** The network device it makes, such as wg0. */
  device: string;
  privateKey: string;
  port: number;
  mark: number;
  mtu: number;
  peers: Peer[];
  /** The fields of OpenVPN or PPTP that were changed. */
  values: Values;
  ip4: IpSettings;
  ip6: IpSettings;
};

export const newPeer = (): Peer => ({ endpoint: '', publicKey: '', sharedKey: '', allowed: '', keepalive: 0 });

/** ce_page_get_next_available_name: the first number no connection has. */
export function nextName(taken: string[]): string {
  let n = 1;
  while (taken.includes(`VPN ${n}`)) n++;
  return `VPN ${n}`;
}

/** complete_vpn_connection: it is this user's own, and off. */
export const newVpn = (id: string, name: string, kind: VpnKind = 'wireguard'): Vpn => ({
  id, kind, name, on: false, used: false, allUsers: false, device: '', privateKey: '', port: 51820, mark: 0, mtu: 0, peers: [], values: {}, ip4: newIp(), ip6: newIp(),
});

/** nm_utils_base64secret_normalize: 32 bytes in base64. */
export function isKey(text: string): boolean {
  const bare = text.replace(/\s/g, '');
  return /^[A-Za-z\d+/]{43}=$/.test(bare);
}

/** nm_utils_ifname_valid_kernel. */
export function isDeviceName(text: string): boolean {
  if (['', '.', '..', 'all', 'default', 'bonding_masters'].includes(text)) return false;
  return new TextEncoder().encode(text).length <= 15 && !/[/:\s]/.test(text);
}

/** nm_sock_addr_endpoint_new: a host or [host], a colon and a port. */
export function isEndpoint(text: string): boolean {
  const port = Number(text.match(/^(?:\[[^\]]+\]|[^[].*):(\d+)$/)?.[1]);
  return port >= 1 && port <= 65535;
}

/** One address, with how many of its bits count after a slash. */
function isRange(text: string): boolean {
  const [address, bits, more] = text.split('/');
  const family = address.includes(':') ? 6 : 4;
  return more === undefined && isAddress(address, family) && (bits === undefined || (/^\d+$/.test(bits) && Number(bits) <= (family === 4 ? 32 : 128)));
}
export const areRanges = (text: string) => text === '' || text.split(',').every((r) => isRange(r.trim()));

/** The wrong fields of a peer: handle_peer_changed_cb. An empty public key is not marked, but it does not save. */
export const wrongInPeer = (p: Peer): (keyof Peer)[] => [
  ...(p.endpoint && !isEndpoint(p.endpoint) ? (['endpoint'] as const) : []),
  ...(p.publicKey && !isKey(p.publicKey) ? (['publicKey'] as const) : []),
  ...(p.sharedKey && !isKey(p.sharedKey) ? (['sharedKey'] as const) : []),
  ...(areRanges(p.allowed) ? [] : (['allowed'] as const)),
];
export const savesPeer = (p: Peer) => p.publicKey !== '' && !wrongInPeer(p).length;

/** nm-pptp-editor.c check_validity: the gateway is one word. */
export const isPptpGateway = (text = '') => /^[^ \t]+$/.test(text);

/** What the plugin finds wrong first. */
function pluginError({ kind, values }: Vpn): string | undefined {
  if (kind === 'pptp') return isPptpGateway(values.gateway) ? undefined : 'gateway';
  // ponytail: every kind of OpenVPN needs a file, and there are none to choose
  return !areGateways(values.gateway ?? '') ? 'remote' : values.type === 'Static Key' ? 'static-key' : 'ca: No certificate set';
}

/** What cannot be saved, for the button's tooltip: the page's name, and its reason if it gives one. */
export function wrongPage(v: Vpn): string | undefined {
  // the last page wins, as in validate()
  if (!isValidIp(v.ip6, 6)) return 'IPv6';
  if (!isValidIp(v.ip4, 4)) return 'IPv4';
  if (v.kind === 'wireguard') return v.name && isDeviceName(v.device) && isKey(v.privateKey) ? undefined : 'WireGuard';
  const error = pluginError(v);
  return !v.name ? 'Identity' : error && `Identity: ${error}`;
}

/** import_vpn_from_file_cb: the error of the plugin asked last, PPTP's. */
export const importError = (file: string) => (/\.(conf|cnf)$/.test(file) ? 'not a valid PPTP configuration file' : 'unknown PPTP file extension');
