// Which top-bar menu is open; only one at a time, as in GNOME's panel. The menus read it.
export type PanelMenu = 'quick-settings' | 'date-menu' | 'accessibility' | 'keyboard';

export const panel: { open: PanelMenu | null } = $state({ open: null });

export function togglePanel(menu: PanelMenu): void {
  panel.open = panel.open === menu ? null : menu;
}

/** popupMenu.js: once a menu is open, the pointer opens the next one by going over its button. */
export function hoverPanel(menu: PanelMenu, e: PointerEvent): void {
  if (panel.open && e.pointerType === 'mouse') panel.open = menu;
}

export function closePanel(): void {
  panel.open = null;
}
