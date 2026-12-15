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

/** zoom_for_size_*: 12px clear round the page, or round two side by side and between them. */
export function fitScale(mode: Exclude<Sizing, 'free'>, page: Size, view: Size, dual = false): number {
  const across = dual ? 2 * page.w : page.w;
  const width = (view.w - (dual ? 3 : 2) * SPACING) / (across * PX_PER_POINT);
  const whole = Math.min(width, (view.h - 2 * SPACING) / (page.h * PX_PER_POINT));
  if (mode === 'fit-width') return width;
  if (mode === 'fit-page') return whole;
  return page.h < across ? whole : width; // automatic: whatever is wider than tall fits whole
}

/** A page turned by the document's rotation: a quarter turn swaps its sides. */
export const turned = (page: Size, rotation: number): Size => (rotation % 180 ? { w: page.h, h: page.w } : page);

/** pps_view_get_max_scale */
export function maxScale(page: Size): number {
  const w = page.w * PX_PER_POINT;
  const h = page.h * PX_PER_POINT;
  return Math.min(Math.sqrt(CACHE_BYTES / (4 * w * h)), 32767 / h, 32767 / w);
}

/** pps_view_update_adjustment_value, SCROLL_TO_CENTER: the spot at `centre` of the view stays there. */
export function recentre(value: number, upper: number, size: number, next: number, centre = size / 2): number {
  const at = upper ? next * ((value + centre) / upper) - centre : 0;
  return Math.min(Math.max(at, 0), Math.max(0, next - size));
}

export const zoomIn = (scale: number, max: number) => Math.min(scale * STEP, max);
export const zoomOut = (scale: number) => Math.max(scale / STEP, MIN_SCALE);

export type Layout = { continuous: boolean; dual: boolean; oddLeft: boolean; rtl: boolean };
export type Box = { x: number; y: number; w: number; h: number };

/** The page sharing a row with `page` in dual mode (get_dual_page_other_page); -1 or past the end: none. */
const other = (page: number, oddLeft: boolean) => (page % 2 === (oddLeft ? 0 : 1) ? page + 1 : page - 1);
/** In the left column (pps_view_get_page_extents's "right_page", aligned to the column's right edge). */
const onLeft = (page: number, L: Layout) => (page % 2 === (L.oddLeft ? 0 : 1)) !== L.rtl;

/**
 * pps_view_get_page_extents: each page's box in the scrolled area, and that area's size.
 * Not continuous: only the current page, or its pair, has a box.
 */
export function place(sizes: Size[], L: Layout, view: Size, current: number): { boxes: (Box | null)[]; w: number; h: number } {
  const dual = L.dual && sizes.length > 1;
  const maxW = Math.max(...sizes.map((s) => s.w));
  const free = (need: number, have: number) => Math.max(0, have - need) / 2;
  const inRow = (i: number, top: number, rowH: number, colW: number, extraX: number): Box => {
    const { w, h } = sizes[i];
    const left = onLeft(i, L);
    const x = SPACING + extraX + (left ? colW - w : colW + SPACING);
    return { x, y: top + (rowH - h) / 2, w, h };
  };
  if (!L.continuous) {
    const pair = dual ? [current, other(current, L.oddLeft)].filter((i) => i >= 0 && i < sizes.length) : [current];
    const colW = Math.max(...pair.map((i) => sizes[i].w));
    const rowH = Math.max(...pair.map((i) => sizes[i].h));
    const boxes: (Box | null)[] = sizes.map(() => null);
    for (const i of pair) {
      const { w, h } = sizes[i];
      boxes[i] = dual
        ? { ...inRow(i, SPACING, rowH, colW, free(colW * 2 + SPACING * 3, view.w)), y: SPACING + (rowH - h) / 2 + free(h + SPACING * 2, view.h) }
        : { x: SPACING + free(w + SPACING * 2, view.w), y: SPACING + free(h + SPACING * 2, view.h), w, h };
    }
    const need = dual ? colW * 2 + SPACING * 3 : sizes[current].w + SPACING * 2;
    return { boxes, w: Math.max(view.w, need), h: Math.max(view.h, rowH + SPACING * 2) };
  }
  const boxes: Box[] = [];
  let y = SPACING;
  if (!dual) {
    for (const { w, h } of sizes) {
      boxes.push({ x: SPACING + free(w + SPACING * 2, view.w), y, w, h });
      y += h + SPACING;
    }
    return { boxes, w: Math.max(view.w, maxW + SPACING * 2), h: y };
  }
  const extraX = free(maxW * 2 + SPACING * 3, view.w);
  for (let i = 0; i < sizes.length; ) {
    const mate = other(i, L.oddLeft);
    const row = mate === i + 1 && mate < sizes.length ? [i, mate] : [i];
    const rowH = Math.max(...row.map((j) => sizes[j].h));
    for (const j of row) boxes[j] = inRow(j, y, rowH, maxW, extraX);
    y += rowH + SPACING;
    i += row.length;
  }
  return { boxes, w: Math.max(view.w, maxW * 2 + SPACING * 3), h: y };
}

/** The page that shows the most; past the end, the last one that started. */
export function currentPage(boxes: (Box | null)[], scrollTop: number, viewH: number): number {
  let best = -1;
  let most = 0;
  boxes.forEach((b, i) => {
    if (!b) return;
    const shown = Math.min(b.y + b.h, scrollTop + viewH) - Math.max(b.y, scrollTop);
    if (shown > most) [best, most] = [i, shown];
  });
  if (best >= 0) return best;
  return Math.max(0, boxes.findLastIndex((b) => !!b && b.y <= scrollTop));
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
