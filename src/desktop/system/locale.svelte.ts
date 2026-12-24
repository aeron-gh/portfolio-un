// The language and formats of this session. A change in Settings counts from the next login on.
import { prefs } from './prefs.svelte';

/** `tag` is for Intl, undefined until formats are chosen: then the visitor's own. */
export const inUse: { language: string; formats: string; tag?: string } = $state({ language: '', formats: '' });

export function takeLocale(): void {
  inUse.language = prefs.language;
  inUse.formats = prefs.formats;
  inUse.tag = prefs.formats.replace('_', '-') || undefined;
}
