// The services of Online Accounts: cc-online-account-provider-row.c and the providers of gnome-online-accounts 3.58.

export type Field = { id: string; title: string; password?: boolean; tls?: boolean };
export type Provider = {
  id: string;
  name: string;
  text: string;
  /** The title of its window. */
  title: string;
  /** It signs in with the web browser, after its fields if it has any. */
  link?: string;
  size?: [number, number];
  description?: string;
  groups?: { title?: string; description?: string; fields: Field[]; note?: string }[];
  /** Its groups show only when this switch is on. */
  choice?: { title: string; subtitle: string };
};

const password = (id = 'password'): Field => ({ id, title: 'Password', password: true });
const mail = (id: 'imap' | 'smtp') => ({
  title: `${id.toUpperCase()} Settings`,
  fields: [{ id: `${id}Server`, title: `${id.toUpperCase()} Server` }, { id: `${id}User`, title: 'Username' }, password(`${id}Password`), { id: `${id}Tls`, title: 'Encryption', tls: true }],
  note: `Example server: ${id}.example.com`,
});
const address = { fields: [{ id: 'server', title: 'Server Address' }], note: 'Examples: example.com, 192.168.0.82' };

export const PROVIDERS: Provider[] = [
  { id: 'google', name: 'Google', text: 'Email, calendar, contacts, files', title: 'Google Account', link: 'https://accounts.google.com/' },
  {
    id: 'ms365', name: 'Microsoft 365', text: 'Email, calendar, contacts, files', title: 'Microsoft 365 Account', link: 'https://login.microsoftonline.com/', size: [480, 460],
    description: 'Connect to Microsoft 365 to access email, calendars, contacts and files',
    choice: { title: 'Use Organization Account', subtitle: 'Connect using details from an organization or developer account' },
    groups: [{ description: 'Enter the details provided by your organization', fields: [{ id: 'client', title: 'Client ID (Optional)' }, { id: 'tenant', title: 'Tenant ID' }], note: 'Example ID: 00000000-0000-0000-0000-000000000000' }],
  },
  {
    id: 'exchange', name: 'Microsoft Exchange', text: 'Email, calendar, contacts', title: 'Microsoft Exchange Account',
    description: 'Connect to a Microsoft Exchange provider to access calendars, contacts and files',
    groups: [
      { fields: [{ id: 'email', title: 'Email' }, password()], note: 'Exchange account details will be auto-detected from your email address when possible' },
      { title: 'Account Details', fields: [{ id: 'user', title: 'Username' }, { id: 'server', title: 'Domain' }], note: 'Example domain: example.com' },
    ],
  },
  { id: 'owncloud', name: 'Nextcloud', text: 'Calendar, contacts, files', title: 'Nextcloud', link: '', description: 'Add a Nextcloud account by providing your server address', groups: [address] },
  {
    id: 'email', name: 'Email Server', text: 'IMAP/SMTP', title: 'Email', size: [480, 600], description: 'Connect to an email account',
    groups: [
      { fields: [{ id: 'name', title: 'Name' }, { id: 'email', title: 'Email' }, password()], note: 'IMAP and SMTP details will be auto-detected from your service provider when possible' },
      mail('imap'),
      mail('smtp'),
    ],
  },
  {
    id: 'webdav', name: 'Calendar, Contacts and Files', text: 'WebDAV', title: 'Calendar, Contacts and Files',
    description: 'Add a calendar, contacts and files account by entering your WebDAV server and account details',
    groups: [
      address,
      { fields: [{ id: 'user', title: 'Username' }, password()] },
      { title: 'Server Addresses (Optional)', fields: [{ id: 'files', title: 'Files' }, { id: 'calendar', title: 'Calendar (CalDAV)' }, { id: 'contacts', title: 'Contacts (CardDAV)' }] },
    ],
  },
  {
    id: 'kerberos', name: 'Enterprise Authentication', text: 'Kerberos', title: 'Kerberos Account',
    description: 'Access restricted web and network resources for your organization',
    groups: [{ fields: [{ id: 'principal', title: 'Principal' }], note: 'Example principal: user@EXAMPLE.COM' }],
  },
];

export const TLS = ['STARTTLS after connecting', 'SSL on a dedicated port'];

/** goa_utils_parse_email_address: something on each side of the first @. */
export const isEmail = (text: string) => /^[^@]+@./.test(text);

/** The host goa_utils_normalize_url finds. As there, `name:port` without https:// is an unknown scheme. */
export function hostOf(text: string): string | undefined {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(text)?.[1].toLowerCase();
  if (!text || (scheme && !['http', 'https', 'dav', 'davs'].includes(scheme))) return;
  const [, host, port = ''] = /^[^:]+:\/\/(?:[^/?#@]*@)?(\[[^\]]+\]|[^/?#:]+)(?::([^/?#]*))?(?:[/?#]|$)/.exec(scheme ? text : `https://${text}`) ?? [];
  return /^\d*$/.test(port) && Number(port) < 65536 ? host : undefined;
}

type Values = Record<string, string>;

/** When Sign In can be pressed. */
export function isReady(id: string, v: Values): boolean {
  if (id === 'exchange') return isEmail(v.email) && !!v.password && !!v.user && !!v.server;
  if (id === 'webdav') return !!hostOf(v.server) && !!v.user && !!v.password;
  if (id === 'kerberos') return isEmail(v.principal);
  // on_login_changed: a sending server may need no name and no password, but not only one of them.
  if (id === 'email') return !!v.imapServer && !!v.imapUser && !!v.imapPassword && (!v.smtpServer || !v.smtpUser === !v.smtpPassword);
  return false;
}

const unknown = (host: string) => `Error resolving “${host}”: Name or service not known`;

/** What Ubuntu says when it finds no such server. A page can ask none, so that is always the answer. */
export function failure(id: string, v: Values): string {
  if (id === 'kerberos') return `Cannot find KDC for realm "${v.principal.slice(v.principal.indexOf('@') + 1)}"`;
  if (id === 'email') return `IMAP: ${unknown(v.imapServer)}`;
  if (id === 'exchange') return unknown(`autodiscover.${v.server}`);
  return unknown(hostOf(v.server) ?? '');
}
