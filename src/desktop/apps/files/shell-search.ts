// What Files answers when the Overview searches: nautilus-shell-search-provider.c. Loads with the first search.
import { fs } from '../../fs/fs.svelte';
import { basename, dirname, HOME, TRASH } from '../../fs/vfs';
import { iconFor } from '../../shell/file-icons';
import { customIcon, fileIcon } from './icons';
import { NO_SEARCH } from './query';
import { matchRank, relevance, searchFolder, wordsOf } from './search';
import { prefs, searched } from './session.svelte';

export type Found = { path: string; name: string; description: string; image: string };

/** Every hit, the best first. */
export function find(text: string): { path: string; relevance: number }[] {
  if ([...text.trim()].length < 2) return []; // no search for a single character
  const now = new Date();
  const hits = new Map<string, { path: string; relevance: number }>();
  const places = [...prefs.bookmarks.map((b) => [b.path, b.name ?? basename(b.path)]), [HOME, 'Home'], [TRASH, 'Trash']];
  for (const [path, name] of places) {
    const rank = matchRank(wordsOf(text), name);
    if (rank > -1) hits.set(path, { path, relevance: relevance({ levels: null, rank }, now) });
  }
  const from = {
    list: (dir: string, hidden: boolean) => fs().list(dir, { hidden }),
    stat: (path: string) => fs().stat(path),
    ...searched(),
    recents: prefs.recents,
    hidden: false,
    content: prefs.searchContent,
    timeType: prefs.searchTime,
    now,
  };
  for (const hit of searchFolder({ ...NO_SEARCH, text }, null, from)) hits.set(hit.path, hit);
  return [...hits.values()].filter((h) => fs().exists(h.path)).sort((a, b) => b.relevance - a.relevance);
}

/** result_list_attributes_ready_cb: a bookmark goes by its own name, and the line after it is the whole folder. */
export function describe(path: string): Found {
  const node = fs().stat(path)!;
  const image = customIcon(path, node, 24) ?? (node.mime?.startsWith('image/') && node.url ? node.url : fileIcon(iconFor(path, node), 24));
  if (path === TRASH) return { path, name: 'Trash', description: 'trash:///', image };
  return { path, name: prefs.bookmarks.find((b) => b.path === path)?.name ?? node.name, description: dirname(path), image };
}
