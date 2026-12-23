// Bookmarks: the toolbar's, and all that the star opens. A lazy file of its own.
import { addDir, end } from './folders.svelte';
import firefox from './icons/icon32.png?url';
import GroupPanel from './GroupPanel.svelte';
import mozilla from './icons/mozilla.svg?url';
import Saved from './Saved.svelte';
import { marks, type Mark } from './session.svelte';
import Star from './Star.svelte';

export { default as MarkWindow } from './MarkWindow.svelte';
export { lift } from './tab-dragging';
export { default as Toolbar } from './Toolbar.svelte';

// default-bookmarks.html, the newest first
const OWN: Omit<Mark, 'folder'>[] = [
  { title: 'Get Involved', url: 'https://www.mozilla.org/contribute/', icon: mozilla, rank: 2, at: 3 },
  { title: 'Get Help', url: 'https://support.mozilla.org/products/firefox', icon: firefox, rank: 4, at: 1 },
  {
    title: 'Customize Firefox', icon: firefox, rank: 3, at: 2,
    url: 'https://support.mozilla.org/kb/customize-firefox-controls-buttons-and-toolbars?utm_source=firefox-browser&utm_medium=default-bookmarks&utm_campaign=customize',
  },
  { title: 'About Us', url: 'https://www.mozilla.org/about/', icon: mozilla, rank: 1, at: 4 },
];
const folder = addDir('Mozilla Firefox', end('menu'));
marks.push(...OWN.map((v) => ({ ...v, folder })));

export default { star: Star, saved: Saved, savedgroup: Saved, group: GroupPanel, newgroup: GroupPanel };
