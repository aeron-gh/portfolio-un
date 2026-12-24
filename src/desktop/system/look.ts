// A change of style or accent, under GNOME's screen fade. Apart from settings.svelte.ts so the login does not load it.
import { flushSync } from 'svelte';
import type { Settings } from './settings';
import { screenFade, updateSettings } from './settings.svelte';

/** GNOME's ScreenTransition (layout.js): the old screen stays 250 ms, then fades out over the new one. */
export function updateLook(patch: Partial<Settings>): void {
  const change = () => flushSync(() => updateSettings(patch));
  // A change during the fade shows under it.
  if (screenFade.visible || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  screenFade.visible = true;
  const root = document.documentElement;
  const fade = document.startViewTransition(() => {
    root.style.viewTransitionName = 'none'; // only the old screen is a picture, so clicks reach the new one
    change();
  });
  fade.ready.catch(() => {}); // a hidden tab changes without a fade
  void fade.finished.finally(() => {
    screenFade.visible = false;
    root.style.viewTransitionName = '';
  });
}
