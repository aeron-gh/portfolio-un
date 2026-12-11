// The file chooser's rules (nautilus-file-chooser.c, nautilus-portal.c, nautilus-scheme.c) and what GtkFileDialog asks
// of it (gtkfiledialog.c): default titles and labels, and the Encoding and Line Ending choices of text files
// (gtktextencoding.c).
import { TRASH } from '../../fs/vfs';
import { isTextMime } from '../open';
import { checkName } from './names';
import { NETWORK, RECENT, STARRED } from './places';

/** NautilusMode, less browsing (and SAVE_FILES, which nothing here asks for). */
export type ChooserMode = 'open-file' | 'open-files' | 'open-folder' | 'open-folders' | 'save-file';
type Picked = { path: string; folder: boolean };

/** mode_can_accept_files */
function acceptsFiles(mode: ChooserMode, picked: Picked[]): boolean {
  if (!picked.length) return false;
  if (mode === 'open-file' || mode === 'save-file') return picked.length === 1 && !picked[0].folder;
  if (mode === 'open-folder') return picked.length === 1 && picked[0].folder;
  return picked.every((p) => p.folder === (mode === 'open-folders'));
}

/** nautilus_scheme_is_internal: places that are no folder on disk (a search is one too). */
const internal = (location: string, searching: boolean) =>
  searching || location === RECENT || location === STARRED || location === NETWORK || location === TRASH || location.startsWith(`${TRASH}/`);

/** mode_can_accept_current_directory */
const acceptsFolder = (mode: ChooserMode, location: string, searching: boolean) =>
  mode !== 'open-file' && mode !== 'open-files' && !internal(location, searching);

/** nautilus_file_chooser_can_accept: whether the accept button works. */
export function canAccept(mode: ChooserMode, picked: Picked[], location: string, searching: boolean, namePassed: boolean): boolean {
  if (mode === 'save-file') return namePassed && acceptsFolder(mode, location, searching);
  return acceptsFiles(mode, picked) || acceptsFolder(mode, location, searching);
}

/** action_accept: the paths the app gets. */
export function accepted(mode: ChooserMode, picked: Picked[], location: string, name: string): string[] {
  if (mode === 'save-file') return [`${location === '/' ? '' : location}/${name.trim()}`];
  return acceptsFiles(mode, picked) ? picked.map((p) => p.path) : [location];
}

/** The validator with allow-overwrite on, as the chooser has it: a taken name passes, and saving replaces that file. */
export function saveName(text: string, exists: (name: string) => boolean) {
  const c = checkName(text, { folder: false, exists });
  return { passed: c.passed || c.duplicate, replace: c.duplicate, feedback: c.feedback };
}

/** gtkfiledialog.c: the title and accept label when the app sets neither (nautilus-portal.c keeps them). */
export function labels(mode: ChooserMode): { title: string; accept: string } {
  if (mode === 'save-file') return { title: 'Save a File', accept: 'Save' };
  if (mode === 'open-files') return { title: 'Pick Files', accept: 'Open' };
  if (mode === 'open-file') return { title: 'Pick a File', accept: 'Open' };
  return { title: mode === 'open-folders' ? 'Select Folders' : 'Select a Folder', accept: 'Select' };
}

/** A GtkFileFilter: by MIME type (a type matches its sub-types, as g_content_type_is_a does), or every file. */
export type Filter = { name: string; mime: string | null };
export const passesFilter = (f: Filter, mime: string) => f.mime === null || mime === f.mime || (f.mime === 'text/plain' && isTextMime(mime));

/** editor-window-actions.c: Text Editor's Open filters. (Its "application/x-zerosize" is for empty files of no
 *  known type, which GIO sniffs and this file system never has.) */
export const TEXT_FILTERS: Filter[] = [
  { name: 'All Files', mime: null },
  { name: 'Text Files', mime: 'text/plain' },
];

export type Choice = { id: string; label: string; options: { id: string; label: string }[]; selected: string };

