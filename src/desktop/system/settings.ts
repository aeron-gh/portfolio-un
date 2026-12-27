// Desktop settings: the model, safe load/save, and style resolution. Pure (unit-tested).

import { isZone } from './clock';

export type Style = 'system' | 'light' | 'dark';
export type PowerMode = 'balanced' | 'power-saver' | 'performance';

/** Ubuntu 26.04 accents: GNOME's accent names, with the Yaru colours Ubuntu's GNOME Shell uses for them (`light` with
 *  the default colour scheme, `dark` with prefer-dark). */
export const ACCENTS = {
  blue: { light: '#0070de', dark: '#0073e5' },
  teal: { light: '#2e7e7c', dark: '#308280' },
  green: { light: '#488001', dark: '#4b8501' },
  yellow: { light: '#9a6800', dark: '#9f6c00' },
  orange: { light: '#cb4314', dark: '#d34615' },
  red: { light: '#d82b48', dark: '#da3450' },
  pink: { light: '#ae4aae', dark: '#b34cb3' },
  purple: { light: '#7360d7', dark: '#7764d8' },
  slate: { light: '#627766', dark: '#657b69' },
  brown: { light: '#8c6c47', dark: '#92714a' },
} as const;
export type Accent = keyof typeof ACCENTS;
/** Ubuntu's libadwaita: each Yaru accent's text, fill and link colour, per style. */
export const ADW_ACCENTS: Record<Accent, Record<'light' | 'dark', readonly [color: string, bg: string, link: string]>> = {
  blue: { light: ['#0071e1', '#0073e5', '#005fbc'], dark: ['#369bff', '#0070de', '#4fa7ff'] },
  teal: { light: ['#2f7f7d', '#308280', '#276a68'], dark: ['#3ea7a4', '#2e7e7c', '#42b3b0'] }, // prussiangreen
  green: { light: ['#498101', '#4b8501', '#3d6c01'], dark: ['#60aa01', '#488001', '#67b701'] }, // olive
  yellow: { light: ['#9c6a00', '#9f6c00', '#825800'], dark: ['#cd8b00', '#9a6800', '#db9500'] },
  orange: { light: ['#cd4414', '#d34615', '#ac3911'], dark: ['#ed754b', '#cb4314', '#f08762'] },
  red: { light: ['#d92f4c', '#da3450', '#b9223b'], dark: ['#e67588', '#d82b48', '#e98697'] },
  pink: { light: ['#af4aaf', '#b34cb3', '#933e93'], dark: ['#c87ec8', '#ae4aae', '#cf8dcf'] }, // magenta
  purple: { light: ['#7461d7', '#7764d8', '#5f48d1'], dark: ['#9b8de2', '#7360d7', '#a699e5'] },
  slate: { light: ['#637967', '#657b69', '#536556'], dark: ['#889d8c', '#627766', '#95a898'] }, // sage
  brown: { light: ['#8e6e48', '#92714a', '#765b3c'], dark: ['#b4926b', '#8c6c47', '#bc9e7b'] }, // wartybrown
};

export type Settings = {
  style: Style;
  accent: Accent;
  /** A name from wallpapers.ts, the path of a picture of one's own, or null (Ubuntu's own) until one is chosen. */
  wallpaper: string | null;
  nightLight: boolean;
  powerMode: PowerMode;
  /** The Power Mode tile switches between Balanced and the last other profile. */
  lastPowerMode: Exclude<PowerMode, 'balanced'>;
  dnd: boolean;
  /** null = follow the visitor's locale */
  clock24: boolean | null;
  clockWeekday: boolean;
  clockDate: boolean;
  clockSeconds: boolean;
  /** null = the browser's own zone */
  timeZone: string | null;
  /** How far a time set by hand is from the real one, in milliseconds. */
  timeShift: number;
  volume: number;
  muted: boolean;
  brightness: number;
  wifi: boolean;
  bluetooth: boolean;
  airplane: boolean;
  /** The charge beside the top bar's battery. */
  batteryPercentage: boolean;
  /** The account's name and picture (a data: address), or null for the page's own. */
  realName: string | null;
  avatar: string | null;
  /** The login screen is skipped when the computer starts. */
  autoLogin: boolean;
};

