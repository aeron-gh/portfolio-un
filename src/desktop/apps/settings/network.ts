// The rules of gnome-control-center 50.3's panels/network/connection-editor. Pure (unit-tested).
export type IpMethod = 'automatic' | 'dhcp' | 'local' | 'manual' | 'disabled' | 'shared';
export type IpSettings = {
  method: IpMethod;
  /** Rows of address, netmask or prefix, gateway. */
  addresses: string[][];
  autoDns: boolean;
  dns: string;
  autoRoutes: boolean;
  /** Rows of address, netmask or prefix, gateway, metric. */
  routes: string[][];
  neverDefault: boolean;
};
export type Family = 4 | 6;

export const newIp = (): IpSettings => ({ method: 'automatic', addresses: [['', '', '']], autoDns: true, dns: '', autoRoutes: true, routes: [['', '', '', '']], neverDefault: false });

const OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4 = new RegExp(`^${OCTET}(\\.${OCTET}){3}$`);

/** inet_pton. */
export function isAddress(text: string, family: Family): boolean {
  if (family === 4) return IPV4.test(text);
  if (!/^[\da-f:.]+$/i.test(text) || !text.includes(':')) return false;
  try {
    return !!new URL(`http://[${text}]`);
  } catch {
    return false;
  }
}

/** parse_netmask: without a dot strtol reads it, so letters count as 0. */
export function isNetmask(text: string): boolean {
  if (text.includes('.')) return isAddress(text, 4);
  const prefix = Number.parseInt(text, 10) || 0;
  return prefix >= 0 && prefix <= 32;
}

/** ce_page_address_is_valid: a hardware address, no multicast, none of the known dummies. */
export function isHardwareAddress(text: string): boolean {
  if (!text) return true;
  const address = text.split(' ')[0]; // the device's name may follow it
  if (!/^[\da-f]{1,2}([:-])[\da-f]{1,2}(\1[\da-f]{1,2}){4}$/i.test(address)) return false;
  const bytes = address.split(/[:-]/).map((b) => Number.parseInt(b, 16));
  if (bytes[0] & 1) return false;
  return ![[0, 0, 0, 0, 0, 0], [0x44, 0x44, 0x44, 0x44, 0x44, 0x44], [0, 0x30, 0xb4, 0, 0, 0]].some((bad) => bad.every((b, i) => b === bytes[i]));
}

/** The MAC address choices a name stands for. */
export const CLONED = ['Preserve', 'Permanent', 'Random', 'Stable', 'Stable per SSID'];

/** method_changed: what each method leaves on. */
export function enabled(method: IpMethod): { addresses: boolean; fields: boolean; autoDns: boolean; autoRoutes: boolean } {
  return {
    addresses: method === 'manual',
    fields: method === 'automatic' || method === 'dhcp' || method === 'manual',
    autoDns: method === 'automatic' || method === 'dhcp',
    autoRoutes: method === 'automatic',
  };
}

/** Only an overflow of the 64 bits is an error for IPv6, as in ui_to_setting. */
const isMetric = (text: string, family: Family) => {
  if (family === 6) return !/^\d+/.test(text) || BigInt(text.match(/^\d+/)![0]) < 2n ** 64n;
  return !text.trim().startsWith('-') && (Number.parseInt(text, 10) || 0) <= 0xffffffff;
};

/** The wrong fields of one row, by column. An empty row is ignored. */
export function wrongFields(row: string[], family: Family): number[] {
  if (row.every((f) => !f)) return [];
  const [address, mask, gateway, metric = ''] = row;
  const prefix = /^\s*\+?\d+$/.test(mask) ? Number(mask) : 0;
  const ok = [
    !address || isAddress(address, family),
    family === 4 ? !mask || isNetmask(mask) : prefix >= 1 && prefix <= 128,
    !gateway || isAddress(gateway, family),
    !metric || isMetric(metric, family),
  ];
  return ok.flatMap((right, i) => (right ? [] : [i]));
}

export const wrongDns = (dns: string, family: Family) => dns.split(/[, ]/).some((a) => a && !isAddress(a, family));

/** Whether Apply may save this page. Manual needs an address (nm_connection_verify). */
export function isValidIp(ip: IpSettings, family: Family): boolean {
  const on = enabled(ip.method);
  if (on.fields && (wrongDns(ip.dns, family) || ip.routes.some((r) => wrongFields(r, family).length))) return false;
  return !on.addresses || (ip.addresses.every((r) => !wrongFields(r, family).length) && ip.addresses.some((r) => r[0]));
}

/** ensure_empty_address_row, ensure_empty_routes_row: under rows that are all right there is always an empty one. */
export function withEmptyRow(rows: string[][], family: Family): string[][] {
  const last = rows.at(-1);
  const full = last?.some((f) => f) && rows.every((r) => !wrongFields(r, family).length);
  return full ? [...rows, last!.map(() => '')] : rows;
}

/** ws-wpa-psk.c, ws-sae.c: 8 to 63 characters, or 64 hexadecimal digits. WPA3 takes any. */
export const isPassphrase = (text: string) => (text.length >= 8 && text.length <= 63) || /^[\da-f]{64}$/i.test(text);

export const bytesOf = (text: string) => new TextEncoder().encode(text).length;
/** A network's name is 1 to 32 bytes. */
export const isSsid = (text: string) => bytesOf(text) >= 1 && bytesOf(text) <= 32;
