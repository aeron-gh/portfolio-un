// The file chooser portal: Files answers an app's Open or Save in a chooser attached to its window.
import type { Choice, ChooserMode, Filter } from '../apps/files/chooser';
import { HOME } from '../fs/vfs';
import { launch } from '../wm/wm.svelte';

/** What GtkFileDialog sends: unset title and accept label take its defaults (chooser.ts `labels`). */
export type ChooserRequest = {
  mode: ChooserMode;
  title?: string;
  accept?: string;
  filters?: Filter[];
  /** Which filter starts selected. */
  filter?: number;
  choices?: Choice[];
  /** current_folder; else Home (nautilus_file_chooser_set_starting_location). */
  folder?: string;
  /** current_name: what a save starts with. */
  name?: string;
};
export type ChooserAnswer = { paths: string[]; choices: Record<string, string> };

const waiting = new Map<string, (answer: ChooserAnswer | null) => void>();

/** Null when the chooser is closed without choosing. */
export async function choose(parent: string, request: ChooserRequest): Promise<ChooserAnswer | null> {
  const [{ default: view }, { labels }] = await Promise.all([import('../apps/files/Files.svelte'), import('../apps/files/chooser')]);
  const title = request.title ?? labels(request.mode).title;
  // nautilus-file-chooser.blp: 360 x 348 at least; initial-size-file-chooser (890, 550) to start.
  const size = { w: 890, h: 550, minW: 360, minH: 348 };
  const id = await launch('files', { chooser: request, path: request.folder ?? HOME }, { view, size, title, parent });
  if (!id) return null;
  return new Promise((resolve) => waiting.set(id, resolve));
}

/** Answers the app once: the chosen paths, or null when the chooser closed without a choice. */
export function answer(id: string, result: ChooserAnswer | null): void {
  waiting.get(id)?.(result);
  waiting.delete(id);
}
