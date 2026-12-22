// Bookmarks: the toolbar's, and all that the star opens. A lazy file of its own.
import firefox from './icons/icon32.png?url';
import mozilla from './icons/mozilla.svg?url';
import Saved from './Saved.svelte';
import { marks, type Mark } from './session.svelte';
import Star from './Star.svelte';

export { default as MarkWindow } from './MarkWindow.svelte';
export { default as Toolbar } from './Toolbar.svelte';

// default-bookmarks.html, the newest first
const OWN: Omit<Mark, 'folder'>[] = [
  { title: 'Get Involved', url: 'https://www.mozilla.org/contribute/', icon: mozilla, rank: 2 },
  { title: 'Get Help', url: 'https://support.mozilla.org/products/firefox', icon: firefox, rank: 4 },
  {
    title: 'Customize Firefox', icon: firefox, rank: 3,
    url: 'https://support.mozilla.org/kb/customize-firefox-controls-buttons-and-toolbars?utm_source=firefox-browser&utm_medium=default-bookmarks&utm_campaign=customize',
  },
  { title: 'About Us', url: 'https://www.mozilla.org/about/', icon: mozilla, rank: 1 },
];
if (!marks.length) marks.push(...OWN.map((v) => ({ ...v, folder: 'menu' as const })));

export default { star: Star, saved: Saved };
