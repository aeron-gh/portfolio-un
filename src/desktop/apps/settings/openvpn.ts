// The fields of OpenVPN's Advanced window and their rules (nm-openvpn 1.12.5). Pure (unit-tested).
import type { Values } from './security';

export type Field = { label: string; tip?: string } & (
  | { type: 'check' }
  | { type: 'spin'; value: number; min: number; max: number; width?: number }
  | { type: 'combo'; options: string[]; value?: string }
  | { type: 'text'; width?: number }
  | { type: 'file'; title: string }
);

/** openvpn --show-ciphers of 2.7.0, which the plugin runs. */
const CIPHERS = `
  Default none
  AES-128-CBC AES-128-CFB AES-128-CFB1 AES-128-CFB8 AES-128-GCM AES-128-OFB AES-192-CBC AES-192-CFB AES-192-CFB1 AES-192-CFB8 AES-192-GCM AES-192-OFB
  AES-256-CBC AES-256-CFB AES-256-CFB1 AES-256-CFB8 AES-256-GCM AES-256-OFB ARIA-128-CBC ARIA-128-CFB ARIA-128-CFB1 ARIA-128-CFB8 ARIA-128-GCM
  ARIA-128-OFB ARIA-192-CBC ARIA-192-CFB ARIA-192-CFB1 ARIA-192-CFB8 ARIA-192-GCM ARIA-192-OFB ARIA-256-CBC ARIA-256-CFB ARIA-256-CFB1 ARIA-256-CFB8
  ARIA-256-GCM ARIA-256-OFB CAMELLIA-128-CBC CAMELLIA-128-CFB CAMELLIA-128-CFB1 CAMELLIA-128-CFB8 CAMELLIA-128-OFB CAMELLIA-192-CBC CAMELLIA-192-CFB
  CAMELLIA-192-CFB1 CAMELLIA-192-CFB8 CAMELLIA-192-OFB CAMELLIA-256-CBC CAMELLIA-256-CFB CAMELLIA-256-CFB1 CAMELLIA-256-CFB8 CAMELLIA-256-OFB
  CHACHA20-POLY1305 SM4-CBC SM4-CFB SM4-GCM SM4-OFB DES-EDE-CBC DES-EDE-CFB DES-EDE-OFB DES-EDE3-CBC DES-EDE3-CFB DES-EDE3-CFB1 DES-EDE3-CFB8
  DES-EDE3-OFB
`.trim().split(/\s+/);
/** The plugin's own list ends with an empty line, and starts on it. */
const HMACS = ['Default', 'None', 'RSA MD-4', 'MD-5', 'SHA-1', 'SHA-224', 'SHA-256', 'SHA-384', 'SHA-512', 'RIPEMD-160', ''];
const NAME_CHECKS = [
  'Don’t verify certificate identification', 'Verify whole subject exactly', 'Verify name exactly', 'Verify name by prefix',
  'Verify subject partially (legacy mode, strongly discouraged)',
];
export const DIRECTIONS = ['None', '0', '1'];

