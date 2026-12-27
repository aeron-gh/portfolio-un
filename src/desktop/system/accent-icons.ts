// The folders and the Files icon in the accent's colour, as Ubuntu's Yaru-<accent> icon themes draw them.
// A style sheet swaps the picture of every <img> that shows one, so nothing that draws an icon has to know.
// Loaded once an accent other than orange is set. Desktop.svelte puts the accent on the root element.
import { icon } from '../icons';
import { dockArt } from '../shell/dock-art';

const coloured = import.meta.glob('./*/*/*.{png,webp}', { base: '../assets/accents', eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const FILES = 'org.gnome.Nautilus';

/** The <img> that shows the orange picture. By file name: importing the folders here would split them off Files' code. */
function shows(name: string, size: string): string {
  if (name !== FILES) return `[src*="/${name}."][src$="${size === '48' ? '.png' : '.webp'}"]`;
  if (size === '32@1x') return `[src*="/${name}."][srcset]`; // Settings, Notifications
  return `[src="${size === '48' ? icon(name) : dockArt(name, Number(size))}"]`;
}

const sheet = document.createElement('style');
sheet.textContent = Object.entries(coloured)
  .map(([path, url]) => {
    const [, accent, size, file] = path.split('/');
    const sharp = coloured[path.replace('@1x', '')];
    const picture = sharp === url ? `url("${url}")` : `image-set(url("${url}") 1x, url("${sharp}") 2x)`;
    return `:root[data-accent="${accent}"] img${shows(file.slice(0, file.lastIndexOf('.')), size)}{content:${picture}}`;
  })
  .join('\n');
document.head.append(sheet);
