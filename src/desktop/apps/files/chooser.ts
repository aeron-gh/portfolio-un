// File chooser rules from nautilus-file-chooser.c and nautilus-portal.c, with GtkFileDialog's labels.
import { dirname, TRASH } from '../../fs/vfs';
import { isTextMime } from '../open';
import { checkName } from './names';
import { NETWORK, RECENT, STARRED } from './places';

/** NautilusMode, less browsing (and SAVE_FILES, which nothing here asks for). */
export type ChooserMode = 'open-file' | 'open-files' | 'open-folder' | 'open-folders' | 'save-file';
type Picked = { path: string; folder: boolean };

/** nautilus_files_view_constructed: one item at a time when the chooser picks one thing. */
export const singleSelection = (mode: ChooserMode) => mode === 'open-file' || mode === 'open-folder' || mode === 'save-file';

/** The view action new-folder: browsing, saving, or picking folders. */
export const makesFolders = (mode: ChooserMode) => mode === 'save-file' || mode === 'open-folder' || mode === 'open-folders';

/** mode_can_accept_files */
export function acceptsFiles(mode: ChooserMode, picked: Picked[]): boolean {
  if (!picked.length) return false;
  if (mode === 'open-file' || mode === 'save-file') return picked.length === 1 && !picked[0].folder;
  if (mode === 'open-folder') return picked.length === 1 && picked[0].folder;
  return picked.every((p) => p.folder === (mode === 'open-folders'));
}

/** nautilus_scheme_is_internal: places that are no folder on disk (a search is one too). */
const internal = (location: string, searching: boolean) =>
  searching || location === RECENT || location === STARRED || location === NETWORK || location === TRASH || location.startsWith(`${TRASH}/`);

/** get_dialog_initial_location: where Move to… and Copy to… start. Undefined means Home. */
export function destinationStart(location: string, search: 'here' | 'everywhere' | null, first: { path: string; origin?: string }): string | undefined {
  if (search) return search === 'here' ? location : undefined; // a search everywhere has no folder
  if (location === RECENT || location === STARRED) return dirname(first.path);
  if (location === TRASH || location.startsWith(`${TRASH}/`)) return first.origin ? dirname(first.origin) : undefined; // none inside a trashed folder
  return location.startsWith('/') ? location : undefined; // portals take no place without a path
}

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
export const passesFilter = (f: Filter, mime: string) =>
  f.mime === null || mime === f.mime || (f.mime === 'text/plain' && isTextMime(mime)) || (f.mime.endsWith('/*') && mime.startsWith(f.mime.slice(0, -1)));

/** A choice the app adds (GtkFileChooser choices): its options, and which is picked. */
export type Choice = { id: string; label: string; options: { id: string; label: string }[]; selected: string };
