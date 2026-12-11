// Papers 50.2's page layout and sizing (pps-view.c) and titles (document_view/io.rs).

/** priv->spacing: around and between the pages. */
export const SPACING = 12;
/** ZOOM_IN_FACTOR */
const STEP = 1.2;
/** Scale 1 is a page at its real size: 96 CSS px to the inch, 72 PDF points. */
export const PX_PER_POINT = 96 / 72;
/** MIN_SCALE, in the same units. */
export const MIN_SCALE = 0.05409;
/** page-cache-size: 200 MiB, which no page may outgrow (pps_view_get_max_scale). */
const CACHE_BYTES = 200 * 1024 * 1024;

export type Sizing = 'automatic' | 'fit-width' | 'fit-page' | 'free';
export type Size = { w: number; h: number };

/** zoom_for_size_*: a single page, 12px clear on each side. */
export function fitScale(mode: Exclude<Sizing, 'free'>, page: Size, view: Size): number {
  const width = (view.w - 2 * SPACING) / (page.w * PX_PER_POINT);
  const whole = Math.min(width, (view.h - 2 * SPACING) / (page.h * PX_PER_POINT));
  if (mode === 'fit-width') return width;
  if (mode === 'fit-page') return whole;
  return page.h < page.w ? whole : width; // automatic: a landscape page fits whole
}

/** pps_view_get_max_scale */
export function maxScale(page: Size): number {
  const w = page.w * PX_PER_POINT;
  const h = page.h * PX_PER_POINT;
  return Math.min(Math.sqrt(CACHE_BYTES / (4 * w * h)), 32767 / h, 32767 / w);
}

export const zoomIn = (scale: number, max: number) => Math.min(scale * STEP, max);
export const zoomOut = (scale: number) => Math.max(scale / STEP, MIN_SCALE);

/** Where each page starts in the continuous column: 12px above the first and between the others. */
export function pageTops(heights: number[]): number[] {
  let y = SPACING;
  return heights.map((h) => {
    const top = y;
    y += h + SPACING;
    return top;
  });
}

/** The page that shows the most; past the end, the last one that started. */
export function currentPage(tops: number[], heights: number[], scrollTop: number, viewH: number): number {
  let best = -1;
  let most = 0;
  tops.forEach((top, i) => {
    const shown = Math.min(top + heights[i], scrollTop + viewH) - Math.max(top, scrollTop);
    if (shown > most) [best, most] = [i, shown];
  });
  if (best >= 0) return best;
  return Math.max(0, tops.findLastIndex((top) => top <= scrollTop));
}

const BAD_EXTENSIONS = ['.doc', '.dvi', '.indd', '.rtf'];
const BAD_PREFIXES = ['Microsoft Word - ', 'Microsoft PowerPoint - '];

/** doc_title: the PDF's own title, without what Word or PowerPoint left on it. */
export function docTitle(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  let title = raw;
  for (const ext of BAD_EXTENSIONS) while (title.endsWith(ext)) title = title.slice(0, -ext.length);
  for (const prefix of BAD_PREFIXES) while (title.startsWith(prefix)) title = title.slice(prefix.length);
  return title;
}

/** update_title: the document's title over its file name, or the file name alone. */
export function titles(title: string | null, fileName: string): { window: string; title: string; subtitle: string } {
  if (!title) return { window: fileName, title: fileName, subtitle: '' };
  return { window: `${title} – ${fileName}`.replaceAll('\n', ' '), title, subtitle: fileName };
}
