// desktopGrid.js (Desktop Icons NG) at Ubuntu's 'standard' size, filled from the bottom-right corner.
const WANT = { w: 120, h: 106 }; // enums.js ICON_WIDTH and ICON_HEIGHT
export const SPACING = 2; // elementSpacing, around each icon
/** col 0 = rightmost column, row 0 = bottom row. */
export type Cell = { col: number; row: number };

const key = (c: Cell) => `${c.col},${c.row}`;

/** As many slots as fit, then the area shared out evenly: cw × ch per cell. */
export function gridSize(w: number, h: number): { cols: number; rows: number; cw: number; ch: number } {
  const cols = Math.max(1, Math.floor(w / (WANT.w + 4 * SPACING)));
  const rows = Math.max(1, Math.floor(h / (WANT.h + 4 * SPACING)));
  return { cols, rows, cw: Math.floor(w / cols), ch: Math.floor(h / rows) };
}

function firstFree(used: Set<string>, cols: number, rows: number): Cell | null {
  for (let col = 0; col < cols; col++) for (let row = 0; row < rows; row++) if (!used.has(`${col},${row}`)) return { col, row };
  return null;
}

/** Saved cells first (if on the grid and not taken), then everything else in fill order. */
export function layout(paths: string[], saved: Record<string, Cell>, cols: number, rows: number): Record<string, Cell> {
  const used = new Set<string>();
  const out: Record<string, Cell> = {};
  for (const p of paths) {
    const c = saved[p];
    if (c && c.col < cols && c.row < rows && c.col >= 0 && c.row >= 0 && !used.has(key(c))) {
      out[p] = c;
      used.add(key(c));
    }
  }
  for (const p of paths) {
    if (out[p]) continue;
    const c = firstFree(used, cols, rows);
    if (!c) break;
    out[p] = c;
    used.add(key(c));
  }
  return out;
}

/** DING counts from the top-left and floors each cell's start. */
export function cellToXY(c: Cell, w: number, h: number): { x: number; y: number } {
  const { cols, rows } = gridSize(w, h);
  return { x: Math.floor((w * (cols - 1 - c.col)) / cols) + SPACING, y: Math.floor((h * (rows - 1 - c.row)) / rows) + SPACING };
}

export function cellAt(x: number, y: number, w: number, h: number, cols: number, rows: number): Cell {
  const { cw, ch } = gridSize(w, h);
  const col = cols - 1 - Math.floor(x / cw);
  const row = rows - 1 - Math.floor(y / ch);
  return { col: Math.min(cols - 1, Math.max(0, col)), row: Math.min(rows - 1, Math.max(0, row)) };
}

/** The free cell closest to `target` (ring by ring). */
export function nearestFree(target: Cell, used: Set<string>, cols: number, rows: number): Cell {
  for (let r = 0; r < Math.max(cols, rows); r++) {
    for (let dc = -r; dc <= r; dc++) {
      for (let dr = -r; dr <= r; dr++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== r) continue;
        const c = { col: target.col + dc, row: target.row + dr };
        if (c.col < 0 || c.row < 0 || c.col >= cols || c.row >= rows) continue;
        if (!used.has(key(c))) return c;
      }
    }
  }
  return target;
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