export const FIELDS: Record<string, Field> = {
  'port-on': { type: 'check', label: 'Use custom gateway port', tip: 'TCP/UDP port number for peer. (Default value when there is no port for gateway).\nconfig: port' },
  port: { type: 'spin', label: 'Use custom gateway port', value: 1194, min: 1, max: 65535, width: 118, tip: 'TCP/UDP port number for peer. (Default value when there is no port for gateway).\nconfig: port' },
  'reneg-on': { type: 'check', label: 'Use custom renegotiation interval', tip: 'Renegotiate data channel key after the specified number of seconds.\nconfig: reneg-sec' },
  reneg: { type: 'spin', label: 'Use custom renegotiation interval', value: 0, min: 0, max: 604800, width: 126, tip: 'Renegotiate data channel key after the specified number of seconds.\nconfig: reneg-sec' },
  'compress-on': { type: 'check', label: 'Data compression', tip: 'Use fast LZO compression.\nconfig: comp-lzo' },
  'compress-way': { type: 'combo', label: 'Data compression direction', options: ['Asymmetric', 'Symmetric'], tip: 'Enable or disable outgoing traffic compression\nconfig: allow-compression asym|yes' },
  compress: { type: 'combo', label: 'Data compression', options: ['LZO', 'LZ4', 'LZ4 v2', 'Automatic', 'LZO disabled (legacy)', 'LZO adaptive (legacy)'] },
  tcp: { type: 'check', label: 'Use a TCP connection', tip: 'Use TCP for communicating with remote host.\n(This is a default setting only used when no protocol is specified for the gateway.)\nconfig: proto tcp-client | udp' },
  'dev-on': { type: 'check', label: 'Set virtual device type', tip: 'Explicitly set virtual device type and name (TUN/TAP).' },
  'dev-type': { type: 'combo', label: 'Virtual device type', options: ['TUN', 'TAP'], tip: 'Explicitly set virtual device type (TUN/TAP).\nconfig: dev-type tun | tap' },
  dev: { type: 'text', label: 'and name', width: 168, tip: 'Use custom name for TUN/TAP virtual device (instead of default “tun” or “tap”).\nconfig: dev <name>' },
  'mtu-on': { type: 'check', label: 'Use custom tunnel Maximum Transmission Unit (MTU)', tip: 'Take the TUN device MTU to be the specified value and derive the link MTU from it.\nconfig: tun-mtu' },
  mtu: { type: 'spin', label: 'Use custom tunnel Maximum Transmission Unit (MTU)', value: 1500, min: 1, max: 65535, width: 118, tip: 'Take the TUN device MTU to be the specified value and derive the link MTU from it.\nconfig: tun-mtu' },
  'fragment-on': { type: 'check', label: 'Use custom UDP fragment size', tip: 'Enable internal datagram fragmentation with this maximum size.\nconfig: fragment' },
  fragment: { type: 'spin', label: 'Use custom UDP fragment size', value: 1300, min: 0, max: 65535, width: 118, tip: 'Enable internal datagram fragmentation with this maximum size.\nconfig: fragment' },
  mssfix: { type: 'check', label: 'Restrict tunnel TCP Maximum Segment Size (MSS)', tip: 'Restrict tunnel TCP MSS.\nconfig: mssfix' },
  random: { type: 'check', label: 'Randomize remote hosts', tip: 'Randomize the order of gateways list (remote) as a kind of basic load-balancing measure.\nconfig: remote-random' },
  'pull-fqdn': { type: 'check', label: 'Allow Pull FQDN', tip: 'Allow client to pull DNS names from server\nconfig: allow-pull-fqdn' },
  'random-name': { type: 'check', label: 'Prefix remote DNS name with random string', tip: 'Adds a random string to remote DNS name to avoid DNS caching.\nconfig: remote-random-hostname' },
  'ipv6': { type: 'check', label: 'IPv6 tun link', tip: 'Build a tun link capable of forwarding IPv6 traffic\nconfig: tun-ipv6' },
  'ping-on': { type: 'check', label: 'Specify ping interval', tip: 'Ping remote over the TCP/UDP control channel if no packets have been sent for at least n seconds.\nconfig: ping <n>' },
  ping: { type: 'spin', label: 'Specify ping interval', value: 30, min: 1, max: 65535, width: 118, tip: 'Ping remote over the TCP/UDP control channel if no packets have been sent for at least n seconds.\nconfig: ping <n>' },
  'exit-on': { type: 'check', label: 'Specify exit or restart ping', tip: 'Exit or restart after n seconds pass without reception of a ping or other packet from remote.\nconfig: ping-exit | ping-restart <n>' },
  'exit-way': { type: 'combo', label: 'Exit or restart', options: ['ping-exit', 'ping-restart'], tip: 'Exit or restart after n seconds pass without reception of a ping or other packet from remote.\nconfig: ping-exit | ping-restart <n>' },
  exit: { type: 'spin', label: 'Specify exit or restart ping', value: 30, min: 1, max: 65535, width: 118, tip: 'Exit or restart after n seconds pass without reception of a ping or other packet from remote.\nconfig: ping-exit | ping-restart <n>' },
  float: { type: 'check', label: 'Accept authenticated packets from any address (Float)', tip: 'Allow remote peer to change its IP address and/or port number, such as due to DHCP (this is the default if --remote is not used). --float when specified with --remote allows an OpenVPN session to initially connect to a peer at a known address, however if packets arrive from a new address and pass all authentication tests, the new address will take control of the session. This is useful when you are connecting to a peer which holds a dynamic address such as a dial-in user or DHCP client.\n\nEssentially, --float tells OpenVPN to accept authenticated packets from any address, not only the address which was specified in the --remote option.\n\nconfig: float' },
  'routes-on': { type: 'check', label: 'Specify max routes', tip: 'Specify the maximum number of routes the server is allowed to specify.\nconfig: max-routes <n>' },
  routes: { type: 'spin', label: 'Specify max routes', value: 100, min: 0, max: 100000000, width: 150, tip: 'Specify the maximum number of routes the server is allowed to specify.\nconfig: max-routes <n>' },
  cipher: { type: 'combo', label: 'Cipher', options: CIPHERS, tip: 'Encrypt packets with cipher algorithm. The default is BF-CBC (Blowfish in Cipher Block Chaining mode).\nconfig: cipher' },
  'keysize-on': { type: 'check', label: 'Use custom size of cipher key', tip: 'Set cipher key size to a custom value. If unspecified, it defaults to cipher-specific size.\nconfig: keysize <n>' },
  keysize: { type: 'spin', label: 'Use custom size of cipher key', value: 128, min: 1, max: 65535, tip: 'Set cipher key size to a custom value. If unspecified, it defaults to cipher-specific size.\nconfig: keysize <n>' },
  'data-ciphers': { type: 'text', label: 'Data ciphers', tip: 'Restrict the allowed ciphers to be negotiated to the ciphers in cipher-list. cipher-list is a colon-separated list of ciphers like AES-256-GCM:AES-128-GCM.\nconfig: data-ciphers' },
  fallback: { type: 'combo', label: 'Data ciphers fallback', options: CIPHERS, tip: 'Configure a cipher that is used to fall back to if we could not determine which cipher the peer is willing to use.\nconfig: data-ciphers-fallback' },
  hmac: { type: 'combo', label: 'HMAC Authentication', options: HMACS, value: '', tip: 'Authenticate packets with HMAC using message digest algorithm. The default is SHA1.\nconfig: auth' },
  'crl-file-on': { type: 'check', label: 'Verify CRL from file', tip: 'Check peer certificate against the specified file in PEM format. A CRL (certificate revocation list) is used when a particular key is compromised but when the overall PKI is still intact.' },
  'crl-file': { type: 'file', label: 'Verify CRL from file', title: 'Choose CRL file', tip: 'Check peer certificate against the specified file in PEM format. A CRL (certificate revocation list) is used when a particular key is compromised but when the overall PKI is still intact.' },
  'crl-dir-on': { type: 'check', label: 'Verify CRL from directory', tip: 'Check peer certificate by looking at files in the specified directory. The directory must contain files named as revoked serial numbers (the files may be empty, the contents are never read).' },
  'crl-dir': { type: 'file', label: 'Verify CRL from directory', title: 'Choose CRL directory', tip: 'Check peer certificate by looking at files in the specified directory. The directory must contain files named as revoked serial numbers (the files may be empty, the contents are never read).' },
  'no-negotiation': { type: 'check', label: 'Disable cipher negotiation', tip: 'Disable cipher negotiation between client and server.\nconfig: ncp-disable' },
  'name-check': { type: 'combo', label: 'Server Certificate Check', options: NAME_CHECKS, tip: 'Verify server certificate identification.\n\nWhen enabled, connection will only succeed if the server certificate matches some expected properties.\nMatching can either apply to the whole certificate subject (all the fields),\nor just the Common Name (CN field).\n\nThe legacy option tls-remote is deprecated and removed from OpenVPN 2.4 and newer. Do not use it anymore.\n\nconfig: verify-x509-name subject-or-name [mode]\nconfig (legacy mode): tls-remote subject-or-name' },
  name: { type: 'text', label: 'Subject Match', tip: 'Subject or Common Name to verify server certificate information against.\n\nconfig: verify-x509-name subject-or-name [mode]\nconfig (legacy mode): tls-remote subject-or-name' },
  'usage-on': { type: 'check', label: 'Verify peer (server) certificate usage signature', tip: 'Require that peer certificate was signed with an explicit key usage and extended key usage based on RFC3280 TLS rules.' },
  usage: { type: 'combo', label: 'Remote peer certificate TLS type', options: ['Server', 'Client'], tip: 'Require that peer certificate was signed with an explicit key usage and extended key usage based on RFC3280 TLS rules.\nconfig: remote-cert-tls client|server' },
  'ns-on': { type: 'check', label: 'Verify peer (server) certificate nsCertType designation', tip: 'Require that peer certificate was signed with an explicit nsCertType designation.' },
  ns: { type: 'combo', label: 'Remote peer certificate nsCert designation', options: ['Server', 'Client'], tip: 'Require that peer certificate was signed with an explicit nsCertType designation.\nconfig: ns-cert-type client|server' },
  'extra-mode': { type: 'combo', label: 'Mode', options: ['None', 'TLS-Auth', 'TLS-Crypt', 'TLS-Crypt v2'], tip: 'Add an additional layer of encryption or HMAC authentication.' },
  'extra-key': { type: 'file', label: 'Key File', title: 'Choose a key file', tip: 'Add an additional layer of HMAC authentication on top of the TLS control channel to protect against DoS attacks. In case of TLS-Crypt mode, the control channel is also encrypted.\nconfig: tls-auth <file> [direction] | tls-crypt <file>' },
  direction: { type: 'combo', label: 'Key Direction', options: DIRECTIONS, tip: 'Direction parameter for static key mode.\nIf key direction is used, it must be the opposite of that used on the VPN peer. For example, if the peer uses “1”, this connection must use “0”. If you are unsure what value to use, contact your system administrator.\nconfig: tls-auth <file> [direction]' },
  'extra-certs': { type: 'file', label: 'Extra Certificates', title: 'Choose extra certificate file', tip: 'Specify a file containing one or more PEM certs (concatenated together) that complete the local certificate chain.\nconfig: extra-certs <file>' },
  'tls-cipher': { type: 'text', label: 'TLS cipher string', tip: 'Set a value for the --tls-cipher parameter. This can be useful for working with VPNs using deprecated hashing schemes.' },
  'tls-min': { type: 'text', label: 'TLS min version', tip: ' Sets the minimum TLS version we will accept from the peer (default is "1.0").  Examples for version include "1.0", "1.1", or "1.2".' },
  'tls-highest': { type: 'check', label: 'or highest', tip: 'If set and version is not recognized, we will only accept the highest TLS version supported by the local SSL implementation.' },
  'tls-max': { type: 'text', label: 'TLS max version', tip: 'Set the maximum TLS version we will use (default is the highest version supported).  Examples for version include "1.0", "1.1", or "1.2".' },
  proxy: { type: 'combo', label: 'Proxy Type', options: ['Not required', 'HTTP', 'SOCKS'], tip: 'Proxy type: HTTP or Socks.\nconfig: http-proxy or socks-proxy' },
  'proxy-server': { type: 'text', label: 'Server Address', tip: 'Connect to remote host through a proxy with this address.\nconfig: http-proxy or socks-proxy' },
  'proxy-port': { type: 'spin', label: 'Port', value: 0, min: 0, max: 65535, tip: 'Connect to remote host through a proxy with this port.\nconfig: http-proxy or socks-proxy' },
  'proxy-retry': { type: 'check', label: 'Retry indefinitely when errors occur', tip: 'Retry indefinitely on proxy errors. It simulates a SIGUSR1 reset.\nconfig: http-proxy-retry or socks-proxy-retry' },
  'proxy-user': { type: 'text', label: 'Proxy Username', tip: 'HTTP/Socks proxy username passed to OpenVPN when prompted for it.' },
  'proxy-password': { type: 'text', label: 'Proxy Password', tip: 'HTTP/Socks proxy password passed to OpenVPN when prompted for it.' },
  'proxy-show': { type: 'check', label: 'Show password' },
  'discovery-on': { type: 'check', label: 'Path mtu discovery' },
  discovery: { type: 'combo', label: 'Path mtu discovery', options: ['No', 'Maybe', 'Yes'] },
  'timeout-on': { type: 'check', label: 'Connect timeout', tip: 'The timeout in seconds before trying the next server. This timeout includes proxy and TCP connect timeouts.\nconfig: connect-timeout <n> | server-poll-timeout <n>' },
  timeout: { type: 'spin', label: 'Connect timeout', value: 120, min: 0, max: 2147483647, width: 118, tip: 'The timeout in seconds before trying the next server. This timeout includes proxy and TCP connect timeouts.\nconfig: connect-timeout <n> | server-poll-timeout <n>' },
  'peer-info': { type: 'check', label: 'Push peer info', tip: 'Push additional information about the client to server.\nconfig: push-peer-info' },
};

