// The reactive settings store shared by every desktop component.
import { inZone } from './clock';
import { loadSettings, resolveStyle, safeStorage, saveSettings, type Settings } from './settings';

const store = typeof window === 'undefined' ? null : safeStorage();
const media = typeof window === 'undefined' ? null : window.matchMedia('(prefers-color-scheme: dark)');

export const settings: Settings = $state(loadSettings(store));
export const appearance = $state({ prefersDark: media?.matches ?? false });

media?.addEventListener('change', (e) => {
  appearance.prefersDark = e.matches;
});

export function updateSettings(patch: Partial<Settings>): void {
  Object.assign(settings, patch);
  saveSettings(store, $state.snapshot(settings));
}

/** A moment as this computer shows it, in the time zone chosen in Settings. */
export const wall = (at: string | number | Date): Date => inZone(new Date(at).getTime(), settings.timeZone);
/** What this computer's clock says. */
export const wallNow = (): Date => wall(Date.now() + settings.timeShift);

/** ScreenTransition.visible: the old screen still covers the new one. */
export const screenFade = { visible: false };

export function currentStyle(): 'light' | 'dark' {
  return resolveStyle(settings.style, appearance.prefersDark);
}