/** gtk_text_encoding_get_labels: the first as it is, the rest as "Name (CHARSET)". */
export const ENCODINGS = (
  [
    ['automatic', 'Automatically Detected'], ['ASCII', 'ASCII'], ['ISO-8859-1', 'Western'],
    ['ISO-8859-2', 'Central European'], ['ISO-8859-3', 'South European'], ['ISO-8859-4', 'Baltic'],
    ['ISO-8859-5', 'Cyrillic'], ['ISO-8859-6', 'Arabic'], ['ISO-8859-7', 'Greek'], ['ISO-8859-8', 'Hebrew Visual'],
    ['ISO-8859-9', 'Turkish'], ['ISO-8859-10', 'Nordic'], ['ISO-8859-11', 'Thai'], ['ISO-8859-13', 'Baltic'],
    ['ISO-8859-14', 'Celtic'], ['ISO-8859-15', 'Western'], ['ISO-8859-16', 'Romanian'], ['UTF-8', 'Unicode'],
    ['UTF-7', 'Unicode'], ['UTF-16', 'Unicode'], ['UTF-16BE', 'Unicode'], ['UTF-16LE', 'Unicode'],
    ['UTF-32', 'Unicode'], ['UCS-2', 'Unicode'], ['UCS-4', 'Unicode'], ['ARMSCII-8', 'Armenian'],
    ['BIG5', 'Chinese Traditional'], ['BIG5-HKSCS', 'Chinese Traditional'], ['CP866', 'Cyrillic/Russian'],
    ['EUC-JP', 'Japanese'], ['EUC-JP-MS', 'Japanese'], ['CP932', 'Japanese'], ['EUC-KR', 'Korean'],
    ['EUC-TW', 'Chinese Traditional'], ['GB18030', 'Chinese Simplified'], ['GB2312', 'Chinese Simplified'],
    ['GBK', 'Chinese Simplified'], ['GEORGIAN-ACADEMY', 'Georgian'], ['IBM850', 'Western'],
    ['IBM852', 'Central European'], ['IBM855', 'Cyrillic'], ['IBM857', 'Turkish'], ['IBM862', 'Hebrew'],
    ['IBM864', 'Arabic'], ['ISO-2022-JP', 'Japanese'], ['ISO-2022-KR', 'Korean'], ['ISO-IR-111', 'Cyrillic'],
    ['JOHAB', 'Korean'], ['KOI8-R', 'Cyrillic'], ['KOI8-U', 'Cyrillic/Ukrainian'], ['SHIFT-JIS', 'Japanese'],
    ['TCVN', 'Vietnamese'], ['TIS-620', 'Thai'], ['UHC', 'Korean'], ['VISCII', 'Vietnamese'],
    ['WINDOWS-1250', 'Central European'], ['WINDOWS-1251', 'Cyrillic'], ['WINDOWS-1252', 'Western'],
    ['WINDOWS-1253', 'Greek'], ['WINDOWS-1254', 'Turkish'], ['WINDOWS-1255', 'Hebrew'], ['WINDOWS-1256', 'Arabic'],
    ['WINDOWS-1257', 'Baltic'], ['WINDOWS-1258', 'Vietnamese'],
  ] as const
).map(([id, name], i) => ({ id, label: i ? `${name} (${id})` : name }));

/** gtk_line_ending_get_labels */
export const LINE_ENDINGS = [
  { id: 'as-is', label: 'Unchanged' },
  { id: 'unix', label: 'Unix/Linux' },
  { id: 'windows', label: 'Windows' },
  { id: 'mac', label: 'Mac OS Classic' },
];

/** gtk_file_dialog_open_text_file / save_text_file add these, set to "automatic" and "as-is". */
export const encodingChoice = (): Choice => ({ id: 'encoding', label: 'Encoding', options: ENCODINGS, selected: 'automatic' });
export const lineEndingChoice = (): Choice => ({ id: 'line_ending', label: 'Line Ending', options: LINE_ENDINGS, selected: 'as-is' });