/** The fields a check button switches on. General shows them all, one line each, in this order. */
const BEHIND: Record<string, string[]> = {
  'port-on': ['port'], 'reneg-on': ['reneg'], 'compress-on': ['compress-way', 'compress'], 'dev-on': ['dev-type', 'dev'], 'mtu-on': ['mtu'],
  'fragment-on': ['fragment'], 'ping-on': ['ping'], 'exit-on': ['exit-way', 'exit'], 'routes-on': ['routes'], 'keysize-on': ['keysize'],
  'crl-file-on': ['crl-file'], 'crl-dir-on': ['crl-dir'], 'usage-on': ['usage'], 'ns-on': ['ns'], 'discovery-on': ['discovery'], 'timeout-on': ['timeout'],
};
export const GENERAL = [
  'port-on', 'reneg-on', 'compress-on', 'tcp', 'dev-on', 'mtu-on', 'fragment-on', 'mssfix', 'random', 'pull-fqdn', 'random-name', 'ipv6', 'ping-on', 'exit-on', 'float', 'routes-on',
].map((check) => [check, ...(BEHIND[check] ?? [])]);

/** What a field holds until it is changed. */
export function valueOf(v: Values, id: string): string {
  const f = FIELDS[id];
  return v[id] ?? (f.type === 'spin' ? String(f.value) : f.type === 'combo' ? (f.value ?? f.options[0]) : '');
}

