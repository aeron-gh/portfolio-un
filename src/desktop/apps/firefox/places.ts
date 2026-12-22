// Bookmarks: the toolbar's, and all that the star opens. A lazy file of its own.
import firefox from './icons/icon32.png?url';
import mozilla from './icons/mozilla.svg?url';
import Saved from './Saved.svelte';
import { marks, type Visit } from './session.svelte';
import Star from './Star.svelte';

export { default as MarkWindow } from './MarkWindow.svelte';
export { default as Toolbar } from './Toolbar.svelte';

// default-bookmarks.html, the newest first
const OWN: Visit[] = [
  { title: 'Get Involved', url: 'https://www.mozilla.org/contribute/', icon: mozilla },
  { title: 'Get Help', url: 'https://support.mozilla.org/products/firefox', icon: firefox },
  { title: 'Customize Firefox', url: 'https://support.mozilla.org/kb/customize-firefox-controls-buttons-and-toolbars', icon: firefox },
  { title: 'About Us', url: 'https://www.mozilla.org/about/', icon: mozilla },
];
if (!marks.length) marks.push(...OWN.map((v) => ({ ...v, folder: 'menu' as const })));

export default { star: Star, saved: Saved };
