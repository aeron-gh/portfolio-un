// Settings nothing reads at start-up, so they stay out of the first download.
// The names and defaults are GSettings', with Ubuntu's overrides. Pure (unit-tested).
import type { StoreLike } from './settings';

export const PREFS = {
  // org.gnome.settings-daemon.plugins.color: hours of the day, and kelvin
  nightFrom: 20,
  nightTo: 6,
  nightTemperature: 2700,
  // org.gnome.settings-daemon.plugins.power and org.gnome.desktop.session, times in seconds
  powerButton: 'interactive',
  dimScreen: true,
  saverWhenLow: true,
  blank: true,
  blankDelay: 300,
  suspendOnBattery: true,
  suspendOnBatteryDelay: 900,
  suspendOnAc: false,
  suspendOnAcDelay: 3600,
  // org.gnome.desktop.sound, org.gnome.shell.ubuntu and the output's balance
  overamplify: false,
  alertSound: 'default',
  startupSound: false,
  balance: 0,
  // the "System Sounds" stream, in percent (the sound server's, not GSettings')
  systemVolume: 100,
  systemMuted: false,
  // org.gnome.desktop.interface, org.gnome.mutter, org.gnome.shell.app-switcher and the dock's isolate-monitors
  hotCorner: false,
  edgeTiling: false, // Ubuntu's tiling extension turns it off
  dynamicWorkspaces: true,
  workspaces: 4,
  primaryOnly: true,
  currentWorkspaceOnly: false,
  eachMonitorOnly: false,
  // Ubuntu's extensions: desktop icons (ding), dash-to-dock and tiling-assistant
  iconSize: 'standard',
  iconCorner: 'bottom-right',
  showHome: true,
  dockAutohide: false,
  dockPanel: true,
  dockSize: 48,
  dockEverywhere: false,
  dockSide: 'left',
  dockVolumes: true,
  dockUnmounted: true,
  dockNetwork: true,
  dockTrash: true,
  tiling: true,
  tilingPopup: true,
  tileGroups: true,
  // org.gnome.desktop.calendar (0 = the locale's own, 1 = Monday to 7 = Sunday), and timedated's network time
  weekStartDay: 0,
  weekNumbers: false,
  autoTime: true,
  autoZone: false,
  // hostnamed's pretty hostname
  deviceName: 'aeron',
  // org.gnome.desktop.notifications
  lockScreenNotifications: true,
  // org.gnome.desktop.screensaver: the lock follows the blank screen, by so many seconds
  autoLock: true,
  lockDelay: 0,
  lockOnSuspend: true,
  // org.gnome.desktop.privacy, times in days (-1: for ever, 0: one hour)
  fileHistory: true,
  fileHistoryDays: -1,
  emptyTrash: false,
  deleteTemporary: false,
  deleteAfter: 30,
  camera: true,
  // org.gnome.system.location, whoopsie, ubuntu-insights and NetworkManager
  location: false,
  errorReports: 'manual',
  monthlyReport: false,
  upgradeReport: false,
  connectivity: true,
  // org.gnome.desktop.peripherals: the mouse, then the touchpad. A page cannot change how either one moves.
  leftHanded: false,
  mouseSpeed: 0,
  mouseAcceleration: true,
  mouseNatural: false,
  touchpad: true,
  touchpadTypingOff: true,
  touchpadSpeed: 0,
  touchpadFingers: false, // Ubuntu's click-method is 'default', which Settings shows as the corner
  tapToClick: true,
  twoFingerScroll: true,
  touchpadNatural: true,
  /** Some choice of Accessibility was made: its menu and effects load (access.ts). */
  access: false,
  // org.gnome.desktop.input-sources: the layouts with commas between them, the last used first in the second list
  sources: 'us',
  lastSources: '',
  sourcePerWindow: false,
  // two of its xkb-options
  lv3: '',
  compose: '',
  // org.gnome.mutter's overlay-key: Super alone opens the Overview
  overlayKey: true,
  // org.gnome.desktop.search-providers, as app ids with commas between them. The apps not in the order follow by name.
  appSearch: true,
  searchOrder: 'settings,files',
  searchOff: '',
  // org.freedesktop.Tracker3.Miner.Files index-recursive-directories, a folder a line
  searchFolders: '/home/ubuntu',
  // rygel.conf's folders and org.gnome.settings-daemon.plugins.sharing's networks, one a line
  mediaFolders: '/home/ubuntu/Music\n/home/ubuntu/Videos\n/home/ubuntu/Pictures',
  mediaNetworks: '',
  // colord: whether the screen is color managed, and its profiles with commas between them, the one in use first
  colorManaged: true,
  colorProfiles: 'automatic',
  // The app that opens pictures (mimeapps.list), and org.gnome.desktop.media-handling: "autorun-never" turned round, and
  // what to do for each kind of disc or device, as "type=action" with commas between them
  photosApp: 'image-viewer',
  mediaAutostart: false,
  media: 'unix-software=run',
  // org.gnome.system.proxy: 'none', 'auto' or 'manual', and its servers. A page cannot send its traffic through one.
  proxyMode: 'none',
  proxyUrl: '',
  httpHost: '',
  httpPort: 8080,
  httpsHost: '',
  httpsPort: 0,
  ftpHost: '',
  ftpPort: 0,
  socksHost: '',
  socksPort: 0,
  ignoreHosts: 'localhost, 127.0.0.0/8, ::1',
  // org.gnome.desktop.screen-time-limits and org.gnome.desktop.break-reminders, times in minutes
  screenTime: true,
  dailyLimit: false,
  dailyLimitLength: 480,
  limitGrayscale: true,
  eyesightBreaks: false,
  movementBreaks: false,
  movementLength: 5,
  movementEvery: 30,
  breakSounds: true,
  // Settings > System > Users: the user's own account type and language (accountsservice)
  admin: true,
  language: 'en_US',
  // org.gnome.system.locale's region: '' follows the visitor's browser
  formats: '',
  // org.gnome.desktop.remote-desktop.rdp: sharing this session, and logging in from elsewhere
  desktopSharing: false,
  remoteControl: false,
  remoteLogin: false,
  sharingPassword: '', // the one made up by Settings, never a typed one
  sharingCertificate: '', // their SHA-256 fingerprints
  loginCertificate: '',
};
export type User = {
  name: string;
  username: string;
  admin: boolean;
  /** A data: address, or '' for the initials. */
  avatar: string;
  autoLogin: boolean;
  /** Set now, or left to the first login. */
  password: boolean;
  language: string;
};
const USER: User = { name: '', username: '', admin: false, avatar: '', autoLogin: false, password: false, language: '' };
/** A shortcut made by the user, its key as in shortcuts.ts ('' for none). */
export type CustomKey = { id: string; name: string; command: string; key: string };
const CUSTOM_KEY: CustomKey = { id: '', name: '', command: '', key: '' };
export type Prefs = typeof PREFS & { customKeys: CustomKey[]; /** Changed shortcuts: a GSettings key, and its keys with commas between them. */ keys: Record<string, string>; /** The other accounts. */ users: User[]; /** One app's switches in Settings, as "app/key", when they are not the default. */ apps: Record<string, boolean> };