export const DEFAULTS: Settings = {
  style: 'system',
  accent: 'orange',
  wallpaper: null,
  nightLight: false,
  powerMode: 'balanced',
  lastPowerMode: 'power-saver',
  dnd: false,
  clock24: null,
  clockWeekday: false,
  clockDate: true,
  clockSeconds: false,
  timeZone: null,
  timeShift: 0,
  volume: 70,
  muted: false,
  brightness: 100,
  wifi: true,
  bluetooth: true,
  airplane: false,
  batteryPercentage: false,
  realName: null,
  avatar: null,
  autoLogin: false,
};

export const SETTINGS_KEY = 'ubuntu.settings.v1';
export type StoreLike = Pick<Storage, 'getItem' | 'setItem'>;

function clamp(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
}

export function loadSettings(store: StoreLike | null): Settings {
  let raw: unknown = null;
  try {
    raw = JSON.parse(store?.getItem(SETTINGS_KEY) ?? 'null');
  } catch {
    raw = null;
  }
  if (!raw || typeof raw !== 'object') return { ...DEFAULTS };
  const r = raw as Record<string, unknown>;
  const wifi = typeof r.wifi === 'boolean' ? r.wifi : DEFAULTS.wifi;
  const bluetooth = typeof r.bluetooth === 'boolean' ? r.bluetooth : DEFAULTS.bluetooth;
  return {
    style: r.style === 'light' || r.style === 'dark' || r.style === 'system' ? r.style : DEFAULTS.style,
    accent: typeof r.accent === 'string' && Object.hasOwn(ACCENTS, r.accent) ? (r.accent as Accent) : DEFAULTS.accent,
    wallpaper: typeof r.wallpaper === 'string' ? r.wallpaper : DEFAULTS.wallpaper,
    nightLight: typeof r.nightLight === 'boolean' ? r.nightLight : DEFAULTS.nightLight,
    powerMode: r.powerMode === 'power-saver' || r.powerMode === 'performance' || r.powerMode === 'balanced' ? r.powerMode : DEFAULTS.powerMode,
    lastPowerMode: r.lastPowerMode === 'performance' ? 'performance' : 'power-saver',
    dnd: typeof r.dnd === 'boolean' ? r.dnd : DEFAULTS.dnd,
    clock24: typeof r.clock24 === 'boolean' ? r.clock24 : null,
    clockWeekday: r.clockWeekday === true,
    clockDate: r.clockDate !== false,
    clockSeconds: r.clockSeconds === true,
    timeZone: isZone(r.timeZone) ? r.timeZone : null,
    timeShift: typeof r.timeShift === 'number' && Math.abs(r.timeShift) < 3e14 ? r.timeShift : 0, // Date's own range, with room
    volume: clamp(r.volume, 0, 153, DEFAULTS.volume),
    muted: r.muted === true,
    brightness: clamp(r.brightness, 0, 100, DEFAULTS.brightness),
    wifi,
    bluetooth,
    // Airplane mode means every radio is off; anything else is a damaged save.
    airplane: r.airplane === true && !wifi && !bluetooth,
    batteryPercentage: r.batteryPercentage === true,
    realName: typeof r.realName === 'string' && r.realName.trim() ? r.realName : null,
    avatar: typeof r.avatar === 'string' && r.avatar.startsWith('data:image/') ? r.avatar : null,
    autoLogin: r.autoLogin === true,
  };
}

export function saveSettings(store: StoreLike | null, s: Settings): boolean {
  if (!store) return false;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function resolveStyle(style: Style, prefersDark: boolean): 'light' | 'dark' {
  if (style === 'system') return prefersDark ? 'dark' : 'light';
  return style;
}

/** localStorage, or null when the browser blocks it. */
export function safeStorage(): Storage | null {
  try {
    const s = window.localStorage;
    s.getItem(SETTINGS_KEY);
    return s;
  } catch {
    return null;
  }
}
