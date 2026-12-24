// What goes away by itself, as chosen in Settings > Privacy & Security > File History & Trash.
import { fs } from '../../fs/fs.svelte';
import { prefs } from '../../system/prefs.svelte';
import { emptyTrash } from './operations';

const HOUR = 3_600_000;
export const daysAgo = (days: number): number => Date.now() - (days * 24 * HOUR || HOUR); // 0 stands for one hour

/** At login, every hour after it, and when the choice changes. */
export function tidyTrash(): void {
  if (prefs.emptyTrash) emptyTrash(fs(), daysAgo(prefs.deleteAfter));
}
