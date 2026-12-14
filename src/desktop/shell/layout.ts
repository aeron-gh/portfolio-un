// Ubuntu 26.04 shell geometry. Top bar: 2.2em at 11pt. Dock: 66px of items + a 1px edge (measured on GNOME Shell 50.1).
export const TOP_BAR = 32;
export const DOCK_W = 67;

export type Rect = { x: number; y: number; w: number; h: number };

/** Where windows and desktop icons may go: right of the dock, below the top bar. */
export function workArea(width: number, height: number): Rect {
  return { x: DOCK_W, y: TOP_BAR, w: Math.max(0, width - DOCK_W), h: Math.max(0, height - TOP_BAR) };
}
