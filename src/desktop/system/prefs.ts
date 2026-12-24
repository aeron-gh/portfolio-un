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
  // hostnamed's pretty hostname
  deviceName: 'aeron',
  // org.gnome.desktop.notifications
  lockScreenNotifications: true,
};
export type Prefs = typeof PREFS & { /** One app's notification switches, as "app/key", when they are not the default. */ apps: Record<string, boolean> };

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
  const apps = Object.entries(saved.apps && typeof saved.apps === 'object' ? saved.apps : {}).filter(([, v]) => typeof v === 'boolean');
  return { ...Object.fromEntries(fits), apps: Object.fromEntries(apps) } as Prefs;
}
