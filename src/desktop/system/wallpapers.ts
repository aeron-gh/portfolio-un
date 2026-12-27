// The wallpapers of ubuntu-wallpapers 26.04.2, in the order Settings lists them. Loaded only when one is chosen.
import { fs } from '../fs/fs.svelte';
import { basename, dirname, HOME } from '../fs/vfs';
import { settings, updateSettings } from './settings.svelte';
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

/** Pictures of the visitor's own, copied here (bg-recent-source.c). Such a wallpaper is saved by its path. */
const OWN = `${HOME}/.local/share/backgrounds`;

/** The newest first. */
export function ownPictures(): { path: string; url: string }[] {
  if (!fs().exists(OWN)) return [];
  return fs().list(OWN, { hidden: true }).filter((n) => n.url && n.mime?.startsWith('image/')).sort((a, b) => Date.parse(b.mtime) - Date.parse(a.mtime)).map((n) => ({ path: `${OWN}/${n.name}`, url: n.url! }));
}

function makeFolder(path: string): void {
  const parts = path.split('/');
  for (let i = 2; i <= parts.length; i++) if (!fs().exists(parts.slice(0, i).join('/'))) fs().mkdir(parts.slice(0, i).join('/'));
}

/** bg_recent_source_add_file: the copy has the time in its name, and is not chosen by itself. */
export function addPicture(path: string): void {
  makeFolder(OWN);
  const now = new Date();
  const stamp = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace(/[T:]/g, '-');
  fs().copy(path, `${OWN}/${stamp}-${basename(path)}`);
}

const started = () => {
  try {
    return !!fs();
  } catch {
    return false;
  }
};
/** The saved choice at start. This file can be here before the file system that has one's own pictures. */
export async function restore(): Promise<void> {
  const name = settings.wallpaper!;
  while (name.startsWith('/') && !started()) await new Promise((done) => setTimeout(done, 20));
  chosen.pictures ??= pictures(name);
}

/** A wallpaper's pictures for the light and the dark style. A name nobody knows gives Ubuntu's own. */
export function pictures(name: string): { wallpaperLight: string; wallpaperDark: string } {
  const own = name.startsWith('/') && fs().stat(name)?.url;
  if (own) return { wallpaperLight: own, wallpaperDark: own };
  const [, light, dark = light] = WALLPAPERS.find((w) => w[0] === name) ?? WALLPAPERS.find((w) => w[0] === 'Ubuntu')!;
  return { wallpaperLight: url(light), wallpaperDark: url(dark) };
}

export function setWallpaper(name: string): void {
  chosen.pictures = pictures(name);
  updateSettings({ wallpaper: name });
}

/** The wallpaper portal keeps one copy, for both styles. The next picture takes its place. */
export function keepBackground(path: string): void {
  const kept = `${HOME}/.config/background`;
  if (path !== kept) {
    makeFolder(dirname(kept));
    if (fs().exists(kept)) fs().remove(kept);
    fs().copy(path, kept);
  }
  setWallpaper(kept);
}
