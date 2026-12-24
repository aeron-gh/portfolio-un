// The open Text Editor windows and their documents. Shared by every window, so a file opened from anywhere
// (the desktop, later Files and search) lands in the right place: its own tab if it is already open.
import { fs } from '../../fs/fs.svelte';
import { FsError } from '../../fs/vfs';
import { focus, launch, wm } from '../../wm/wm.svelte';
import { asEdited, asWritten, detectNewline, type Doc } from './document';
import { prefs as system } from '../../system/prefs.svelte';
import { safeStorage } from '../../system/settings';
import { forget, parseRecents, touch, type Recent } from './recents';

// org.gnome.TextEditor style-variant: the app's own light or dark style, or the desktop's.
export type StyleVariant = 'follow' | 'light' | 'dark';
const PREFS_KEY = 'ubuntu.text-editor.v1';
const store = safeStorage();

// last-save-directory: where a draft's Save As starts.
type Prefs = { style: StyleVariant; recents: Recent[]; lastSaveDir: string };

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(store?.getItem(PREFS_KEY) ?? 'null') as { style?: unknown; recents?: unknown; lastSaveDir?: unknown } | null;
    const style = raw?.style;
    const lastSaveDir = typeof raw?.lastSaveDir === 'string' ? raw.lastSaveDir : '';
    return { style: style === 'light' || style === 'dark' ? style : 'follow', recents: parseRecents(raw?.recents), lastSaveDir };
  } catch {
    return { style: 'follow', recents: [], lastSaveDir: '' };
  }
}

export const prefs: Prefs = $state(loadPrefs());

function savePrefs(): void {
  try {
    store?.setItem(PREFS_KEY, JSON.stringify($state.snapshot(prefs)));
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
}

export function setStyle(style: StyleVariant): void {
  prefs.style = style;
  savePrefs();
}

/** editor-sidebar-model.c: a file whose page closes goes to the top of the recent documents. */
export function remember(paths: string[]): void {
  if (!paths.length) return;
  // editor_session_update_recent_worker: with File History off, the next save drops them all.
  if (!system.fileHistory) prefs.recents = [];
  else for (const path of paths) prefs.recents = touch(prefs.recents, path, Date.now());
  savePrefs();
}

/** editor_page_save_as_cb notes the folder before it saves. */
export function setLastSaveDir(dir: string): void {
  prefs.lastSaveDir = dir;
  savePrefs();
}

/** The Open popover's Remove button. */
export function forgetRecent(path: string): void {
  prefs.recents = forget(prefs.recents, path);
  savePrefs();
}

export type Editor = { docs: Doc[]; active: string };

/** One entry per Text Editor window, by window id. */
export const editors: Record<string, Editor> = $state({});

let seq = 0;

export function draft(): Doc {
  return { id: `d${++seq}`, path: null, text: '', saved: '', readonly: false, newline: '\n' };
}

export function load(path: string): Doc {
  const raw = fs().read(path);
  const text = asEdited(raw);
  return { id: `d${++seq}`, path, text, saved: text, readonly: !!fs().stat(path)?.readonly, newline: detectNewline(raw) };
}

/** A new window's documents: a document moved from another window, the file it was opened for, or an empty draft. */
export function attach(winId: string, args?: { path?: string; doc?: Doc }): Editor {
  if (!editors[winId]) {
    const doc = args?.doc ?? (args?.path ? load(args.path) : draft());
    editors[winId] = { docs: [doc], active: doc.id };
  }
  return editors[winId];
}

/** The window closed: its files become recent documents. */
export function detach(winId: string): void {
  remember((editors[winId]?.docs ?? []).flatMap((d) => (d.path ? [d.path] : [])));
  delete editors[winId];
}

/** New Tab and "New Empty File": a fresh draft, at the end, in front. */
export function addDraft(editor: Editor): Doc {
  const doc = draft();
  editor.docs.push(doc);
  editor.active = doc.id;
  return doc;
}

/** Take a tab away; the one after it (or else before it) comes to the front, as AdwTabView does. */
export function removeDoc(editor: Editor, id: string): void {
  const i = editor.docs.findIndex((d) => d.id === id);
  if (i < 0) return;
  editor.docs.splice(i, 1);
  if (editor.active === id) editor.active = editor.docs[Math.min(i, editor.docs.length - 1)]?.id ?? '';
}

const STRERROR: Partial<Record<string, string>> = { EACCES: 'Permission denied', ENOENT: 'No such file or directory', ENOTDIR: 'Not a directory' };

/** _g_local_file_output_stream_replace: why a file could not be written, in GIO's words. */
function whyNot(e: unknown, path: string): string {
  if (!(e instanceof FsError)) throw e;
  return e.code === 'EISDIR' ? 'Target file is a directory' : `Error opening file “${path}”: ${STRERROR[e.code] ?? e.code}`;
}

/** GtkSourceFileSaver: write `doc` to `path`, replacing any file there. Null, or why it failed. */
export function saveTo(doc: Doc, path: string, newline = doc.newline): string | null {
  try {
    fs().write(path, asWritten({ ...doc, newline }));
  } catch (e) {
    return whyNot(e, path);
  }
  Object.assign(doc, { path, saved: doc.text, readonly: false, newline });
  return null;
}

/** Open a file: its tab if it is open somewhere, else a new tab in `winId` (or the Text Editor window used last), else
 *  a new window. */
export async function openDocument(path: string, winId?: string): Promise<void> {
  for (const [winId, editor] of Object.entries(editors)) {
    const open = editor.docs.find((d) => d.path === path);
    if (open) {
      editor.active = open.id;
      focus(winId);
      return;
    }
  }
  const win = (winId && wm.wins.find((w) => w.id === winId)) || wm.wins.filter((w) => editors[w.id]).sort((a, b) => b.z - a.z)[0];
  if (!win) {
    await launch('text-editor', { path });
    return;
  }
  const editor = editors[win.id];
  const doc = load(path);
  const current = editor.docs.find((d) => d.id === editor.active);
  // A draft nobody has typed in makes way for the file, as the real app's discardable pages do.
  if (current && !current.path && !current.text) editor.docs.splice(editor.docs.indexOf(current), 1, doc);
  else editor.docs.push(doc);
  editor.active = doc.id;
  focus(win.id);
}
