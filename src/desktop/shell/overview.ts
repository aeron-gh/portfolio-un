// Overview geometry (overviewControls.js with ubuntu-dock's changes), and GNOME's window-picker rules.
import type { Rect } from './layout';

/** The search entry with its margins. */
export const SEARCH_H = 54;
/** ubuntu-dock leaves this free above and below each workspace. */
const PAD_Y = 12;
/** The room of GNOME's own dash, which ubuntu-dock hides. */
const DASH_H = 48;
/** workspacesView.js WORKSPACE_MIN_SPACING */
const MIN_GAP = 24;
/** workspaceThumbnail.js MAX_THUMBNAIL_SCALE, with the strip's 6px of padding inside it. */
const THUMBS_RATIO = 0.05;
const THUMBS_PAD = 6;
/** workspace.js: WINDOW_PREVIEW_MAXIMUM_SCALE. */
export const PREVIEW_MAX = 0.95;
const PAD = 24;

export type Slot = { x: number; y: number; scale: number };

/** overviewControls.js VERTICAL_SPACING_RATIO */
export const spacing = (area: Rect) => Math.round(area.h * 0.02);

/** Thumbnails show above NUM_WORKSPACES_THRESHOLD (2), or with any second one when their number is fixed. */
export function showThumbnails(workspaces: number, fixed = false): boolean {
  return workspaces > (fixed ? 1 : 2);
}

/** One small workspace of the strip: its size, and where the strip starts in the area. */
export function thumbRect(area: Rect, work = area): { top: number; w: number; h: number; scale: number } {
  const h = Math.floor(area.h * THUMBS_RATIO) - 2 * THUMBS_PAD;
  const scale = Math.max(0, h / work.h);
  return { top: SEARCH_H + Math.round(spacing(area) * 0.6) + THUMBS_PAD, w: Math.round(work.w * scale), h, scale };
}

/** The active workspace: the work area scaled to fit between the search entry (and thumbnails) and the bottom. */
export function cardRect(area: Rect, thumbs: boolean, work = area): Rect {
  const gap = spacing(area);
  const top = Math.floor(area.y + SEARCH_H + Math.round(gap * 0.6) + (thumbs ? area.h * THUMBS_RATIO + Math.round(gap * 0.4) : 0) + PAD_Y);
  const availH = Math.max(0, area.y + area.h - DASH_H - gap - top);
  const scale = Math.max(0, Math.min(availH / work.h, (area.w - 96) / work.w));
  const w = Math.ceil(work.w * scale);
  const h = Math.round(work.h * scale);
  return { x: Math.floor(area.x + (area.w - w) / 2), y: top + Math.round((availH - h) / 2), w, h };
}

/** Between two cards: the free 12px round a workspace widen it in the shape of the work area. */
export const cardGap = (work: Rect) => Math.round(MIN_GAP + (2 * PAD_Y * work.w) / work.h);

/** Windows laid out in rows inside the card, in their on-screen order, each no larger than its workspace-scaled size. */
export function pickerSlots(wins: { id: string; rect: Rect }[], card: Rect, area: Rect): Record<string, Slot> {
  const out: Record<string, Slot> = {};
  const n = wins.length;
  if (!n) return out;
  const rows = Math.ceil(Math.sqrt(n));
  const cols = Math.ceil(n / rows);
  const inner = { x: card.x + PAD, y: card.y + PAD, w: card.w - 2 * PAD, h: card.h - 2 * PAD };
  const cellW = inner.w / cols;
  const cellH = inner.h / rows;
  const cap = (card.w / area.w) * PREVIEW_MAX;
  const order = [...wins].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
  order.forEach((w, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const inRow = Math.min(cols, n - r * cols);
    const scale = Math.min((cellW - PAD) / w.rect.w, (cellH - PAD) / w.rect.h, cap);
    const sw = w.rect.w * scale;
    const sh = w.rect.h * scale;
    const rowShift = ((cols - inRow) * cellW) / 2;
    out[w.id] = {
      x: Math.round(inner.x + rowShift + c * cellW + (cellW - sw) / 2),
      y: Math.round(inner.y + r * cellH + (cellH - sh) / 2),
      scale,
    };
  });
  return out;
}
