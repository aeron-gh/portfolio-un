// Which top-bar menu is open; only one at a time, as in GNOME's panel. The menus read it.
export type PanelMenu = 'quick-settings' | 'date-menu' | 'accessibility' | 'keyboard' | 'login-access';

/** byKey: opened with its shortcut. */
export const panel: { open: PanelMenu | null; byKey: boolean } = $state({ open: null, byKey: false });

/** What was switched on at the login screen. It has a user of its own, so these are not the visitor's settings. */
export const greeter: Record<string, boolean> = $state({});

let before: Element | null = null; // it had the focus, and gets it back

export function togglePanel(menu: PanelMenu, byKey = false): void {
  if (panel.open === menu) return closePanel();
  if (!panel.open) before = document.activeElement;
  Object.assign(panel, { open: menu, byKey });
}

/** popupMenu.js: once a menu is open, the pointer opens the next one by going over its button. */
export function hoverPanel(menu: PanelMenu, e: PointerEvent): void {
  if (panel.open && panel.open !== 'login-access' && e.pointerType === 'mouse') Object.assign(panel, { open: menu, byKey: false });
}

export function closePanel(): void {
  if (panel.open && before?.isConnected) (before as HTMLElement).focus();
  panel.open = before = null;
}
