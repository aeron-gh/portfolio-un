// desktopGrid.js (Desktop Icons NG). Ubuntu starts with the 'standard' size, filled from the bottom-right corner.
/** enums.js ICON_WIDTH, ICON_HEIGHT and ICON_SIZE. */
const SIZES: Record<string, { w: number; h: number; icon: number }> = {
  tiny: { w: 70, h: 80, icon: 36 },
  small: { w: 90, h: 90, icon: 48 },
  standard: { w: 120, h: 106, icon: 64 },
  large: { w: 130, h: 138, icon: 96 },
};
export const sizeOf = (name: string) => SIZES[name] ?? SIZES.standard;
export const SPACING = 2; // elementSpacing, around each icon
/** col 0 = rightmost column, row 0 = bottom row. A saved cell knows the icon size of its grid ('standard' when it says nothing). */
export type Cell = { col: number; row: number; at?: string };

const key = (c: Cell) => `${c.col},${c.row}`;

/** As many slots as fit, then the area shared out evenly: cw × ch per cell. */
export function gridSize(w: number, h: number, size = 'standard'): { cols: number; rows: number; cw: number; ch: number } {
  const want = sizeOf(size);
  const cols = Math.max(1, Math.floor(w / (want.w + 4 * SPACING)));
  const rows = Math.max(1, Math.floor(h / (want.h + 4 * SPACING)));
  return { cols, rows, cw: Math.floor(w / cols), ch: Math.floor(h / rows) };
}

/** Column by column, away from the start corner. */
function firstFree(used: Set<string>, cols: number, rows: number, corner: string): Cell | null {
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const c = { col: corner.endsWith('left') ? cols - 1 - i : i, row: corner.startsWith('top') ? rows - 1 - j : j };
      if (!used.has(key(c))) return c;
    }
  }
  return null;
}

/** Saved cells first (or the nearest free one, when two want the same), then everything else in fill order. */
export function layout(paths: string[], saved: Record<string, Cell>, cols: number, rows: number, corner = 'bottom-right'): Record<string, Cell> {
  const used = new Set<string>();
  const out: Record<string, Cell> = {};
  for (const p of paths) {
    const c = saved[p];
    if (c && c.col < cols && c.row < rows && c.col >= 0 && c.row >= 0 && used.size < cols * rows) {
      out[p] = used.has(key(c)) ? nearestFree(c, used, cols, rows) : c;
      used.add(key(out[p]));
    }
  }
  for (const p of paths) {
    if (out[p]) continue;
    const c = firstFree(used, cols, rows, corner);
    if (!c) break;
    out[p] = c;
    used.add(key(c));
  }
  return out;
}

/** DING counts from the top-left and floors each cell's start. */
export function cellToXY(c: Cell, w: number, h: number, size?: string): { x: number; y: number } {
  const { cols, rows } = gridSize(w, h, size);
  return { x: Math.floor((w * (cols - 1 - c.col)) / cols) + SPACING, y: Math.floor((h * (rows - 1 - c.row)) / rows) + SPACING };
}

export function cellAt(x: number, y: number, w: number, h: number, size?: string): Cell {
  const { cols, rows, cw, ch } = gridSize(w, h, size);
  const col = cols - 1 - Math.floor(x / cw);
  const row = rows - 1 - Math.floor(y / ch);
  return { col: Math.min(cols - 1, Math.max(0, col)), row: Math.min(rows - 1, Math.max(0, row)) };
}

/** DING saves an icon's pixel once. In the grid of another icon size, it goes to the cell which holds that pixel. */
export function cellIn(c: Cell, w: number, h: number, size: string): Cell {
  const at = c.at ?? 'standard';
  if (at === size) return { col: c.col, row: c.row };
  const { x, y } = cellToXY(c, w, h, at);
  return cellAt(x, y, w, h, size);
}

/** _getEmptyPlaceClosestTo: a cell is a bit wider than high, so the one above or below is nearer than the one beside. */
export function nearestFree(target: Cell, used: Set<string>, cols: number, rows: number): Cell {
  let best = target;
  let least = Number.POSITIVE_INFINITY;
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const far = Math.hypot((col - target.col) * 1.1, row - target.row);
      if (far < least && !used.has(key({ col, row }))) [best, least] = [{ col, row }, far];
    }
  }
  return best;
}

const STEP = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as const;

/** Desktop Icons NG arrow keys: the nearest icon in that direction, preferring the same row or column. */
export function neighbor(cells: Record<string, Cell>, from: string, key: keyof typeof STEP): string | null {
  const start = cells[from];
  if (!start) return null;
  const [dc, dr] = STEP[key];
  let best: string | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const [path, c] of Object.entries(cells)) {
    const ahead = (c.col - start.col) * dc + (c.row - start.row) * dr;
    if (ahead <= 0) continue;
    const aside = Math.abs(dc ? c.row - start.row : c.col - start.col);
    const score = ahead * 10 + aside;
    if (score < bestScore) {
      bestScore = score;
      best = path;
    }
  }
  return best;
}