export const PREFS_KEY = 'ubuntu.prefs.v1';

/** A damaged or older save keeps what still fits. */
export function loadPrefs(store: StoreLike | null): Prefs {
  let saved: Record<string, unknown> = {};
  try {
    const raw: unknown = JSON.parse(store?.getItem(PREFS_KEY) ?? 'null');
    if (raw && typeof raw === 'object') saved = raw as Record<string, unknown>;
  } catch {
    /* damaged: the defaults */
  }
  const fits = Object.entries(PREFS).map(([k, v]) => [k, typeof saved[k] === typeof v ? saved[k] : v]);
  const record = <T,>(from: unknown, type: string) => Object.fromEntries(Object.entries(from && typeof from === 'object' ? from : {}).filter(([, v]) => typeof v === type)) as Record<string, T>;
  const list = <T extends object>(from: unknown, like: T) => (Array.isArray(from) ? from : []).filter((u) => u && Object.entries(like).every(([k, v]) => typeof u[k] === typeof v)) as T[];
  return {
    ...Object.fromEntries(fits),
    apps: record<boolean>(saved.apps, 'boolean'),
    keys: record<string>(saved.keys, 'string'),
    users: list(saved.users, USER),
    customKeys: list(saved.customKeys, CUSTOM_KEY),
  } as Prefs;
}
