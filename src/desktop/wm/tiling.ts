// Where a dragged window snaps (Ubuntu's Tiling Assistant defaults).
import type { Rect } from '../shell/layout';
import { tileRect, type Tile } from './windows';

export type Snap = Tile | 'maximize' | null;

/** How close (px) the pointer must be to a work-area edge. */
export const EDGE = 15;
/** Holding at the top edge this long switches the preview from maximise to the top half. */
export const TOP_HOLD_MS = 600;

/** px/py: the pointer. frame: the dragged window (always grabbed by its header bar). */
export function snapFor(px: number, py: number, frame: Rect, area: Rect): Snap {
  const top = py <= area.y + EDGE;
  const bottom = py >= area.y + area.h - EDGE;
  const left = px <= area.x + EDGE;
  const right = px >= area.x + area.w - EDGE;
  const atTop = frame.y === area.y;
  const atBottom = frame.y >= area.y + area.h - 75;
  if (left && (top || atTop)) return 'tl';
  if (right && (top || atTop)) return 'tr';
  if (left && (bottom || atBottom)) return 'bl';
  if (right && (bottom || atBottom)) return 'br';
  if (top) return 'maximize';
  if (bottom) return 'bottom';
  if (left) return 'left';
  if (right) return 'right';
  return null;
}

/** Without the tiling extension, Mutter's own rules (update_move_maybe_tile): halves at the sides, full size at the top. */
export function edgeSnap(px: number, py: number, _frame: Rect, area: Rect): Snap {
  const near = 48; // 6 × the 8px drag threshold
  if (px < area.x + near) return 'left';
  if (px >= area.x + area.w - near) return 'right';
  return py <= area.y ? 'maximize' : null;
}

export function snapRect(snap: Snap, area: Rect): Rect | null {
  if (!snap) return null;
  return snap === 'maximize' ? { ...area } : tileRect(area, snap);
}
