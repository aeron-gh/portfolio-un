// What the Apps page knows of each app: cc-applications-panel.c, cc-snap-row.c, cc-removable-media-settings.c, and the
// two snaps' own snap.yaml and size in the store. Pure (unit-tested).
import { type Choices, handlers, takes, TYPES } from '../open';
import type { AppEntry, AppId } from '../registry';

type Snap = {
  /** installed-size, in bytes */
  size: number;
  /** By name, as snapd lists them, with the interface when it has another name. cc-snap-row's hidden ones are left out. */
  plugs: string;
  /** Not connected on a new Ubuntu: the store's auto-connections leave these to the user. */
  off?: string;
};
const SNAPS: Partial<Record<AppId, Snap>> = {
  firefox: {
    size: 313_126_912,
    plugs:
      'alsa audio-playback audio-record avahi-observe browser-sandbox:browser-support camera cups-control dot-mozilla-firefox:personal-files ' +
      'etc-firefox:system-files gsettings hardware-observe home host-hunspell:mount-control host-usr-share-hunspell:system-files joystick ' +
      'kerberos-tickets login-session-observe mount-observe network network-bind network-observe opengl password-manager-service pcscd ' +
      'removable-media screen-inhibit-control system-packages-doc timezone-control u2f-devices upower-observe x11',
    off: 'alsa kerberos-tickets network-observe password-manager-service pcscd timezone-control',
  },
  'app-center': {
    size: 12_455_936,
    plugs: 'appstream-metadata desktop-launch gsettings network opengl packagekit-control snapd-control ubuntu-drivers-observe x11',
  },
};
export const sizeOf = (id: AppId) => SNAPS[id]?.size ?? 0;

/** make_interface_label. An interface without a label shows its own name. */
const LABELS: Record<string, string> = {
  alsa: 'Play and record sound',
  'audio-playback': 'Play audio',
  'audio-record': 'Record audio',
  'avahi-observe': 'Detect network devices using mDNS/DNS-SD (Bonjour/zeroconf)',
  camera: 'Use your camera',
  'cups-control': 'Print documents',
  joystick: 'Use any connected joystick',
  'hardware-observe': 'Access hardware information',
  home: 'Access files in your home folder',
  'mount-observe': 'Read system mount information and disk quotas',
  'network-observe': 'Read access to network settings',
  'password-manager-service': 'Read, add, change, or remove saved passwords',
  'removable-media': 'Read/write files on removable storage devices',
  'screen-inhibit-control': 'Prevent screen sleep/lock',
  'snapd-control': 'Install, remove and configure software',
  'timezone-control': 'Change the time zone',
  'u2f-devices': 'Read/write access to U2F devices exposed',
  'upower-observe': 'Access energy usage data',
};
export type Plug = { name: string; label: string; on: boolean };
export function plugsOf(id: AppId, apps: Record<string, boolean>): Plug[] {
  const off = SNAPS[id]?.off?.split(' ');
  return (SNAPS[id]?.plugs.split(' ') ?? []).map((plug) => {
    const [name, iface = name] = plug.split(':');
    return { name, label: LABELS[iface] ?? iface, on: apps[`${id}/${name}`] ?? !off?.includes(name) };
  });
}

/** g_app_info_get_display_name: X-GNOME-FullName of the launcher, when it has one. */
export const titleOf = (app: AppEntry) => (app.id === 'firefox' ? 'Mozilla Firefox' : app.name);
/** compare_rows: by title. The test windows are no apps of the machine. */
export const listed = (apps: AppEntry[]) => apps.filter((a) => !a.id.startsWith('test-')).sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
/** cc_util_normalize_casefold_and_unaccent */
const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
/** filter_func: only from the second character on, and in the short name: "mozilla" finds nothing. */
export const found = (apps: AppEntry[], text: string) => ([...text].length < 2 ? apps : apps.filter((a) => plain(a.name).includes(plain(text))));

/** parse_search_providers: App Center and Firefox answer through Shell extensions, and have no file there. */
export const answersSearch = (app: AppEntry) => app.id === 'files' || app.id === 'settings';
/** update_sandbox_banner: no snap, and none of the desktop's own apps. */
export const sandboxed = (app: AppEntry) => !!app.snap || app.id === 'settings' || app.id === 'files';
/** munge_app_id: where org.gnome.desktop.notifications.application keeps an app. */
export const notificationId = (app: AppEntry) => (app.snap ? app.id : app.icon.replace(/[^\dA-Za-z-]/g, '-').toLowerCase());

