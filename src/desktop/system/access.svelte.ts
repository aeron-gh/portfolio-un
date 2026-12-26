// The reactive copy of access.ts.
import { ACCESS_KEY, loadAccess, type Access } from './access';
import { prefs, updatePrefs } from './prefs.svelte';
import { safeStorage } from './settings';

const store = safeStorage();

export const access: Access = $state(loadAccess(store));

export function updateAccess(patch: Partial<Access>): void {
  if (!prefs.access) updatePrefs({ access: true }); // the menu and the effects load
  Object.assign(access, patch);
  try {
    store?.setItem(ACCESS_KEY, JSON.stringify($state.snapshot(access)));
  } catch {
    /* storage full: kept for this visit */
  }
}
