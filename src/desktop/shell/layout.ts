// Ubuntu 26.04 shell geometry, measured on GNOME Shell 50.1.
export const TOP_BAR = 32; // 2.2em at 11pt

export type Rect = { x: number; y: number; w: number; h: number };
export type DockPlace = { dockSide: string; dockSize: number; dockPanel: boolean; dockAutohide: boolean };

/** The dock across: its icons, 9px on both sides, and a 1px edge (or gaps of 4px and 1px, when it is a box). */
export const dockWidth = (p: DockPlace): number => p.dockSize + (p.dockPanel ? 19 : 23);

/** Where windows may go: below the top bar, and beside a dock that does not hide. */
export function workArea(width: number, height: number, p: DockPlace): Rect {
  const d = p.dockAutohide ? 0 : dockWidth(p);
  const below = p.dockSide === 'bottom' ? d : 0;
  return { x: p.dockSide === 'left' ? d : 0, y: TOP_BAR, w: Math.max(0, width - d + below), h: Math.max(0, height - TOP_BAR - below) };
}
