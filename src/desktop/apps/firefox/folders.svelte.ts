// Bookmark folders, and the order of what they hold (PlacesTransactions.sys.mjs, editBookmark.js)
import menuIcon from './icons/bookmarks-menu.svg?url';
import toolbarIcon from './icons/bookmarks-toolbar.svg?url';
import folderIcon from './icons/folder.svg?url';
import { clip, copy, iconOf, marks, type Mark, type Spot } from './session.svelte';
import { bestTitle } from './url';

/** A folder that can be renamed and deleted. What is in it has its id as `folder`. */
export type Dir = Spot & { id: string; title: string };
/** A separator: a line between two items. */
export type Line = Spot & { line: true; title: '' };
export type Item = Mark | Dir | Line;
/** What the bookmark window is open for: an item to change, or a new one and its place. */
export type Edit = { dir: boolean; item?: Mark | Dir; spot?: Spot };

/** Firefox's own three, which always exist. */
export const ROOTS: Record<string, { label: string; icon: string }> = {
  toolbar: { label: 'Bookmarks Toolbar', icon: toolbarIcon },
  menu: { label: 'Bookmarks Menu', icon: menuIcon },
  other: { label: 'Other Bookmarks', icon: folderIcon },
};
export const dirs: Dir[] = $state([]);
const lines: Line[] = $state([]);

export const isDir = (i: Item): i is Dir => 'id' in i;
export const isLine = (i: Item): i is Line => 'line' in i;
export const dirOf = (id: string) => dirs.find((d) => d.id === id);
export const name = (i: Mark | Dir) => i.title || (isDir(i) ? '(no title)' : bestTitle(i.url));
export const look = (id: string) => ROOTS[id] ?? { label: name(dirOf(id)!), icon: folderIcon };

/** What a folder holds, in order. */
export const inside = (folder: string): Item[] => [...dirs, ...lines, ...marks].filter((i) => i.folder === folder).sort((a, b) => a.at - b.at);
export const end = (folder: string): Spot => ({ folder, at: (inside(folder).at(-1)?.at ?? 0) + 1 });
/** The place right before an item. */
export function before({ folder, at }: Item): Spot {
  const last = inside(folder).findLast((i) => i.at < at);
  return { folder, at: last ? (last.at + at) / 2 : at - 1 }; // ponytail: halves run out after 50 or so at one place
}

/** The place right after an item. */
export function after(item: Item): Spot {
  const next = inside(item.folder).find((i) => i.at > item.at);
  return next ? before(next) : end(item.folder);
}
/** Whether a folder is another one, or is somewhere in it. */
export const within = (id: string, folder: string): boolean => id === folder || (!!dirOf(id) && within(dirOf(id)!.folder, folder));

let seq = 0;
export function addDir(title: string, spot: Spot): string {
  const id = `folder${++seq}`;
  dirs.push({ id, title, ...spot });
  return id;
}
export const addLine = (spot: Spot) => void lines.push({ line: true, title: '', ...spot });
export const move = (item: Item, spot: Spot) => void Object.assign(item, spot);
export function copyTo(item: Item, spot: Spot): void {
  if (isLine(item)) return addLine(spot);
  if (!isDir(item)) return void marks.unshift({ ...item, ...spot });
  const held = inside(item.id); // before the copy is there
  const folder = addDir(item.title, spot);
  for (const i of held) copyTo(i, { folder, at: i.at });
}
/** What another app gets from a copy (PlacesUtils.sys.mjs, gatherDataText). */
const text = (item: Item): string =>
  isLine(item) ? '-'.repeat(20) : isDir(item) ? `${item.title}\n${inside(item.id).map(text).join('\n')}` : item.url;
export const take = (item: Item, cut = false) => copy(text(item), item, cut);
/** What was cut moves here, once. What was copied comes again, and an address becomes a bookmark. */
export function paste(spot: Spot): void {
  const { item, cut } = clip;
  if (!item) {
    // ponytail: Firefox warns about a text that is no address, and here nothing happens
    for (const url of clip.text.split('\n').filter((line) => URL.canParse(line))) {
      const { href } = new URL(url);
      marks.unshift({ url: href, title: url, icon: iconOf(href), ...spot });
      spot = after(marks[0]);
    }
  } else if (!inside(item.folder).includes(item)) return; // deleted since
  else if (!cut) copyTo(item, spot);
  else if (!isDir(item) || !within(spot.folder, item.id)) {
    move(item, spot);
    copy('');
  }
}
/** A folder takes all that is in it along. */
export function remove(item: Item): void {
  if (isLine(item)) return void lines.splice(lines.indexOf(item), 1);
  if (!isDir(item)) return void marks.splice(marks.indexOf(item), 1);
  inside(item.id).forEach(remove);
  dirs.splice(dirs.indexOf(item), 1);
}
/** Sort By Name: folders first, and nothing passes a line. */
export function sort(folder: string): void {
  const items = inside(folder);
  const group = (i: Item) => items.slice(0, items.indexOf(i)).filter(isLine).length;
  [...items]
    .sort((a, b) => group(a) - group(b) || +isLine(a) - +isLine(b) || +isDir(b) - +isDir(a) || a.title.localeCompare(b.title))
    .forEach((i, n) => (i.at = n));
}
