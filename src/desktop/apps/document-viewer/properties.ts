// The Document tab of Properties: properties_general.rs over pps-poppler.c's document info.
import type { Size } from './view';

export type Group = { title: string; rows: { title: string; value: string }[] };
export type Info = {
  Title?: string; Subject?: string; Author?: string; Keywords?: string; Producer?: string; Creator?: string;
  PDFFormatVersion?: string; IsLinearized?: boolean;
};

// gtk_paper_size_get_paper_sizes, in its order, as mm. ponytail: the common ones, not GTK's whole list.
const PAPERS: [string, number, number][] = [
  ['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['A6', 105, 148], ['B4', 250, 353], ['B5', 176, 250],
  ['B5 (JIS)', 182, 257], ['Executive', 184.15, 266.7], ['Tabloid', 279.4, 431.8], ['US Legal', 215.9, 355.6],
  ['US Letter', 215.9, 279.4],
];
const tolerance = (mm: number) => (mm < 150 ? 1.5 : mm <= 600 ? 2 : 3); // get_tolerance

/** pps_document_info_regular_paper_size, in a US English session's inches; the last size that fits wins. */
export function paperSize(page: Size): string {
  const [w, h] = [(page.w / 72) * 25.4, (page.h / 72) * 25.4];
  const exact = `${(page.w / 72).toFixed(2)} × ${(page.h / 72).toFixed(2)} inch`;
  let name = exact;
  for (const [paper, pw, ph] of PAPERS) {
    if (Math.abs(h - ph) <= tolerance(ph) && Math.abs(w - pw) <= tolerance(pw)) name = `${paper}, Portrait (${exact})`;
    else if (Math.abs(w - ph) <= tolerance(ph) && Math.abs(h - pw) <= tolerance(pw)) name = `${paper}, Landscape (${exact})`;
  }
  return name;
}

/** g_date_time_format's %c in en_US: "%a %d %b %Y %r %Z". */
export function dateTime(d: Date, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: zone, ...o }).formatToParts(d);
  const p = Object.fromEntries(
    part({ weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZoneName: 'short' })
      .map((x) => [x.type, x.value]),
  );
  return `${p.weekday} ${p.day} ${p.month} ${p.year} ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod} ${p.timeZoneName}`;
}

/** Content, Date & Time and Format, each only if it has a field. A field set but empty reads None. */
export function groups(info: Info, pages: number, first: Size, js: boolean, created: Date | null, modified: Date | null): Group[] {
  const field = (title: string, value: string | undefined) => (value === undefined ? [] : [{ title, value: value || 'None' }]);
  const all: Group[] = [
    {
      title: 'Content',
      rows: [
        ...field('Title', info.Title), ...field('Subject', info.Subject), ...field('Author', info.Author),
        ...field('Keywords', info.Keywords), ...field('Producer', info.Producer), ...field('Creator', info.Creator),
      ],
    },
    { title: 'Date & Time', rows: [...field('Created', created ? dateTime(created) : undefined), ...field('Modified', modified ? dateTime(modified) : undefined)] },
    {
      title: 'Format',
      rows: [
        ...field('Format', info.PDFFormatVersion && `PDF-${info.PDFFormatVersion}`),
        { title: 'Number of Pages', value: String(pages) },
        { title: 'Optimized', value: info.IsLinearized ? 'Yes' : 'No' },
        { title: 'Security', value: 'No' }, // pdf_document_has_document_security is always FALSE
        { title: 'Paper Size', value: paperSize(first) },
        { title: 'Contains Javascript', value: js ? 'Yes' : 'No' },
      ],
    },
  ];
  return all.filter((g) => g.rows.length);
}
