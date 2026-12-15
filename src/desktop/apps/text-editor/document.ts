// A Text Editor document and how it is named (GNOME Text Editor 50: editor-document.c, editor-page.c, editor-window.c).
import { basename, dirname, HOME } from '../../fs/vfs';

export type Doc = {
  id: string;
  /** null for a draft that has never been saved. */
  path: string | null;
  text: string;
  /** The text as last saved or loaded. */
  saved: string;
  readonly: boolean;
  /** GtkSourceFile newline-type: how the file's lines end, kept for when it is written. */
  newline: Newline;
};
export type Newline = '\n' | '\r\n' | '\r';

/** gtk_source_buffer_output_stream_detect_newline_type: how the first line ends, else \n. */
export const detectNewline = (raw: string): Newline => (/\r\n|\r|\n/.exec(raw)?.[0] as Newline | undefined) ?? '\n';
/** The text as edited: every line ends in \n, and the file's last line break is not shown (implicit-trailing-newline). */
export const asEdited = (raw: string) => raw.replace(/\r\n?/g, '\n').replace(/\n$/, '');
/** GtkSourceBufferInputStream: each line written with the document's own ending, and one more at the end. */
export const asWritten = (doc: Doc) => `${doc.text}\n`.replaceAll('\n', doc.newline);

const TITLE_MAX_LEN = 100;
const TITLE_LAST_WORD_POS = 20;
const SPACE = /\s/u;
const COMMON_OR_LATIN = /[\p{Script=Common}\p{Script=Latin}]/u;
const ALNUM = /[\p{L}\p{N}]/u;

/** A draft's title is the start of its text: words separated by single spaces, ended by a blank line. */
export function draftTitle(text: string): string | null {
  const chars = [...text];
  let out = '';
  let count = 0;
  for (let i = 0; i < chars.length && count < TITLE_MAX_LEN; i++) {
    const ch = chars[i];
    if (ch === '\n' && out && chars[i + 1] === '\n') break;
    if (SPACE.test(ch) || (COMMON_OR_LATIN.test(ch) && !ALNUM.test(ch))) {
      if (count > TITLE_LAST_WORD_POS) break;
      if (out && !out.endsWith(' ')) {
        count++;
        out += ' ';
      }
    } else {
      count++;
      out += ch;
    }
  }
  return out.trimEnd() || null;
}

/** _editor_path_collapse: the home folder is written as ~. */
export function collapse(path: string): string {
  return path === HOME ? '~' : path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : path;
}

export function titleOf(doc: Doc): string {
  const title = doc.path ? basename(doc.path) : (draftTitle(doc.text) ?? 'New Document');
  return doc.readonly ? `${title} [Read-Only]` : title;
}

export function subtitleOf(doc: Doc): string {
  return doc.path ? collapse(dirname(doc.path)) : 'Draft';
}

export function isModified(doc: Doc): boolean {
  return doc.text !== doc.saved;
}

/** The header bar hides the subtitle of a draft nobody has typed in yet. */
export function subtitleVisible(doc: Doc): boolean {
  return doc.path !== null || isModified(doc);
}

export function windowTitle(doc: Doc): string {
  return `${titleOf(doc)} (${subtitleOf(doc)}) - Text Editor`;
}

/** _editor_document_suggest_filename: the title, with its language's suffix or else .txt. */
export function suggestedName(doc: Doc): string {
  const title = doc.path ? basename(doc.path) : (draftTitle(doc.text) ?? 'New Document');
  const dot = title.lastIndexOf('.');
  // A file keeps its own suffix, as if its language suggested it (no .lang files here).
  const suffix = doc.path && dot > 0 ? title.slice(dot) : '.txt';
  return dot >= 0 && title.slice(dot) === suffix ? title : `${title}${suffix}`;
}

/** editor-newline-model.c: the Line Feed row's names. */
export const NEWLINE_NAMES: Record<Newline, string> = { '\n': 'Unix/Linux (LF)', '\r\n': 'Windows (CR+LF)', '\r': 'Mac OS Classic (CR)' };

/** indentWidth -1 means "the tab width", as in GtkSourceView. */
export type Indent = { auto: boolean; spaces: boolean; tabWidth: number; indentWidth: number };
/** editor-page-defaults.c for the one language we pick (Markdown), else the gsettings defaults: tabs, 8 wide. */
export const indentDefaults = (markdown: boolean): Indent => ({ auto: true, spaces: markdown, tabWidth: markdown ? 4 : 8, indentWidth: -1 });

/** editor-document-statistics.c: Pango marks a word start at each run of letters and digits; spaces include line ends. */
export function statistics(text: string) {
  const chars = [...text].length;
  const spaces = text.match(/\s/gu)?.length ?? 0;
  return { lines: text.split('\n').length, words: text.match(/[\p{L}\p{N}\p{M}]+/gu)?.length ?? 0, printable: chars - spaces, chars };
}
