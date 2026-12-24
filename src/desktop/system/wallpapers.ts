// The wallpapers of ubuntu-wallpapers 26.04.2, in the order Settings lists them. Loaded only when one is chosen.
import { updateSettings } from './settings.svelte';
import { chosen } from './wallpaper.svelte';

const urls = import.meta.glob('../assets/wallpapers/*.avif', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** The name, the file, and its dark file: gnome-background-properties/*.xml. */
export const WALLPAPERS: readonly (readonly [name: string, light: string, dark?: string])[] = [
  ['Anomaly', 'anomaly'],
  ['Ask a Friend', 'ask-a-friend'],
  ['Big Dipper', 'big-dipper'],
  ['Bluebells Suspended In Time', 'bluebells'],
  ['Electric Veins of the Storm', 'electric-veins'],
  ['Flying Boxes', 'flying-boxes-light', 'flying-boxes-dark'],
  ['Low Poly Raccoon', 'low-poly-raccoon-light', 'low-poly-raccoon-dark'],
  ['Raccoon1', 'raccoon1-light', 'raccoon1-dark'],
  ['Red Acer', 'red-acer'],
  ['Simple Raccoon', 'simple-raccoon-light', 'simple-raccoon-dark'],
  ['Snowy Ubuntu', 'snowy-ubuntu-light', 'snowy-ubuntu-dark'],
  ['Twin Brothers', 'twin-brothers'],
  ['Ubuntu', 'ubuntu-light', 'ubuntu-dark'],
  ['Ubuntu Coffee Mug', 'coffee-mug-light', 'coffee-mug-dark'],
  ['Ubuntu Dark', 'ubuntu-dark'],
  ['Ubuntu Greyscale', 'ubuntu-greyscale'],
  ['Ubuntu Light', 'ubuntu-light'],
  ['Vor', 'vor'],
  ['Winter Grand Triangle', 'winter-grand-triangle'],
];

const url = (file: string) => urls[`../assets/wallpapers/${file}.avif`];

/** A wallpaper's pictures for the light and the dark style. A name nobody knows gives Ubuntu's own. */
export function pictures(name: string): { wallpaperLight: string; wallpaperDark: string } {
  const [, light, dark = light] = WALLPAPERS.find((w) => w[0] === name) ?? WALLPAPERS.find((w) => w[0] === 'Ubuntu')!;
  return { wallpaperLight: url(light), wallpaperDark: url(dark) };
}

export function setWallpaper(name: string): void {
  chosen.pictures = pictures(name);
  updateSettings({ wallpaper: name });
}
