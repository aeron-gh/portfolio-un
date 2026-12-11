// The Encoding and Line Ending choices (gtktextencoding.c), and Text Editor's Open filters.
import type { Choice, Filter } from './files/chooser';
import type { Newline } from './text-editor/document';

/** editor-window-actions.c, less application/x-zerosize: a GIO type this file system never gives. */
export const TEXT_FILTERS: Filter[] = [
  { name: 'All Files', mime: null },
  { name: 'Text Files', mime: 'text/plain' },
];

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
export const LINE_ENDINGS: { id: string; label: string; chars: Newline | '' }[] = [
  { id: 'as-is', label: 'Unchanged', chars: '' },
  { id: 'unix', label: 'Unix/Linux', chars: '\n' },
  { id: 'windows', label: 'Windows', chars: '\r\n' },
  { id: 'mac', label: 'Mac OS Classic', chars: '\r' },
];
/** gtk_line_ending_from_name: the characters, or "" to keep the document's own. */
export const lineEndingFrom = (name: string) => LINE_ENDINGS.find((l) => l.id === name)?.chars ?? '';

/** gtk_file_dialog_open_text_file / save_text_file add these, set to "automatic" and "as-is". */
export const encodingChoice = (): Choice => ({ id: 'encoding', label: 'Encoding', options: ENCODINGS, selected: 'automatic' });
export const lineEndingChoice = (): Choice => ({ id: 'line_ending', label: 'Line Ending', options: LINE_ENDINGS, selected: 'as-is' });
