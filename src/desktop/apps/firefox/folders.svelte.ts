// Bookmark folders, and the order of what they hold (PlacesTransactions.sys.mjs, editBookmark.js)
import menuIcon from './icons/bookmarks-menu.svg?url';
import toolbarIcon from './icons/bookmarks-toolbar.svg?url';
import folderIcon from './icons/folder.svg?url';
import { marks, type Mark, type Spot } from './session.svelte';
import { bestTitle } from './url';

/** A folder that can be renamed and deleted. What is in it has its id as `folder`. */
export type Dir = Spot & { id: string; title: string };
export type Item = Mark | Dir;
/** What the bookmark window is open for: an item to change, or a new one and its place. */
export type Edit = { dir: boolean; item?: Item; spot?: Spot };

/** Firefox's own three, which always exist. */
export const ROOTS: Record<string, { label: string; icon: string }> = {
  toolbar: { label: 'Bookmarks Toolbar', icon: toolbarIcon },
  menu: { label: 'Bookmarks Menu', icon: menuIcon },
  other: { label: 'Other Bookmarks', icon: folderIcon },
};
export const dirs: Dir[] = $state([]);

export const isDir = (i: Item): i is Dir => 'id' in i;
export const dirOf = (id: string) => dirs.find((d) => d.id === id);
export const name = (i: Item) => i.title || (isDir(i) ? '(no title)' : bestTitle(i.url));
export const look = (id: string) => ROOTS[id] ?? { label: name(dirOf(id)!), icon: folderIcon };

/** What a folder holds, in order. */
export const inside = (folder: string): Item[] => [...dirs, ...marks].filter((i) => i.folder === folder).sort((a, b) => a.at - b.at);
export const end = (folder: string): Spot => ({ folder, at: (inside(folder).at(-1)?.at ?? 0) + 1 });
/** The place right before an item. */
export function before({ folder, at }: Item): Spot {
  const last = inside(folder).findLast((i) => i.at < at);
  return { folder, at: last ? (last.at + at) / 2 : at - 1 }; // ponytail: halves run out after 50 or so at one place
}

let seq = 0;
export function addDir(title: string, spot: Spot): string {
  const id = `folder${++seq}`;
  dirs.push({ id, title, ...spot });
  return id;
}
/** A folder takes all that is in it along. */
export function remove(item: Item): void {
  if (!isDir(item)) return void marks.splice(marks.indexOf(item), 1);
  inside(item.id).forEach(remove);
  dirs.splice(dirs.indexOf(item), 1);
}
/** Sort By Name: folders first. */
export function sort(folder: string): void {
  inside(folder).sort((a, b) => +isDir(b) - +isDir(a) || a.title.localeCompare(b.title)).forEach((i, n) => (i.at = n));
}
