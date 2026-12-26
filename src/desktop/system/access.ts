// The choices of Settings > Accessibility. They are kept apart from prefs.ts, so the first download does not have them.
// The names and defaults are GSettings'. Pure (unit-tested).
import type { StoreLike } from './settings';

export const ACCESS = {
  // org.gnome.desktop.a11y, its .interface and .applications, and org.gnome.desktop.interface
  menu: false,
  screenReader: false,
  highContrast: false,
  statusShapes: false,
  reducedMotion: false,
  textScale: 1,
  cursorSize: 24,
  soundKeys: false,
  scrollbars: false,
  screenKeyboard: false,
  zoom: false,
  locatePointer: false,
  cursorBlink: true,
  cursorBlinkTime: 1200,
  // org.gnome.desktop.wm.preferences
  visualAlerts: false,
  flashWindow: false,
  focusOnHover: false,
  // org.gnome.desktop.a11y.keyboard and org.gnome.desktop.peripherals, times in milliseconds
  byKeyboard: false,
  repeatKeys: true,
  repeatInterval: 30,
  repeatDelay: 500,
  stickyKeys: false,
  stickyTwoKeysOff: false,
  stickyBeep: false,
  slowKeys: false,
  slowDelay: 300,
  slowBeepPress: false,
  slowBeepAccept: false,
  slowBeepReject: false,
  bounceKeys: false,
  bounceDelay: 300,
  bounceBeepReject: false,
  mouseKeys: false,
  doubleClick: 400,
  // org.gnome.desktop.a11y.mouse, times in seconds
  secondaryClick: false,
  secondaryDelay: 1.2,
  hoverClick: false,
  hoverDelay: 1.2,
  hoverThreshold: 10,
  // org.gnome.desktop.a11y.magnifier
  zoomFactor: 2,
  zoomLens: false,
  zoomOutside: false,
  zoomArea: 0,
  zoomFollow: 0,
  crosshairs: false,
  crosshairsOverlap: true,
  crosshairsThickness: 8,
  crosshairsLength: 20,
  crosshairsColor: '#ff0000',
  invert: false,
  brightness: 0,
  contrast: 0,
  saturation: 1,
};
export type Access = typeof ACCESS;

export const ACCESS_KEY = 'ubuntu.access.v1';

/** A damaged or older save keeps what still fits. */
export function loadAccess(store: StoreLike | null): Access {
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(store?.getItem(ACCESS_KEY) ?? 'null') ?? {};
  } catch {
    /* damaged: the defaults */
  }
  return Object.fromEntries(Object.entries(ACCESS).map(([k, v]) => [k, typeof saved[k] === typeof v ? saved[k] : v])) as Access;
}
