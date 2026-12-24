// The kinds of Wi-Fi security and the fields of each (libnma 1.10.6, src/nma-ws). Pure (unit-tested).
import { isPassphrase } from './network';

export const KINDS = {
  none: 'None',
  owe: 'Enhanced Open',
  'wep-key': 'WEP 40/128-bit Key (Hex or ASCII)',
  'wep-pass': 'WEP 128-bit Passphrase',
  leap: 'LEAP',
  dynamic: 'Dynamic WEP (802.1x)',
  wpa: 'WPA & WPA2 Personal',
  enterprise: 'WPA & WPA2 Enterprise',
  sae: 'WPA3 Personal',
};
export type Kind = keyof typeof KINDS;
/** What the hidden network window offers, in its own order. */
export const HIDDEN_KINDS: Kind[] = ['none', 'leap', 'wpa', 'enterprise', 'sae', 'owe'];

/** Text by field, "on" for a ticked check button, and under `<field>:store` where a password is kept. */
export type Values = Record<string, string>;
export type Security = { kind: Kind; values: Values };

export type Field = {
  id: string;
  type: 'text' | 'password' | 'combo' | 'check' | 'file' | 'button';
  /** Its name, or the text of a check button. */
  label: string;
  tip?: string;
  options?: string[];
  /** The check button that stands in place of the name. */
  toggle?: string;
  /** The passwords a check button shows. */
  shows?: string[];
  off?: boolean;
  /** A password without the icon that says who may read it. */
  bare?: boolean;
  /** False: Apply waits for it. */
  ok?: boolean;
  /** Not marked as wrong when it is. */
  quiet?: boolean;
  /** The checks end here when this one is wrong. */
  stops?: boolean;
};

const METHODS = ['TLS', 'LEAP', 'PWD', 'FAST', 'Tunneled TLS', 'Protected EAP (PEAP)'];
const TTLS_INNER = ['PAP', 'MSCHAP', 'MSCHAPv2', 'MSCHAPv2 (no EAP)', 'CHAP', 'MD5', 'GTC'];

/** nma-ws-wep-key.c: 10 or 26 hexadecimal digits, 5 or 13 letters. */
const isWepKey = (key: string) => /^([\da-f]{10}|[\da-f]{26}|[ -~]{5}|[ -~]{13})$/i.test(key);

function password(v: Values, id: string, label: string, ok: (text: string) => boolean): Field[] {
  const show = label === 'Key' ? 'Show key' : 'Show password';
  return [
    { id, type: 'password', label, ok: v[`${id}:store`] === 'ask' || ok(v[id] ?? '') },
    { id: `${id}-show`, type: 'check', label: show, shows: [id] },
  ];
}

const login = (v: Values, p: string): Field[] => [
  { id: `${p}username`, type: 'text', label: 'Username', ok: !!v[`${p}username`] },
  ...password(v, `${p}password`, 'Password', (text) => text !== ''),
];

/** NMACertChooser. ponytail: there are no certificates to choose, so none is ever set. */
const certificate = (p: string, name: string, off = false, bare = false): Field[] => [
  { id: `${p}cert`, type: 'file', label: `${name} certificate`, ok: false, quiet: true, stops: true, off },
  { id: `${p}cert-password`, type: 'password', label: `${name} certificate password`, off: true, bare },
];
const showAll = (p: string, off = false): Field => ({ id: `${p}show`, type: 'check', label: 'Show passwords', shows: [`${p}cert-password`, `${p}key-password`], off });

/** The CA certificate, and the way to do without one. */
function authority(v: Values, p: string, bare = false): Field[] {
  const none = v[`${p}no-ca`] === 'on';
  return [
    { id: `${p}domain`, type: 'text', label: 'Domain', tip: 'Suffix of the server certificate name.' },
    ...certificate(`${p}ca-`, 'CA', none, bare),
    showAll(`${p}ca-`, none),
    { id: `${p}no-ca`, type: 'check', label: 'No CA certificate is required' },
  ];
}
const inner = (p: string, options: string[]): Field => ({ id: `${p}inner`, type: 'combo', label: 'Inner authentication', options });
const anonymous = (p: string): Field => ({ id: `${p}anonymous`, type: 'text', label: 'Anonymous identity' });

function enterprise(v: Values, p: string): Field[] {
  const method = v[`${p}method`] ?? METHODS[0];
  const first: Field = { id: `${p}method`, type: 'combo', label: 'Authentication', options: METHODS };
  const m = `${p}${method}/`;
  switch (method) {
    case 'LEAP':
    case 'PWD':
      return [first, ...login(v, m)];
    case 'FAST': {
      const provision = v[`${m}provision`] !== 'off';
      return [
        first,
        anonymous(m),
        { id: `${m}provisioning`, type: 'combo', label: 'Allow automatic PAC provisioning', toggle: `${m}provision`, options: ['Anonymous', 'Authenticated', 'Both'], off: !provision },
        { id: `${m}pac`, type: 'button', label: 'PAC file', ok: provision },
        inner(m, ['GTC', 'MSCHAPv2']),
        ...login(v, m),
      ];
    }
    case 'Tunneled TLS':
      return [first, anonymous(m), ...authority(v, m), inner(m, TTLS_INNER), ...login(v, m)];
    case 'Protected EAP (PEAP)':
      return [first, anonymous(m), ...authority(v, m, true), { id: `${m}version`, type: 'combo', label: 'PEAP version', options: ['Automatic', 'Version 0', 'Version 1'] }, inner(m, ['MSCHAPv2', 'MD5', 'GTC']), ...login(v, m)];
    default:
      return [
        first,
        { id: `${m}identity`, type: 'text', label: 'Identity', ok: !!v[`${m}identity`], stops: true },
        ...authority(v, m),
        ...certificate(`${m}user-`, 'User'),
        { id: `${m}user-key`, type: 'file', label: 'User private key', off: true },
        { id: `${m}user-key-password`, type: 'password', label: 'User key password', off: true },
        showAll(`${m}user-`),
      ];
  }
}

/** The rows under the list of kinds, from top to bottom. */
export function fieldsOf({ kind, values: v }: Security): Field[] {
  switch (kind) {
    case 'wep-key':
    case 'wep-pass':
      return [
        ...password(v, `${kind}/password`, 'Key', kind === 'wep-key' ? isWepKey : (key) => key.length >= 1 && key.length <= 64),
        { id: `${kind}/index`, type: 'combo', label: 'WEP index', options: ['1 (Default)', '2', '3', '4'] },
        { id: `${kind}/open`, type: 'combo', label: 'Authentication', options: ['Open System', 'Shared Key'] },
      ];
    case 'leap':
      return login(v, 'leap/');
    case 'dynamic':
    case 'enterprise':
      return enterprise(v, `${kind}/`);
    case 'wpa':
      return password(v, 'wpa/password', 'Password', isPassphrase);
    case 'sae':
      return password(v, 'sae/password', 'Password', (text) => text !== '');
    default:
      return [];
  }
}

/** The fields drawn as wrong. The checks stop where libnma's do. */
export function wrongIn(fields: Field[]): string[] {
  const wrong: string[] = [];
  for (const f of fields) {
    if (f.off || f.ok !== false) continue;
    if (!f.quiet) wrong.push(f.id);
    if (f.stops) break;
  }
  return wrong;
}

export const isSecure = (security: Security) => fieldsOf(security).every((f) => f.off || f.ok !== false);
