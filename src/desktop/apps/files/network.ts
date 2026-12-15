// g_vfs_get_supported_uri_schemes on Ubuntu 26.04, less those the address bar turns away (nautilus-network-address-bar.c).
const SCHEMES = new Set(['admin', 'afp', 'cdda', 'dav', 'dav+sd', 'davs', 'davs+sd', 'dns-sd', 'ftp', 'ftpis', 'ftps', 'gphoto2',
  'mtp', 'network', 'nfs', 'onedrive', 'resource', 'sftp', 'smb', 'ssh', 'wsdd']);
const SOCKET = new Set(['afp', 'dav', 'davs', 'ftp', 'ftps']); // these say which host they could not reach

/** g_uri_parse_scheme: a letter, then letters, digits, "+", "-" or ".", up to a colon. */
export const schemeOf = (address: string) => /^([a-z][a-z0-9+.-]*):/i.exec(address)?.[1].toLowerCase() ?? null;

export const isSupported = (scheme: string | null) => scheme !== null && SCHEMES.has(scheme);

/** What gvfs says when the server cannot be reached, as a real 26.04 says it with no route out. */
export function mountError(address: string): string {
  const scheme = schemeOf(address);
  if (scheme === 'smb') return 'Failed to mount Windows share: Network is unreachable';
  if (scheme === 'nfs') return 'Mount point does not exist';
  if (scheme && SOCKET.has(scheme)) return `Could not connect to ${hostOf(address)}: Network is unreachable`;
  return 'Connection failed'; // gvfsbackendsftp.c: ssh's "Network is unreachable" matches none of its own messages
}

function hostOf(address: string) {
  try {
    return new URL(address).hostname;
  } catch {
    return address.replace(/^[^:]*:\/*/, '').split('/')[0];
  }
}
