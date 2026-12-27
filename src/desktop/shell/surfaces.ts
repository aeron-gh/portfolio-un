// Surfaces a visitor does not need at first paint load on demand; prefetchSurfaces() warms them once the browser is idle.
export const loadDesktopIcons = () => import('./DesktopIcons.svelte');
export const loadHotCorner = () => import('./HotCorner.svelte');
export const loadOverview = () => import('./Overview.svelte');
export const loadQuickSettings = () => import('./QuickSettings.svelte');
export const loadEndSession = () => import('./EndSessionDialog.svelte');
export const loadPolkit = () => import('./PolkitDialog.svelte');
export const loadDateMenu = () => import('./DateMenu.svelte');
export const loadBanner = () => import('./Banner.svelte');
export const loadStatusMenus = () => import('./StatusMenus.svelte');
export const loadPopupMenu = () => import('./PopupMenu.svelte');
export const loadGtkMenu = () => import('./GtkMenu.svelte');
export const loadRenamePopover = () => import('./RenamePopover.svelte');
export const loadSwitcher = () => import('./Switcher.svelte');
export const loadDialog = () => import('./Dialog.svelte');
export const loadDesktopMenu = () => import('./desktop-menu');
export const loadDockMenu = () => import('./DockMenu.svelte');
export const loadTilingList = () => import('../wm/tiling-list');
export const loadPowerOff = () => import('../boot/PowerOff.svelte');
export const loadAuthPrompt = () => import('../boot/AuthPrompt.svelte');
export const loadLock = () => import('../boot/Lock.svelte');

export function prefetchSurfaces(): void {
  // A failed prefetch stays quiet: the surface tries again when it is first used.
  const run = () => {
    loadOverview().catch(() => {});
    loadQuickSettings().catch(() => {});
    loadEndSession().catch(() => {});
    loadDateMenu().catch(() => {});
    loadBanner().catch(() => {});
    loadPopupMenu().catch(() => {});
    loadGtkMenu().catch(() => {});
    loadRenamePopover().catch(() => {});
    loadSwitcher().catch(() => {});
    loadDialog().catch(() => {});
    loadDesktopMenu().catch(() => {});
    loadDockMenu().catch(() => {});
    loadTilingList().catch(() => {});
  };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1500);
}