export function isOff(v: Values, id: string): boolean {
  const check = Object.keys(BEHIND).find((c) => BEHIND[c].includes(id));
  if (check) return v[check] !== 'on';
  if (id === 'name') return valueOf(v, 'name-check') === NAME_CHECKS[0];
  if (id === 'extra-key') return valueOf(v, 'extra-mode') === 'None';
  if (id === 'direction') return valueOf(v, 'extra-mode') !== 'TLS-Auth';
  if (['proxy-user', 'proxy-password', 'proxy-show'].includes(id)) return valueOf(v, 'proxy') !== 'HTTP';
  return id.startsWith('proxy-') && valueOf(v, 'proxy') === 'Not required';
}

/** The subject to match is needed once the certificate's name is checked. */
export const isWrong = (v: Values, id: string) => id === 'name' && !isOff(v, id) && !v.name;

/** What Apply keeps: a field that is off goes back to its first value. */
export const kept = (v: Values): Values => Object.fromEntries(Object.entries(v).filter(([id]) => !isOff(v, id.split(':')[0])));

/** nmovpn_remote_parse: hosts with a port and a protocol after them, split by commas or spaces. */
export function areGateways(text: string): boolean {
  const all = text.split(/[ \t,]+/).filter(Boolean);
  return all.length > 0 && all.every((one) => {
    const [, port, protocol] = one.match(/^(?:\[[^\]]+\]|[^:[\]]+)(?::(\d*))?(?::(\w[\w-]*))?$/) ?? [, '0'];
    return (!port || (Number(port) >= 1 && Number(port) <= 65535)) && (!protocol || /^(udp|tcp)[46]?$|^tcp[46]?-client$/.test(protocol));
  });
}