/** Name and last glob of each type, from shared-mime-info. text/xml is only a second name of application/xml. */
const KINDS: Record<string, [name: string, glob?: string]> = {
  'application/json': ['JSON document', '*.json'],
  'application/pdf': ['PDF document', '*.pdf'],
  'application/rdf+xml': ['RDF file', '*.rdf'],
  'application/rss+xml': ['RSS summary', '*.rss'],
  'application/x-xpinstall': ['XPInstall installer module', '*.xpi'],
  'application/xhtml+xml': ['XHTML page', '*.htm'],
  'application/xml': ['XML document', '*.xbl'],
  'audio/flac': ['FLAC audio', '*.flac'],
  'audio/ogg': ['Ogg audio', '*.ogg'],
  'audio/webm': ['WebM audio'],
  'image/avif': ['AVIF image', '*.avifs'],
  'image/gif': ['GIF image', '*.gif'],
  'image/jpeg': ['JPEG image', '*.jpg'],
  'image/png': ['PNG image', '*.png'],
  'image/svg+xml': ['SVG image', '*.svg'],
  'image/webp': ['WebP image', '*.webp'],
  'text/html': ['HTML document', '*.htm'],
  'video/ogg': ['Ogg video', '*.ogv'],
  'video/webm': ['WebM video', '*.webm'],
  'application/vnd.debian.binary-package': ['Debian package', '*.deb'],
};
const SCHEME = 'x-scheme-handler/';
export type Kind = { type: string; title: string; glob?: string };
/** update_handler_dialog: the types the app still opens. */
export function kindsOf(id: AppId, choices: Choices): { files: Kind[]; links: Kind[]; removed: boolean } {
  const all = TYPES[id] ?? [];
  const left = all.filter((type) => takes(id, type, choices));
  return {
    files: left.filter((t) => t in KINDS).map((type) => ({ type, title: KINDS[type][0], glob: KINDS[type][1] })),
    links: left.filter((t) => t.startsWith(SCHEME)).map((type) => ({ type, title: `${type.slice(SCHEME.length)}://` })),
    removed: left.length < all.length,
  };
}

/** cc-default-apps-page.blp, each with the type our apps know it by: Calendar is text, Music and Video are Ogg. */
export const DEFAULT_APPS = [
  ['Web', 'x-scheme-handler/http'],
  ['Mail', 'x-scheme-handler/mailto'],
  ['Calendar', 'text/calendar'],
  ['Music', 'audio/ogg'],
  ['Video', 'video/ogg'],
  ['Photos', 'image/jpeg'],
] as const;
export const defaults = (choices: Choices) => DEFAULT_APPS.map(([title, type]) => ({ title, ids: handlers(type, choices) }));

/** x-content/ types: those with a row, and those in the Other Media Types window, by type. */
export const MEDIA = { 'audio-cdda': 'CD Audio', 'video-dvd': 'DVD Video', 'audio-player': 'Music Player', 'image-dcf': 'Photos', 'unix-software': 'Software' };
export const OTHER_MEDIA = {
  'audio-dvd': 'Audio DVD',
  'blank-bd': 'Blank Blu-ray disc',
  'blank-cd': 'Blank CD disc',
  'blank-dvd': 'Blank DVD disc',
  'blank-hddvd': 'Blank HD DVD disc',
  'ebook-reader': 'E-book reader',
  'image-picturecd': 'Picture CD',
  'ostree-repository': 'OSTree software updates',
  software: 'Software',
  'video-bluray': 'Blu-ray video disc',
  'video-hddvd': 'HD DVD video disc',
  'video-svcd': 'Super Video CD',
  'video-vcd': 'Video CD',
  'win32-software': 'Windows software',
};
/** prepare_chooser. Only nautilus-autorun-software takes one of these types. */
export const ACTIONS = { run: 'Run Software', ask: 'Ask what to do', nothing: 'Do nothing', folder: 'Open folder' };
export type Action = keyof typeof ACTIONS;
const pairs = (media: string) => new Map(media.split(',').filter(Boolean).map((p) => p.split('=') as [string, Action]));
export function actionFor(media: string, type: string): Action {
  const action = pairs(media).get(type);
  return action && action in ACTIONS ? action : 'ask';
}
export const withAction = (media: string, type: string, action: Action) => [...pairs(media).set(type, action)].map((p) => p.join('=')).join(',');
