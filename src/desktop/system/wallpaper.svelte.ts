// The wallpaper every part of the shell draws: the one chosen in Settings, or the page's own Ubuntu pair.
import type { Env } from '../env';
import { currentStyle, settings } from './settings.svelte';

type Pictures = Pick<Env, 'wallpaperLight' | 'wallpaperDark'>;
export const chosen: { pictures: Pictures | null; loading: boolean } = $state({ pictures: null, loading: false });

// At start, so a saved choice is ready before the login is over. If it cannot load, Ubuntu's own shows.
if (typeof window !== 'undefined' && settings.wallpaper !== null) {
  const name = settings.wallpaper;
  chosen.loading = true;
  void import('./wallpapers').then((m) => (chosen.pictures ??= m.pictures(name))).catch(() => {}).finally(() => (chosen.loading = false));
}

/** The picture for the style in use, or null while the saved choice still loads. */
export function wallpaper(env: Pictures): string | null {
  if (chosen.loading) return null;
  return (chosen.pictures ?? env)[currentStyle() === 'dark' ? 'wallpaperDark' : 'wallpaperLight'];
}
