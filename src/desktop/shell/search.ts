// Overview search (GNOME 50): app results first, then one section per provider, each at most 5 rows. Pure (unit-tested).
import type { AppEntry, AppId } from '../apps/registry';

/** search.js: MAX_LIST_SEARCH_RESULTS_ROWS. */
export const MAX_ROWS = 5;

/** g_str_tokenize_and_fold */
const tokens = (text: string): string[] => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** What a launcher says besides its name: the program, Keywords, GenericName and X-GNOME-FullName. */
const LAUNCHERS: Partial<Record<AppId, string[]>> = {
  firefox: ['firefox', 'Internet WWW Browser Web Explorer', 'Web Browser', 'Mozilla Firefox'],
  files: ['nautilus', 'folder manager explore disk filesystem nautilus'],
  terminal: ['ptyxis', 'terminal prompt ptyxis shell command commandline cmd cli console container podman toolbox distrobox', 'Terminal'],
  'text-editor': ['gnome-text-editor', 'write notepad', 'Text Editor'],
  'app-center': ['snap-store', 'Ubuntu Applications Apps Store Software Snaps'],
  settings: ['gnome-control-center', 'Preferences Settings'],
  'image-viewer': ['loupe', 'Picture Graphics Loupe'],
  'document-viewer': ['papers', 'pdf djvu tiff document presentation viewer papers'],
};

/** g_desktop_app_info_search: the start of a word before its middle, then the field, then the place in it. null: no match. */
function rank(fields: string[][], word: string): number[] | null {
  for (const [kind, fits] of [(t: string) => t.startsWith(word), (t: string) => t.includes(word)].entries()) {
    const field = fields.findIndex((f) => f.some(fits));
    if (field >= 0) return [kind, field, fields[field].findIndex(fits)];
  }
  return null;
}

export function searchApps(apps: AppEntry[], q: string): AppEntry[] {
  const words = tokens(q);
  if (!words.length) return [];
  return apps
    .flatMap((app) => {
      const fields = [app.name, ...(LAUNCHERS[app.id] ?? [])].map(tokens);
      const ranks = words.map((w) => rank(fields, w));
      return ranks.includes(null) ? [] : [{ app, at: [0, 1, 2].map((i) => Math.max(...ranks.map((r) => r![i]))) }];
    })
    .sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1] || a.at[2] - b.at[2])
    .map((x) => x.app);
}

/** misc/systemActions.js. ponytail: Take a Screenshot does nothing until the tool is built. */
const ACTIONS = [
  { id: 'power-off', name: 'Power Off', icon: 'system-shutdown-symbolic', words: 'power off poweroff shutdown halt stop' },
  { id: 'restart', name: 'Restart', icon: 'system-reboot-symbolic', words: 'reboot restart' },
  { id: 'lock', name: 'Lock Screen', icon: 'system-lock-screen-symbolic', words: 'lock screen' },
  { id: 'log-out', name: 'Log Out', icon: 'system-log-out-symbolic', words: 'logout log out sign off' },
  { id: 'suspend', name: 'Suspend', icon: 'media-playback-pause-symbolic', words: 'suspend sleep' },
  { id: 'screenshot', name: 'Take a Screenshot', icon: 'record-screen-symbolic', words: 'screenshot screencast snip capture record' },
] as const;
export type Action = (typeof ACTIONS)[number];

/** getMatchingActions: every word starts one of its keywords. */
export function searchActions(q: string): Action[] {
  const words = tokens(q);
  return words.length ? ACTIONS.filter((a) => words.every((w) => a.words.split(' ').some((k) => k.startsWith(w)))) : [];
}

export type Part = { text: string; bold: boolean };
/** Highlighter (misc/util.js): the words searched for, in bold wherever they stand. */
export function highlight(text: string, words: string[]): Part[] {
  const any = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  if (!any) return [{ text, bold: false }];
  return text.split(new RegExp(`(${any})`, 'gi')).flatMap((part, i) => (part ? [{ text: part, bold: i % 2 === 1 }] : []));
}

export type Box = { left: number; right: number; top: number; bottom: number };
/** st_widget_navigate_focus: of what lies wholly that way, the nearest row, and in it the nearest box. -1: nothing. */
export function nearest(from: Box, boxes: Box[], key: string): number {
  const gap = (b: Box) => ({ ArrowDown: b.top - from.bottom, ArrowUp: from.top - b.bottom, ArrowRight: b.left - from.right, ArrowLeft: from.left - b.right })[key] ?? -1;
  const upright = key === 'ArrowDown' || key === 'ArrowUp';
  const aside = (b: Box) => Math.abs(upright ? b.left + b.right - from.left - from.right : b.top + b.bottom - from.top - from.bottom);
  return boxes.map((b, i) => ({ i, gap: gap(b), aside: aside(b) })).filter((x) => x.gap >= 0).sort((a, b) => a.gap - b.gap || a.aside - b.aside)[0]?.i ?? -1;
}
